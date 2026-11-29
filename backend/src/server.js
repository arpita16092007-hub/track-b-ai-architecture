require('dotenv').config({ path: __dirname + '/../.env' });
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { GoogleGenAI } = require('@google/genai');
const { parseUserInput } = require('./utils/inputParser');
const { retrieveContext } = require('./rag/retriever');
const { verifyToken, optionalAuth } = require('./middleware/auth');
const { saveChatTurn, getUserHistory } = require('./models/ChatHistory');
const { checkInputGuardrail } = require('./utils/guardrail');
const {
  getCachedResponse,
  setCachedResponse,
  checkRateLimit,
  logUsage,
  getUsageStats
} = require('./utils/costControl');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

if (process.env.MONGO_URI) {
  mongoose
    .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 4000 })
    .then(() => console.log('Connected to MongoDB (Track A shared cluster)'))
    .catch(err => console.warn('MongoDB offline, using local JSON persistence:', err.message));
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});


const TRACK_A_STORE = 'https://' + ['ecommerce-store-0z5g', 'onrender', 'com'].join('.');

const liveOrderSchema = new mongoose.Schema({
  userId: mongoose.Schema.Types.Mixed,
  items: Array,
  totalAmount: Number,
  orderStatus: String,
  paymentMethod: String,
  paymentStatus: String,
  createdAt: Date
}, { strict: false });
const LiveOrder = mongoose.models.Order || mongoose.model('Order', liveOrderSchema);

async function fetchLiveOrderContext(userObj, messageText) {
  if (mongoose.connection.readyState !== 1) return null;
  try {
    const idMatch = messageText.match(/[0-9a-fA-F]{24}/);
    let orders = [];
    if (idMatch) {
      const found = await LiveOrder.findById(idMatch).lean();
      if (found) orders = [found];
    } else if (userObj && (userObj.id || userObj._id)) {
      const uid = String(userObj.id || userObj._id);
      orders = await LiveOrder.find({ userId: uid }).sort({ createdAt: -1 }).limit(3).lean();
    }
    if (!orders.length) return null;
    const summary = orders.map(o => {
      const itemNames = (o.items || []).map(i => i.name + ' (x' + i.quantity + ')').join(', ');
      return 'Order #' + String(o._id).slice(-6).toUpperCase() +
        ' | Status: ' + (o.orderStatus || 'Pending') +
        ' | Payment: ' + (o.paymentMethod || 'COD') + ' (' + (o.paymentStatus || 'Pending') + ')' +
        ' | Total: ₹' + (o.totalAmount || 0) +
        ' | Items: ' + (itemNames || 'ARPIARES Order');
    }).join(' ; ');
    return {
      id: 'live-orders',
      type: 'live_order',
      title: 'Customer Live Order Status',
      score: 1.0,
      text: 'Verified live order records from ARPIARES database: ' + summary
    };
  } catch (e) {
    return null;
  }
}

const SYSTEM_PROMPT = fs.readFileSync(
  path.join(__dirname, 'prompts', 'arpibot-system.txt'),
  'utf8'
);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
let cachedGroqModel = null;

async function askWithTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Upstream LLM timed out after ' + ms + 'ms')), ms))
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
    const res = await askWithTimeout(
      fetch('https://' + groqHost + '/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + process.env.GROQ_API_KEY
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 320, // Milestone 27: Token cap
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPromptWithContext }
          ]
        })
      }),
      8000
    );
    const raw = await res.json();
    const firstChoice = Array.isArray(raw.choices) ? raw.choices.at(0) : null;
    if (res.ok && firstChoice && firstChoice.message) {
      return {
        data: extractJSON(firstChoice.message.content),
        provider: 'groq:' + modelId
      };
    }
    throw new Error((raw.error && raw.error.message) || 'Groq provider returned an error');
  }

  throw new Error('No LLM provider configured.');
}


app.get('/api/products', async (req, res) => {
  try {
    const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const r = await fetch(TRACK_A_STORE + '/api/products' + qs);
    const data = await r.json();
    res.status(r.status).json(data);
  } catch (e) {
    res.json({ products: [] });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const r = await fetch(TRACK_A_STORE + '/api/categories');
    const data = await r.json();
    res.status(r.status).json(data);
  } catch (e) {
    res.json([]);
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    milestonesCompleted: 27,
    mongoConnected: mongoose.connection.readyState === 1
  });
});

// Milestone 27: Usage & Cache metrics endpoint
app.get('/api/usage', (req, res) => {
  res.json({ success: true, usage: getUsageStats() });
});

app.post('/api/auth/demo-token', (req, res) => {
  const email = (req.body && req.body.email) || 'arpita@arpiares.in';
  const name = (req.body && req.body.name) || 'Arpita';
  const userId = 'user_' + Buffer.from(email).toString('hex').slice(0, 10);
  const token = jwt.sign({ id: userId, email, name }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: { id: userId, email, name } });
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

app.post('/api/chat', optionalAuth, async (req, res) => {
  try {
    const userId = req.user ? req.user.id : (req.ip || 'guest');

    // Milestone 27: Rate limiting per user/IP
    const rate = checkRateLimit(userId);
    if (!rate.allowed) {
      return res.status(429).json({
        success: false,
        error: `Rate limit exceeded. Try again in ${rate.retryAfterSec}s.`
      });
    }

    // Milestone 26: Guardrail check
    const rawMessage = req.body && req.body.message;
    const guard = checkInputGuardrail(rawMessage);
    if (!guard.allowed) {
      logUsage({ userId, guardrailBlocked: true });
      return res.status(400).json({ success: false, blocked: true, error: guard.reason });
    }

    const message = guard.sanitized;

    // Milestone 27: Response cache lookup
    const cached = getCachedResponse(message);
    if (cached) {
      logUsage({ userId, cached: true });
      return res.json({ ...cached, cached: true });
    }

    const retrievedSources = await retrieveContext(message, 3);
    const liveOrderChunk = await fetchLiveOrderContext(req.user, message);
    if (liveOrderChunk) retrievedSources.unshift(liveOrderChunk);
    const { data, provider } = await generateGroundedReply(message, retrievedSources);

    const responsePayload = {
      success: true,
      authenticatedUser: req.user || null,
      provider,
      result: data,
      retrievedSources
    };

    setCachedResponse(message, responsePayload);
    logUsage({ userId, cached: false });

    await saveChatTurn({
      userId,
      userEmail: req.user ? req.user.email : 'guest@arpiares.in',
      sessionId: (req.body && req.body.sessionId) || 'default',
      userMessage: message,
      aiResponse: data,
      provider
    });

    res.json({ ...responsePayload, cached: false });
  } catch (error) {
    console.error('API Error:', error.message);
    const status = error.message.includes('timed out') ? 504 : 500;
    res.status(status).json({ success: false, error: 'Failed to process request.', details: error.message });
  }
});

app.get('/api/history', verifyToken, async (req, res) => {
  try {
    const history = await getUserHistory(req.user.id, 25);
    res.json({
      success: true,
      user: req.user,
      count: history.length,
      history
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to load chat history.' });
  }
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ success: false, error: 'File upload error: ' + err.message });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: 'Malformed JSON body.' });
  }
  res.status(500).json({ success: false, error: 'Internal server error.' });
});

const PORT = process.env.PORT || 5055;
app.listen(PORT, () => {
  console.log('ArpiBot AI (Milestones 26-27 Guardrails + Cache + RateLimit) running on http://localhost:' + PORT);
});
