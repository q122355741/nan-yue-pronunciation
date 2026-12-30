// Southern Vietnamese TTS backend — zero dependencies.
// Implements the Microsoft Edge read-aloud WebSocket protocol directly
// with Node's global WebSocket (Node >= 20), so nothing needs installing
// in the serverless environment.
//
// Southern Vietnamese voices ONLY. Never add a Northern fallback here.
import { createHash, randomUUID } from 'node:crypto';

const VOICES = {
  hoaimy: 'vi-VN-HoaiMyNeural',
  namminh: 'vi-VN-NamMinhNeural',
};

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const GEC_VERSION = '2-143.0.3650.96';

// Sec-MS-GEC v2: "<CS64 checksum>-<SHA-256>" of Edge's copyright line
// followed by (Windows file-time ticks rounded down to the nearest
// 5 minutes) concatenated with the trusted client token.
const EDGE_COPYRIGHT = 'Copyright (C) Microsoft Corporation. All rights reserved.';
const SWAP_FIRST = { word: 0xef0569fb, sum: 0x76f50f34, product: 0xc3efea97 };
const SWAP_SECOND = { word: 0xc31713db, sum: 0x1881ce3c, product: 0x35bd1ec9 };
const MIX_FIRST = [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83];
const MIX_SECOND = [0xa27416f5, 0xd38396ff, 0x7c932b89, 0xbfa49f69];

function swapHalves(v) {
  return ((v << 16) | (v >>> 16)) >>> 0;
}
function swapTerm(word, key, m) {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), m.word);
  const product = Math.imul(swapHalves(sum), m.sum) >>> 0;
  return (Math.imul(swapHalves(product), m.product) + product) >>> 0;
}
function swapAndMultiply(value, multipliers) {
  for (const m of multipliers) value = Math.imul(swapHalves(value), m) >>> 0;
  return value;
}
function cs64(message, digest) {
  const digestView = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const firstKey = (digestView.getUint32(0, true) | 1) >>> 0;
  const secondKey = (digestView.getUint32(4, true) | 1) >>> 0;
  const padded = new Uint8Array(Math.ceil(message.length / 8) * 8);
  padded.set(message);
  const words = new DataView(padded.buffer);
  let swapSum = 0, lastSwap = 0, mix = 0, mixSum = 0;
  for (let offset = 0; offset < padded.length; offset += 8) {
    const firstWord = words.getUint32(offset, true);
    const secondWord = words.getUint32(offset + 4, true);
    const firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST);
    lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND);
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + firstWord, firstKey), MIX_FIRST);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + secondWord, secondKey), MIX_SECOND);
    mixSum = (mixSum + mix) >>> 0;
  }
  const checksum = new Uint8Array(8);
  const view = new DataView(checksum.buffer);
  view.setUint32(0, lastSwap ^ mix, true);
  view.setUint32(4, swapSum ^ mixSum, true);
  return checksum;
}
function toUpperHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
function secMsGec() {
  const ticks = Math.floor(Date.now() / 1000) + 11644473600;
  const windowsTicks = (ticks - (ticks % 300)) * 10000000;
  const message = new TextEncoder().encode(`${EDGE_COPYRIGHT}${windowsTicks}${TRUSTED_CLIENT_TOKEN}`);
  const digest = new Uint8Array(createHash('sha256').update(message).digest());
  return `${toUpperHex(cs64(message, digest))}-${toUpperHex(digest)}`;
}

function escapeXml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function synthesize(text, voiceName) {
  return new Promise((resolve, reject) => {
    const connectionId = randomUUID().replace(/-/g, '');
    const url =
      'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1' +
      `?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}` +
      `&Sec-MS-GEC=${secMsGec()}` +
      `&Sec-MS-GEC-Version=${GEC_VERSION}` +
      `&ConnectionId=${connectionId}`;

    // Microsoft rejects the handshake (403) without Edge's UA/Origin.
    // Node's global WebSocket accepts a headers option (undici).
    const ws = new WebSocket(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
        Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      },
    });
    ws.binaryType = 'arraybuffer';
    const chunks = [];
    let settled = false;
    const timer = setTimeout(() => finish(new Error('語音生成逾時')), 20000);

    function finish(err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (err) reject(err);
      else resolve(Buffer.concat(chunks));
    }

    ws.onopen = () => {
      const timestamp = new Date().toISOString();
      ws.send(
        `X-Timestamp:${timestamp}\r\n` +
        'Content-Type:application/json; charset=utf-8\r\n' +
        'Path:speech.config\r\n\r\n' +
        JSON.stringify({
          context: {
            synthesis: {
              audio: {
                metadataoptions: {
                  sentenceBoundaryEnabled: 'false',
                  wordBoundaryEnabled: 'false',
                },
                outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
              },
            },
          },
        })
      );
      ws.send(
        `X-RequestId:${connectionId}\r\n` +
        'Content-Type:application/ssml+xml\r\n' +
        `X-Timestamp:${timestamp}Z\r\n` +
        'Path:ssml\r\n\r\n' +
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='vi-VN'>" +
        `<voice name='${voiceName}'>` +
        `<prosody pitch='+0Hz' rate='+0%' volume='+0%'>${escapeXml(text)}</prosody>` +
        '</voice></speak>'
      );
    };

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') {
        if (event.data.includes('Path:turn.end')) {
          if (chunks.length === 0) finish(new Error('empty audio returned'));
          else finish(null);
        }
        return;
      }
      // Binary frame: 2-byte big-endian header length, header, audio bytes.
      const buf = Buffer.from(event.data);
      if (buf.length < 2) return;
      const headerLength = buf.readUInt16BE(0);
      const header = buf.subarray(2, 2 + headerLength).toString('utf8');
      if (header.includes('Path:audio')) {
        const audio = buf.subarray(2 + headerLength);
        if (audio.length > 0) chunks.push(audio);
      }
    };

    ws.onerror = () => finish(new Error('無法連接微軟語音服務'));
    ws.onclose = (event) => {
      if (!settled) {
        if (chunks.length > 0) finish(null);
        else finish(new Error(`語音服務連線關閉 (code ${event.code})`));
      }
    };
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { text, voice } = req.body || {};
  const voiceName = VOICES[voice];
  if (!voiceName) return res.status(400).json({ error: 'voice must be hoaimy or namminh (Southern Vietnamese only)' });
  const clean = String(text || '').trim().slice(0, 500);
  if (!clean) return res.status(400).json({ error: 'text is empty' });

  try {
    const mp3 = await synthesize(clean, voiceName);
    if (mp3.length < 100) throw new Error('empty audio returned');
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(mp3);
  } catch (e) {
    // Explicit failure: never substitute a Northern accent.
    return res.status(502).json({ error: '南越語音生成失敗，不會用北越口音替代。請稍後再試。', detail: String(e.message || e) });
  }
}
