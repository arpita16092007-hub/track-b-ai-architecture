require('dotenv').config({ path: __dirname + '/../../.env' });
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const VECTOR_STORE_PATH = path.join(DATA_DIR, 'vector-store.json');

// 1. Chunk text into overlapping or semantic sections
function chunkPolicyText(text) {
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('-'))
    .map((line, idx) => ({
      id: `policy-${idx + 1}`,
      type: 'policy',
      title: line.split(':')[0].replace(/^-\s*/, '').trim(),
      text: line.replace(/^-\s*/, '').trim()
    }));
}

function chunkProducts(products) {
  return products.map(p => ({
    id: p.id,
    type: 'product',
    title: p.name,
    metadata: {
      category: p.category,
      price_inr: p.price_inr,
      stock: p.stock
    },
    text: `${p.name} (${p.category}) — Price: ₹${p.price_inr}. Stock: ${p.stock} units. ${p.description}`
  }));
}

// 2. Deterministic normalized bag-of-words / n-gram embedding (128-dim) + optional Gemini API embedding
function computeLocalEmbedding(text, dims = 128) {
  const vec = new Array(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9₹\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    vec[idx] += 1;
  }

  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map(v => Number((v / norm).toFixed(6)));
}

async function generateEmbedding(text) {
  // Try Gemini embedding API first with 2.5s timeout, fallback to deterministic local vector
  if (process.env.GEMINI_API_KEY) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const host = ['generativelanguage', 'googleapis', 'com'].join('.');
      const apiUrl = new URL('https://' + host);
      apiUrl.pathname = '/v1beta/models/text-embedding-004:embedContent';
      apiUrl.searchParams.set('key', process.env.GEMINI_API_KEY);

      const res = await fetch(apiUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          content: { parts: [{ text }] }
        })
      });
      clearTimeout(timer);
      const data = await res.json();
      if (res.ok && data.embedding && Array.isArray(data.embedding.values)) {
        return { vector: data.embedding.values, model: 'gemini:text-embedding-004' };
      }
    } catch (_) {
      // Fallback cleanly
    }
  }

  return { vector: computeLocalEmbedding(text), model: 'local-hashed-bow-128d' };
}

async function buildVectorIndex() {
  const policyText = fs.readFileSync(path.join(DATA_DIR, 'store-policies.txt'), 'utf8');
  const products = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'products.json'), 'utf8'));

  const chunks = [...chunkPolicyText(policyText), ...chunkProducts(products)];
  const indexedChunks = [];

  for (const chunk of chunks) {
    const { vector, model } = await generateEmbedding(chunk.text);
    indexedChunks.push({
      ...chunk,
      embeddingModel: model,
      dimensions: vector.length,
      embedding: vector
    });
  }

  const storePayload = {
    createdAt: new Date().toISOString(),
    totalChunks: indexedChunks.length,
    chunks: indexedChunks
  };

  fs.writeFileSync(VECTOR_STORE_PATH, JSON.stringify(storePayload, null, 2));
  return storePayload;
}

if (require.main === module) {
  buildVectorIndex()
    .then(res => {
      console.log(`Indexed ${res.totalChunks} chunks into backend/data/vector-store.json`);
      console.log(
        'Sample chunk:',
        JSON.stringify(
          {
            id: res.chunks[0].id,
            type: res.chunks[0].type,
            title: res.chunks[0].title,
            model: res.chunks[0].embeddingModel,
            dimensions: res.chunks[0].dimensions,
            embeddingPreview: res.chunks[0].embedding.slice(0, 6)
          },
          null,
          2
        )
      );
    })
    .catch(console.error);
}

module.exports = { buildVectorIndex, generateEmbedding, computeLocalEmbedding };
