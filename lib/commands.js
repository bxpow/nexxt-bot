const { topPosts, NICHES } = require("./source");
const { postsMessage } = require("./telegram");

// Splits "/top memes 24h" style arguments into niche, time window and free text.
function parseArgs(words) {
  let niche = "all", hours = 168;
  const rest = [];
  for (const w of words) {
    const lw = w.toLowerCase();
    const time = lw.match(/^(\d+)(h|d)$/);
    if (time) hours = Number(time[1]) * (time[2] === "d" ? 24 : 1);
    else if (NICHES[lw] || lw === "all") niche = lw;
    else rest.push(w);
  }
  return { niche, hours: Math.min(hours, 24 * 30), q: rest.join(" ") };
}

const label = (niche) => (niche === "all" ? "Crypto + Memes" : NICHES[niche]);
const windowLabel = (h) => (h > 24 && h % 24 === 0 ? `${h / 24}d` : `${h}h`);

async function digestMessages(hours = Number(process.env.DIGEST_HOURS || 24)) {
  const out = [];
  for (const niche of Object.keys(NICHES)) {
    const res = await topPosts({ niche, hours }, { limit: 5 });
    out.push(postsMessage(`☀️ Daily digest: ${NICHES[niche]} · last ${windowLabel(hours)}`, res));
  }
  return out;
}

module.exports = { parseArgs, label, windowLabel, digestMessages };
