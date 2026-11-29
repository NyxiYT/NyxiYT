// Contribution snake as an SMIL-animated SVG: the snake enters from the left, eats every day with
// contributions (nearest first), grows by one segment per bite, and leaves on the right, then loops.
// Each bite: the head gulps, the square pops, a ring bursts and "+N" floats up.
import assert from "node:assert/strict";

const P = 16, CELL = 12, STEP = 0.11, PAUSE = 1.6, START_LEN = 4;

/** weeks: [[{count, level, weekday}]], c: {fg, accent, levels[5]} */
export function snakeSvg(weeks, c) {
  const n = weeks.length;
  const food = new Map(); // "x,y" -> {count, level}
  weeks.forEach((wk, x) => wk.forEach((d) => d.count && food.set(`${x},${d.weekday}`, d)));
  const maxLen = START_LEN + food.size;

  // Path in grid steps: lead-in from off-screen left on row 3, greedy nearest food, then off-screen right.
  const lead = maxLen + 2;
  const path = [];
  for (let x = -lead; x < 0; x++) path.push([x, 3]);
  let [hx, hy] = [0, 3];
  path.push([hx, hy]);
  const left = new Set(food.keys());
  const bites = []; // {key, step}
  const visit = () => { const k = `${hx},${hy}`; if (left.delete(k)) bites.push({ key: k, step: path.length - 1 }); };
  visit();
  while (left.size) {
    const [tx, ty] = [...left].map((k) => k.split(",").map(Number))
      .sort((a, b) => Math.abs(a[0] - hx) + Math.abs(a[1] - hy) - (Math.abs(b[0] - hx) + Math.abs(b[1] - hy)))[0];
    while (hx !== tx || hy !== ty) {
      if (hy !== ty) hy += Math.sign(ty - hy); else hx += Math.sign(tx - hx);
      path.push([hx, hy]);
      visit();
    }
  }
  while (hx < n + maxLen + 1) path.push([++hx, hy]);
  for (let i = 1; i < path.length; i++)
    assert.equal(Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]), 1, "path moves one cell per step");
  assert.equal(bites.length, food.size, "every contribution day gets eaten");

  const S = path.length - 1, run = (S - lead) * STEP, D = run + PAUSE;
  const kt = (t) => +(t / D).toFixed(5);
  const tOf = (step) => (step - lead) * STEP;
  const px = (g) => g * P + P / 2;
  const d = "M" + path.map(([x, y]) => `${px(x)} ${px(y)}`).join("L");
  const motion = (i) =>
    `<animateMotion dur="${D}s" repeatCount="indefinite" rotate="auto" calcMode="linear" ` +
    `keyPoints="${+((lead - i) / S).toFixed(5)};${+((S - i) / S).toFixed(5)};${+((S - i) / S).toFixed(5)}" keyTimes="0;${kt(run)};1"><mpath href="#route"/></animateMotion>`;
  const anim = (attr, values, times, extra = "") =>
    `<animate attributeName="${attr}" dur="${D}s" repeatCount="indefinite" values="${values.join(";")}" keyTimes="${times.map(kt).join(";")}"${extra}/>`;

  // Grid: empty days are static; food days are drawn with their bite animation.
  let grid = "";
  for (let x = 0; x < n; x++)
    for (const day of weeks[x]) if (!day.count) grid += `<rect x="${x * P + 2}" y="${day.weekday * P + 2}" width="${CELL}" height="${CELL}" rx="2.5"/>`;

  const fx = bites.map(({ key, step }) => {
    const { count, level } = food.get(key);
    const [x, y] = key.split(",").map(Number), t = tOf(step);
    const cx = px(x), cy = px(y), fill = c.levels[level] || c.levels[1];
    return (
      // The square: lights up, swells, then shrinks away; back at the loop start.
      `<g transform="translate(${cx} ${cy})"><rect x="-6" y="-6" width="${CELL}" height="${CELL}" rx="2.5" fill="${fill}">` +
      anim("fill", [fill, fill, c.fg, c.levels[0], c.levels[0]], [0, t, t + 0.05, t + 0.25, D]) +
      `<animateTransform attributeName="transform" type="scale" dur="${D}s" repeatCount="indefinite" values="1;1;1.5;0.6;1;1" keyTimes="${[0, t, t + 0.06, t + 0.18, t + 0.3, D].map(kt).join(";")}"/></rect>` +
      // Ring burst.
      `<circle r="6" fill="none" stroke="${c.accent}" stroke-width="2" opacity="0">` +
      anim("r", [6, 6, 20, 20], [0, t, t + 0.45, D]) + anim("opacity", [0, 0, 0.9, 0, 0], [0, t, t + 0.01, t + 0.45, D]) + `</circle>` +
      // Score.
      `<text y="-10" text-anchor="middle" font-size="11" font-weight="700" fill="${c.accent}" opacity="0">+${count}` +
      anim("opacity", [0, 0, 1, 1, 0, 0], [0, t, t + 0.05, t + 0.5, t + 0.8, D]) +
      anim("y", [-10, -10, -26, -26], [0, t, t + 0.8, D]) + `</text></g>`
    );
  });

  // Body: segment i trails the head by i steps; extra segments appear with each bite.
  const segs = [];
  for (let i = maxLen - 1; i >= 1; i--) {
    const size = 11 - (6 * i) / maxLen;
    const grow = i >= START_LEN ? anim("opacity", [0, 1], [0, tOf(bites[i - START_LEN].step)], ' calcMode="discrete"') : "";
    segs.push(`<rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="${size / 3}" fill="${c.fg}" fill-opacity="${(1 - (0.6 * i) / maxLen).toFixed(2)}"${grow ? ' opacity="0"' : ""}>${grow}${motion(i)}</rect>`);
  }
  // Head with eyes on its leading edge (rotate="auto" turns it along the path); gulps on each bite.
  const gulpT = [0], gulpV = [1];
  for (const b of bites) { const t = tOf(b.step); if (t - 0.01 > gulpT.at(-1)) { gulpT.push(t - 0.01, t + 0.04, t + 0.1); gulpV.push(1, 1.35, 1); } }
  gulpT.push(D); gulpV.push(1);
  const head =
    `<g>${motion(0)}<g><animateTransform attributeName="transform" type="scale" dur="${D}s" repeatCount="indefinite" values="${gulpV.join(";")}" keyTimes="${gulpT.map(kt).join(";")}"/>` +
    `<rect x="-7" y="-7" width="14" height="14" rx="4" fill="${c.fg}"/>` +
    `<circle cx="3" cy="-3" r="1.6" fill="${c.levels[0]}"/><circle cx="3" cy="3" r="1.6" fill="${c.levels[0]}"/></g></g>`;

  const label = `Contribution snake: eats ${food.size} contribution days`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -14 880 140" width="880" height="140" role="img" aria-label="${label}">` +
    `<title>${label}</title><style>text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif}` +
    `.still{display:none}@media (prefers-reduced-motion:reduce){.live{display:none}.still{display:inline}}</style>` +
    `<defs><path id="route" d="${d}"/></defs><g fill="${c.levels[0]}">${grid}</g>` +
    // Reduced motion: food stays as a static calendar, the snake and effects are hidden.
    `<g class="still">${bites.map(({ key }) => { const [x, y] = key.split(",").map(Number); return `<rect x="${x * P + 2}" y="${y * P + 2}" width="${CELL}" height="${CELL}" rx="2.5" fill="${c.levels[food.get(key).level] || c.levels[1]}"/>`; }).join("")}</g>` +
    `<g class="live"><g>${fx.join("")}</g>${segs.join("")}${head}</g></svg>\n`
  );
}
