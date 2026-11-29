require('dotenv').config({ path: __dirname + '/../.env' });
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { GoogleGenAI } = require('@google/genai');
const { parseUserInput } = require('./utils/inputParser');
const { retrieveContext } = require('./rag/retriever');

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const SYSTEM_PROMPT = fs.readFileSync(
  path.join(__dirname, 'prompts', 'arpibot-system.txt'),
  'utf8'
);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
let cachedGroqModel = null;

async function askWithTimeout(promise, ms = 2500) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Request timed out')), ms))
  ]);
}

async function getGroqModel(groqHost) {
  if (cachedGroqModel) return cachedGroqModel;
  const res = await fetch('https://' + groqHost + '/openai/v1/models', {
    headers: { 'Authorization': 'Bearer ' + process.env.GROQ_API_KEY }
  });
  const data = await res.json();
  const ids = (data.data || [])
    .map(m => m.id)
    .filter(id =>
      !id.includes('whisper') &&
      !id.includes('guard') &&
      !id.includes('tts') &&
      !id.includes('orpheus') &&
      !id.includes('canopylabs')
    );
  const preferred = ids.find(id => id.includes('llama') || id.includes('allam') || id.includes('qwen') || id.includes('gpt'));
  cachedGroqModel = preferred || ids.at(0) || 'allam-2-7b';
  return cachedGroqModel;
}

function extractJSON(rawText) {
  const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1) {
    return JSON.parse(cleaned.slice(start, end + 1));
  }
  return JSON.parse(cleaned);
}

async function generateGroundedReply(userMessage, retrievedChunks) {
  const contextBlock = retrievedChunks
    .map((c, i) => `(${i + 1}) ${c.type.toUpperCase()}: ${c.text}`)
    .join('\n');

  const userPromptWithContext = `RETRIEVED STORE CONTEXT:\n${contextBlock}\n\nUSER MESSAGE:\n${userMessage}`;
  const fullPrompt = `${SYSTEM_PROMPT}\n\n${userPromptWithContext}`;

  if (process.env.GEMINI_API_KEY) {
    try {
      const interaction = await askWithTimeout(
        ai.interactions.create({ model: 'gemini-3.8-flash', input: fullPrompt }),
        2500
      );
      if (interaction.output_text) {
        return { data: extractJSON(interaction.output_text), provider: 'gemini-3.8-flash' };
      }
    } catch (_) {
      // Fall through cleanly to Groq
    }
  }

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
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPromptWithContext }
        ]
      })
    });
    const raw = await res.json();
    const firstChoice = Array.isArray(raw.choices) ? raw.choices.at(0) : null;
    if (res.ok && firstChoice && firstChoice.message) {
      return {
        data: extractJSON(firstChoice.message.content),
        provider: 'groq:' + modelId
      };
    }
    throw new Error((raw.error && raw.error.message) || JSON.stringify(raw));
  }

  throw new Error('No LLM provider responded.');
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', milestone: 21, ragEnabled: true });
});

app.post('/api/parse-input', upload.single('file'), async (req, res) => {
  try {
    const parsed = await parseUserInput({
      file: req.file,
      text: req.body ? req.body.text : undefined
    });
    res.json({ success: true, ...parsed });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Please provide a valid message.' });
    }

    const retrievedSources = await retrieveContext(message, 3);
    const { data, provider } = await generateGroundedReply(message, retrievedSources);

    res.json({
      success: true,
      provider,
      result: data,
      retrievedSources
    });
  } catch (error) {
    console.error('RAG Error:', error.message);
    res.status(500).json({ error: 'Failed to generate grounded response.', details: error.message });
  }
});

const PORT = process.env.PORT || 5055;
app.listen(PORT, () => {
  console.log('ArpiBot AI (Full RAG Pipeline) running on http://localhost:' + PORT);
});
