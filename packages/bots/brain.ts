// Decides what a non-human party member does. Produces the same Intents a person's client does.
import type { Ability, Content } from "../content/schema.ts";
import { height } from "../sim/layout.ts";
import { type State, type Ent, type Intent, type V, T, blocked, holds, buried, depth, dist, engaged, get, inCombat, inCone, kit, ready, norm, players, rand, step } from "../sim/sim.ts";

import { lay } from "../sim/layout.ts";

export interface Mind { seen: Record<string, { at: number; miss: boolean }>; }
export const mind = (): Mind => ({ seen: {} });

/** Pact rules, easiest for the computer to keep first. */
const KEEPS = ["dive", "drink", "quiet", "caught", "still", "full", "far", "switch"];
/** Notice something `slow` seconds after a human might. Once in a while, don't notice at all. */
function noticed(c: Content, s: State, m: Mind, key: string, slow: number, canMiss: boolean) {
  const k = m.seen[key] ??= { at: s.tick + T((c.bots.react * (0.7 + rand(s) * 0.9)) * s.tune.react + slow + (c.bots.late && rand(s) < c.bots.late.odds ? c.bots.late.secs * (0.5 + rand(s)) : 0)), miss: canMiss && rand(s) < c.bots.miss * s.tune.react };
  return !k.miss && s.tick >= k.at;
}
/** The way out of the water: the nearest dry ground, or if there's none close by, towards the last boss, which is always dry. */
const ROUND: V[] = [[1, 0], [0.924, 0.383], [0.707, 0.707], [0.383, 0.924], [0, 1], [-0.383, 0.924], [-0.707, 0.707], [-0.924, 0.383], [-1, 0], [-0.924, -0.383], [-0.707, -0.707], [-0.383, -0.924], [0, -1], [0.383, -0.924], [0.707, -0.707], [0.924, -0.383]];
function ashore(c: Content, s: State, me: Ent): V {
  for (const far of [3, 6, 10, 15, 22, 30]) { let best: V | undefined, h = s.water - c.rules.wade; for (const d of ROUND) { const x = me.x + d[0] * far, z = me.z + d[1] * far, y = height(c, x, z); if (y > h && dist({ x, z }, { x: c.world.center[0], z: c.world.center[1] }) < c.world.radius) { h = y; best = d; } } if (best) return best; }
  const high = c.world.areas.find(a => a.needs)!.at; return norm(high[0] - me.x, high[1] - me.z);
}
export function think(c: Content, s: State, me: Ent, m: Mind, leader: Ent, slot: number): Intent {
  if (me.offers.length) return { trick: me.offers[0][s.slain.length % me.offers[0].length] };
  if (me.dead) return {};
  if (s.tick % 400 === 0) m.seen = {};
  const foes = engaged(s), abil = kit(c, me), at = (f: (a: Ability) => unknown) => abil.findIndex(a => a.level <= me.level && f(a)), role = c.classes[me.type].role;
  const party = players(s).filter(p => !p.dead);
  const go = (x: number, z: number, stop: number): V | undefined => { const d = dist(me, { x, z }); return d > stop ? norm(x - me.x, z - me.z) : undefined; };
  const wet = depth(c, s, me) > c.rules.wade && s.water > 0;
  const trap = buried(c, s, me), out = trap >= 0 ? norm(me.x - c.world.areas[trap].at[0] + 0.01, me.z - c.world.areas[trap].at[1]) : undefined;
  if (out) return { move: out };
  if (!foes.length) {
    const side = [[-1.6, 1.8], [1.6, 1.8], [0, 3.2]][slot % 3], fx = leader.fx, fz = leader.fz;
    const far = dist(me, leader) > (me.moving ? 2.5 : 5);
    const move = far ? go(leader.x - fx * side[1] - fz * side[0], leader.z - fz * side[1] + fx * side[0], 1) : undefined;
    const hurt = me.hp < me.maxHp * 0.95 || (!c.classes[me.type].builds && !c.classes[me.type].balance && me.res < 85);
    let bind: string[] | undefined; if (c.classes[me.type].pacts && !inCombat(s, me)) { const want = s.slain.filter(k => c.pacts[k]).sort((a, b) => KEEPS.indexOf(c.pacts[a].rule.kind) - KEEPS.indexOf(c.pacts[b].rule.kind)).slice(0, holds(c, s, me)); if (want.join() !== me.pacts.join()) bind = want; }
    return { move, ...(me !== leader && leader.riding !== me.riding && { ride: leader.riding }), sit: !move && !leader.riding && hurt && me.sit < 0 && !inCombat(s, me), ...(bind && { bind }) };
  }
  const it: Intent = {};
  // Get out of the bad first.
  let danger = false;
  for (const e of foes) if (e.cast) { const a = c.enemies[e.type].abilities[e.cast.ab], key = `${e.id}:${e.cast.start}:dodge`;
    if (a.kind === "circle") { const p = { x: e.cast.at[0], z: e.cast.at[1] }; if (dist(me, p) < a.radius! + 0.8 && noticed(c, s, m, key, 0, true)) { const d = norm(me.x - p.x + 0.01 * (slot + 1), me.z - p.z + 0.01); it.move = d; danger = true; } }
    // Two that work the other way round: get close to it, or get in with the others.
    if (a.kind === "ring" && dist(me, e) > a.radius! - 1 && noticed(c, s, m, key, 0, true)) { it.move = go(e.x, e.z, 1); danger = true; }
    if (a.kind === "share" && noticed(c, s, m, key, 0, true)) { it.move = go(e.cast.at[0], e.cast.at[1], a.radius! - 1.2); danger = true; }
    if (a.kind === "cone" && inCone(e, me, e.cast.dir, a.range + 1) && noticed(c, s, m, key, 0, true)) { const rx = me.x - e.x, rz = me.z - e.z, side = rx * -e.cast.dir[1] + rz * e.cast.dir[0] >= 0 ? 1 : -1; it.move = norm(-e.cast.dir[1] * side - e.cast.dir[0] * 0.7, e.cast.dir[0] * side - e.cast.dir[1] * 0.7); danger = true; } }

  const grabs = (e: Ent) => party.some(p => p.held?.by === e.id) ? 0 : 1; // free people first
  const main = [...foes].sort((a, b) => grabs(a) - grabs(b) || (c.enemies[a.type].rank ? 1 : 0) - (c.enemies[b.type].rank ? 1 : 0) || a.hp - b.hp);
  const lt = get(s, leader.target);
  let tgt = me !== leader && lt && !lt.dead && lt.kind === "enemy" && lt.engaged >= 0 ? lt : main[0];
  const tank = party.find(p => c.classes[p.type].role === "tank");
  if (me === tank) { // pick up whatever isn't looking at the tank, else hold the biggest one
    const loose = foes.filter(e => e.target && e.target !== me.id).sort((a, b) => dist(a, me) - dist(b, me));
    const big = [...foes].sort((a, b) => b.maxHp - a.maxHp)[0];
    tgt = loose[0] ?? (foes.length > 1 && s.tick % T(6) < T(3) ? main[0] : big);
  }
  const grip = foes.find(e => !grabs(e)); if (grip && me !== leader && noticed(c, s, m, `${grip.id}:grip:${grip.cds[0]}`, 0.6, false)) tgt = grip;
  it.target = tgt.id; it.attack = role !== "damage" || !tank || me === leader || s.tick - tgt.engaged >= T(1.5);
  const pair = c.classes[me.type].balance, use = (i: number) => { const tilt = i >= 0 ? abil[i].tilt ?? 0 : 0; if (pair && (me.res + tilt >= 97 || me.res + tilt <= 3) && !me.boons.includes("k_filter")) return false; if (i >= 0 && blocked(c, s, { ...me, target: tgt.id, moving: !!it.move, ally: it.ally ?? me.ally }, i) === "") { it.cast = i; return true; } return false; };

  if (!danger && s.fruit.length && me.hp < me.maxHp * 0.65) { const f = s.fruit.find(f => !f.had.includes(me.id) && dist(f, me) < 10); if (f && me !== tank) { it.move = go(f.x, f.z, 1); danger = !!it.move; } }
  if (wet && !danger) { it.move = ashore(c, s, me); danger = true; }
  // The nearest person who isn't tanking picks up the fallen.
  const down = players(s).filter(p => p.dead).sort((a, b) => dist(a, me) - dist(b, me))[0];
  if (down && !danger && me !== tank) { const near = party.filter(p => p !== tank).sort((a, b) => dist(a, down) - dist(b, down))[0]; if (near === me) { it.move = go(down.x, down.z, 1.8); if (!it.move && !me.cast) return { target: tgt.id }; if (it.move) return it; } }

  // Interrupts. Staggered, so two people rarely waste them on the same cast.
  const kick = at(a => a.interrupt);
  if (kick >= 0 && grip === tgt && blocked(c, s, me, kick, tgt.id) === "") { it.cast = kick; return it; }
  if (kick >= 0) for (const e of foes) if (e.cast && c.enemies[e.type].abilities[e.cast.ab].interruptible) {
    const slow = role === "tank" ? 0.5 : 0.8 + slot * 0.25;
    if (noticed(c, s, m, `${e.id}:${e.cast.start}:kick`, slow, true) && blocked(c, s, me, kick, e.id) === "") { it.target = e.id; it.cast = kick; return it; } }

  // Stand somewhere sensible.
  const melee = c.classes[me.type].melee, gap = dist(me, tgt);
  if (!danger) {
    if (melee) { if (me === tank || !tank || foes.length > 1 || tgt.target === me.id) { if (gap > 2.6 + tgt.r) it.move = go(tgt.x, tgt.z, 1); } else it.move = go(tgt.x - tgt.fx * (tgt.r + 1.6) + tgt.fz * 0.6, tgt.z - tgt.fz * (tgt.r + 1.6) - tgt.fx * 0.6, 1.2); }
    else { if (gap > 20) it.move = go(tgt.x, tgt.z, 1);
      else if (!me.cast) for (const o of party) if (o !== me && dist(o, me) < 4 && !c.classes[o.type].melee && slot % 2) it.move = norm(me.x - o.x + 0.1, me.z - o.z); }
  }
  if (me.cast && !danger) { it.move = undefined; return it; }
  const open = (name: string) => !tgt.setups[name] && !((tgt.locks[name] ?? 0) > s.tick);
  const PAY = at(a => a.consumes), SET = at(a => a.sets), pays = () => { if (PAY < 0) return false; const n = ready(c, s, me, abil[PAY], tgt); return !!n && noticed(c, s, m, `${tgt.id}:${n}:${tgt.setups[n].start}`, 0.15, true) && use(PAY); };
  /** The two abilities a subclass adds, and those from pacts, used by what they do instead of by name. */
  const extra = () => { const low = [...party].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0], worst = low.hp / low.maxHp, big = !!c.enemies[tgt.type].rank || foes.length > 2, sore = party.filter(p => p.hp / p.maxHp < 0.75).length;
    return abil.some((a, i) => { if (!(a.sub || a.pact || a.trainer) || a.level > me.level) return false; const b = a.buff;
      if (a.flip) return !!pair && Math.abs(me.res - 50) > 28 && use(i); if (a.push && a.on === "enemy" && !c.enemies[tgt.type].rank && tgt.target !== me.id) return false;
      if (a.radius && a.on === "self") { const near = foes.filter(e => dist(e, me) < a.radius! + e.r); return (a.weak ? near.some(e => c.enemies[e.type].rank) || near.length > 2 : role !== "tank" && near.some(e => e.target === me.id || (e.cast && c.enemies[e.type].rank === "boss" && c.enemies[e.type].abilities[e.cast.ab].kind === "circle"))) && use(i); }
      if (a.leap && a.on === "ally" && (worst > 0.45 || low === me || dist(low, me) > 12)) return false; if (a.taunt && a.jump && me !== tank) return false; if (a.recall && !abil.some((x, j) => x.pact && me.cds[j] > s.tick + T(4))) return false; if (a.vent && me.unrest < 2) return false;
      if (a.on === "ally") { if (worst > 0.7) return false; const was = it.ally; it.ally = low.id; if (use(i)) return true; it.ally = was; return false; }
      if (a.on === "self") return !!(a.healParty || b?.hot ? sore > 1 || worst < 0.5 : b?.dmg ? big && gap < 24 : b?.taken ? worst < 0.6 && big : big) && use(i);
      if (a.execute) return tgt.hp < tgt.maxHp * 0.35 && use(i); if (a.consumes) return !!ready(c, s, me, a, tgt) && use(i); if (a.pull && !a.taunt && foes.length < 2) return false; if (a.pull && a.taunt && me !== tank) return false; if (a.sets && !open(a.sets)) return false; return use(i); }); };
  const guard = at(a => a.on === "self" && (a.buff?.taken ?? 1) < 1), hurt = me.hp / me.maxHp;

  if (role === "tank") {
    if (me === tank && party.length > 1 && tgt.target && tgt.target !== me.id && use(at(a => a.taunt))) return it;
    if (hurt < 0.45 && use(guard)) return it;
    if (pays()) return it;
    if (SET >= 0 && open(abil[SET].sets!) && use(SET)) return it;
    if (extra()) return it;
    if ((foes.length > 1 || me.res > 80) && use(PAY)) return it;
    return it;
  }
  if (role === "healer") {
    const by = [...party].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp), low = by[0], f = low.hp / low.maxHp, big = at(a => a.heal), hot = at(a => a.buff?.hot);
    if (party.filter(p => p.hp / p.maxHp < 0.72).length >= 2 && use(at(a => a.healParty))) return it;
    it.ally = low.id;
    if (f < 0.68 && use(big)) return it;
    const worn = hot >= 0 && by.find(p => p.hp / p.maxHp < 0.9 && !p.auras.some(a => a.name === abil[hot].buff!.name)); if (worn) { it.ally = worn.id; if (use(hot)) return it; }
    if (extra()) return it; it.ally = low.id; if (f < 0.8 && use(big)) return it;
    if (pays()) return it;
    if (SET >= 0 && open(abil[SET].sets!) && use(SET)) return it;
    if (party.length === 1 && use(PAY)) return it;
    return it;
  }
  // Damage classes give the tank a moment before opening up.
  if (tank && me !== leader && s.tick - tgt.engaged < T(1.5)) return it;
  if (hurt < 0.4 && foes.some(e => e.target === me.id) && use(guard)) return it;
  if (pair) { const by = [...party].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp), f = by[0].hp / by[0].maxHp, wild = me.res > 50 + pair.band; it.ally = by[0].id;
    if ((me.res > 84 || f < 0.45) && use(at(a => a.center))) return it;
    if ((wild || (f < 0.7 && me.res > 35)) && use(at(a => a.by === "rest" && (a.heal || a.healParty) && !a.center))) return it; }
  if (gap > 7 && use(at(a => a.leap))) return it;
  if (pays()) return it;
  if (SET >= 0 && open(abil[SET].sets!) && use(SET)) return it;
  if (extra()) return it;
  const dot = abil.find(a => a.dot && !a.sub && !a.sets && a.level <= me.level); if (dot && !tgt.auras.some(a => a.name === dot.dot!.name) && tgt.hp > tgt.maxHp * 0.2 && use(abil.indexOf(dot))) return it;
  if (party.length === 1 && use(PAY)) return it;
  const wide = at(a => a.radius && !a.interrupt && !a.leap && !a.consumes && a !== abil[0]); if (wide >= 0 && (foes.length > 2 || (c.classes[me.type].builds && me.res > 55)) && use(wide)) return it;
  return it;
}

/** Run one tick: people act through `said`, the computer plays everyone else. Every browser in a match must call this the same way. */
export function drive(c: Content, s: State, minds: Record<number, Mind>, said: Record<number, Intent>) {
  c = lay(c, s.land);
  const ps = players(s), people = ps.filter(p => !p.bot), lead = people.find(p => !p.dead) ?? people[0] ?? ps[0], all: Record<number, Intent> = { ...said }; let n = 0;
  for (const p of ps) if (p.bot) { const it = think(c, s, p, minds[p.id] ??= mind(), lead, n++); all[p.id] = said[p.id]?.seat !== undefined ? { ...it, seat: said[p.id].seat } : it; }
  step(c, s, all);
}
