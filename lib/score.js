// Virality scoring — same formula as the Nexxt UI.
function weighted(m) {
  return m.likes + m.reposts * 2 + m.replies * 1.5 + m.quotes * 2.5 + m.bookmarks * 1.5;
}
function raw(m) {
  return m.likes + m.reposts + m.replies + m.quotes;
}

function analyse(t) {
  const w = weighted(t.metrics);
  const eng = raw(t.metrics);
  const ratio = eng / Math.max(t.author.followers, 1);
  const velocity = w / Math.max(t.hoursAgo, 1);
  const reach = Math.min(1, Math.log10(w + 1) / 5);
  const punch = Math.min(1, Math.log10(ratio * 1000 + 1) / 4);
  const speed = Math.min(1, Math.log10(velocity + 1) / 3.6);
  const score = Math.round(100 * (0.35 * reach + 0.4 * punch + 0.25 * speed));
  return { ...t, score, ratio, velocity };
}

function tier(score) {
  if (score >= 88) return "Viral";
  if (score >= 78) return "Breaking out";
  if (score >= 65) return "Warm";
  return "Steady";
}

function fmt(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(Math.round(n));
}

function age(h) {
  if (h < 1) return "now";
  if (h < 24) return Math.round(h) + "h";
  if (h < 720) return Math.round(h / 24) + "d";
  return Math.round(h / 720) + "mo";
}

module.exports = { analyse, tier, fmt, age };
