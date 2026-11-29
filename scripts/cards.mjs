// Writes the profile cards as dark and light SVGs: featured, userscripts, languages, activity,
// a 3D contribution calendar, and the snake (dist/snake-*.svg from Platane/snk) framed as a card.
// Node 20+, no dependencies. Needs GITHUB_TOKEN (GraphQL).   node scripts/cards.mjs [outDir]
import { mkdir, readFile, writeFile } from "node:fs/promises";

const USER = process.env.PROFILE_USER || "NyxiYT";
const OUT = process.argv[2] || "dist";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("GITHUB_TOKEN is required");

const W = 390, PAD = 24;
const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
const THEMES = {
  dark: { fg: "#F0F6FC", muted: "#9198A1", accent: "#6E9BFF", line: "#3D444D", faint: "#262C36", shade: "#000000",
    ramp: ["#6E9BFF", "#4A7FF0", "#3463CF", "#2A4EA3", "#22407F", "#3D444D"],
    levels: ["#1B222C", "#22407F", "#2A4EA3", "#3463CF", "#6E9BFF"] },
  light: { fg: "#1F2328", muted: "#59636E", accent: "#2160E8", line: "#D1D9E0", faint: "#EAEEF2", shade: "#0C1220",
    ramp: ["#2160E8", "#4F86F0", "#86AAF5", "#B5CBF9", "#D5E2FC", "#D1D9E0"],
    levels: ["#E4E8EE", "#B5CBF9", "#86AAF5", "#4F86F0", "#2160E8"] },
};
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => n.toLocaleString("en-US");
const day = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const f = (n) => +n.toFixed(1);
function mix(hex, to, k) {
  const a = hex.match(/\w\w/g).map((h) => parseInt(h, 16)), b = to.match(/\w\w/g).map((h) => parseInt(h, 16));
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join("");
}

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
  contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount contributionLevel weekday } } } }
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
const dl = (list) => list.reduce((n, r) => n + r.releaseAssets.nodes.reduce((m, a) => m + a.downloadCount, 0), 0);
const downloads = dl(releases);
const cal = user.contributionsCollection.contributionCalendar;
const activeDays = cal.weeks.flatMap((w) => w.contributionDays).filter((d) => d.contributionCount).length;

const bytes = {};
for (const r of repos) for (const e of r.languages.edges) bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
const total = Object.values(bytes).reduce((a, b) => a + b, 0);
const langs = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, share: n / total }));
const rest = 1 - langs.reduce((s, l) => s + l.share, 0);
if (rest > 0.0005) langs.push({ name: "Other", share: rest });

const ytdmReleases = releases.filter((r) => r.repo === "yt-download-manager");
const iconRes = await fetch(`https://raw.githubusercontent.com/${USER}/yt-download-manager/main/docs/images/icon.png`);
if (!iconRes.ok) throw new Error(`icon: ${iconRes.status}`);
const icon = Buffer.from(await iconRes.arrayBuffer()).toString("base64");

// Classes are prefixed: the nested snake SVG brings its own short class names (c, c0, ...).
const MOTION =
  ".nx-in{animation:nx-in .8s cubic-bezier(.22,1,.36,1) both}" +
  ".nx-gx{transform-box:fill-box;transform-origin:left;animation:nx-gx 1.2s .2s cubic-bezier(.22,1,.36,1) both}" +
  ".nx-gy{transform-box:fill-box;transform-origin:bottom;animation:nx-gy .9s cubic-bezier(.22,1,.36,1) both}" +
  "@keyframes nx-in{from{opacity:0;transform:translateY(6px)}}@keyframes nx-gx{from{transform:scaleX(0)}}@keyframes nx-gy{from{transform:scaleY(0)}}" +
  "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";

function card(c, h, label, body, title) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title><style>text{font-family:${FONT}}${MOTION}</style>` +
    `<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="12" fill="none" stroke="${c.line}"/>` +
    `<text x="${PAD}" y="30" font-size="13" fill="${c.muted}">${esc(label)}</text>` +
    `<g class="nx-in">${body}</g></svg>\n`
  );
}
const t = (x, y, size, fill, s, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}"${extra}>${esc(s)}</text>`;

// Flattened isometric calendar: weeks run right and down, weekdays run left and down, bars rise with the count.
function calendar3d(c) {
  const u = [5.0, 1.3], v = [-3.6, 2.6], k = 0.82, maxH = 34;
  const weeks = cal.weeks.length;
  const x0 = (W - (weeks * u[0] - 7 * v[0])) / 2 - 7 * v[0], y0 = 44 + maxH;
  const max = Math.max(...cal.weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount)), 1);
  const pt = (w, d, dx, dy) => [x0 + (w + dx) * u[0] + (d + dy) * v[0], y0 + (w + dx) * u[1] + (d + dy) * v[1]];
  const poly = (ps) => "M" + ps.map((p) => `${f(p[0])} ${f(p[1])}`).join("L") + "Z";
  let flat = "";
  const bars = [];
  cal.weeks.forEach((wk, w) =>
    wk.contributionDays.forEach((dd) => {
      const d = dd.weekday, A = pt(w, d, 0, 0), B = pt(w, d, k, 0), C = pt(w, d, k, k), D = pt(w, d, 0, k);
      if (!dd.contributionCount) return void (flat += poly([A, B, C, D]));
      const h = 3 + (maxH - 3) * Math.pow(dd.contributionCount / max, 0.7);
      const up = (p) => [p[0], p[1] - h];
      const top = c.levels[LEVEL[dd.contributionLevel] || 1];
      bars.push({ z: w + d, w,
        svg: `<path d="${poly([up(D), up(C), C, D])}" fill="${mix(top, c.shade, 0.25)}"/>` +
          `<path d="${poly([up(B), up(C), C, B])}" fill="${mix(top, c.shade, 0.45)}"/>` +
          `<path d="${poly([up(A), up(B), up(C), up(D)])}" fill="${top}"/>` });
    }),
  );
  // Painter's order: farther bars first; each grows in, staggered left to right.
  const drawn = bars.sort((a, b) => a.z - b.z)
    .map((b) => `<g class="nx-gy" style="animation-delay:${200 + b.w * 18}ms">${b.svg}</g>`).join("");
  return `<path d="${flat}" fill="${c.levels[0]}"/>${drawn}`;
}

async function snakeCard(c, theme) {
  const src = await readFile(`${OUT}/snake-${theme}.svg`, "utf8");
  const vb = src.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const w = W - 24, h = (w * vb[3]) / vb[2], y = 40 + (176 - 40 - h) / 2;
  // Its colour variables sit on :root, which is our card once nested; scope them to every svg instead.
  const nested = src
    .replace(/^<svg[^>]*>/, `<svg x="12" y="${f(y)}" width="${w}" height="${f(h)}" viewBox="${vb.join(" ")}">`)
    .replace(":root{", "svg{");
  return card(c, 176, "Contribution snake", nested, "Contribution graph being eaten by a snake");
}

const CARDS = {
  featured: (c) =>
    card(c, 160, "Featured",
      `<image x="${PAD}" y="42" width="36" height="36" href="data:image/png;base64,${icon}"/>` +
      t(72, 58, 18, c.fg, "YT Download Manager", ' font-weight="600"') +
      t(72, 76, 13, c.muted, "Windows app + browser extension") +
      t(PAD, 104, 14, c.fg, "YouTube downloads up to 8K or MP3, from a") +
      t(PAD, 123, 14, c.fg, "toolbar under every video and Short.") +
      t(PAD, 146, 12, c.muted, "C# · JavaScript · yt-dlp · FFmpeg") +
      t(W - PAD, 146, 12, c.accent, `${ytdmReleases[0].tagName} · ${num(dl(ytdmReleases))} downloads`, ' text-anchor="end"'),
      "YT Download Manager: Windows app and browser extension for YouTube downloads"),

  userscripts: (c) =>
    card(c, 160, "Userscripts",
      t(PAD, 58, 16, c.fg, "Stake Censor", ' font-weight="600"') +
      t(PAD, 77, 13, c.muted, "Blurs Stake branding for stream-safe content.") +
      t(PAD, 104, 16, c.fg, "Monkeytype Force Correct", ' font-weight="600"') +
      t(PAD, 123, 13, c.muted, "Turns every keystroke into the expected key.") +
      t(PAD, 146, 12, c.muted, "JavaScript · Tampermonkey · Violentmonkey"),
      "Userscripts: Stake Censor and Monkeytype Force Correct"),

  languages: (c) => {
    const barW = W - 2 * PAD;
    let x = PAD;
    const color = (l, i) => (l.name === "Other" ? c.ramp[5] : c.ramp[i]);
    const segs = langs.map((l, i) => {
      const w = Math.max(l.share * barW, 2);
      const r = `<rect x="${f(x)}" y="44" width="${f(w)}" height="10" fill="${color(l, i)}"/>`;
      x += w;
      return r;
    });
    const legend = langs.map((l, i) => {
      const lx = PAD + (i % 2) * 175, ly = 80 + Math.floor(i / 2) * 22;
      return `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${color(l, i)}"/>` +
        t(lx + 18, ly, 13, c.fg, l.name) + t(lx + 160, ly, 13, c.muted, `${(l.share * 100).toFixed(1)}%`, ' text-anchor="end"');
    });
    return card(c, 160, "Languages",
      `<clipPath id="bar"><rect x="${PAD}" y="44" width="${barW}" height="10" rx="5"/></clipPath>` +
      `<g clip-path="url(#bar)"><g class="nx-gx">${segs.join("")}</g></g>` + legend.join("") +
      t(PAD, 146, 12, c.muted, "WinForms · Manifest V3 · Tailwind · GitHub Actions"),
      `Languages: ${langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(", ")}`);
  },

  activity: (c) => {
    const stats = [[cal.totalContributions, "contributions"], [activeDays, "active days"], [releases.length, "releases"], [downloads, "downloads"]];
    return card(c, 160, "Past year",
      stats.map(([n, label], i) =>
        t(PAD + i * 86, 84, 26, c.fg, num(n), ' font-weight="600"') + t(PAD + i * 86, 104, 12, c.muted, label)).join("") +
      t(PAD, 146, 12, c.muted, `Latest release: ${releases[0].tagName} on ${day(releases[0].publishedAt)}`),
      `Past year: ${cal.totalContributions} contributions on ${activeDays} days, ${releases.length} releases, ${downloads} downloads`);
  },

  "calendar-3d": (c) =>
    card(c, 176, "Contributions in 3D", calendar3d(c), `Past year's contributions as a 3D calendar, ${cal.totalContributions} in total`),
};

await mkdir(OUT, { recursive: true });
for (const theme of Object.keys(THEMES)) {
  for (const [name, make] of Object.entries(CARDS)) await writeFile(`${OUT}/${name}-${theme}.svg`, make(THEMES[theme]));
  await writeFile(`${OUT}/snake-card-${theme}.svg`, await snakeCard(THEMES[theme], theme));
}
console.log(`wrote ${(Object.keys(CARDS).length + 1) * 2} cards to ${OUT}`);
