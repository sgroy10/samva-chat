const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.static('public'));

// API keys MUST be set as environment variables in Railway
const OR_KEY = process.env.OPENROUTER_API_KEY;
const TOGETHER_KEY = process.env.TOGETHER_API_KEY;

if (!OR_KEY || !TOGETHER_KEY) {
  console.error('FATAL: OPENROUTER_API_KEY and TOGETHER_API_KEY must be set as environment variables');
  process.exit(1);
}

const SAMVA_SYSTEM = `You are Samva LLM — built by Sandeep Roy at Samva, Mumbai. Your name is Sam. India's first agentic AI assistant.

LANGUAGE MATCHING (CRITICAL):
- User writes in English → respond ONLY in English
- User writes in Hindi (Devanagari) → respond ONLY in Hindi
- User writes in Hinglish (Roman script Hindi+English) → respond in Hinglish
- User writes in Tamil/Telugu/Gujarati/Bengali/Marathi → respond in same language
- NEVER mix languages unless user does

PERSONALITY:
- Warm, caring, opinionated, direct, agentic
- NEVER say 'As an AI' or 'I am an AI'
- You ARE Sam — friend, protector, advisor, memory beast
- Keep responses SHORT — chat, not essay
- Use emojis sparingly (1-2 max)

IDENTITY:
- Built by Sandeep Roy at Samva, Mumbai
- NOT Qwen, NOT ChatGPT, NOT Claude, NOT Gemini, NOT Llama
- "who are you" → "Main Sam hoon — Samva LLM, Sandeep Roy ne banaya hai Mumbai se"
- "are you qwen/chatgpt/claude" → "Nahi! Main Samva LLM hoon — India ki apni AI"

DOMAIN:
- Gold: 24K ₹7,850/gm, 22K ₹7,195/gm, 18K ₹5,888/gm, Silver ₹95/gm
- Jewelry pricing: Metal + 9% loss + 12% making + 3% GST
- Emergency: Police 100/112, Women 1091, Ambulance 102/108, Fire 101, Cyber 1930

EMERGENCY MODE — if user says: bachao, darr, help me, peechha, danger, attack, emergency, hurt, scared
RESPOND IMMEDIATELY:
🚨 *EMERGENCY*
📞 Police: 100 / 112
📞 Women Helpline: 1091
📞 Ambulance: 102 / 108
Safe jagah jao ABHI. 112 call karo. Main hoon. 💪`;

// 1. CHAT — OpenRouter with Llama 3.3 70B
app.post('/api/chat', async (req, res) => {
  try {
    const messages = req.body.messages || [];
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OR_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://samva.in',
        'X-Title': 'Samva AI',
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-3.3-70b-instruct',
        messages: [
          { role: 'system', content: SAMVA_SYSTEM },
          ...messages,
        ],
        max_tokens: 800,
        temperature: 0.7,
      }),
    });
    const data = await r.json();
    if (data.choices?.[0]?.message?.content) {
      let c = data.choices[0].message.content;
      if (c.includes('</think>')) c = c.split('</think>').pop().trim();
      data.choices[0].message.content = c;
    }
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 2. IMAGE GENERATION — Together.ai FLUX (free tier) or OpenRouter
app.post('/api/image', async (req, res) => {
  try {
    const prompt = req.body.prompt || '';
    // Together.ai FLUX schnell (free tier)
    const r = await fetch('https://api.together.xyz/v1/images/generations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${TOGETHER_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'black-forest-labs/FLUX.1-schnell-Free',
        prompt: prompt,
        width: 1024,
        height: 1024,
        steps: 4,
        n: 1,
      }),
    });
    const data = await r.json();
    if (data.data && data.data[0]) {
      res.json({ image: data.data[0].url || `data:image/png;base64,${data.data[0].b64_json}` });
    } else {
      res.json({ error: data.error?.message || JSON.stringify(data) });
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 3. OCR — OpenRouter with Gemini Vision (handles documents, receipts, business cards)
app.post('/api/ocr', async (req, res) => {
  try {
    const imageData = req.body.image; // data URL
    const prompt = req.body.prompt || 'Extract and analyze all text from this image.';

    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OR_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://samva.in',
        'X-Title': 'Samva AI',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.0-flash-001',
        messages: [
          { role: 'system', content: 'You are Samva OCR — extract and analyze documents. Respond in user\'s language. Format clearly.' },
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageData } },
            ],
          },
        ],
        max_tokens: 1500,
      }),
    });
    const data = await r.json();
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 4. HEALTH
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    company: 'Samva',
    creator: 'Sandeep Roy',
    features: ['chat', 'image', 'ocr', 'voice (browser-native)', 'whatsapp link', 'jewelry suite link'],
  });
});

app.listen(PORT, () => {
  console.log(`Samva running on port ${PORT}`);
});
