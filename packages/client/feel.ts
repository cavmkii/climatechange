// How the reworked classes look. Drawn only on this PC, so none of it can slow or change a shared match.
// Barbarian: red iron, broken ground, jagged shards. Weather mage: pale blue, forked arcs, turning wind.
import type { Ent } from "../sim/sim.ts"; import type { Effects } from "./fx.ts";
type At = { x: number; z: number };
export const REWORKED = ["barbarian", "weathermage"];
const RED = 0xff5a36, HOT = 0xffb070, BLOOD = 0xe0283a, SKY = 0x62c4e8, PALE = 0xdff4ff, ICE = 0xa8e4ff, DUST = 0x9a8260;
/** How much a press matters: 1 basic attack, 2 ability, 3 the class's biggest. */
export const weight = (id: string, swing: boolean) => swing ? 1 : ["thresher", "fromabove", "skyhammer", "supercell", "whiteout", "earsplit"].includes(id) ? 3 : 2;
const far = (a: Ent) => a.type === "weathermage";
/** What each relic does to the look of an ability. They pile up, so a party late in a run throws far more around than one at its start. */
const RELIC: Record<string, (v: Effects, H: (x: number, z: number) => number, a: Ent, b: Ent, big: number) => void> = {
  bucket: (v, _H, _a, b, k) => { v.hailstorm(b.x, b.z, 0x5fb9ee, 0.8 + k * 0.5, 6 + k * 5, false, true); v.ring(b.x, b.z, 0x5fb9ee, 3 + k, 0.5, 0.05); },
  fig: (v, _H, _a, b, k) => { v.ring(b.x, b.z, 0x7ecb5a, 1.3 + k * 0.6, 0.6); v.ring(b.x, b.z, 0x4f8f3a, 1.7 + k * 0.6, 0.6, 0.12); },
  fault: (v, _H, _a, b, k) => v.crack(b.x, b.z, 0xf2b45c, 2 + k * 0.9),
  ink: (v, H, _a, b, k) => v.shards(b.x, H(b.x, b.z) + 1.2, b.z, 0xe0283a, 3 + k * 3, { size: 0.12, out: 3, up: 6 }),
  cork: (v, _H, a, _b, k) => v.dome(a, 0xf0dcb0, 1.1 + k * 0.1, 0.45),
  kettle: (v, H, _a, b, k) => v.sparks(b.x, H(b.x, b.z) + 0.6, b.z, 0xf4f0e8, 6 + k * 5, { out: 1.2, up: 5, fall: -1, size: 0.4, d: 1.1, wide: 0.6 }),
  burr: (v, H, a, _b, k) => v.shards(a.x, H(a.x, a.z) + 1, a.z, 0xb8a078, 3 + k * 3, { size: 0.14, out: 4, up: 3 }),
  dice: (v, _H, a, b, k) => { if (far(a)) { v.arc(a, b, 0xffffff, 0.03 + k * 0.008, 0.4); return; } v.slash(a, b, 0xffffff, 1.9 + k * 0.4, false, -0.6, 0.12); },
  jar: (v, _H, a, b, k) => { for (let i = 0; i < 1 + k; i++) v.shot(b, a, 0xe0283a, { size: 0.1, arc: 0.6 + i * 0.3, d: 0.4, n: 2 }); },
  fuse: (v, H, _a, b, k) => v.sparks(b.x, H(b.x, b.z) + 0.6, b.z, 0xffa030, 8 + k * 6, { out: 1.6, up: 4.5, fall: -1, size: 0.24, d: 1.1, wide: 0.6 }),
  magpie: (v, H, _a, b, k) => v.shards(b.x, H(b.x, b.z) + 1, b.z, 0xffd24a, 3 + k * 3, { size: 0.12, out: 3, up: 6 }),
};
export function relics(v: Effects, H: (x: number, z: number) => number, own: string[], a: Ent, b: Ent, big: number) { for (const r of own) RELIC[r]?.(v, H, a, b, big); }

export function cast(v: Effects, H: (x: number, z: number) => number, id: string, a: Ent, b: Ent, all: Ent[], r: number): boolean {
  const y = H(b.x, b.z), mid = y + b.r * 2.4, round = (n: number, d: number, f: (p: At, i: number) => void, o: At = b) => { for (let i = 0; i < n; i++) f({ x: o.x + Math.cos(i / n * 6.283 + 0.4) * d, z: o.z + Math.sin(i / n * 6.283 + 0.4) * d }, i); };
  const chips = (n: number, size = 0.2, out = 5) => v.shards(b.x, mid, b.z, RED, n, { size, out, up: 5 }), dust = (p: At, n = 6) => v.sparks(p.x, H(p.x, p.z) + 0.2, p.z, DUST, n, { out: 1.8, up: 4, size: 0.5, d: 0.8 });
  switch (id) {
    // ---------- barbarian
    case "hack": case "side": v.slash(a, b, HOT, 1.9); chips(2, 0.12, 3); return true;
    case "splitter": v.slash(a, b, RED, 4.2, false, 1.35); v.slash(a, b, 0xffffff, 3.3, false, 1.35, 0.03); v.crack(b.x, b.z, RED, 3); chips(18, 0.28, 6); round(5, 0.9, p => dust(p)); v.ring(b.x, b.z, RED, 3, 0.35); v.flare(b.x, mid, b.z, RED, 60); return true;
    case "bellow": for (let i = 0; i < 4; i++) v.ring(a.x, a.z, i % 2 ? HOT : RED, 3 + i * 1.6, 0.42, i * 0.05); round(8, 1.6, p => dust(p, 3), a); return true;
    case "pounce": v.ring(b.x, b.z, RED, 5, 0.45); v.ring(b.x, b.z, 0xffffff, 3, 0.3); v.crack(b.x, b.z, RED, 4); round(11, 1.8, p => dust(p, 9)); chips(18, 0.28, 6); v.flare(b.x, mid, b.z, RED, 70); return true;
    case "finish": v.slash(a, b, RED, 4.6, false, 1.2); v.slash(a, b, HOT, 4.2, false, -1.2, 0.06); v.crack(b.x, b.z, RED, 3.2); chips(20, 0.3, 7); v.ring(b.x, b.z, RED, 3.4, 0.35); v.flare(b.x, mid, b.z, RED, 70); return true;
    case "windmill": for (let i = 0; i < 3; i++) v.slash(a, b, i % 2 ? HOT : RED, r * (0.95 - i * 0.2), true, 0.14 - i * 0.14, i * 0.07); v.ring(a.x, a.z, RED, r, 0.5); round(14, r * 0.7, p => { dust(p, 6); v.shards(p.x, H(p.x, p.z) + 0.8, p.z, RED, 2, { size: 0.24, out: 4, up: 3 }); }, a); chips(12, 0.26, 6); v.flare(b.x, mid, b.z, RED, 60); return true;
    case "redharvest": v.slash(a, b, BLOOD, r * 1.05, true, 0.1); v.slash(a, b, HOT, r * 0.75, true, -0.15, 0.06); round(10, r * 0.6, p => v.shot(p, a, BLOOD, { size: 0.12, arc: 1.2, d: 0.35, n: 3 })); chips(10); return true;
    case "thresher": for (let i = 0; i < 3; i++) v.slash(a, b, i === 1 ? 0xffffff : RED, r * (1.05 - i * 0.22), true, 0.08, i * 0.08); v.ring(a.x, a.z, RED, r * 1.1, 0.7); v.crack(b.x, b.z, RED, r * 0.8); round(18, r * 0.75, p => { dust(p); v.shards(p.x, H(p.x, p.z) + 0.3, p.z, RED, 2, { size: 0.26, out: 2.5, up: 6 }); }, a); v.flare(b.x, mid, b.z, RED, 130); return true;
    case "trophy": v.slash(a, b, BLOOD, 3.2, false, 0.8); v.slash(a, b, BLOOD, 3.2, false, -0.8, 0.07); v.slash(a, b, 0xffffff, 2.4, false, 0, 0.13); chips(12); return true;
    case "fromabove": v.boom(b.x, b.z, RED, 6); v.crack(b.x, b.z, RED, 5.5); round(14, 3.2, p => dust(p, 8)); chips(26, 0.3, 8); return true;
    case "warsong": for (let i = 0; i < 3; i++) v.ring(a.x, a.z, i === 1 ? HOT : RED, 6 + i * 2, 0.6, i * 0.09); for (const p of all) { v.pillar(p.x, p.z, RED, 0.6, 4, 0.7); v.motes(p, HOT, 14); } return true;
    case "earsplit": for (let i = 0; i < 6; i++) v.ring(a.x, a.z, i % 2 ? 0xffffff : RED, r * (0.4 + i * 0.13), 0.5, i * 0.045); v.crack(a.x, a.z, RED, r * 0.7); round(14, r * 0.6, p => dust(p, 4), a); return true;
    // ---------- weather mage
    case "spark": v.arc(a, b, SKY, 0.03); v.sparks(b.x, mid, b.z, PALE, 5, { out: 3, up: 2, size: 0.15, d: 0.35 }); return true;
    case "downpour": v.cloud(b.x, b.z, 0x4a6a80, 2.6, 1.3); v.pillar(b.x, b.z, SKY, 1.9, 7, 0.75); v.arc(a, b, SKY, 0.05); v.flare(b.x, mid, b.z, SKY, 50); round(6, 1.6, p => v.sparks(p.x, H(p.x, p.z) + 0.2, p.z, PALE, 6, { out: 2, up: 5, fall: 13, size: 0.24, d: 0.6 })); v.hailstorm(b.x, b.z, 0x5fb9ee, 1.7, 46, false, true); v.ring(b.x, b.z, SKY, 2.8, 0.5); v.ring(b.x, b.z, PALE, 2, 0.5, 0.18); v.sparks(b.x, y + 0.2, b.z, 0x5fb9ee, 22, { out: 4, up: 4.5, fall: 13, size: 0.2, d: 0.6 }); return true;
    case "calm": v.swirl(b.x, b.z, PALE, 2, 5, 0.6); v.pillar(b.x, b.z, PALE, 1.2, 5, 0.35); v.ring(b.x, b.z, PALE, 4, 0.35); v.ring(b.x, b.z, SKY, 3, 0.35, 0.07); v.flare(b.x, mid, b.z, PALE, 60); v.arc(a, b, PALE, 0.05); return true;
    case "fork": v.strike(b.x, b.z, PALE, 0.12); v.strike(b.x, b.z, SKY, 0.06, 0.05); round(5, 2.6, (p, i) => v.arc(b, p, i % 2 ? PALE : SKY, 0.035)); v.ring(b.x, b.z, SKY, 2.6, 0.3); return true;
    case "tailwind": v.ring(a.x, a.z, PALE, 9, 0.6); for (const p of all) { v.swirl(p.x, p.z, PALE, 1, 3, 0.9); v.motes(p, SKY, 10); } return true;
    case "hail": v.cloud(b.x, b.z, 0x5a7488, r, 1.6); v.hailstorm(b.x, b.z, PALE, r, 60); v.ring(b.x, b.z, SKY, r, 0.8); round(8, r * 0.6, p => v.spikes(p.x, p.z, ICE, 0.4, 3, 0.8)); return true;
    case "balllight": v.shot(a, b, PALE, { size: 0.5, d: 0.32, n: 26 }); v.arc(a, b, SKY, 0.05); round(5, 1.9, p => v.arc(b, p, PALE, 0.03, 0.3)); return true;
    case "frontride": v.swirl(a.x, a.z, PALE, 1.5, 4, 0.9); round(6, 2.4, p => v.arc(a, p, SKY, 0.04), a); v.pillar(a.x, a.z, SKY, 1, 5, 0.6); return true;
    case "skyhammer": v.cloud(b.x, b.z, 0x3c5064, r * 0.9, 1.4); v.strike(b.x, b.z, PALE, 0.26); v.strike(b.x, b.z, SKY, 0.12, 0.07); v.boom(b.x, b.z, SKY, r); v.crack(b.x, b.z, SKY, r * 0.8); round(7, r * 0.8, p => v.arc(b, p, PALE, 0.05)); return true;
    case "supercell": v.cloud(b.x, b.z, 0x2c3c50, r * 1.1, 2.2); v.swirl(b.x, b.z, SKY, r * 0.7, 9, 1.4); v.boom(b.x, b.z, SKY, r); v.strike(b.x, b.z, PALE, 0.24); round(10, r * 0.65, (p, i) => v.strike(p.x, p.z, i % 2 ? PALE : SKY, 0.09, 0.08 + i * 0.075)); v.crack(b.x, b.z, SKY, r * 0.75); return true;
    case "coldsnap": v.spikes(b.x, b.z, ICE, r * 0.75, 22, 1.7); v.ring(b.x, b.z, PALE, r, 0.35); v.scorch(b.x, b.z, ICE, r, 2, 0.4); v.shards(b.x, mid, b.z, ICE, 16, { size: 0.2, out: 6, up: 4 }); return true;
    case "whiteout": v.cloud(b.x, b.z, 0x8aa4b8, r, 1.8); v.swirl(b.x, b.z, PALE, r * 0.7, 5, 1.3); v.hailstorm(b.x, b.z, PALE, r, 54); v.spikes(b.x, b.z, ICE, r * 0.7, 26, 1.7); v.scorch(b.x, b.z, PALE, r, 2.6, 0.4); return true;
  }
  return false;
}
/** A payoff landing on its setup. `chain` is how many the party has landed in a row. */
export function payoff(v: Effects, H: (x: number, z: number) => number, cls: string, b: Ent, hue: string, chain: number) {
  const k = 1 + Math.min(6, chain) * 0.16, y = H(b.x, b.z) + b.r * 2.4, n = 6 + Math.min(6, chain);
  v.ring(b.x, b.z, hue, 6 * k, 0.65); v.ring(b.x, b.z, "#ffffff", 4 * k, 0.4); v.ring(b.x, b.z, cls === "barbarian" ? RED : SKY, 7.5 * k, 0.75, 0.06); { const own = cls === "barbarian" ? RED : SKY; v.pillar(b.x, b.z, own, 1.4 * k, 11 * k, 0.7); v.pillar(b.x, b.z, "#ffffff", 0.5 * k, 11 * k, 0.45); v.flare(b.x, y, b.z, own, 170); }
  if (cls === "barbarian") { v.crack(b.x, b.z, RED, 4.2 * k); v.shards(b.x, y, b.z, RED, 26, { size: 0.32, out: 9, up: 8 }); v.shards(b.x, y, b.z, hue, 12, { size: 0.24, out: 7, up: 9 }); }
  else { for (let i = 0; i < n; i++) { const t = i / n * 6.283, d = 3.4 * k, p = { x: b.x + Math.cos(t) * d, z: b.z + Math.sin(t) * d }; v.arc(b, p, i % 2 ? PALE : hue, 0.06, 0.35); if (i % 2) v.strike(p.x, p.z, PALE, 0.08, i * 0.04); } v.strike(b.x, b.z, PALE, 0.22); v.swirl(b.x, b.z, SKY, 2.2 * k, 6 * k, 0.8); }
  if (chain >= 3) { v.ring(b.x, b.z, hue, 14 * k, 1); v.ring(b.x, b.z, "#ffffff", 11 * k, 0.9, 0.1); }
}
