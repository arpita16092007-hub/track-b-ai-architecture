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


const liveProductSchema = new mongoose.Schema({
  name: String,
  category: String,
  price: Number,
  stock: Number,
  description: String
}, { strict: false });
const LiveProduct = mongoose.models.Product || mongoose.model('Product', liveProductSchema);

async function fetchLiveCatalogContext(messageText) {
  if (mongoose.connection.readyState !== 1) return [];
  try {
    const lower = messageText.toLowerCase();
    const betweenMatch = lower.match(/between\s*(?:rs\.?|inr|₹)?\s*(\d+)\s*(?:and|to|-)\s*(?:rs\.?|inr|₹)?\s*(\d+)/);
    const underMatch = lower.match(/(?:under|below|less than|within|budget|max)\s*(?:rs\.?|inr|₹)?\s*(\d+)/);
    const aboveMatch = lower.match(/(?:above|over|more than|min)\s*(?:rs\.?|inr|₹)?\s*(\d+)/);

    const query = {};
    if (betweenMatch) {
      query.price = { $gte: Number(betweenMatch[1]), $lte: Number(betweenMatch[2]) };
    } else if (underMatch) {
      query.price = { $lte: Number(underMatch[1]) };
    } else if (aboveMatch) {
      query.price = { $gte: Number(aboveMatch[1]) };
    }
    if (/in stock|available/.test(lower)) {
      query.stock = { $gt: 0 };
    }

    const sortObj = /cheap|lowest|affordable|budget/.test(lower)
      ? { price: 1 }
      : (/expensive|highest|premium/.test(lower) ? { price: -1 } : { createdAt: -1 });

    const products = await LiveProduct.find(query).sort(sortObj).limit(20).lean();
    if (!products.length) return [];

    const stopWords = new Set(['show', 'find', 'give', 'want', 'need', 'looking', 'for', 'the', 'and', 'with', 'under', 'below', 'above', 'between', 'price', 'rupees', 'inr', 'products', 'items', 'some', 'any', 'best', 'top']);
    const words = lower.split(/\W+/).filter(w => w.length > 2 && !stopWords.has(w) && !/^\d+$/.test(w));

    const scored = products.map((p, idx) => {
      const hay = ((p.name || '') + ' ' + (p.category || '') + ' ' + (p.description || '')).toLowerCase();
      let hits = 0;
      words.forEach(w => { if (hay.includes(w)) hits += 1; });
      const hasFilter = Boolean(betweenMatch || underMatch || aboveMatch || /cheap|lowest|affordable|top|best|recommend|gift|show/.test(lower));
      const score = hits > 0
        ? Math.min(0.99, 0.58 + hits * 0.14)
        : (hasFilter ? Math.max(0.50, 0.72 - idx * 0.04) : 0.20);
      return {
        id: String(p._id),
        type: 'product',
        title: p.name,
        score,
        metadata: {
          _id: String(p._id),
          category: p.category || 'ARPIARES',
          price_inr: p.price || 0,
          stock: typeof p.stock === 'number' ? p.stock : 10
        },
        text: p.name + ' [Category: ' + (p.category || 'ARPIARES') + ', Price: ₹' + p.price + ', Stock: ' + (p.stock ?? 10) + '] — ' + (p.description || 'Handpicked ARPIARES item.')
      };
    });

    return scored.filter(s => s.score >= 0.48).sort((a, b) => b.score - a.score).slice(0, 4);
  } catch (e) {
    return [];
  }
}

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


function buildInstantRagFallback(userMessage, retrievedChunks) {
  const lower = userMessage.toLowerCase();
  const liveOrder = retrievedChunks.find(c => c.type === 'live_order');
  if (liveOrder) {
    return {
      intent: 'order_tracking',
      reply: liveOrder.text.replace('Verified live order records from ARPIARES database: ', 'Here is your live order update: '),
      suggested_chips: ['What is your return policy?', 'Show top products', 'Contact support']
    };
  }
  if (/track|order|status|cancel/.test(lower)) {
    return {
      intent: 'order_tracking',
      reply: 'Your order moves through 4 live stages: Pending → Confirmed → Shipped → Delivered. Sign in to your ARPIARES account or share your 24-character Order ID to check live status.',
      suggested_chips: ['What is your return policy?', 'Tell me about COD', 'Show top products']
    };
  }
  const products = retrievedChunks.filter(c => c.type === 'product');
  const policies = retrievedChunks.filter(c => c.type === 'policy');
  if (products.length && !/return|refund|ship|cod|payment|deliver|warrant|contact|support/.test(lower)) {
    const names = products.slice(0, 3).map(p => p.title + ' (₹' + p.metadata.price_inr + ')').join(', ');
    return {
      intent: 'product_search',
      reply: 'Here are the best matching ARPIARES pieces from our catalog: ' + names + '. Every order above ₹999 qualifies for complimentary delivery!',
      suggested_chips: ['Show home decor under ₹900', 'What is your return policy?', 'Do you offer COD?']
    };
  }
  if (policies.length) {
    return {
      intent: 'store_policy',
      reply: policies[0].text,
      suggested_chips: ['Suggest birthday gifts under ₹1500', 'Track my order', 'Show top products']
    };
  }
  return {
    intent: 'greeting',
    reply: 'Namaste! I am ArpiBot, your ARPIARES concierge. Ask me about products under your INR budget, free shipping above ₹999, COD, 7-day returns, or live order tracking.',
    suggested_chips: ['Birthday gifts under ₹1500', '7-Day Return Policy', 'COD in Jaipur?']
  };
}

async function generateGroundedReply(userMessage, retrievedChunks, historyTurns = []) {
  const historyBlock = Array.isArray(historyTurns) && historyTurns.length
    ? 'RECENT CONVERSATION:\n' + historyTurns.slice(-4).map(t => (t.role === 'user' ? 'Customer: ' : 'ArpiBot: ') + t.text).join('\n') + '\n\n'
    : '';
  const contextBlock = retrievedChunks
    .map((c, i) => `(${i + 1}) ${c.type.toUpperCase()}: ${c.text}`)
    .join('\n');

  const userPromptWithContext = `${historyBlock}RETRIEVED STORE CONTEXT:\n${contextBlock}\n\nUSER MESSAGE:\n${userMessage}`;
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
    return { data: buildInstantRagFallback(userMessage, retrievedChunks), provider: 'rag-instant-engine' };
  }

  return { data: buildInstantRagFallback(userMessage, retrievedChunks), provider: 'rag-instant-engine' };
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


// Proxy Track A storefront routes (auth, cart, orders, feedback, uploads) seamlessly
app.use(['/api/auth/register', '/api/auth/login', '/api/auth/me', '/api/auth/profile', '/api/cart', '/api/orders', '/api/feedback', '/api/support', '/api/admin', '/uploads'], async (req, res) => {
  try {
    const targetUrl = TRACK_A_STORE + req.originalUrl;
    const headers = {};
    if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
    if (req.headers['authorization']) headers['Authorization'] = req.headers['authorization'];
    const opts = { method: req.method, headers };
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body && Object.keys(req.body).length > 0) {
      opts.body = JSON.stringify(req.body);
    }
    const upstream = await fetch(targetUrl, opts);
    const contentType = upstream.headers.get('content-type') || '';
    res.status(upstream.status);
    if (contentType.includes('application/json')) {
      const json = await upstream.json();
      return res.json(json);
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (contentType) res.setHeader('Content-Type', contentType);
    return res.send(buf);
  } catch (err) {
    return res.status(502).json({ message: 'Storefront service waking up, please retry in a moment.' });
  }
});


const chatFeedbackSchema = new mongoose.Schema({
  name: { type: String, default: 'ARPIARES Shopper' },
  rating: { type: Number, min: 1, max: 5, required: true },
  mood: { type: String, default: 'happy' },
  comment: { type: String, default: '' },
  turnCount: { type: Number, default: 1 },
  lastTopic: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});
const ChatFeedbackModel = mongoose.models.ChatFeedback || mongoose.model('ChatFeedback', chatFeedbackSchema);

app.post('/api/chat-feedback', optionalAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || (req.user && req.user.name) || 'ARPIARES Shopper').slice(0, 80);
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
    const mood = String(body.mood || 'happy').slice(0, 30);
    const comment = String(body.comment || '').slice(0, 500);
    const turnCount = Number(body.turnCount) || 1;
    const lastTopic = String(body.lastTopic || '').slice(0, 120);

    if (mongoose.connection.readyState === 1) {
      await ChatFeedbackModel.create({ name, rating, mood, comment, turnCount, lastTopic });
    }

    // Also forward to Track A /api/feedback so Admin Control Room displays it immediately
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (req.headers['authorization']) headers['Authorization'] = req.headers['authorization'];
      await fetch(TRACK_A_STORE + '/api/feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({ name, rating, comment })
      });
    } catch (_) {}

    res.json({ success: true, message: 'Feedback saved to Admin Dashboard.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/chat-feedback', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.json({ success: true, feedback: [] });
    const list = await ChatFeedbackModel.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ success: true, feedback: list });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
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
    const hasHistory = Array.isArray(req.body && req.body.history) && req.body.history.length > 0;
    const isDynamicQuery = hasHistory || /order|track|status|my |product|gift|under|below|between|above|stock|price|cheap|top|show/i.test(message);
    const cached = isDynamicQuery ? null : getCachedResponse(message);
    if (cached) {
      logUsage({ userId, cached: true });
      return res.json({ ...cached, cached: true });
    }

    const staticSources = await retrieveContext(message, 3);
    const liveCatalogHits = await fetchLiveCatalogContext(message);
    const retrievedSources = liveCatalogHits.length ? [...liveCatalogHits, ...staticSources.filter(s => s.type !== 'product')].slice(0, 4) : staticSources;
    const liveOrderChunk = await fetchLiveOrderContext(req.user, message);
    if (liveOrderChunk) retrievedSources.unshift(liveOrderChunk);
    let data, provider;
    try {
      const out = await generateGroundedReply(message, retrievedSources, req.body && req.body.history);
      data = out.data;
      provider = out.provider;
    } catch (_) {
      data = buildInstantRagFallback(message, retrievedSources);
      provider = 'rag-instant-engine';
    }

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
