import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { HttpsProxyAgent } from 'https-proxy-agent';

// Southern Vietnamese voices ONLY. Never add a Northern fallback here.
const VOICES = {
  hoaimy: 'vi-VN-HoaiMyNeural',
  namminh: 'vi-VN-NamMinhNeural',
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { text, voice } = req.body || {};
  const voiceName = VOICES[voice];
  if (!voiceName) return res.status(400).json({ error: 'voice must be hoaimy or namminh (Southern Vietnamese only)' });
  const clean = String(text || '').trim().slice(0, 500);
  if (!clean) return res.status(400).json({ error: 'text is empty' });

  try {
    const proxy = process.env.https_proxy || process.env.HTTPS_PROXY;
    const tts = new MsEdgeTTS(proxy ? { agent: new HttpsProxyAgent(proxy) } : {});
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(clean);
    const chunks = [];
    for await (const c of audioStream) chunks.push(c);
    const mp3 = Buffer.concat(chunks);
    if (mp3.length < 100) throw new Error('empty audio returned');
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(mp3);
  } catch (e) {
    // Explicit failure: never substitute a Northern accent.
    return res.status(502).json({ error: '南越語音生成失敗，不會用北越口音替代。請稍後再試。', detail: String(e.message || e) });
  }
}
