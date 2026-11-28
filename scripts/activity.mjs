// Rewrites the block between the activity markers in README.md from the GitHub API.
// Node 20+, no dependencies. GITHUB_TOKEN is optional locally (lower rate limit without it).
import { readFile, writeFile } from "node:fs/promises";

const USER = process.env.PROFILE_USER || "NyxiYT";
const README = new URL("../README.md", import.meta.url);
const START = "<!-- activity:start -->";
const END = "<!-- activity:end -->";
const SHOWN = 3;

const headers = { Accept: "application/vnd.github+json", "User-Agent": "profile-activity" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function api(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const day = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const num = (n) => n.toLocaleString("en-US");

const repos = (await api(`/users/${USER}/repos?type=owner&per_page=100`)).filter(
  (r) => !r.fork && !r.archived && !r.private && r.name.toLowerCase() !== USER.toLowerCase(),
);

const releases = [];
for (const r of repos) {
  const list = await api(`/repos/${USER}/${r.name}/releases?per_page=100`);
  for (const rel of list) {
    if (rel.draft || rel.prerelease) continue;
    releases.push({
      repo: r.name,
      tag: rel.tag_name,
      url: rel.html_url,
      at: rel.published_at,
      downloads: rel.assets.reduce((n, a) => n + a.download_count, 0),
    });
  }
}
releases.sort((a, b) => b.at.localeCompare(a.at));

const lastPush = repos.map((r) => r.pushed_at).sort().at(-1);
const downloads = releases.reduce((n, r) => n + r.downloads, 0);

const rows = releases
  .slice(0, SHOWN)
  .map((r) => `| [\`${r.tag}\`](${r.url}) | [${r.repo}](https://github.com/${USER}/${r.repo}) | ${day(r.at)} |`);

const block = [
  START,
  "| Release | Project | Published |",
  "| :-- | :-- | :-- |",
  ...rows,
  "",
  `<sub>${num(releases.length)} releases across ${repos.length} public projects · ` +
    `${num(downloads)} release downloads · last push ${day(lastPush)}</sub>`,
  END,
].join("\n");

const md = await readFile(README, "utf8");
const i = md.indexOf(START);
const j = md.indexOf(END);
if (i < 0 || j < i) throw new Error("activity markers not found in README.md");
const next = md.slice(0, i) + block + md.slice(j + END.length);
if (next !== md) await writeFile(README, next);
console.log(next === md ? "unchanged" : "updated");
