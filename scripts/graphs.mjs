// Draws the past year's contributions twice, dark and light, full README width: a 3D calendar and the snake.
// Node 20+, no dependencies. Needs GITHUB_TOKEN (GraphQL).   node scripts/graphs.mjs [outDir]
import { mkdir, writeFile } from "node:fs/promises";
import { snakeSvg } from "./snake.mjs";

const USER = process.env.PROFILE_USER || "NyxiYT";
const OUT = process.argv[2] || "dist";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("GITHUB_TOKEN is required");

const THEMES = {
  dark: { fg: "#F0F6FC", accent: "#6E9BFF", shade: "#000000", levels: ["#1B222C", "#22407F", "#2A4EA3", "#3463CF", "#6E9BFF"] },
  light: { fg: "#1F2328", accent: "#2160E8", shade: "#0C1220", levels: ["#E4E8EE", "#B5CBF9", "#86AAF5", "#4F86F0", "#2160E8"] },
};
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
// Weeks run right and slightly down, weekdays run left and down; bars rise up to MAX_H with the day's count.
const U = [14, 2.5], V = [-10, 6], K = 0.82, MAX_H = 72, PAD = 8;

const f = (n) => +n.toFixed(1);
function mix(hex, to, k) {
  const a = hex.match(/\w\w/g).map((h) => parseInt(h, 16)), b = to.match(/\w\w/g).map((h) => parseInt(h, 16));
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join("");
}

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${TOKEN}`, "User-Agent": "profile-calendar" },
  body: JSON.stringify({ query: `{ user(login: "${USER}") { contributionsCollection { contributionCalendar {
    totalContributions weeks { contributionDays { date contributionCount contributionLevel weekday } } } } } }` }),
});
const body = await res.json();
if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors || body));
const cal = body.data.user.contributionsCollection.contributionCalendar;
const max = Math.max(...cal.weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount)), 1);

const pt = (w, d) => [w * U[0] + d * V[0], w * U[1] + d * V[1]];
const poly = (ps) => "M" + ps.map((p) => `${f(p[0])} ${f(p[1])}`).join("L") + "Z";

function svg(c) {
  let flat = "";
  const bars = [];
  cal.weeks.forEach((wk, w) =>
    wk.contributionDays.forEach((dd) => {
      const d = dd.weekday, A = pt(w, d), B = pt(w + K, d), C = pt(w + K, d + K), D = pt(w, d + K);
      if (!dd.contributionCount) return void (flat += poly([A, B, C, D]));
      const h = 4 + (MAX_H - 4) * Math.pow(dd.contributionCount / max, 0.7);
      const up = (p) => [p[0], p[1] - h];
      const top = c.levels[LEVEL[dd.contributionLevel] || 1];
      bars.push({ z: w + d, w,
        d: `<path d="${poly([up(D), up(C), C, D])}" fill="${mix(top, c.shade, 0.25)}"/>` +
          `<path d="${poly([up(B), up(C), C, B])}" fill="${mix(top, c.shade, 0.45)}"/>` +
          `<path d="${poly([up(A), up(B), up(C), up(D)])}" fill="${top}"/>` });
    }),
  );
  // Painter's order: farther bars first. Each grows in once, staggered left to right.
  const drawn = bars.sort((a, b) => a.z - b.z)
    .map((b) => `<g class="g" style="animation-delay:${150 + b.w * 20}ms">${b.d}</g>`).join("");
  const n = cal.weeks.length;
  const x0 = 7 * V[0] - PAD, y0 = -MAX_H - PAD, w = n * U[0] - 7 * V[0] + 2 * PAD, h = n * U[1] + 7 * V[1] + MAX_H + 2 * PAD;
  const label = `${cal.totalContributions} contributions in the past year, as a 3D calendar`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" width="${f(w)}" height="${f(h)}" role="img" aria-label="${label}">` +
    `<title>${label}</title><style>.g{transform-box:fill-box;transform-origin:bottom;animation:g .9s cubic-bezier(.22,1,.36,1) both}` +
    `@keyframes g{from{transform:scaleY(0)}}@media (prefers-reduced-motion:reduce){.g{animation:none}}</style>` +
    `<path d="${flat}" fill="${c.levels[0]}"/>${drawn}</svg>\n`
  );
}

await mkdir(OUT, { recursive: true });
const days = cal.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel], weekday: d.weekday })));
for (const [theme, c] of Object.entries(THEMES)) {
  await writeFile(`${OUT}/calendar-3d-${theme}.svg`, svg(c));
  await writeFile(`${OUT}/snake-${theme}.svg`, snakeSvg(days, c));
}
// For the interactive page (page/index.html).
await writeFile(`${OUT}/data.json`, JSON.stringify({ login: USER, total: cal.totalContributions, weeks: days }));
console.log(`wrote calendar-3d and snake (dark, light) to ${OUT}`);
