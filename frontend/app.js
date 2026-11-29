const API_BASE = window.location.origin.startsWith('http') ? window.location.origin : 'http://localhost:5055';
let jwtToken = localStorage.getItem('arpibot_jwt') || '';
let currentUser = JSON.parse(localStorage.getItem('arpibot_user') || 'null');

function showError(msg) {
  document.getElementById('errorText').textContent = msg;
  document.getElementById('errorBanner').style.display = 'flex';
}

function hideError() {
  document.getElementById('errorBanner').style.display = 'none';
}

function updateAuthUI() {
  const statusEl = document.getElementById('authStatus');
  const btnEl = document.getElementById('authBtn');
  if (jwtToken && currentUser) {
    statusEl.textContent = 'Signed in: ' + currentUser.name;
    statusEl.style.color = '#86efac';
    btnEl.textContent = 'Sign Out';
    loadHistory();
  } else {
    statusEl.textContent = 'Guest Mode';
    statusEl.style.color = '#dfc69f';
    btnEl.textContent = 'Sign In (Track A JWT)';
    document.getElementById('historyHeader').textContent = 'Saved History (0)';
    document.getElementById('historyList').innerHTML =
      '<p style="color:var(--muted);font-size:12.5px;">Click <strong>Sign In (Track A JWT)</strong> above to view your saved MongoDB chat sessions.</p>';
  }
}

async function toggleDemoLogin() {
  hideError();
  if (jwtToken) {
    jwtToken = '';
    currentUser = null;
    localStorage.removeItem('arpibot_jwt');
    localStorage.removeItem('arpibot_user');
    updateAuthUI();
    return;
  }
  try {
    const res = await fetch(API_BASE + '/api/auth/demo-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'arpita@arpiares.in', name: 'Arpita' })
    });
    const data = await res.json();
    if (data.success) {
      jwtToken = data.token;
      currentUser = data.user;
      localStorage.setItem('arpibot_jwt', jwtToken);
      localStorage.setItem('arpibot_user', JSON.stringify(currentUser));
      updateAuthUI();
    } else {
      showError(data.error || 'Login failed.');
    }
  } catch (err) {
    showError('Cannot connect to server at ' + API_BASE);
  }
}

function appendUserMessage(text) {
  const box = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'msg user';
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function appendLoadingBubble() {
  const box = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'msg bot';
  div.id = 'loadingBubble';
  div.innerHTML = '<div class="typing"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>';
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

async function streamBotResponse(payload) {
  const loader = document.getElementById('loadingBubble');
  if (loader) loader.remove();

  const box = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'msg bot';
  const textSpan = document.createElement('div');
  div.appendChild(textSpan);
  box.appendChild(div);

  const fullReply = (payload.result && payload.result.reply) ? payload.result.reply : 'Here is what I found.';
  for (let i = 0; i <= fullReply.length; i += 4) {
    textSpan.textContent = fullReply.slice(0, i);
    box.scrollTop = box.scrollHeight;
    await new Promise(r => setTimeout(r, 12));
  }
  textSpan.textContent = fullReply;

  const sources = Array.isArray(payload.retrievedSources) ? payload.retrievedSources : [];
  const products = sources.filter(s => s.type === 'product' && s.score > 0.35);
  if (products.length > 0 && payload.result && payload.result.intent === 'product_search') {
    const grid = document.createElement('div');
    grid.className = 'product-grid';
    products.forEach(p => {
      const card = document.createElement('div');
      card.className = 'product-pill';
      card.innerHTML = '<strong>' + p.title + '</strong><span class="price-tag">₹' + p.metadata.price_inr + '</span> · ' + p.metadata.stock + ' in stock';
      grid.appendChild(card);
    });
    div.appendChild(grid);
  }

  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  const cacheLabel = payload.cached ? ' · Cached (<5ms)' : '';
  meta.innerHTML = 'Intent: <strong>' + (payload.result ? payload.result.intent : 'ok') + '</strong> · ' + (payload.provider || 'AI') + cacheLabel;
  div.appendChild(meta);

  if (payload.result && Array.isArray(payload.result.suggested_chips) && payload.result.suggested_chips.length) {
    const chipsBox = document.getElementById('chips');
    chipsBox.innerHTML = '';
    payload.result.suggested_chips.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = c;
      btn.addEventListener('click', () => sendMessage(c));
      chipsBox.appendChild(btn);
    });
  }
  box.scrollTop = box.scrollHeight;
}

async function sendMessage(text) {
  hideError();
  const input = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  const message = (text || input.value).trim();
  if (!message) return;

  input.value = '';
  input.disabled = true;
  sendBtn.disabled = true;
  appendUserMessage(message);
  appendLoadingBubble();

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (jwtToken) headers['Authorization'] = 'Bearer ' + jwtToken;

    const res = await fetch(API_BASE + '/api/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to get AI response');
    }
    await streamBotResponse(data);
    if (jwtToken) await loadHistory();
  } catch (err) {
    const loader = document.getElementById('loadingBubble');
    if (loader) loader.remove();
    showError(err.message);
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
  }
}

async function loadHistory() {
  if (!jwtToken) return;
  try {
    const res = await fetch(API_BASE + '/api/history', {
      headers: { 'Authorization': 'Bearer ' + jwtToken }
    });
    const data = await res.json();
    const container = document.getElementById('historyList');
    const header = document.getElementById('historyHeader');
    if (!data.success || !Array.isArray(data.history) || data.history.length === 0) {
      header.textContent = 'Saved History (0)';
      container.innerHTML = '<p style="color:var(--muted);font-size:12.5px;">No saved messages yet. Send a question to save it!</p>';
      return;
    }
    header.textContent = 'Saved History (' + data.history.length + ')';
    container.innerHTML = '';
    data.history.forEach(item => {
      const div = document.createElement('div');
      div.className = 'history-item';
      const q = document.createElement('div');
      q.className = 'history-q';
      q.textContent = item.userMessage;
      const a = document.createElement('div');
      a.className = 'history-a';
      a.textContent = (item.aiResponse && item.aiResponse.reply) || '';
      div.appendChild(q);
      div.appendChild(a);
      div.addEventListener('click', () => sendMessage(item.userMessage));
      container.appendChild(div);
    });
  } catch (err) {
    showError('Could not load history.');
  }
}

async function uploadDocument() {
  hideError();
  const fileInput = document.getElementById('docFile');
  const out = document.getElementById('parseResult');
  const pickedFile = fileInput.files && fileInput.files.item(0);
  if (!pickedFile) {
    showError('Please choose a .txt or .pdf file first.');
    return;
  }
  const form = new FormData();
  form.append('file', pickedFile);
  try {
    const res = await fetch(API_BASE + '/api/parse-input', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Parse failed');
    out.style.color = '#166534';
    out.textContent = 'Parsed ' + data.fileName + ' (' + data.charCount + ' chars)';
  } catch (err) {
    out.style.color = '#991b1b';
    out.textContent = err.message;
  }
}

document.getElementById('authBtn').addEventListener('click', toggleDemoLogin);
document.getElementById('closeErrorBtn').addEventListener('click', hideError);
document.getElementById('refreshHistoryBtn').addEventListener('click', loadHistory);
document.getElementById('parseBtn').addEventListener('click', uploadDocument);
document.getElementById('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  sendMessage();
});
document.querySelectorAll('#chips .chip').forEach(btn => {
  btn.addEventListener('click', () => sendMessage(btn.getAttribute('data-q')));
});

updateAuthUI();
