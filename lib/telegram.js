const crypto = require("crypto");
const { tier, fmt, age } = require("./score");

const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN;

async function tg(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) console.error("Telegram", method, data.description || res.status);
  return data;
}

// ---------- access control ----------
const allowedChats = () =>
  (process.env.ALLOWED_CHAT_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);

const memberCache = new Map();
async function isGroupMember(userId) {
  const chats = allowedChats();
  if (!chats.length) return true; // setup mode: open until ALLOWED_CHAT_IDS is set
  const hit = memberCache.get(userId);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.ok;
  let ok = false;
  for (const chat_id of chats) {
    const r = await tg("getChatMember", { chat_id, user_id: userId });
    if (r.ok && ["creator", "administrator", "member", "restricted"].includes(r.result.status)) { ok = true; break; }
  }
  memberCache.set(userId, { ok, at: Date.now() });
  return ok;
}

async function canUse(msg) {
  if (msg.chat.type === "private") return isGroupMember(msg.from.id);
  const chats = allowedChats();
  return !chats.length || chats.includes(String(msg.chat.id));
}

// Validates Mini App initData (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
function verifyInitData(initData, maxAgeSec = 24 * 3600) {
  if (!initData || !TOKEN()) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheck = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(TOKEN()).digest();
  const calc = crypto.createHmac("sha256", secret).update(dataCheck).digest("hex");
  if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
  if (Date.now() / 1000 - Number(params.get("auth_date") || 0) > maxAgeSec) return null;
  try { return JSON.parse(params.get("user") || "null"); } catch { return null; }
}

// ---------- formatting ----------
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

function postLink(p) {
  return p.url || "https://x.com/search?q=" + encodeURIComponent(p.text.split("\n")[0].slice(0, 80)) + "&f=top";
}

function card(p, i) {
  const text = p.text.replace(/\s+/g, " ").trim();
  const short = text.length > 200 ? text.slice(0, 197) + "…" : text;
  const outlier = p.ratio >= 1 ? ` · ⚡ ${p.ratio >= 10 ? Math.round(p.ratio) : p.ratio.toFixed(1)}× followers` : "";
  const m = p.metrics;
  return [
    `<b>${i + 1}. ${p.score} · ${tier(p.score)}</b> — @${esc(p.author.handle)} (${fmt(p.author.followers)}) · ${age(p.hoursAgo)}`,
    `${esc(short)}`,
    `❤️ ${fmt(m.likes)}  🔁 ${fmt(m.reposts)}  💬 ${fmt(m.replies)}${outlier}`,
    `<a href="${esc(postLink(p))}">${p.url ? "Open on X" : "Search on X"}</a>`,
  ].join("\n");
}

function postsMessage(title, { mode, posts, total }) {
  if (!posts.length) return `<b>${esc(title)}</b>\n\nNothing matched. Try a wider window, like <code>7d</code>.`;
  const demo = mode === "demo" ? "\n<i>Demo data: sample posts with simulated numbers.</i>" : "";
  return `<b>${esc(title)}</b> · top ${posts.length} of ${total}${demo}\n\n` + posts.map(card).join("\n\n");
}

function appUrl(host) {
  return process.env.MINI_APP_URL || `https://${host}/`;
}

// web_app buttons only work in private chats; groups get a t.me deep link to the Main Mini App.
function openAppButton(chatType, host) {
  if (chatType === "private") return { text: "📱 Open Nexxt", web_app: { url: appUrl(host) } };
  const bot = process.env.BOT_USERNAME;
  return bot ? { text: "📱 Open Nexxt", url: `https://t.me/${bot}?startapp=nexxt` } : null;
}

module.exports = { tg, canUse, isGroupMember, verifyInitData, postsMessage, openAppButton, appUrl, allowedChats, esc };
