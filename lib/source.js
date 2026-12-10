// Where posts come from. With TWITTERAPI_KEY set, Nexxt searches live X data through
// TwitterAPI.io. Without it, it serves the built-in demo dataset.
const DEMO = require("./demo-data.json");
const { analyse } = require("./score");

const NICHES = { crypto: "Crypto", memes: "Memes" };

// Search terms that define each niche in live mode. Edit these to tune what Nexxt finds.
const NICHE_QUERIES = {
  crypto: "(crypto OR bitcoin OR ethereum OR solana OR defi OR airdrop OR stablecoin OR onchain)",
  memes: "(memecoin OR degen OR \"pov:\" OR \"nobody:\" OR lmao OR meme)",
};
const CRYPTO_WORDS = /\b(crypto|bitcoin|btc|eth|ethereum|solana|sol|defi|airdrop|stablecoin|usdt|usdc|onchain|on-chain|wallet|token|chain|l2|nft|dex|seed phrase)\b/i;

const isLive = () => Boolean(process.env.TWITTERAPI_KEY);

// ---------- cache (per server instance) ----------
const CACHE_MS = 15 * 60 * 1000;
const cache = new Map();
function cached(key) {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < CACHE_MS ? hit.data : null;
}
function remember(key, data) {
  cache.set(key, { at: Date.now(), data });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
}

// ---------- demo ----------
function demoFeed({ q, niche, hours }) {
  const ql = (q || "").toLowerCase().trim();
  return DEMO.tweets.filter((t) => {
    if (niche && niche !== "all" && t.niche !== niche) return false;
    if (hours && t.hoursAgo > hours) return false;
    if (ql) {
      if (ql.startsWith("@")) return t.author.handle.toLowerCase().includes(ql.slice(1));
      const hay = (t.text + " " + t.author.name + " " + t.author.handle + " " + t.nicheLabel).toLowerCase();
      return ql.split(/\s+/).every((w) => hay.includes(w));
    }
    return true;
  });
}

// ---------- live (TwitterAPI.io) ----------
function formatOf(t) {
  const media = (t.extendedEntities && t.extendedEntities.media) || (t.entities && t.entities.media) || [];
  const type = media[0] && media[0].type;
  if (type === "video" || type === "animated_gif") return "video";
  if (type === "photo") return "image";
  if (/🧵|\bthread\b/i.test(t.text || "")) return "thread";
  return "text";
}

function mapTweet(t, niche) {
  const created = Date.parse(t.createdAt) || Date.now();
  const author = t.author || {};
  const text = t.text || "";
  const n = niche && niche !== "all" ? niche : CRYPTO_WORDS.test(text) ? "crypto" : "memes";
  return {
    id: "x-" + t.id,
    url: t.url || `https://x.com/${author.userName}/status/${t.id}`,
    niche: n,
    nicheLabel: NICHES[n],
    text,
    format: formatOf(t),
    hoursAgo: Math.max(0.1, (Date.now() - created) / 3.6e6),
    author: {
      name: author.name || author.userName || "Unknown",
      handle: author.userName || "unknown",
      followers: author.followers || author.followersCount || 0,
      verified: Boolean(author.isBlueVerified || author.isVerified),
    },
    metrics: {
      likes: t.likeCount || 0,
      reposts: t.retweetCount || 0,
      replies: t.replyCount || 0,
      quotes: t.quoteCount || 0,
      bookmarks: t.bookmarkCount || 0,
      views: t.viewCount || 0,
    },
  };
}

async function liveFeed({ q, niche, hours, minLikes }) {
  const since = Math.floor(Date.now() / 1000 - (hours || 168) * 3600);
  const topic = (q && q.trim()) || NICHE_QUERIES[niche] || `(${NICHE_QUERIES.crypto} OR ${NICHE_QUERIES.memes})`;
  const query = `${topic} min_faves:${minLikes || 100} since_time:${since} -filter:replies -filter:retweets`;

  const key = JSON.stringify({ query: query.replace(/since_time:\d+/, ""), h: hours, niche });
  const hit = cached(key);
  if (hit) return hit;

  const out = [];
  let cursor = "";
  for (let page = 0; page < 3; page++) {
    const url = new URL("https://api.twitterapi.io/twitter/tweet/advanced_search");
    url.searchParams.set("query", query);
    url.searchParams.set("queryType", "Top");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url, { headers: { "X-API-Key": process.env.TWITTERAPI_KEY } });
    if (!res.ok) throw new Error(`TwitterAPI.io error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const body = await res.json();
    for (const t of body.tweets || []) out.push(mapTweet(t, niche));
    if (!body.has_next_page || !body.next_cursor || out.length >= 60) break;
    cursor = body.next_cursor;
  }
  remember(key, out);
  return out;
}

// ---------- public ----------
async function getFeed({ q = "", niche = "all", hours = 168, minLikes } = {}) {
  const tweets = isLive() ? await liveFeed({ q, niche, hours, minLikes }) : demoFeed({ q, niche, hours });
  return { mode: isLive() ? "live" : "demo", niches: NICHES, tweets };
}

async function topPosts(opts, { limit = 5, sort = "score" } = {}) {
  const { mode, tweets } = await getFeed(opts);
  const list = tweets.map(analyse);
  list.sort(sort === "outlier" ? (a, b) => b.ratio - a.ratio : (a, b) => b.score - a.score);
  return { mode, posts: list.slice(0, limit), total: list.length };
}

module.exports = { getFeed, topPosts, NICHES, isLive, mapTweet };
