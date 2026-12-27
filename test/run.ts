// Headless fights: the whole party is bots.
import type { Content } from "../packages/content/schema.ts";
import { type State, create, defaultTune, engaged, players, wake, step, TPS } from "../packages/sim/sim.ts";
import { dist, norm, takenBy, tideIn } from "../packages/sim/sim.ts";
import { rollItem, seeded, SLOTS } from "../packages/sim/progress.ts";
import { lay } from "../packages/sim/layout.ts";
import { mind, think } from "../packages/bots/brain.ts";
export function arrange(c: Content, party: string[], enemy: string, n: number, seed: number, react = 1): State {
  const s = create(c, party.map(cls => ({ cls, name: cls, level: 10 })), seed, { tune: { ...defaultTune(), react }, level: 10 });
  for (const p of players(s)) { p.boons = []; p.hp = p.maxHp = 280; } players(s).forEach(p => { p.x = 0; p.z = 60; });
  const i = c.world.areas.findIndex(a => a.boss === enemy || a.camps.some(k => k.mobs.includes(enemy))); if (c.world.areas[i].boss === enemy) { s.slain = Array(c.world.areas[i].needs ?? 0).fill("x"); s.areas[i].gone = c.world.areas[i].camps.map((_, n) => n); } s.ents = players(s); s.areas.forEach(a => { a.awake = false; }); wake(c, s, i); s.slain = [];
  s.ents = [...players(s), ...s.ents.filter(e => e.type === enemy).slice(0, n)]; const foes = s.ents.filter(e => e.kind === "enemy"), big = !!c.enemies[enemy].rank; s.areas.forEach(a => { a.awake = true; });
  foes.forEach((e, i) => { if (!big) { e.home = [i * 2, 70]; [e.x, e.z] = e.home; e.level = 10; e.hp = e.maxHp = 390; } e.pack = foes[0].pack; });
  players(s).forEach((p, i) => { p.x = foes[0].home[0] + i * 1.5 - 2; p.z = foes[0].home[1] + 9; });
  return s;
}
export function run(c: Content, s: State, maxSec = 400, each = () => {}) {
  const minds = players(s).map(mind); let i = 0;
  const sum = { won: false, secs: 0, lost: 0, enemy: 0 };
  for (; i < maxSec * TPS; i++) {
    const ps = players(s), it: any = {}; ps.forEach((p, k) => it[p.id] = think(c, s, p, minds[k], ps[0], Math.max(0, k - 1)));
    step(c, s, it); each(); for (const e of s.events) if (e.k === "ouch") sum.lost += e.n!;
    if (s.ents.every(e => e.kind !== "enemy" || e.dead)) { sum.won = true; break; }
    if (ps.every(p => p.dead)) { break; }
    if (i > 100 && !engaged(s).length) break;
  }
  sum.secs = i / TPS; sum.enemy = Math.max(0, ...s.ents.filter(e => e.kind === "enemy" && !e.dead).map(e => e.hp / e.maxHp)); return sum;
}
export function boss(c: Content, party: string[], seed: number, react = 1) {
  const s = arrange(c, party, "assayer", 1, seed, react), r = run(c, s), f = s.last ?? s.fight!;
  const t = (o: Record<number, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  return { ...r, combo: t(f.bonus) / t(f.dmg), kicks: t(f.kicks), deaths: f.deaths.length, by: f.deaths.map(d => `${s.ents.find(e => e.id === d.id)!.type}@${(d.at / TPS) | 0}s ${d.by}`), dps: Object.fromEntries(Object.entries(f.dmg).map(([k, v]) => [s.ents.find(e => e.id === +k)!.type, +(v / r.secs / 26).toFixed(2)])) };
}

/** A run with a bot leader who clears areas from low to high, then goes to the Mint. `bosses` is how many to kill before that. */
export function match(c: Content, party: string[], seed: number, react = 1, o: { level?: number; stage?: number; gear?: number; friends?: number; bosses?: number; cap?: number; land?: number } = {}) {
  c = lay(c, o.land ?? 0);
  const s = create(c, party.map((cls, i) => ({ cls, name: cls, ...(i && o.friends ? { level: o.friends, who: cls } : {}), gear: i && !o.friends ? undefined : SLOTS.slice(0, Math.round((o.gear ?? 0) / 3 * SLOTS.length)).map(x => rollItem(c, cls, x, 1, seeded(seed))) })), seed, { tune: { ...defaultTune(), react }, ...o }), minds = players(s).map(mind), log: string[] = []; players(s)[0].bot = false; let deaths = 0, wipes = 0, items = 0, chase = 0;
  const W = c.world.areas, bosses = o.bosses ?? 5, end = W.findIndex(a => a.needs); let big = 0;
  while (s.phase === "run" && s.tick < (o.cap ?? 75) * 60 * TPS) {
    const ps = players(s), lead = ps.find(p => !p.dead) ?? ps[0], it: any = {};
    ps.forEach((p, k) => it[p.id] = think(c, s, p, minds[k], lead, Math.max(0, k - 1)));
    if (!engaged(s).length && !lead.dead) { it[lead.id].move = undefined; if (lead.hp > lead.maxHp * 0.7 && ps.every(p => !p.dead)) {
      const open = W.map((_, i) => i).filter(i => W[i].boss && !s.areas[i].slain && !s.areas[i].drowned && !W[i].needs && !(s.tide && takenBy(c, s, i) && takenBy(c, s, i) <= s.tide && tideIn(c, s).warn < 60)), i = s.slain.length >= bosses || !open.length ? end : open[(seed + s.slain.length) % Math.min(2, open.length)] ?? end, a = W[i], v = s.areas[i];
      const goal = s.ents.filter(e => e.kind === "enemy" && !e.dead && Math.floor(e.pack / 20) === i && c.enemies[e.type].rank !== "boss").sort((x, y) => dist(x, lead) - dist(y, lead))[0], to = goal ?? (v.awake ? { x: a.bossAt![0], z: a.bossAt![1] } : { x: a.at[0], z: a.at[1] });
      it[lead.id].sit = false; it[lead.id].move = dist(to, lead) > 3 ? norm(to.x - lead.x, to.z - lead.z) : undefined; } }
    step(c, s, it); big = Math.max(big, s.ents.length); for (const e of s.events) { if (e.k === "death" && ps.some(p => p.id === e.dst)) deaths++; if (e.k === "wipe") wipes++; if (e.k === "slain") log.push(`${e.name}@${(s.tick / TPS / 60).toFixed(1)}`); if (e.k === "drop") { items += e.drop!.items.length; chase += e.drop!.items.filter(x => x.q === 3).length; } }
    s.drops = []; }
  return { phase: s.phase, slain: s.slain.length, xp: s.xp, mins: s.tick / TPS / 60, level: s.level, relics: s.relics.length, deaths, wipes, items, chase, big, log, s };
}

/** Charter section 3 is written for equal levels, no gear and no difficulty setting. */
export function plain(c: Content): Content { const p = structuredClone(c); p.match.grow = { hp: 0, dmg: 0 }; p.progress.ease = p.progress.ease.map(() => 1); p.progress.stages[0].hp = p.progress.stages[0].dmg = 1; return p; }
