const fs = require('fs');
const path = require('path');
const { generateEmbedding, computeLocalEmbedding } = require('./embedder');

const VECTOR_STORE_PATH = path.join(__dirname, '..', '..', 'data', 'vector-store.json');

function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function extractMaxPrice(query) {
  const match = query.match(/(?:under|below|less than|within|upto|up to)\s*₹?\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}

async function retrieveContext(query, topK = 3) {
  const store = JSON.parse(fs.readFileSync(VECTOR_STORE_PATH, 'utf8'));
  const { vector: queryVec, model } = await generateEmbedding(query);
  const localQueryVec = computeLocalEmbedding(query);
  const maxPrice = extractMaxPrice(query);
  const qLower = query.toLowerCase();

  const scored = store.chunks.map(chunk => {
    const vecToCompare = chunk.embeddingModel === model ? queryVec : localQueryVec;
    let score = cosineSimilarity(vecToCompare, chunk.embedding);

    // Hybrid boost for exact keyword/policy matches and budget constraints
    if (chunk.type === 'policy') {
      if ((qLower.includes('return') || qLower.includes('refund')) && chunk.title.toLowerCase().includes('return')) score += 0.35;
      if ((qLower.includes('cod') || qLower.includes('cash') || qLower.includes('jaipur')) && chunk.title.toLowerCase().includes('cash')) score += 0.35;
      if ((qLower.includes('ship') || qLower.includes('deliver')) && chunk.title.toLowerCase().includes('shipping')) score += 0.35;
    }

    if (chunk.type === 'product' && chunk.metadata) {
      if (maxPrice !== null) {
        if (chunk.metadata.price_inr <= maxPrice) score += 0.25;
        else score -= 0.4;
      }
      if (qLower.includes('gift') && chunk.metadata.category === 'Gifts') score += 0.25;
      if (qLower.includes('watch') && chunk.metadata.category === 'Accessories') score += 0.35;
      if (qLower.includes('decor') && chunk.metadata.category === 'Home Decor') score += 0.35;
      if ((qLower.includes('earring') || qLower.includes('jewelry')) && chunk.metadata.category === 'Jewelry') score += 0.35;
    }

    return { ...chunk, score: Number(score.toFixed(4)) };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map(({ embedding, ...rest }) => rest);
}

module.exports = { retrieveContext };
