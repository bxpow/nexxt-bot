// Telegram webhook: every message sent to the bot arrives here.
const { topPosts } = require("../lib/source");
const { tg, canUse, postsMessage, openAppButton, allowedChats, esc } = require("../lib/telegram");
const { parseArgs, label, windowLabel, digestMessages } = require("../lib/commands");

const HELP = `<b>Nexxt</b> finds viral crypto and meme posts on X.

/top — top posts now (add <code>crypto</code>, <code>memes</code>, <code>24h</code>, <code>7d</code>)
/find <i>words</i> — search, e.g. <code>/find airdrop 24h</code>
/outliers — small accounts going big
/digest — today's digest
/app — open the full Nexxt app
/id — show this chat's ID (for setup)`;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(200).send("Nexxt bot is running.");
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && req.headers["x-telegram-bot-api-secret-token"] !== secret) return res.status(401).end();

  const msg = req.body && (req.body.message || req.body.edited_message);
  if (!msg || !msg.text) return res.status(200).json({ ok: true });

  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const chat_id = msg.chat.id;
  const isPrivate = msg.chat.type === "private";
  const send = (text, extra = {}) =>
    tg("sendMessage", { chat_id, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });
  const appButton = openAppButton(msg.chat.type, host);
  const withApp = appButton ? { reply_markup: { inline_keyboard: [[appButton]] } } : {};

  try {
    let [cmd, ...words] = msg.text.trim().split(/\s+/);
    cmd = cmd.toLowerCase().replace(/@\w+$/, "");

    // In private chats, plain text is treated as a search.
    if (!cmd.startsWith("/")) {
      if (!isPrivate) return res.status(200).json({ ok: true });
      words = [cmd, ...words];
      cmd = "/find";
    }

    if (cmd === "/id") {
      await send(`This chat's ID: <code>${chat_id}</code>${allowedChats().length ? "" : "\n\nAdd it to ALLOWED_CHAT_IDS in Vercel to lock Nexxt to this group."}`);
      return res.status(200).json({ ok: true });
    }

    if (!(await canUse(msg))) {
      if (isPrivate) await send("Nexxt is private to its group. Ask the group admin for access.");
      return res.status(200).json({ ok: true });
    }

    const args = parseArgs(words);
    switch (cmd) {
      case "/start":
      case "/help":
        await send(HELP, withApp);
        break;
      case "/app":
        await send("Open the full Nexxt app: search, filters, scores and saves.", withApp);
        break;
      case "/top":
        await send(postsMessage(`🔥 Top: ${label(args.niche)} · ${windowLabel(args.hours)}`, await topPosts(args)), withApp);
        break;
      case "/outliers":
        await send(
          postsMessage(`⚡ Outliers: ${label(args.niche)} · ${windowLabel(args.hours)}`, await topPosts(args, { sort: "outlier" })),
          withApp
        );
        break;
      case "/find":
        if (!args.q) { await send("Add what to search for, e.g. <code>/find airdrop 24h</code>"); break; }
        await send(postsMessage(`🔎 "${esc(args.q)}" · ${windowLabel(args.hours)}`, await topPosts(args)), withApp);
        break;
      case "/digest":
        for (const text of await digestMessages()) await send(text);
        break;
      default:
        if (isPrivate) await send(HELP, withApp);
    }
  } catch (err) {
    console.error(err);
    await send(
      err.status === 429
        ? "Nexxt is busy: the data plan allows one search every few seconds. Try again shortly."
        : "Something went wrong fetching posts. Try again in a minute."
    );
  }
  return res.status(200).json({ ok: true });
};
