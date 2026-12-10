// Daily digest. Vercel Cron calls this on the schedule in vercel.json.
const { tg, allowedChats } = require("../lib/telegram");
const { digestMessages } = require("../lib/commands");

module.exports = async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) return res.status(401).end();

  const targets = (process.env.DIGEST_CHAT_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const chats = targets.length ? targets : allowedChats();
  if (!chats.length) return res.status(200).json({ ok: false, reason: "No DIGEST_CHAT_IDS or ALLOWED_CHAT_IDS set" });

  const messages = await digestMessages();
  for (const chat_id of chats) {
    for (const text of messages) {
      await tg("sendMessage", { chat_id, text, parse_mode: "HTML", disable_web_page_preview: true });
    }
  }
  return res.status(200).json({ ok: true, chats: chats.length, messages: messages.length });
};
