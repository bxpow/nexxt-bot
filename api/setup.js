// One-time setup: visit https://YOUR-APP.vercel.app/api/setup?secret=YOUR_SETUP_SECRET
// Connects the bot to this deployment, registers its commands and adds the Nexxt menu button.
const { tg, appUrl } = require("../lib/telegram");

module.exports = async (req, res) => {
  if (!process.env.SETUP_SECRET || req.query.secret !== process.env.SETUP_SECRET) return res.status(401).send("Wrong or missing secret.");
  if (!process.env.TELEGRAM_BOT_TOKEN) return res.status(500).send("TELEGRAM_BOT_TOKEN is not set in Vercel.");

  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const results = {};
  results.webhook = await tg("setWebhook", {
    url: `https://${host}/api/telegram`,
    secret_token: process.env.TELEGRAM_WEBHOOK_SECRET || undefined,
    allowed_updates: ["message", "edited_message"],
  });
  results.commands = await tg("setMyCommands", {
    commands: [
      { command: "top", description: "Top viral posts now" },
      { command: "find", description: "Search, e.g. /find airdrop 24h" },
      { command: "outliers", description: "Small accounts going big" },
      { command: "digest", description: "Today's digest" },
      { command: "app", description: "Open the full Nexxt app" },
      { command: "id", description: "Show this chat's ID" },
    ],
  });
  results.menuButton = await tg("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Nexxt", web_app: { url: appUrl(host) } },
  });
  results.me = await tg("getMe", {});

  const ok = Object.values(results).every((r) => r.ok);
  res.setHeader("content-type", "text/plain; charset=utf-8");
  return res.status(ok ? 200 : 500).send(
    (ok ? "✅ Nexxt bot is connected.\n\n" : "⚠️ Something failed — details below.\n\n") + JSON.stringify(results, null, 2)
  );
};
