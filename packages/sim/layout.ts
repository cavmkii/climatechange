// The shape of the valley. A run is played in one of a fixed number of numbered valleys, and a number always gives the same one on every PC.
// Every one is walked end to end before it is used (see faults), and a draft that fails is thrown away for the next.
// Arenas are made by hand. This decides which ones are there, where they stand, how high, and who camps around them.
// Only + - * / and square roots here, so every browser gets exactly the same answer.
import type { Content } from "../content/schema.ts";
import { seeded } from "./progress.ts";
type P = readonly [number, number]; type World = Content["world"]; export type Area = World["areas"][number];
const dist = (a: readonly number[], b: readonly number[]) => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));

/** Ground height in metres. Hills have flat tops and smooth sides, and the highest one wins. */
export function height(c: { world: World }, x: number, z: number) {
  let h = 0; for (const [hx, hz, top, foot, up] of c.world.hills) { const d2 = (x - hx) * (x - hx) + (z - hz) * (z - hz); if (up > h && d2 < foot * foot) { const k = Math.min(1, (foot - Math.sqrt(d2)) / (foot - top)); h = Math.max(h, up * k * k * (3 - 2 * k)); } }
  const v = c.world.river, off = Math.abs(z - v.z - x * x * v.bend); if (off < v.half && Math.abs(x) > v.bridge) { const k = Math.min(1, (v.half - off) / 1.5); h -= v.depth * k; }
  return h;
}
const base = new WeakMap<Content, Content>(), made = new WeakMap<Content, Map<number, Content>>();
/** Every arena there is, whether or not it is in this valley. */
export const arenas = (c: Content): Area[] => { const b = base.get(c) ?? c; return [...b.world.areas.filter(a => a.boss), ...b.region.arenas]; };
/** The same game in valley number `n`. 0 is the original one, which only tests use. */
export function lay(c: Content, n: number): Content {
  const b = base.get(c) ?? c; if (!n) return b; if (c.world.land === n) return c;
  let all = made.get(b); if (!all) made.set(b, all = new Map()); let out = all.get(n);
  if (!out) { let w: World | null = null; for (let k = 0; !w && k < 200; k++) { w = draft(b, n, k); if (w && faults({ ...b, world: w }).length) w = null; } if (!w) throw new Error(`valley ${n} can't be built`); out = { ...b, world: w }; base.set(out, b); if (all.size > 6) all.delete(all.keys().next().value!); all.set(n, out); }
  return out;
}
/** Which way the waves take the ground, from its height: 1, 2, or 0 for never. */
const waveAt = (c: Content, h: number) => c.match.tides.findIndex(t => t.water - h > c.rules.deep) + 1;

const COL = [-100, 0, 100], ROW = [44, -56, -150], near = (a: number, b: number) => a !== b && Math.abs(a % 3 - b % 3) < 2 && Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) < 2;
/** One attempt. Nine places in a grid: the last boss takes one at the back, six bosses take others, two are left wild.
 * High ground is grown outward from the last boss, one neighbour at a time, so whatever a flood leaves is always one connected piece. */
function draft(c: Content, n: number, k: number): World | null {
  const W = c.world, R = c.region, rnd = seeded(Math.imul(n, 7919) + k * 104729), roll = (a: number, b: number) => a + rnd() * (b - a), pick = <X,>(l: X[]) => l[Math.floor(rnd() * l.length)], mix = <X,>(l: X[]) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const all = arenas(c), last = pick(all.filter(a => a.needs)), six = mix(all.filter(a => !a.needs)).slice(0, R.bosses), f = 6 + Math.floor(rnd() * 3), used = mix([0, 1, 2, 3, 4, 5, 6, 7, 8].filter(i => i !== f)).slice(0, R.bosses), wild = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(i => i !== f && !used.includes(i));
  const spot = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i): P => { const r = Math.floor(i / 3), x = COL[i % 3] * (r === 2 ? 0.88 : 1), j = i === f ? 3 : 6; return [Math.round(x + roll(-j, j)), Math.round(ROW[r] + roll(-j, j) - (i === f && i === 7 ? 12 : 0))]; });
  // Heights: one place as high as the last boss's plateau, two in the middle, three low.
  const first = pick(used.filter(i => near(i, f))); if (first === undefined) return null; const links: [P, P, number][] = [[spot[f], spot[first], 14]], up = new Set([f, first]), mid: number[] = [];
  while (mid.length < 2) { const reach = used.filter(u => !up.has(u) && [...up].some(v => near(u, v) || wild.some(w => near(w, v) && near(w, u)))); if (!reach.length) return null; const u = pick(reach), v = [...up].find(v => near(u, v)); if (v !== undefined) links.push([spot[v], spot[u], 7]); else { const [w, v2] = wild.flatMap(w => [...up].filter(v => near(w, v) && near(w, u)).map(v => [w, v]))[0]; links.push([spot[v2], spot[w], 7], [spot[w], spot[u], 7]); up.add(w); } up.add(u); mid.push(u); }
  const tall = (i: number) => i === first ? 14 : mid.includes(i) ? roll(7.8, 9.3) : roll(0.6, 2.9), hills: World["hills"] = W.hills.filter(h => h[1] > 60 && h[1] < 130).slice(0, 1).map(h => [...h] as World["hills"][number]);
  const add = (p: P, top: number, foot: number, h: number) => hills.push([Math.round(p[0]), Math.round(p[1]), top, foot, Math.round(h * 10) / 10]);
  // Fires sit between four places each, clear of every arena, and the ground under them joins the high ground.
  const gaps: { at: P; by: number[] }[] = [0, 1, 3, 4].map(i => { const by = [i, i + 1, i + 3, i + 4]; return { at: [by.reduce((n, j) => n + spot[j][0], 0) / 4, by.reduce((n, j) => n + spot[j][1], 0) / 4], by }; });
  const top = pick(gaps.filter(g => g.by.includes(f) || g.by.includes(first))), low = pick(gaps.filter(g => g !== top && g.by.some(i => up.has(i)))); if (!top || !low) return null;
  links.push([spot[top.by.includes(f) ? f : first], top.at, 14], [spot[low.by.find(i => up.has(i))!], low.at, 7]);
  for (const [a, b, h] of links) { const d = dist(a, b), m = Math.ceil(d / 20); for (let i = 1; i <= m; i++) add([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m], 13, h > 10 ? 36 : 28, h); }
  const areas: Area[] = six.map((a, i) => ({ ...a, at: [...spot[used[i]]] as [number, number], bossAt: [spot[used[i]][0] + a.bossAt![0] - a.at[0], spot[used[i]][1] + a.bossAt![1] - a.at[1]] as [number, number], camps: [] }));
  areas.forEach((a, i) => { const h = tall(used[i]); add(a.at, a.radius + 1, a.radius + (h < 5 ? 13 : 19), h); }); add(spot[f], 32, 54, 14); add(spot[f], 25, 46, 21);
  const end: Area = { ...last, at: [...spot[f]] as [number, number], bossAt: [spot[f][0], spot[f][1] - 4], camps: [] }, wet = { world: { ...W, hills } };
  if (areas.some((a, i) => { const h = height(wet, a.bossAt![0], a.bossAt![1]), w = waveAt(c, h); return w !== (used[i] === first ? 0 : mid.includes(used[i]) ? 2 : 1); })) return null;
  if ([...areas, end].some(a => dist(a.at, W.center) + a.radius > W.radius - 3)) return null;
  // Roads: the shortest set of straight lines that joins everything to the bridge.
  const hub: P = [-4, 74], fires = [W.fires[0], { name: R.fires[0], at: [Math.round(low.at[0]), Math.round(low.at[1])] as [number, number] }, { name: R.fires[1], at: [Math.round(top.at[0]), Math.round(top.at[1])] as [number, number] }], roads: [number, number][][] = [[[W.spawn[0], W.spawn[1] + 2], [0, W.river.z], [hub[0], hub[1]]]], done: P[] = [hub], todo: P[] = [...areas.map(a => a.at), [end.at[0], end.at[1] + 30], fires[1].at, fires[2].at];
  while (todo.length) { let best = 1e9, from = done[0], to = 0; todo.forEach((t, i) => { for (const d of done) { const g = dist(t, d); if (g < best) { best = g; from = d; to = i; } } }); const t = todo.splice(to, 1)[0]; roads.push([[...from] as [number, number], [...t] as [number, number]]); done.push(t); }
  const road = (p: P) => { let m = 1e9; for (const l of roads) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); m = Math.min(m, dist(p, [a[0] + dx * t, a[1] + dz * t])); } return m; };
  const solids: World["solids"] = W.solids.filter((s, i) => i < 2 || s[1] > 84).map(s => [...s] as World["solids"][number]); for (const a of areas) { const m = R.marks[a.id]; if (m) solids.push([a.at[0] + m[0], a.at[1] + m[1], m[2]]); }
  // Camps. Each arena has its own places and its own crowd, and who stands where changes.
  const taken: P[] = [], dry = (p: P) => Math.abs(p[1] - W.river.z - p[0] * p[0] * W.river.bend) > 9 && dist(p, W.spawn) > 26, open = (p: P, own: Area | null, gap: number) => dist(p, W.center) < W.radius - 7 && dry(p) && taken.every(q => dist(p, q) > gap) && fires.every(q => dist(p, q.at) > 15) && solids.every(s => dist(p, [s[0], s[1]]) > s[2] + 4) && [...areas, end].every(a => a === own || dist(p, a.at) > a.radius + 7);
  const crowd = (l: string[][]) => mix(l).map(m => [...m]);
  areas.forEach((a, i) => { const src = six[i], mobs = crowd(src.camps.map(k => k.mobs)); for (const k of mix(src.camps)) { const p: P = [Math.round(a.at[0] + k.at[0] - src.at[0] + roll(-2.5, 2.5)), Math.round(a.at[1] + k.at[1] - src.at[1] + roll(-2.5, 2.5))]; if (dist(p, a.bossAt!) > 11 && open(p, a, 10)) { taken.push(p); a.camps.push({ mobs: mobs.pop()!, at: [p[0], p[1]] }); } } });
  if (areas.some((a, i) => a.camps.length < six[i].camps.length - 4)) return null;
  const packs = crowd(R.packs), rares = mix(R.rares), names = mix(R.wilds), between = (id: string, name: string, at: P, r: number, n: number): Area => { const a: Area = { id, name, text: "", at: [Math.round(at[0]), Math.round(at[1])], radius: r, camps: [] }; for (let t = 0; t < 60 && a.camps.length < n; t++) { const p: P = [Math.round(at[0] + roll(-r, r)), Math.round(at[1] + roll(-r, r))]; if (dist(p, at) < r && open(p, null, 14)) { taken.push(p); a.camps.push({ mobs: packs.pop() ?? [...R.packs[0]], at: [p[0], p[1]] }); } } return a; };
  const links2 = [between("road", "the river road", hub, 30, 4), ...wild.map((w, i) => between(`wild${i}`, names[i], spot[w], 34, 5)), ...gaps.map((g, i) => between(`pass${i}`, "", g.at, 30, 2))];
  for (const m of rares) { const a = pick(links2.filter(l => l.camps.length < 18 && l.id !== "road")), was = a.camps.length; for (let t = 0; t < 30 && a.camps.length === was; t++) { const p: P = [Math.round(a.at[0] + roll(-32, 32)), Math.round(a.at[1] + roll(-32, 32))]; if (open(p, null, 12)) { taken.push(p); a.camps.push({ mobs: [...m], at: [p[0], p[1]], rare: true }); } } }
  for (let t = 0; t < 260 && solids.length < 40; t++) { const p: P = [Math.round(roll(-180, 180)), Math.round(roll(-215, 88))], r = Math.round(roll(10, 17)) / 10; if (dist(p, W.center) < W.radius - 6 && dry(p) && road(p) > r + 4 && taken.every(q => dist(p, q) > r + 5) && fires.every(q => dist(p, q.at) > 9) && [...areas, end].every(a => dist(p, a.at) > a.radius - 6 && dist(p, a.bossAt!) > 18) && solids.every(s => dist(p, [s[0], s[1]]) > 9)) solids.push([p[0], p[1], r]); }
  return { ...W, hills, solids, fires, roads, areas: [...areas, end, ...links2], arena: { ...W.arena, at: [end.at[0], end.at[1]] }, places: [...W.places, ...wild.map((w, i) => ({ name: names[i], at: [spot[w][0], spot[w][1]] as [number, number] }))], land: n };
}
/** Everything that could make a valley unplayable. Walks the whole map on a grid, before any wave and after each one. */
export function faults(c: Content): string[] {
  const W = c.world, bad: string[] = [], bosses = W.areas.filter(a => a.boss && !a.needs), end = W.areas.filter(a => a.needs); if (bosses.length !== c.region.bosses || new Set(bosses.map(a => a.boss)).size !== bosses.length || end.length !== 1) return ["wrong bosses"];
  const S = 4, N = Math.ceil((W.radius * 2 + 8) / S), at = (i: number): P => [W.center[0] - W.radius - 4 + (i % N) * S, W.center[1] - W.radius - 4 + Math.floor(i / N) * S], cell = (p: readonly number[]) => Math.round((p[0] - W.center[0] + W.radius + 4) / S) + Math.round((p[1] - W.center[1] + W.radius + 4) / S) * N;
  const hs = new Float32Array(N * N), free = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const p = at(i); hs[i] = height(c, p[0], p[1]); free[i] = +(dist(p, W.center) < W.radius && W.solids.every(s => dist(p, [s[0], s[1]]) > s[2] + 0.6)); }
  const walk = (from: readonly number[], ok: (i: number) => boolean) => { const seen = new Uint8Array(N * N), q = [cell(from)]; seen[q[0]] = 1; while (q.length) { const i = q.pop()!; for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < N * N && !seen[j] && free[j] && ok(j)) { seen[j] = 1; q.push(j); } } return seen; };
  const w0 = walk(W.spawn, i => W.water - hs[i] < c.rules.deep); for (const a of W.areas) for (const p of [...(a.bossAt ? [a.bossAt] : []), ...a.camps.map(k => k.at)]) if (!w0[cell(p)]) bad.push(`${a.id}: can't be reached`);
  const doomed = bosses.map(a => waveAt(c, height(c, a.bossAt![0], a.bossAt![1])));
  c.match.tides.forEach((t, n) => { const fires = W.fires.filter(f => height(c, f.at[0], f.at[1]) > t.water + 0.3); if (!fires.length) return bad.push(`no dry fire after wave ${n + 1}`); const left = [...bosses.filter((_, i) => !doomed[i] || doomed[i] > n + 1), end[0]], seen = walk(fires[0].at, i => hs[i] > t.water - c.rules.wade); for (const p of [...fires.map(f => f.at), ...left.map(a => a.bossAt!)]) if (!seen[cell(p)]) bad.push(`dry ground is split after wave ${n + 1}`); });
  // Rock and fire can shut any of the six, so every place must be reachable with all the others shut.
  for (const a of [...bosses, end[0]]) { const shut = bosses.filter(b => b !== a), seen = walk(W.spawn, i => { const p = at(i); return W.water - hs[i] < c.rules.deep && shut.every(b => dist(p, b.at) > b.radius + 1); }); for (const p of [a.bossAt!, W.fires[1].at, W.fires[2].at]) if (!seen[cell(p)]) bad.push(`${a.id}: shut in when the others are lost`); }
  const k1 = doomed.filter(x => x === 1).length, k2 = doomed.filter(x => x === 2).length; if (k1 !== 3 || k2 !== 2) bad.push(`waves take ${k1} and ${k2}`);
  for (const f of W.fires) if (W.areas.some(a => a.boss && dist(a.at, f.at) < a.radius + 2)) bad.push(`${f.name} is inside an arena`);
  for (const a of W.areas) { for (const k of a.camps) if (W.solids.some(s => dist(k.at, [s[0], s[1]]) < s[2] + 2)) bad.push(`${a.id}: a camp stands in scenery`); if (a.camps.length > 19) bad.push(`${a.id}: too many camps`); if (a.boss) for (const b of W.areas) if (b.boss && b !== a && dist(a.at, b.at) < a.radius + b.radius) bad.push(`${a.id} and ${b.id} overlap`); }
  return bad;
}
