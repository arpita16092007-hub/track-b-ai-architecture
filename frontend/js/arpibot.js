(function () {
  var STATES = {
    welcome:    { img: "images/arpibot/welcome.png",    pill: "Online • Ready to help",       label: "Welcome" },
    helping:    { img: "images/arpibot/helping.png",    pill: "Searching • Store catalog",    label: "Helping" },
    thinking:   { img: "images/arpibot/thinking.png",   pill: "Checking • Store details",     label: "Thinking" },
    explaining: { img: "images/arpibot/explaining.png", pill: "Guide • Store & care info",    label: "Explaining" },
    happy:      { img: "images/arpibot/happy.png",      pill: "Happy • Glad to assist",       label: "Happy" },
    excited:    { img: "images/arpibot/excited.png",    pill: "Found • Best picks for you",   label: "Excited" },
    winking:    { img: "images/arpibot/winking.png",    pill: "Pro Tip • Smart shopping",     label: "Pro Tip" },
    working:    { img: "images/arpibot/working.png",    pill: "Working • Orders & account",   label: "Working" },
    confused:   { img: "images/arpibot/confused.png",   pill: "Clarify • Tell me more",       label: "Clarify" },
    sorry:      { img: "images/arpibot/sorry.png",      pill: "Care • Easy returns & help",   label: "Sorry" },
    sad:        { img: "images/arpibot/sad.png",        pill: "Support • Here for you",       label: "Support" },
    bye:        { img: "images/arpibot/bye.png",        pill: "Goodbye • Come back soon!",    label: "Bye" }
  };

  var MOODS = ["welcome", "helping", "thinking", "explaining", "happy", "excited", "winking", "working", "confused", "sorry", "sad", "bye"];

  var HELP_TILES = [
    { label: "🛍️ Top Products",    q: "Show me your top products" },
    { label: "📂 All Categories",  q: "What categories do you have?" },
    { label: "💰 Under ₹1500",     q: "Show products under 1500" },
    { label: "📦 Track My Order",  q: "How do I track my order?" },
    { label: "🚚 Shipping & COD",  q: "Tell me about shipping, delivery, and COD payment" },
    { label: "🔄 Returns & Care",  q: "What is your return, refund, and warranty policy?" }
  ];

  var PROMPTS = [
    { label: "💳 Payment & COD",   q: "What payment methods and COD options do you accept?" },
    { label: "🎁 Gift Ideas",      q: "Suggest nice gift ideas" },
    { label: "❤️ My Wishlist",     q: "How do I view my saved wishlist items?" },
    { label: "👤 Account & Login", q: "How do I sign up, login, or check my profile?" },
    { label: "📝 Give Feedback",   q: "Where can I submit a product review or feedback?" },
    { label: "📞 Contact Support", q: "How can I contact customer support?" }
  ];

  var INLINE_CSS = [
    "#arpBotDock,#arpBotDock *,#arpUniversalDrawer,#arpUniversalDrawer *{box-sizing:border-box!important;letter-spacing:normal;}",
    "#arpBotDock{position:fixed!important;bottom:22px!important;right:22px!important;left:auto!important;top:auto!important;z-index:2147483646!important;display:flex!important;flex-direction:row!important;align-items:flex-end!important;gap:12px!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:none!important;box-shadow:none!important;user-select:none!important;touch-action:none!important;}",
    "#arpChatBubbleTip{position:relative!important;display:block!important;width:236px!important;background:linear-gradient(160deg,#fffdf9 0%,#f5e9d0 100%)!important;color:#142820!important;border:1.5px solid #cfa55b!important;border-radius:20px 20px 4px 20px!important;padding:12px 30px 12px 15px!important;box-shadow:0 14px 32px rgba(4,25,18,.24)!important;font:400 12.5px/1.45 'DM Sans',sans-serif!important;cursor:pointer!important;text-align:left!important;}",
    "#arpChatBubbleTip .arp-tip-eyebrow{display:flex!important;align-items:center!important;gap:6px!important;font:700 9.5px/1.2 'DM Sans',sans-serif!important;letter-spacing:.1em!important;text-transform:uppercase!important;color:#8f6520!important;margin:0 0 5px 0!important;}",
    "#arpChatBubbleTip strong{display:block!important;font:700 15.5px/1.25 'Playfair Display',Georgia,serif!important;color:#07261c!important;margin:0 0 3px 0!important;}",
    "#arpTipDismiss{position:absolute!important;top:7px!important;right:7px!important;width:20px!important;height:20px!important;min-width:20px!important;min-height:20px!important;border-radius:50%!important;border:none!important;background:rgba(7,38,28,.1)!important;color:#07261c!important;font:700 13px/1 sans-serif!important;padding:0!important;margin:0!important;cursor:pointer!important;display:grid!important;place-items:center!important;}",
    "#arpTipDismiss:hover{background:#07261c!important;color:#edd19a!important;}",
    "#arpUniversalOrb{position:relative!important;width:72px!important;height:72px!important;min-width:72px!important;min-height:72px!important;max-width:72px!important;max-height:72px!important;border-radius:50%!important;padding:0!important;margin:0!important;border:2.5px solid #e2be79!important;background:radial-gradient(circle at 30% 25%,#154c39,#062118)!important;box-shadow:0 14px 32px rgba(4,25,18,.45),0 0 0 4px rgba(226,190,121,.25)!important;cursor:grab!important;overflow:hidden!important;display:flex!important;align-items:center!important;justify-content:center!important;flex-shrink:0!important;}",
    "#arpUniversalOrb img{width:68px!important;height:68px!important;min-width:68px!important;min-height:68px!important;max-width:68px!important;max-height:68px!important;object-fit:cover!important;object-position:center top!important;display:block!important;pointer-events:none!important;border-radius:50%!important;margin:0!important;padding:0!important;}",
    "#arpStageImg{width:60px!important;height:60px!important;min-width:60px!important;min-height:60px!important;max-width:60px!important;max-height:60px!important;object-fit:cover!important;object-position:center top!important;display:block!important;pointer-events:none!important;border-radius:50%!important;margin:0!important;padding:0!important;}",
    "#arpUniversalDrawer{position:fixed!important;bottom:106px!important;right:22px!important;left:auto!important;top:auto!important;z-index:2147483647!important;width:416px!important;max-width:calc(100vw - 24px)!important;height:auto!important;border-radius:26px!important;background:#fbf7ef!important;border:2px solid #cfa55b!important;box-shadow:0 28px 68px rgba(4,25,18,.44)!important;overflow:hidden!important;display:none!important;flex-direction:column!important;margin:0!important;padding:0!important;text-align:left!important;}",
    "#arpUniversalDrawer.is-open{display:flex!important;}",
    ".arp-ab-head{position:relative!important;width:100%!important;background:radial-gradient(circle at 85% 15%,#195440 0%,#07261c 75%)!important;color:#fff8eb!important;padding:14px 16px!important;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;border-bottom:1.5px solid rgba(226,190,121,.45)!important;cursor:grab!important;user-select:none!important;touch-action:none!important;margin:0!important;}",
    ".arp-ab-stage{display:flex!important;flex-direction:row!important;align-items:center!important;gap:12px!important;flex:1!important;min-width:0!important;margin:0!important;padding:0!important;}",
    ".arp-ab-ring{width:64px!important;height:64px!important;min-width:64px!important;min-height:64px!important;max-width:64px!important;max-height:64px!important;border-radius:50%!important;border:2px solid #edd19a!important;background:#062118!important;box-shadow:0 0 20px rgba(237,209,154,.32)!important;overflow:hidden!important;flex-shrink:0!important;display:flex!important;align-items:center!important;justify-content:center!important;margin:0!important;padding:0!important;}",
    ".arp-ab-meta{display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:4px!important;min-width:0!important;flex:1!important;margin:0!important;padding:0!important;}",
    ".arp-ab-eyebrow{display:block!important;font:700 9.5px/1.2 'DM Sans',sans-serif!important;letter-spacing:.12em!important;text-transform:uppercase!important;color:#d8b373!important;margin:0!important;padding:0!important;}",
    ".arp-ab-title{display:block!important;font:700 19px/1.15 'Playfair Display',Georgia,serif!important;color:#fff8eb!important;margin:0!important;padding:0!important;}",
    ".arp-ab-pill{display:inline-flex!important;align-items:center!important;gap:6px!important;margin:2px 0 0 0!important;padding:3px 10px!important;border-radius:999px!important;background:rgba(6,33,24,.92)!important;border:1px solid rgba(226,190,121,.6)!important;font:600 10.5px/1.2 'DM Sans',sans-serif!important;color:#f4dca8!important;white-space:nowrap!important;}",
    ".arp-ab-pill::before{content:''!important;width:6px!important;height:6px!important;border-radius:50%!important;background:#4ade80!important;display:inline-block!important;flex-shrink:0!important;}",
    ".arp-ab-close{width:32px!important;height:32px!important;min-width:32px!important;min-height:32px!important;max-width:32px!important;max-height:32px!important;border-radius:50%!important;border:1px solid rgba(237,209,154,.45)!important;background:rgba(255,255,255,.1)!important;color:#edd19a!important;cursor:pointer!important;font:700 18px/1 sans-serif!important;padding:0!important;margin:0!important;display:grid!important;place-items:center!important;flex-shrink:0!important;}",
    ".arp-ab-close:hover{background:#edd19a!important;color:#07261c!important;}",
    ".arp-ab-bar{display:flex!important;flex-direction:row!important;align-items:center!important;gap:6px!important;width:100%!important;padding:8px 12px!important;background:#0a3024!important;border-bottom:1px solid rgba(216,179,115,.25)!important;overflow-x:auto!important;margin:0!important;}",
".arp-ab-btn{padding:4px 10px!important;border-radius:999px!important;border:1px solid rgba(237,209,154,.35)!important;background:rgba(255,255,255,.07)!important;color:#f7e7c4!important;font:600 10.5px/1.2 'DM Sans',sans-serif!important;cursor:pointer!important;white-space:nowrap!important;flex-shrink:0!important;margin:0!important;width:auto!important;height:auto!important;}",
".arp-ab-btn.active{background:#edd19a!important;color:#062118!important;border-color:#edd19a!important;}",
".arp-u-feed{width:100%!important;padding:14px!important;height:295px!important;max-height:295px!important;overflow-y:auto!important;display:flex!important;flex-direction:column!important;gap:11px!important;background:#faf5eb!important;font:400 13px/1.55 'DM Sans',sans-serif!important;color:#142820!important;margin:0!important;}",
".arp-welcome-card{background:linear-gradient(155deg,#fffdf8 0%,#f6ead2 100%)!important;border:1.5px solid #d8b373!important;border-radius:18px!important;padding:14px!important;color:#142820!important;margin:0!important;}",
".arp-wc-kicker{display:block!important;font:700 9.5px/1.2 'DM Sans',sans-serif!important;letter-spacing:.12em!important;text-transform:uppercase!important;color:#8f6520!important;margin:0 0 4px 0!important;}",
".arp-welcome-card h4{margin:0 0 6px 0!important;font:700 17.5px/1.25 'Playfair Display',Georgia,serif!important;color:#07261c!important;}",
".arp-welcome-card p{margin:0 0 11px 0!important;font:400 12.5px/1.5 'DM Sans',sans-serif!important;color:#263c33!important;}",
".arp-help-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;width:100%!important;margin:0!important;padding:0!important;}",
".arp-help-tile{display:flex!important;align-items:center!important;gap:6px!important;width:100%!important;padding:7px 9px!important;margin:0!important;border-radius:11px!important;border:1px solid rgba(200,157,92,.6)!important;background:#ffffff!important;color:#07261c!important;font:600 11px/1.25 'DM Sans',sans-serif!important;text-align:left!important;cursor:pointer!important;}",
".arp-help-tile:hover{background:#07261c!important;color:#f4dca8!important;}",
".arp-speech{background:#fffcf5!important;border:1px solid #dec089!important;border-left:3.5px solid #cfa55b!important;border-radius:16px 16px 16px 4px!important;padding:12px 14px!important;color:#142820!important;font:400 13px/1.55 'DM Sans',sans-serif!important;margin:0!important;}",
".arp-speech p{margin:0 0 6px 0!important;font:400 13px/1.5 'DM Sans',sans-serif!important;color:#142820!important;}",
".arp-speech ul{margin:4px 0 0 0!important;padding:0 0 0 16px!important;display:flex!important;flex-direction:column!important;gap:4px!important;}",
".arp-speech li{font:400 12.5px/1.45 'DM Sans',sans-serif!important;color:#1a3027!important;}",
".arp-speech a{color:#07261c!important;font-weight:700!important;text-decoration:underline!important;}",
".arp-speech-tag{display:block!important;font:700 9.5px/1.2 'DM Sans',sans-serif!important;letter-spacing:.11em!important;text-transform:uppercase!important;color:#8f6520!important;margin:0 0 5px 0!important;}",
".arp-user{align-self:flex-end!important;max-width:82%!important;background:#07261c!important;color:#fff8eb!important;border:1px solid rgba(216,179,115,.45)!important;border-radius:16px 16px 4px 16px!important;padding:9px 14px!important;font:400 13px/1.45 'DM Sans',sans-serif!important;margin:0!important;}",
".arp-product-hit{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;padding:8px 11px!important;margin-top:7px!important;border-radius:11px!important;background:#ffffff!important;border:1px solid rgba(200,157,92,.55)!important;text-decoration:none!important;color:#142820!important;font:400 12.5px/1.35 'DM Sans',sans-serif!important;}",
".arp-chips{display:flex!important;flex-direction:row!important;align-items:center!important;gap:6px!important;width:100%!important;padding:8px 12px 6px!important;background:#f8f1e3!important;border-top:1px solid rgba(207,165,91,.28)!important;overflow-x:auto!important;margin:0!important;}",
".arp-chips button{padding:5px 11px!important;border-radius:999px!important;border:1px solid rgba(200,157,92,.65)!important;background:#fffdf9!important;color:#07261c!important;font:600 11px/1.2 'DM Sans',sans-serif!important;cursor:pointer!important;white-space:nowrap!important;flex-shrink:0!important;margin:0!important;width:auto!important;height:auto!important;}",
".arp-chips button:hover{background:#07261c!important;color:#f3dca8!important;}",
".arp-form{display:flex!important;flex-direction:row!important;align-items:center!important;gap:8px!important;width:100%!important;padding:10px 12px 12px!important;background:#fffdf9!important;border-top:1px solid rgba(200,157,92,.35)!important;margin:0!important;}",
".arp-form input{flex:1!important;min-width:0!important;width:auto!important;border-radius:999px!important;border:1.5px solid rgba(7,38,28,.2)!important;background:#faf5eb!important;padding:9px 14px!important;font:400 13px/1.2 'DM Sans',sans-serif!important;color:#07261c!important;margin:0!important;}",
".arp-form button{border-radius:999px!important;padding:9px 16px!important;background:linear-gradient(135deg,#f0d59c 0%,#cfa55b 100%)!important;color:#07261c!important;border:1px solid #b5893f!important;font:700 12px/1.2 'DM Sans',sans-serif!important;cursor:pointer!important;flex-shrink:0!important;margin:0!important;width:auto!important;height:auto!important;}"
].join("\n");
function el(tag, attrs, children) {
var node = document.createElement(tag);
if (attrs) {
Object.keys(attrs).forEach(function (k) {
if (k === "className") node.className = attrs[k];
else if (k === "text") node.textContent = attrs[k];
else node.setAttribute(k, attrs[k]);
});
}
if (children) {
children.forEach(function (c) {
if (!c) return;
if (typeof c === "string") node.appendChild(document.createTextNode(c));
else node.appendChild(c);
});
}
return node;
}
var catalog = null;
async function getCatalog() {
if (Array.isArray(catalog)) return catalog;
try {
var r = await fetch("/api/products?limit=100");
if (!r.ok) return [];
var d = await r.json();
catalog = Array.isArray(d) ? d : (d.products || []);
return catalog;
} catch (e) {
return [];
}
}
function inr(v) {
return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(v || 0));
}
function buildProductCard(p) {
var href = p._id ? "index.html?product=" + encodeURIComponent(p._id) + "#catalog" : "index.html#catalog";
var stockTxt = typeof p.stock === "number" ? (p.stock > 0 ? "In stock (" + p.stock + ")" : "Out of stock") : "Available";
var left = el("span", null, [
el("strong", { text: String(p.name || "Product") }),
" — " + String(p.category || "ARPIARES") + " (" + stockTxt + ")"
]);
var right = el("strong", { text: inr(p.price) });
return el("a", { className: "arp-product-hit", href: href }, [left, right]);
}
function injectStyles() {
var existing = document.getElementById("arpibot-inline-css");
if (existing) existing.remove();
var style = document.createElement("style");
style.id = "arpibot-inline-css";
style.textContent = INLINE_CSS;
document.head.appendChild(style);
}
function makeMovable(dock, drawer, onTapDock) {
var dragged = false;
var activeEl = null;
var activeHandle = null;
var activePointerId = null;
var captured = false;
var startX = 0;
var startY = 0;
var origLeft = 0;
var origTop = 0;
function clampPosition(elNode, left, top) {
var w = elNode.offsetWidth > 20 ? elNode.offsetWidth : (elNode.id === "arpUniversalDrawer" ? 416 : 320);
var maxLeft = Math.max(8, window.innerWidth - w - 16);
var h = elNode.offsetHeight > 20 ? elNode.offsetHeight : (elNode.id === "arpUniversalDrawer" ? 520 : 80);
var maxTop = Math.max(8, window.innerHeight - h - 16);
return {
left: Math.min(Math.max(8, left), maxLeft),
top: Math.min(Math.max(8, top), maxTop)
};
}
function restoreSaved(elNode, key) {
try {
var raw = localStorage.getItem(key);
if (!raw) return;
var pos = JSON.parse(raw);
if (typeof pos.left === "number" && typeof pos.top === "number") {
var c = clampPosition(elNode, pos.left, pos.top);
elNode.style.setProperty("right", "auto", "important");
elNode.style.setProperty("bottom", "auto", "important");
elNode.style.setProperty("left", c.left + "px", "important");
elNode.style.setProperty("top", c.top + "px", "important");
}
} catch (e) {}
}
function attachDrag(handle, target, storageKey, isDock) {
if (!handle || !target) return;
handle.addEventListener("pointerdown", function (e) {
if (e.button !== undefined && e.button !== 0) return;
if (e.target && e.target.closest("button.arp-ab-close, button#arpTipDismiss")) return;
activeEl = target;
activeHandle = handle;
activePointerId = e.pointerId;
dragged = false;
captured = false;
var rect = target.getBoundingClientRect();
startX = e.clientX;
startY = e.clientY;
origLeft = rect.left;
origTop = rect.top;
target.dataset.storageKey = storageKey;
});
handle.addEventListener("pointermove", function (e) {
if (!activeEl || activeEl !== target) return;
var dx = e.clientX - startX;
var dy = e.clientY - startY;
if (!dragged && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
dragged = true;
target.style.setProperty("right", "auto", "important");
target.style.setProperty("bottom", "auto", "important");
target.style.setProperty("left", origLeft + "px", "important");
target.style.setProperty("top", origTop + "px", "important");
if (!captured && activeHandle && activeHandle.setPointerCapture) {
try {
activeHandle.setPointerCapture(activePointerId);
captured = true;
} catch (err) {}
}
}
if (!dragged) return;
var c = clampPosition(target, origLeft + dx, origTop + dy);
target.style.setProperty("left", c.left + "px", "important");
target.style.setProperty("top", c.top + "px", "important");
});
function finishPointer() {
if (activeEl !== target) return;
var wasDrag = dragged;
if (captured && activeHandle && activeHandle.releasePointerCapture) {
try { activeHandle.releasePointerCapture(activePointerId); } catch (err) {}
}
if (wasDrag && target.dataset.storageKey) {
try {
localStorage.setItem(target.dataset.storageKey, JSON.stringify({
left: parseFloat(target.style.left),
top: parseFloat(target.style.top)
}));
} catch (err) {}
} else if (!wasDrag && isDock && typeof onTapDock === "function") {
onTapDock();
}
activeEl = null;
activeHandle = null;
captured = false;
setTimeout(function () { dragged = false; }, 40);
}
handle.addEventListener("pointerup", finishPointer);
handle.addEventListener("pointercancel", finishPointer);
}
restoreSaved(dock, "arpibot_dock_pos_v3");
restoreSaved(drawer, "arpibot_drawer_pos_v3");
attachDrag(dock, dock, "arpibot_dock_pos_v3", true);
var head = drawer.querySelector(".arp-ab-head");
attachDrag(head, drawer, "arpibot_drawer_pos_v3", false);
}
function makeBulletList(items) {
return el("ul", null, items.map(function (it) {
var parts = [el("strong", { text: it.title + ": " })];
if (it.text) parts.push(it.text);
if (it.linkText && it.linkHref) {
parts.push(el("a", { href: it.linkHref, text: it.linkText }));
if (it.after) parts.push(it.after);
}
return el("li", null, parts);
}));
}
function init() {
if (document.getElementById("arpBotDock")) return;
injectStyles();
var tipDismiss = el("button", { id: "arpTipDismiss", type: "button", "aria-label": "Dismiss tip", text: "×" });
var tipEyebrow = el("span", { className: "arp-tip-eyebrow" }, ["✦ ARPIARES Assistant"]);
var tipTitle = el("strong", { text: "Hi! Need any help?" });
var tipSub = el("span", { text: "Ask about products, prices, delivery, COD, orders & returns." });
var tip = el("div", { id: "arpChatBubbleTip" }, [tipDismiss, tipEyebrow, tipTitle, tipSub]);
var orbImg = el("img", { src: "images/arpibot/welcome.png", alt: "ArpiBot" });
var orb = el("button", { id: "arpUniversalOrb", type: "button", "aria-label": "Open ArpiBot Assistant" }, [orbImg]);
var dock = el("div", { id: "arpBotDock" }, [tip, orb]);
var img = el("img", { id: "arpStageImg", src: "images/arpibot/welcome.png", alt: "ArpiBot Mood" });
var ring = el("div", { className: "arp-ab-ring" }, [img]);
var eyebrow = el("span", { className: "arp-ab-eyebrow", text: "✦ ARPIARES Store Assistant" });
var title = el("span", { className: "arp-ab-title", text: "ArpiBot" });
var pill = el("span", { id: "arpStagePill", className: "arp-ab-pill", text: "Online • Ready to help" });
var meta = el("div", { className: "arp-ab-meta" }, [eyebrow, title, pill]);
var stage = el("div", { className: "arp-ab-stage" }, [ring, meta]);
var closeBtn = el("button", { id: "arpDrawerClose", className: "arp-ab-close", type: "button", "aria-label": "Close ArpiBot", text: "×" });
var head = el("div", { className: "arp-ab-head" }, [stage, closeBtn]);
var bar = el("div", { id: "arpMoodBar", className: "arp-ab-bar" }, MOODS.map(function (k) {
return el("button", {
type: "button",
className: k === "welcome" ? "arp-ab-btn active" : "arp-ab-btn",
"data-mood": k,
text: STATES[k].label
});
}));
var tilesGrid = el("div", { className: "arp-help-grid" }, HELP_TILES.map(function (t) {
return el("button", { type: "button", className: "arp-help-tile", "data-q": t.q, text: t.label });
}));
var welcomeCard = el("div", { className: "arp-welcome-card" }, [
el("span", { className: "arp-wc-kicker", text: "✦ Welcome to ARPIARES" }),
el("h4", { text: "Hi! I am ArpiBot — how can I help you?" }),
el("p", { text: "Ask me anything from finding products or budget deals to delivery, COD payments, returns, or live order tracking:" }),
tilesGrid
]);
var feed = el("div", { id: "arpFeed", className: "arp-u-feed" }, [welcomeCard]);
var chips = el("div", { className: "arp-chips" }, PROMPTS.map(function (p) {
return el("button", { type: "button", "data-q": p.q, text: p.label });
}));
var input = el("input", {
id: "arpInput",
type: "text",
placeholder: "Ask ArpiBot about products, prices, delivery, orders...",
autocomplete: "off"
});
var sendBtn = el("button", { type: "submit", text: "Send" });
var form = el("form", { id: "arpForm", className: "arp-form" }, [input, sendBtn]);
var drawer = el("div", {
id: "arpUniversalDrawer",
role: "dialog",
"aria-label": "ArpiBot Store Assistant"
}, [head, bar, feed, chips, form]);
document.body.appendChild(dock);
document.body.appendChild(drawer);
function syncWelcomeVisibility() {
  var splash = document.getElementById("arp-welcome-splash");
  var splashActive = splash && !splash.classList.contains("fade-out");
  dock.style.setProperty("display", splashActive ? "none" : "flex", "important");
  if (splashActive) { drawer.classList.remove("is-open"); }
}
syncWelcomeVisibility();
new MutationObserver(syncWelcomeVisibility).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });

function setMood(k) {
var s = STATES[k] || STATES.welcome;
img.src = s.img;
orbImg.src = s.img;
pill.textContent = s.pill;
bar.querySelectorAll(".arp-ab-btn").forEach(function (b) {
b.classList.toggle("active", b.dataset.mood === k);
});
}
function toggle(open) {
var show = typeof open === "boolean" ? open : !drawer.classList.contains("is-open");
drawer.classList.toggle("is-open", show);
if (show) {
tip.style.setProperty("display", "none", "important");
setMood("welcome");
setTimeout(function () { input.focus(); }, 60);
}
}
makeMovable(dock, drawer, function () { toggle(); });
tipDismiss.addEventListener("click", function (e) {
e.stopPropagation();
tip.style.setProperty("display", "none", "important");
});
orb.addEventListener("keydown", function (e) {
if (e.key === "Enter" || e.key === " ") {
e.preventDefault();
toggle();
}
});
closeBtn.addEventListener("click", function () {
setMood("bye");
setTimeout(function () { drawer.classList.remove("is-open"); }, 350);
});
bar.querySelectorAll(".arp-ab-btn").forEach(function (b) {
b.addEventListener("click", function () { setMood(b.dataset.mood); });
});
function say(tag, bodyNodes) {
var d = el("div", { className: "arp-speech" }, [
el("span", { className: "arp-speech-tag", text: tag })
].concat(bodyNodes));
feed.appendChild(d);
feed.scrollTop = feed.scrollHeight;
}
// Pre-warm AI backend silently on page load so there is zero cold-start delay
(function prewarmArpiBot() {
  var host = "https://" + ["track-b-ai-architecture", "onrender", "com"].join(".");
  var url = (window.location.port === "5055" || window.location.hostname.includes("arpibot"))
    ? (window.location.origin + "/api/health")
    : (host + "/api/health");
  try { fetch(url, { mode: "cors" }).catch(function () {}); } catch (e) {}
})();

async function ask(raw) {
var q = String(raw || "").trim();
if (!q) return;
feed.appendChild(el("div", { className: "arp-user", text: q }));
feed.scrollTop = feed.scrollHeight;
setMood("thinking");

var typingEl = el("div", { className: "arp-speech" }, [
  el("span", { className: "arp-speech-tag", text: "ArpiBot • AI Concierge" }),
  el("p", { text: "Checking ARPIARES catalog, policies & live order data..." })
]);
feed.appendChild(typingEl);
feed.scrollTop = feed.scrollHeight;

var INTENT_MOOD = {
  greeting: "welcome",
  welcome: "welcome",
  product_search: "excited",
  recommendation: "excited",
  catalog: "helping",
  store_policy: "explaining",
  policy: "explaining",
  order_tracking: "working",
  order: "working",
  general_question: "winking",
  general_knowledge: "winking",
  general: "helping",
  feedback: "happy",
  review: "happy",
  support: "sad",
  complaint: "sad",
  escalation: "sad",
  out_of_scope: "confused",
  clarify: "confused",
  blocked: "sorry",
  error: "sorry"
};

var TRACK_B_HOST = "https://" + ["track-b-ai-architecture", "onrender", "com"].join(".");
var endpoints = [];
if (window.location.port === "5055" || window.location.hostname.includes("arpibot")) {
  endpoints.push(window.location.origin + "/api/chat");
} else {
  endpoints.push("http://localhost:5055/api/chat");
  endpoints.push(TRACK_B_HOST + "/api/chat");
}

var token = localStorage.getItem("token") || localStorage.getItem("arpibot_jwt") || "";
var headers = { "Content-Type": "application/json" };
if (token) headers["Authorization"] = "Bearer " + token;

for (var i = 0; i < endpoints.length; i++) {
  try {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 20000);
    var resp = await fetch(endpoints[i], {
      method: "POST",
      headers: headers,
      body: JSON.stringify({ message: q }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    var data = await resp.json();

    if (resp.status === 400 && data && data.blocked) {
      typingEl.remove();
      setMood("sorry");
      say("ArpiBot • Guardrail Protected", [
        el("p", { text: data.error || "Sorry, I can only assist with ARPIARES shopping, store policies, and order tracking." })
      ]);
      return;
    }

    if (resp.status === 429) {
      typingEl.remove();
      setMood("sorry");
      say("ArpiBot • Rate Limit", [
        el("p", { text: data.error || "Too many requests right now. Please wait a moment and try again." })
      ]);
      return;
    }

    if (resp.ok && data && data.success && data.result) {
      typingEl.remove();
      var intent = data.result.intent || "store_policy";
      var rawMood = String(data.result.mood || "").toLowerCase().trim();
      var mood = STATES[rawMood] ? rawMood : (INTENT_MOOD[intent] || "happy");
      var replyNodes = [el("p", { text: data.result.reply })];

      var sources = Array.isArray(data.retrievedSources) ? data.retrievedSources : [];
      var productHits = sources.filter(function (s) { return s.type === "product" && s.score > 0.35; });
      if (productHits.length && intent === "product_search") {
        productHits.slice(0, 3).forEach(function (src) {
          var meta = src.metadata || {};
          replyNodes.push(buildProductCard({
            _id: meta._id || src.id || "",
            name: src.title,
            category: meta.category || "ARPIARES",
            price: meta.price_inr || 0,
            stock: typeof meta.stock === "number" ? meta.stock : 5
          }));
        });
      }

      if (intent === "order_tracking") {
        replyNodes.push(el("p", null, [
          "View full timeline on ",
          el("a", { href: "profile.html", text: "My Orders & Tracking" }),
          "."
        ]));
      }

      if (Array.isArray(data.result.suggested_chips) && data.result.suggested_chips.length) {
        chips.innerHTML = "";
        data.result.suggested_chips.forEach(function (chipText) {
          var b = el("button", { type: "button", "data-q": chipText, text: chipText });
          b.addEventListener("click", function () { ask(chipText); });
          chips.appendChild(b);
        });
      }

      setMood(mood);
      var badge = data.cached ? "ArpiBot AI • Cached (<5ms)" : "ArpiBot AI • RAG Grounded";
      say(badge, replyNodes);
      return;
    }
  } catch (err) {
    // Try next endpoint
  }
}

// Seamless local store catalog fallback if remote AI service is unreachable
typingEl.remove();
var l = q.toLowerCase();
var items = await getCatalog();
var budgetMatch = l.match(/(?:under|below|less than|within|budget)\s*(?:rs.?|inr|₹)?\s*(\d+)/);
if (budgetMatch) {
  var maxP = Number(budgetMatch[1]);
  var matches = items.filter(function (p) { return Number(p.price || 0) <= maxP; });
  setMood(matches.length ? "excited" : "sorry");
  say("ArpiBot • Store Catalog", matches.length
    ? [el("p", { text: "Found " + matches.length + " item(s) under " + inr(maxP) + ":" })].concat(matches.slice(0, 3).map(buildProductCard))
    : [el("p", { text: "No items currently listed under " + inr(maxP) + ". Browse all collections on Home!" })]);
  return;
}
if (/return|refund|exchange|warrant/.test(l)) {
  setMood("sorry");
  say("ArpiBot • Store Policy", [el("p", { text: "ARPIARES offers 7-day easy returns & refunds on unused items in original packaging, plus a 1-year warranty against manufacturing defects." })]);
  return;
}
if (/ship|deliver|cod|payment|upi/.test(l)) {
  setMood("explaining");
  say("ArpiBot • Delivery & Payments", [el("p", { text: "Enjoy complimentary delivery above ₹999 (₹79 below ₹999). We accept UPI, Cards, Net Banking, and Cash on Delivery (COD) across India." })]);
  return;
}
if (/track|order/.test(l)) {
  setMood("working");
say("ArpiBot • Order Tracking", [el("p", null, ["Track your order across Pending → Confirmed → Shipped → Delivered on ", el("a", { href: "profile.html", text: "My Orders & Tracking" }), "."])]);
return;
}
setMood("excited");
say("ArpiBot • Featured Picks", items.length
? [el("p", { text: "Here are our top ARPIARES picks for you:" })].concat(items.slice(0, 3).map(buildProductCard))
: [el("p", { text: "Ask me about gifts under ₹1500, free shipping above ₹999, COD, 7-day returns, or order tracking!" })]);
}
form.addEventListener("submit", function (e) {
e.preventDefault();
var v = input.value;
input.value = "";
ask(v);
});
drawer.querySelectorAll("[data-q]").forEach(function (c) {
c.addEventListener("click", function () { ask(c.dataset.q); });
});
}
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", init);
} else {
init();
}
})();
