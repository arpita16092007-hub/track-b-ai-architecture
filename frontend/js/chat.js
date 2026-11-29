(function () {
  const SESSION_KEY = "arpiares_chat_session";
  const LOCAL_HISTORY_KEY = "arpiares_chat_history";
  const ARPIBOT_URL = "https://onrender.com";

  function getSessionId() {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = "chat_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  }

  function resetSessionId() {
    const id = "chat_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
    localStorage.setItem(SESSION_KEY, id);
    localStorage.removeItem(LOCAL_HISTORY_KEY);
    return id;
  }

  function getLocalHistory() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_HISTORY_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveLocalHistory(messages) {
    try {
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(messages.slice(-30)));
    } catch {}
  }

  function escapeChatHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatBotText(value) {
    return escapeChatHTML(value)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br>");
  }

  function ensureWidgetDOM() {
    let toggleBtn = document.getElementById("chat-widget-toggle");
    if (!toggleBtn) {
      toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.id = "chat-widget-toggle";
      toggleBtn.className = "concierge-dock";
      toggleBtn.innerHTML =
        '<span class="concierge-emblem">✨</span>' +
        '<span class="concierge-text"><b>ARPIARES Care AI</b><small>Powered by ArpiBot · Ask anything</small></span>';
      document.body.appendChild(toggleBtn);
    }

    let drawer = document.getElementById("chat-widget-drawer");
    if (!drawer || !document.getElementById("chat-review-panel")) {
      if (drawer) drawer.remove();
      drawer = document.createElement("aside");
      drawer.id = "chat-widget-drawer";
      drawer.className = "chat-drawer";
      drawer.setAttribute("aria-hidden", "true");
      drawer.innerHTML =
        '<div class="chat-drawer-header">' +
          '<div><strong>ARPIARES Care · AI</strong><small>Generative RAG concierge, orders &amp; reviews</small></div>' +
          '<div style="display:flex;gap:6px;align-items:center;">' +
            '<button type="button" class="chat-header-btn" id="chat-open-review" title="Leave a product or website review">★ Review</button>' +
            '<button type="button" class="chat-header-btn" id="chat-widget-new">New</button>' +
            '<button type="button" class="chat-header-btn" id="chat-widget-close">×</button>' +
          '</div>' +
        '</div>' +
        '<div class="chat-review-panel hidden" id="chat-review-panel">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><b style="font-size:12px;color:var(--green);">Share Product or Website Review ✨</b><button type="button" class="text-button small" id="chat-close-review">Close</button></div>' +
          '<div style="display:flex;gap:6px;margin-bottom:6px;">' +
            '<select id="care-fb-category" style="flex:1;padding:6px 8px;border:1px solid var(--line);border-radius:8px;font-size:11.5px;background:#fff;"><option value="Product">Product Review</option><option value="Website">Website Experience</option><option value="Delivery">Delivery Service</option><option value="Support">Customer Support</option></select>' +
            '<select id="care-fb-rating" style="width:92px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;font-size:11.5px;background:#fff;"><option value="5">★★★★★ (5)</option><option value="4">★★★★☆ (4)</option><option value="3">★★★☆☆ (3)</option><option value="2">★★☆☆☆ (2)</option><option value="1">★☆☆☆☆ (1)</option></select>' +
          '</div>' +
          '<textarea id="care-fb-comment" rows="2" placeholder="Tell us what you loved or how we can improve…" style="width:100%;padding:7px 9px;border:1px solid var(--line);border-radius:8px;font-size:12px;background:#fff;margin-bottom:6px;"></textarea>' +
          '<button type="button" class="add-button" id="care-fb-submit" style="width:100%;padding:7px;">Submit Review →</button>' +
          '<p id="care-fb-status" style="font-size:11px;margin:4px 0 0;color:var(--green);"></p>' +
        '</div>' +
        '<div class="chat-drawer-body" id="chat-widget-messages"></div>' +
        '<form class="chat-drawer-form" id="chat-widget-form"><input type="text" id="chat-widget-input" placeholder="Ask ArpiBot about gifts, policies, or anything…" required autocomplete="off"><button type="submit" id="chat-widget-send">Send</button></form>';
      document.body.appendChild(drawer);
    }
  }

  function renderProductCards(products) {
    if (!Array.isArray(products) || !products.length) return "";
    return (
      '<div class="chat-products" style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">' +
      products.slice(0, 3).map(p => {
        const name = escapeChatHTML(p.name || p.title || "ARPIARES Item");
        const price = p.price != null ? "₹" + escapeChatHTML(p.price) : "";
        const category = p.category ? " · " + escapeChatHTML(p.category) : "";
        return (
          '<div style="padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:#fafaf8;font-size:12px;">' +
            '<div style="font-weight:600;color:#1f2937;">' + name + '</div>' +
            '<div style="color:var(--green);font-weight:600;margin-top:2px;">' + price + '<span style="color:#6b7280;font-weight:400;">' + category + '</span></div>' +
          '</div>'
        );
      }).join("") +
      '</div>'
    );
  }

  function renderMessages(messages) {
    const body = document.getElementById("chat-widget-messages");
    if (!body) return;

    const welcomeCard =
      '<div class="chat-msg bot">' +
        '<p>✨ Welcome to <b>ARPIARES Care AI</b>! Powered by <b>ArpiBot</b>—ask me for gift ideas under your INR budget, delivery &amp; 7-day return policies, or any general question.</p>' +
        '<div class="quick-chips">' +
          '<button type="button" class="quick-chip" data-quick-ask="Suggest a luxury birthday gift under ₹1500">Gifts under ₹1500</button>' +
          '<button type="button" class="quick-chip" data-quick-ask="What are your shipping and delivery times?">Delivery Time</button>' +
          '<button type="button" class="quick-chip" data-quick-ask="What is your 7-day return and refund policy?">Returns &amp; Refunds</button>' +
          '<button type="button" class="quick-chip" data-quick-ask="Which payment modes and COD options do you accept?">Payments &amp; COD</button>' +
          '<button type="button" class="quick-chip" id="chip-open-review">★ Leave a Review</button>' +
        '</div>' +
      '</div>';

    if (!messages || !messages.length) {
      body.innerHTML = welcomeCard;
      return;
    }

    body.innerHTML = welcomeCard + messages.map((m, idx) => {
      const roleClass = m.role === "user" ? "user" : (m.role === "admin" ? "admin" : "bot");
      let badge = "";
      let feedbackBar = "";
      let closingNote = "";
      let productCards = "";

      if (m.role === "assistant") {
        const intentLabel = m.intent ? escapeChatHTML(m.intent.replace(/_/g, " ")) : "ArpiBot AI";
        badge = '<span class="chat-badge grounded">✨ ' + intentLabel + (m.cached ? " · Instant" : "") + '</span>';
        productCards = renderProductCards(m.products);

        const upActive = m.feedback === "up" ? "active" : "";
        const downActive = m.feedback === "down" ? "active" : "";
        feedbackBar =
          '<div class="chat-feedback-bar">' +
            '<span>Helpful?</span>' +
            '<button type="button" class="fb-btn ' + upActive + '" data-chat-fb="up" data-msg-idx="' + idx + '">👍</button>' +
            '<button type="button" class="fb-btn ' + downActive + '" data-chat-fb="down" data-msg-idx="' + idx + '">👎</button>' +
          '</div>';
        closingNote = '<small class="chat-closing">Powered by ArpiBot RAG · <a href="feedback.html" class="chat-feedback-page-link">Share detailed review →</a></small>';
      } else if (m.role === "admin") {
        badge = '<span class="chat-badge human">Human Agent Reply</span>';
        closingNote = '<small class="chat-closing">🌿 Warm regards, ARPIARES Care Team ✨</small>';
      }

      return (
        '<div class="chat-msg ' + roleClass + '">' +
          badge +
          '<p>' + (m.role === "user" ? escapeChatHTML(m.text) : formatBotText(m.text)) + '</p>' +
          productCards +
          closingNote +
          feedbackBar +
        '</div>'
      );
    }).join("");

    body.scrollTop = body.scrollHeight;
  }

  async function callArpiBotAPI(payload) {
    const token = localStorage.getItem("token") || localStorage.getItem("arpibot_jwt") || "";
    const endpoint = typeof window !== "undefined" && (window.location.port === "5055" || window.location.hostname === "localhost")
      ? "http://localhost:5055/api/chat"
      : ARPIBOT_URL;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {})
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || data.message || "ArpiBot could not respond right now.");
    }
    return data;
  }

  async function loadChatHistory() {
    renderMessages(getLocalHistory());
  }

  async function sendChatMessage(text) {
    const input = document.getElementById("chat-widget-input");
    const sendBtn = document.getElementById("chat-widget-send");
const body = document.getElementById("chat-widget-messages");
const user = typeof getUser === "function" ? getUser() : null;
if (input) input.value = "";
if (sendBtn) sendBtn.disabled = true;
const history = getLocalHistory();
history.push({ role: "user", text });
saveLocalHistory(history);
renderMessages(history);
body.insertAdjacentHTML(
"beforeend",
'✨ ArpiBot is thinking & searching catalog…'
);
body.scrollTop = body.scrollHeight;
try {
const data = await callArpiBotAPI({
sessionId: getSessionId(),
message: text,
customerName: user?.name || "Guest Shopper",
customerEmail: user?.email || ""
});
const resultObj = data.result || data;
const replyText = resultObj.reply || data.reply || data.answer || data.message || "I am here to help!";
const sources = Array.isArray(data.retrievedSources) ? data.retrievedSources : [];
const productHits = sources
.filter(s => s.type === "product" && s.score > 0.35)
.map(s => ({
name: s.title,
price: s.metadata?.price_inr,
category: s.metadata?.category
}));
history.push({
role: "assistant",
text: replyText,
intent: resultObj.intent || data.intent || "ai_concierge",
products: productHits.length ? productHits : (data.products || []),
cached: Boolean(data.cached)
});
saveLocalHistory(history);
renderMessages(history);
} catch (err) {
document.getElementById("chat-typing")?.remove();
history.push({
role: "assistant",
text: err.message || "Sorry, ARPIARES Care AI hit a temporary connection snag. Please try again.",
intent: "notice"
});
saveLocalHistory(history);
renderMessages(history);
} finally {
if (sendBtn) sendBtn.disabled = false;
input?.focus();
}
}
function initCareWidget() {
ensureWidgetDOM();
const toggleBtn = document.getElementById("chat-widget-toggle");
const headerBtn = document.getElementById("header-support-btn");
const drawer = document.getElementById("chat-widget-drawer");
const closeBtn = document.getElementById("chat-widget-close");
const newChatBtn = document.getElementById("chat-widget-new");
const form = document.getElementById("chat-widget-form");
const input = document.getElementById("chat-widget-input");
async function openDrawer() {
drawer.classList.add("open");
drawer.setAttribute("aria-hidden", "false");
await loadChatHistory();
input?.focus();
}
toggleBtn?.addEventListener("click", async () => {
if (drawer.classList.contains("open")) {
drawer.classList.remove("open");
drawer.setAttribute("aria-hidden", "true");
} else {
await openDrawer();
}
});
headerBtn?.addEventListener("click", openDrawer);
closeBtn?.addEventListener("click", () => {
drawer.classList.remove("open");
drawer.setAttribute("aria-hidden", "true");
});
newChatBtn?.addEventListener("click", () => {
resetSessionId();
renderMessages([]);
input?.focus();
});
form?.addEventListener("submit", async e => {
e.preventDefault();
const text = input.value.trim();
if (text) await sendChatMessage(text);
});
document.addEventListener("click", async e => {
const chip = e.target.closest("[data-quick-ask]");
if (chip) await sendChatMessage(chip.dataset.quickAsk);
if (e.target.closest("#chat-open-review") || e.target.closest("#chip-open-review")) {
document.getElementById("chat-review-panel")?.classList.remove("hidden");
}
if (e.target.closest("#chat-close-review")) {
document.getElementById("chat-review-panel")?.classList.add("hidden");
}
if (e.target.closest("#care-fb-submit")) {
const comment = document.getElementById("care-fb-comment")?.value.trim();
const category = document.getElementById("care-fb-category")?.value || "Website";
const rating = Number(document.getElementById("care-fb-rating")?.value || 5);
const statusEl = document.getElementById("care-fb-status");
const user = typeof getUser === "function" ? getUser() : null;
if (!comment) {
if (statusEl) statusEl.textContent = "Please write a quick comment first.";
return;
}
try {
const res = await apiRequest("/api/support/feedback", {
method: "POST",
body: JSON.stringify({
sessionId: getSessionId(),
customerName: user?.name || "Guest Shopper",
customerEmail: user?.email || "",
category,
rating,
comment
})
});
if (statusEl) statusEl.textContent = res.message;
document.getElementById("care-fb-comment").value = "";
setTimeout(() => document.getElementById("chat-review-panel")?.classList.add("hidden"), 1400);
} catch (err) {
if (statusEl) statusEl.textContent = err.message;
}
}
const fbBtn = e.target.closest("[data-chat-fb]");
if (fbBtn) {
const idx = Number(fbBtn.dataset.msgIdx);
const feedback = fbBtn.dataset.chatFb;
const history = getLocalHistory();
if (history[idx]) {
history[idx].feedback = feedback;
saveLocalHistory(history);
renderMessages(history);
}
try {
await apiRequest("/api/support/chat/feedback", {
method: "POST",
body: JSON.stringify({
sessionId: getSessionId(),
messageIndex: idx,
feedback
})
});
} catch {}
}
});
}
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", initCareWidget);
} else {
initCareWidget();
}
})();
