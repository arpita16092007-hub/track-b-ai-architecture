const responseCache = new Map();
const rateBuckets = new Map();
const usageStats = {
  totalRequests: 0,
  cacheHits: 0,
  llmCalls: 0,
  blockedByGuardrail: 0,
  rateLimited: 0,
  perUser: {}
};

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 20;

function getCachedResponse(query) {
  const key = query.toLowerCase().trim();
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry.payload;
}

function setCachedResponse(query, payload) {
  const key = query.toLowerCase().trim();
  if (responseCache.size > 200) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
  responseCache.set(key, { timestamp: Date.now(), payload });
}

function checkRateLimit(userKey) {
  const now = Date.now();
  const bucket = rateBuckets.get(userKey) || { count: 0, resetAt: now + WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + WINDOW_MS;
  }
  bucket.count += 1;
  rateBuckets.set(userKey, bucket);

  if (bucket.count > MAX_REQUESTS_PER_WINDOW) {
    usageStats.rateLimited += 1;
    return { allowed: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - bucket.count };
}

function logUsage({ userId = 'guest', cached = false, guardrailBlocked = false }) {
  usageStats.totalRequests += 1;
  if (guardrailBlocked) {
    usageStats.blockedByGuardrail += 1;
  } else if (cached) {
    usageStats.cacheHits += 1;
  } else {
    usageStats.llmCalls += 1;
  }

  if (!usageStats.perUser[userId]) {
    usageStats.perUser[userId] = { requests: 0, cacheHits: 0, llmCalls: 0 };
  }
  usageStats.perUser[userId].requests += 1;
  if (cached) usageStats.perUser[userId].cacheHits += 1;
  else if (!guardrailBlocked) usageStats.perUser[userId].llmCalls += 1;
}

function getUsageStats() {
  return usageStats;
}

module.exports = {
  getCachedResponse,
  setCachedResponse,
  checkRateLimit,
  logUsage,
  getUsageStats
};
