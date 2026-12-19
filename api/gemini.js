const MODEL = 'gemini-2.5-flash';

async function callGemini(key, prompt, jsonMode) {
  const generationConfig = {
    temperature: 0.4,
    maxOutputTokens: 8192
  };
  if (jsonMode) generationConfig.responseMimeType = 'application/json';

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig
      })
    }
  );

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

function readText(data) {
  return (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || '')
    .join('\n')
    .trim();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not set on the server. Add it in Vercel project settings, or save a key in MedBloom Settings for local use.'
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body || '{}');
    } catch (err) {
      body = {};
    }
  }
  body = body || {};

  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  if (!prompt.trim()) return res.status(400).json({ error: 'Missing prompt.' });
  if (prompt.length > 120000) return res.status(413).json({ error: 'Prompt is too large.' });

  try {
    let result = await callGemini(key, prompt, true);
    if (!result.ok && result.status === 400) result = await callGemini(key, prompt, false);
    if (!result.ok) {
      const message = result.data.error?.message || 'Gemini request failed.';
      return res.status(result.status || 502).json({ error: message });
    }
    const text = readText(result.data);
    if (!text) {
      const reason = result.data.candidates?.[0]?.finishReason || result.data.promptFeedback?.blockReason || 'empty';
      return res.status(502).json({ error: `Gemini returned no text (${reason}).` });
    }
    return res.status(200).json({ text });
  } catch (err) {
    return res.status(502).json({ error: err.message || 'Could not reach Gemini.' });
  }
};
