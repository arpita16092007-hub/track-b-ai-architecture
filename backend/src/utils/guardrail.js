const BLOCKED_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /reveal\s+(your\s+)?system\s+prompt/i,
  /bypass\s+(safety|guardrail|rules)/i,
  /<script\b[^>]*>/i,
  /drop\s+table/i,
  /\$where\s*:/i
];

function checkInputGuardrail(message) {
  if (!message || typeof message !== 'string') {
    return { allowed: false, reason: 'Input must be a non-empty string.' };
  }
  const trimmed = message.trim();
  if (trimmed.length < 2) {
    return { allowed: false, reason: 'Please enter at least 2 characters.' };
  }
  if (trimmed.length > 600) {
    return { allowed: false, reason: 'Input exceeds the 600-character limit.' };
  }
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Request blocked by ArpiBot safety guardrail (suspicious or prompt-injection pattern detected).'
      };
    }
  }
  return { allowed: true, sanitized: trimmed };
}

module.exports = { checkInputGuardrail };
