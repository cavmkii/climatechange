import { expect, test } from "vitest";
import raw from "../packages/content/game.json"; import { Content } from "../packages/content/schema.ts";
import { arenas, faults, height, lay } from "../packages/sim/layout.ts"; import { create, hash, players, step, wake, engaged, type State } from "../packages/sim/sim.ts";
const c = Content.parse(raw), N = Array.from({ length: 24 }, (_, i) => 1 + i * 4099);
test("every valley tried can be played", () => { for (const n of N) { const w = lay(c, n); expect(faults(w), `valley ${n}`).toEqual([]); expect(w.world.land).toBe(n); } }, 60000);
test("a number always gives the same valley, and different numbers don't", () => { const a = JSON.stringify(lay(structuredClone(c), 77).world); expect(JSON.stringify(lay(structuredClone(c), 77).world)).toBe(a); expect(JSON.stringify(lay(c, 78).world)).not.toBe(a); });
test("asking again from inside a valley works on the original content", () => { const w = lay(c, 5); expect(lay(w, 5)).toBe(w); expect(JSON.stringify(lay(w, 9).world)).toBe(JSON.stringify(lay(structuredClone(c), 9).world)); expect(lay(w, 0)).toBe(c); });
test("the checks notice a valley that is broken", () => {
  const w = lay(c, 3), bad = (f: (x: Content) => void) => { const x = structuredClone(w); f(x); return faults(x).length; }, b = w.world.areas.find(a => a.boss)!;
  expect(bad(x => { x.world.hills = []; })).toBeGreaterThan(0); expect(bad(x => { x.world.areas.pop(); x.world.areas = x.world.areas.filter(a => a.boss !== b.boss); })).toBeGreaterThan(0);
  expect(bad(x => { for (let i = 0; i < 24; i++) x.world.solids.push([b.bossAt![0] + Math.cos(i / 24 * 6.283) * 14, b.bossAt![1] + Math.sin(i / 24 * 6.283) * 14, 3]); })).toBeGreaterThan(0);
  expect(bad(x => { x.world.fires[1].at = [...b.at]; })).toBeGreaterThan(0);
});
test("every arena and both last bosses turn up", () => { const seen = new Set(N.concat(N.map(n => n + 1)).flatMap(n => lay(c, n).world.areas.map(a => a.boss))); for (const a of arenas(c)) expect(seen.has(a.boss)).toBe(true); });
/** The party in front of one boss, with only the ability asked for. */
const face = (boss: string, kind: string) => { const x = structuredClone(c) as any; const n = N.concat(N.map(k => k + 1)).find(k => lay(c, k).world.areas.some(a => a.boss === boss))!; x.enemies[boss].abilities = x.enemies[boss].abilities.filter((a: any) => a.kind === kind).map((a: any) => ({ ...a, first: 1 })); x.enemies[boss].dps = 0.0001; delete x.enemies[boss].addsAt;
  const s = create(x, ["warrior", "druid", "rogue", "ranger"].map(cls => ({ cls, name: cls })), 5, { land: n }), w = lay(x, n), i = w.world.areas.findIndex(a => a.boss === boss); s.slain = Array(w.world.areas[i].needs ?? 0).fill("x"); s.areas[i].gone = w.world.areas[i].camps.map((_, k) => k); wake(w, s, i); s.ents = s.ents.filter(e => e.kind === "player" || e.type === boss); const e = s.ents.find(e => e.type === boss)!; return { x, s, e, ps: players(s) }; };
const until = (x: any, s: State, kind: string) => { const hurt: Record<number, number> = {}; for (let t = 0; t < 400; t++) { step(x, s, {}); for (const e of s.events) if (e.k === "ouch") hurt[e.dst] = (hurt[e.dst] ?? 0) + e.n!; if (s.events.some(e => e.k === "land" && e.school === kind)) return hurt; } throw new Error("never landed"); };
test("smoke hurts everyone but those close to her", () => { const { x, s, e, ps } = face("comb", "ring"); ps.forEach((p, i) => { p.x = e.x + [2, 4, 10, 14][i]; p.z = e.z; p.maxHp = p.hp = 9999; }); const h = until(x, s, "ring"); expect([h[ps[2].id] > 5, h[ps[3].id] > 5]).toEqual([true, true]); expect(h[ps[1].id] ?? 0).toBeLessThan(1); });
test("high water is split between everyone inside, and worse if nobody is", () => {
  const dmg = (inside: number) => { const { x, s, e, ps } = face("lockkeeper", "share"); ps.forEach(p => { p.x = e.x + 6; p.z = e.z; p.maxHp = p.hp = 9999; }); for (let t = 0; t < 300 && !e.cast; t++) step(x, s, {}); ps.forEach((p, i) => { const inn = i < inside; p.x = e.cast!.at[0] + (inn ? 0 : 12); p.z = e.cast!.at[1]; }); const h = until(x, s, "share"); return ps.map(p => h[p.id] ?? 0); };
  const all = dmg(4), one = dmg(1), none = dmg(0); expect(one[0]).toBeGreaterThan(all[0] * 3); expect(one[1]).toBeLessThan(1); expect(none[1]).toBeGreaterThan(all[1] * 1.5); expect(engaged).toBeTruthy();
});
test("a run in a shuffled valley is the same on every PC", () => { const go = () => { const s = create(c, ["warrior", "druid"].map(cls => ({ cls, name: cls })), 8, { land: 1234 }); for (let i = 0; i < 400; i++) step(c, s, { [s.ents[0].id]: { move: [0, -1] } }); return hash(s); }; expect(go()).toBe(go()); });
test("ground is flat where bosses stand", () => { for (const n of N) { const w = lay(c, n); for (const a of w.world.areas) if (a.boss) for (const d of [[8, 0], [-8, 0], [0, 8], [0, -8]]) expect(Math.abs(height(w, a.bossAt![0] + d[0], a.bossAt![1] + d[1]) - height(w, a.bossAt![0], a.bossAt![1])), `${n} ${a.boss}`).toBeLessThan(1.5); } });
