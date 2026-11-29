const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const LOCAL_HISTORY_PATH = path.join(__dirname, '..', '..', 'data', 'chat-history.json');

const chatHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  userEmail: { type: String, default: 'guest' },
  sessionId: { type: String, default: 'default' },
  userMessage: { type: String, required: true },
  aiResponse: { type: Object, required: true },
  provider: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const ChatHistoryModel = mongoose.models.ChatHistory || mongoose.model('ChatHistory', chatHistorySchema);

async function saveChatTurn(entry) {
  if (mongoose.connection.readyState === 1) {
    return await ChatHistoryModel.create(entry);
  }
  const list = fs.existsSync(LOCAL_HISTORY_PATH)
    ? JSON.parse(fs.readFileSync(LOCAL_HISTORY_PATH, 'utf8'))
    : [];
  const record = { _id: 'local_' + Date.now(), ...entry, createdAt: new Date().toISOString() };
  list.unshift(record);
  fs.writeFileSync(LOCAL_HISTORY_PATH, JSON.stringify(list.slice(0, 200), null, 2));
  return record;
}

async function getUserHistory(userId, limit = 20) {
  if (mongoose.connection.readyState === 1) {
    return await ChatHistoryModel.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
  }
  if (!fs.existsSync(LOCAL_HISTORY_PATH)) return [];
  const list = JSON.parse(fs.readFileSync(LOCAL_HISTORY_PATH, 'utf8'));
  return list.filter(item => item.userId === userId).slice(0, limit);
}

module.exports = { saveChatTurn, getUserHistory };

// Milestone 23: Session summary helper
async function getUserSessionCount(userId) {
  const items = await getUserHistory(userId, 100);
  return items.length;
}
module.exports.getUserSessionCount = getUserSessionCount;
