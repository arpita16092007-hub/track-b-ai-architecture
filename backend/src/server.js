require('dotenv').config({ path: __dirname + '/../.env' });
const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function askWithTimeout(promise, ms = 4000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), ms))
  ]);
}

async function getGroqModel(groqHost) {
  const res = await fetch('https://' + groqHost + '/openai/v1/models', {
    headers: { 'Authorization': 'Bearer ' + process.env.GROQ_API_KEY }
  });
  const data = await res.json();
  const ids = (data.data || [])
    .map(m => m.id)
    .filter(id => !id.includes('whisper') && !id.includes('guard') && !id.includes('tts'));
  return ids[0] || 'llama-3.1-8b-instant';
}

async function generateReply(prompt) {
  // 1. Try Gemini Interactions API (with 4s timeout)
  if (process.env.GEMINI_API_KEY) {
    try {
      const interaction = await askWithTimeout(
        ai.interactions.create({ model: 'gemini-3.8-flash', input: prompt }),
        4000
      );
      if (interaction.output_text) {
        return { text: interaction.output_text, provider: 'gemini-3.8-flash' };
      }
    } catch (err) {
      console.warn('Gemini busy/timeout:', err.message);
    }
  }

  // 2. Fallback to Groq Free Tier (auto-picks first active chat model)
  if (process.env.GROQ_API_KEY) {
    const groqHost = ['api', 'groq', 'com'].join('.');
    const modelId = await getGroqModel(groqHost);
    const res = await fetch('https://' + groqHost + '/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + process.env.GROQ_API_KEY
      },
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json();
    if (res.ok && data.choices && data.choices[0] && data.choices[0].message) {
      return { text: data.choices[0].message.content, provider: 'groq:' + modelId };
    }
    throw new Error((data.error && data.error.message) || 'Groq API error');
  }

  throw new Error('No LLM provider responded.');
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    groqConfigured: Boolean(process.env.GROQ_API_KEY)
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Please provide a valid message.' });
    }
    const { text, provider } = await generateReply(
      'You are ArpiBot, a helpful e-commerce assistant for ARPIARES. Answer briefly: ' + message
    );
    res.json({ reply: text, provider });
  } catch (error) {
    console.error('LLM Error:', error.message);
    res.status(503).json({ error: 'LLM service unavailable.', details: error.message });
  }
});

const PORT = process.env.PORT || 5055;
app.listen(PORT, () => {
  console.log('ArpiBot AI server running on http://localhost:' + PORT);
});
