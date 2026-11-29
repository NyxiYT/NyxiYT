// Writes the profile cards (featured, userscripts, languages, activity) as dark and light SVGs.
// Node 20+, no dependencies. Needs GITHUB_TOKEN (GraphQL).   node scripts/cards.mjs [outDir]
import { mkdir, writeFile } from "node:fs/promises";

const USER = process.env.PROFILE_USER || "NyxiYT";
const OUT = process.argv[2] || "dist";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("GITHUB_TOKEN is required");

const W = 390, H = 200, PAD = 24;
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
const THEMES = {
  dark: { fg: "#F0F6FC", muted: "#9198A1", accent: "#6E9BFF", line: "#3D444D", faint: "#262C36",
    ramp: ["#6E9BFF", "#4A7FF0", "#3463CF", "#2A4EA3", "#22407F", "#3D444D"] },
  light: { fg: "#1F2328", muted: "#59636E", accent: "#2160E8", line: "#D1D9E0", faint: "#EAEEF2",
    ramp: ["#2160E8", "#4F86F0", "#86AAF5", "#B5CBF9", "#D5E2FC", "#D1D9E0"] },
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => n.toLocaleString("en-US");
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

async function gql(query) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "User-Agent": "profile-cards" },
    body: JSON.stringify({ query }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors || body));
  return body.data;
}

// shortcut: 50 releases per repo and 20 assets per release (GraphQL node limit); page through if a repo outgrows that.
const { user } = await gql(`{ user(login: "${USER}") {
  contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount } } } }
  repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) { nodes {
    name isArchived
    languages(first: 20) { edges { size node { name } } }
    releases(first: 50, orderBy: { field: CREATED_AT, direction: DESC }) { nodes {
      tagName url publishedAt isDraft isPrerelease releaseAssets(first: 20) { nodes { downloadCount } } } }
  } } } }`);

// The profile repo itself only holds build scripts.
const repos = user.repositories.nodes.filter((r) => !r.isArchived && r.name.toLowerCase() !== USER.toLowerCase());
const releases = repos
  .flatMap((r) => r.releases.nodes.filter((x) => !x.isDraft && !x.isPrerelease).map((x) => ({ ...x, repo: r.name })))
  .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const downloads = releases.reduce((n, r) => n + r.releaseAssets.nodes.reduce((m, a) => m + a.downloadCount, 0), 0);
const cal = user.contributionsCollection.contributionCalendar;
const weeks = cal.weeks.map((w) => w.contributionDays.reduce((n, d) => n + d.contributionCount, 0));

const bytes = {};
for (const r of repos) for (const e of r.languages.edges) bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
const total = Object.values(bytes).reduce((a, b) => a + b, 0);
const ranked = Object.entries(bytes).sort((a, b) => b[1] - a[1]);
const langs = ranked.slice(0, 5).map(([name, n]) => ({ name, share: n / total }));
const rest = 1 - langs.reduce((s, l) => s + l.share, 0);
if (rest > 0.0005) langs.push({ name: "Other", share: rest });

const ytdm = releases.find((r) => r.repo === "yt-download-manager");
const ytdmDownloads = releases
  .filter((r) => r.repo === "yt-download-manager")
  .reduce((n, r) => n + r.releaseAssets.nodes.reduce((m, a) => m + a.downloadCount, 0), 0);
const iconRes = await fetch(`https://raw.githubusercontent.com/${USER}/yt-download-manager/main/docs/images/icon.png`);
if (!iconRes.ok) throw new Error(`icon: ${iconRes.status}`);
const icon = Buffer.from(await iconRes.arrayBuffer()).toString("base64");

const MOTION =
  ".in{animation:in .8s cubic-bezier(.22,1,.36,1) both}" +
  ".gx{transform-box:fill-box;transform-origin:left;animation:gx 1.2s .2s cubic-bezier(.22,1,.36,1) both}" +
  ".gy{transform-box:fill-box;transform-origin:bottom;animation:gy 1.2s .2s cubic-bezier(.22,1,.36,1) both}" +
  "@keyframes in{from{opacity:0;transform:translateY(6px)}}@keyframes gx{from{transform:scaleX(0)}}@keyframes gy{from{transform:scaleY(0)}}" +
  "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";

function card(c, label, body, title) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>text{font-family:${FONT}}${MOTION}</style>` +
    `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="none" stroke="${c.line}"/>` +
    `<text x="${PAD}" y="36" font-size="13" fill="${c.muted}">${esc(label)}</text>` +
    `<g class="in">${body}</g></svg>\n`
  );
}
const t = (x, y, size, fill, s, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${extra}>${esc(s)}</text>`;

const CARDS = {
  featured: (c) =>
    card(c, "Featured",
      `<image x="${PAD}" y="52" width="40" height="40" href="data:image/png;base64,${icon}"/>` +
      t(76, 70, 19, c.fg, "YT Download Manager", ' font-weight="600"') +
      t(76, 89, 13, c.muted, "Windows app + browser extension") +
      t(PAD, 124, 14, c.fg, "YouTube downloads up to 8K or MP3, from a") +
      t(PAD, 144, 14, c.fg, "toolbar under every video and Short.") +
      t(PAD, 178, 12, c.muted, "C# · JavaScript · yt-dlp · FFmpeg") +
      t(W - PAD, 178, 12, c.accent, `${ytdm.tagName} · ${num(ytdmDownloads)} downloads`, ' text-anchor="end"'),
      "YT Download Manager: Windows app and browser extension for YouTube downloads"),

  userscripts: (c) =>
    card(c, "Userscripts",
      t(PAD, 70, 16, c.fg, "Stake Censor", ' font-weight="600"') +
      t(PAD, 90, 13, c.muted, "Blurs Stake branding for stream-safe content.") +
      t(PAD, 124, 16, c.fg, "Monkeytype Force Correct", ' font-weight="600"') +
      t(PAD, 144, 13, c.muted, "Turns every keystroke into the expected key.") +
      t(PAD, 178, 12, c.muted, "JavaScript · Tampermonkey · Violentmonkey"),
      "Userscripts: Stake Censor and Monkeytype Force Correct"),

  languages: (c) => {
    const barW = W - 2 * PAD;
    let x = PAD;
    const segs = langs.map((l, i) => {
      const w = Math.max(l.share * barW, 2);
      const r = `<rect x="${x.toFixed(1)}" y="52" width="${w.toFixed(1)}" height="10" fill="${l.name === "Other" ? c.ramp[5] : c.ramp[i]}"/>`;
      x += w;
      return r;
    });
    const legend = langs.map((l, i) => {
      const lx = PAD + (i % 2) * 175, ly = 96 + Math.floor(i / 2) * 24;
      return `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${l.name === "Other" ? c.ramp[5] : c.ramp[i]}"/>` +
        t(lx + 18, ly, 13, c.fg, l.name) + t(lx + 160, ly, 13, c.muted, `${(l.share * 100).toFixed(1)}%`, ' text-anchor="end"');
    });
    return card(c, "Languages",
      `<clipPath id="bar"><rect x="${PAD}" y="52" width="${barW}" height="10" rx="5"/></clipPath>` +
      `<g clip-path="url(#bar)"><g class="gx">${segs.join("")}</g></g>` + legend.join("") +
      t(PAD, 178, 12, c.muted, "WinForms · Manifest V3 · Tailwind · GitHub Actions"),
      `Languages: ${langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(", ")}`);
  },

  activity: (c) => {
    const max = Math.max(...weeks, 1), step = (W - 2 * PAD) / weeks.length;
    const bars = weeks.map((n, i) => {
      const h = n ? Math.max(3, (n / max) * 46) : 2;
      return `<rect x="${(PAD + i * step).toFixed(1)}" y="${(160 - h).toFixed(1)}" width="${(step * 0.62).toFixed(1)}" height="${h.toFixed(1)}" rx="1" fill="${n ? c.accent : c.faint}"/>`;
    });
    return card(c, "Past year",
      t(PAD, 82, 34, c.fg, num(cal.totalContributions), ' font-weight="600"') +
      t(PAD, 102, 13, c.muted, "contributions") +
      t(W - PAD, 66, 13, c.fg, `${num(releases.length)} releases`, ' text-anchor="end"') +
      t(W - PAD, 86, 13, c.fg, `${num(downloads)} downloads`, ' text-anchor="end"') +
      `<g class="gy">${bars.join("")}</g>` +
      t(PAD, 186, 12, c.muted, `Latest: ${releases[0].tagName} on ${day(releases[0].publishedAt)}`),
      `Past year: ${cal.totalContributions} contributions, ${releases.length} releases, ${downloads} downloads`);
  },
};

await mkdir(OUT, { recursive: true });
for (const [name, make] of Object.entries(CARDS))
  for (const theme of Object.keys(THEMES)) await writeFile(`${OUT}/${name}-${theme}.svg`, make(THEMES[theme]));
console.log(`wrote ${Object.keys(CARDS).length * 2} cards to ${OUT}`);
