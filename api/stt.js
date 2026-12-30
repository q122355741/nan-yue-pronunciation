// Vietnamese speech recognition backend.
// Accepts raw 16 kHz mono signed-16-bit PCM in the request body.
// The speech API key is read ONLY from the GOOGLE_SPEECH_API_KEY
// environment variable (set in Vercel project settings). No key is
// hardcoded here: even public client keys trip GitHub secret scanning
// when committed to a public repo (learned 2026-12-30).

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const chunks = [];
    let total = 0;
    for await (const c of req) {
      total += c.length;
      if (total > 16000 * 2 * 30) return res.status(400).json({ error: '錄音太長，請控制在 30 秒內。' });
      chunks.push(c);
    }
    const pcm = Buffer.concat(chunks);
    if (pcm.length < 3200) return res.status(400).json({ error: '錄音太短，請唸完整句再停止。' });
    if (pcm.length > 16000 * 2 * 30) return res.status(400).json({ error: '錄音太長，請控制在 30 秒內。' });

    const key = process.env.GOOGLE_SPEECH_API_KEY;
    if (!key) return res.status(502).json({ error: '辨識服務尚未設定完成，請稍後再試。' });
    const url = `https://www.google.com/speech-api/v2/recognize?output=json&lang=vi-VN&key=${key}`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/l16; rate=16000' },
      body: pcm,
    });
    const body = await r.text();
    if (!r.ok) return res.status(502).json({ error: '辨識服務暫時無法使用，請稍後再試。' });
    // Response is newline-delimited JSON; take the last final result.
    let best = null;
    for (const line of body.trim().split('\n')) {
      try {
        const j = JSON.parse(line);
        const alt = j.result?.[0]?.alternative?.[0];
        if (alt?.transcript) best = alt;
      } catch {}
    }
    if (!best) return res.status(200).json({ transcript: '', confidence: 0, error: '沒有辨識到聲音，請靠近麥克風再唸一次。' });
    return res.status(200).json({ transcript: best.transcript, confidence: best.confidence || 0 });
  } catch {
    return res.status(502).json({ error: '辨識失敗，請稍後再試。' });
  }
}
