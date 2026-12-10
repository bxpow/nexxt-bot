// Data for the Mini App. Only members of the allowed group(s) can call it.
const { getFeed } = require("../lib/source");
const { verifyInitData, isGroupMember } = require("../lib/telegram");

module.exports = async (req, res) => {
  const user = verifyInitData(req.headers["x-telegram-init-data"]);
  if (!user) return res.status(401).json({ error: "Open Nexxt from Telegram." });
  if (!(await isGroupMember(user.id))) return res.status(403).json({ error: "Nexxt is private to its group." });

  const q = String(req.query.q || "").slice(0, 120);
  const niche = ["crypto", "memes"].includes(req.query.niche) ? req.query.niche : "all";
  const hours = Math.min(Math.max(Number(req.query.hours) || 168, 1), 720);

  try {
    const feed = await getFeed({ q, niche, hours });
    res.setHeader("cache-control", "private, max-age=60");
    return res.status(200).json(feed);
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Couldn't fetch posts right now." });
  }
};
