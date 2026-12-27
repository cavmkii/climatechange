// Pure game rules. No clock, network, rendering or Math.random. 20 ticks per second.
import { height, lay } from "./layout.ts";
import type { Content, Ability, EnemyAbility, Mods, Pact, Trick } from "../content/schema.ts";

import { type Drop, type Item, autoPicks, effectOf, known, legal, need, openSlots, order, rollBoss, rollDrop, rollPurse, rollItem, takes } from "./progress.ts";

export const TPS = 20;
export const T = (s: number) => Math.round(s * TPS);
export type V = [number, number];
export interface Intent { move?: V; cast?: number; target?: number; ally?: number; sit?: boolean; /** Start walking home with everything you have found, or change your mind. */ home?: boolean;
  /** Start or stop the basic attack. */ attack?: boolean; /** Get on the mount, or off it. */ ride?: boolean; /** Take everything from a body. */ grab?: number; /** Take one thing from a body: an item's id, "scrap" or "flask". */ take?: [number, string]; drink?: boolean; build?: { picks: string[]; gear: Item[]; learned?: string[]; ride?: boolean };
  /** Throw yourself this way. */ dive?: V; /** Hold these pacts and no others, by boss. Out of combat. */ bind?: string[]; /** Put this boss next in the party's plan, or take it out. */ mark?: string; /** Pin this storied piece, or nothing with "". */ wish?: string; /** Take this trick from the oldest offer. */ trick?: string;
  /** A person takes over this character (`Member`), or lets go of it (null). */ seat?: Member | null }
interface Aura { name: string; src: number; end: number; next: number; taken?: number; hot?: number; dps?: number; speed?: number; dmg?: number; thorns?: number }
export interface Cast { start: number; end: number; ab: number; target: number; at: V; dir: V }
export interface Ent {
  id: number; kind: "player" | "enemy"; type: string; name: string; x: number; z: number; fx: number; fz: number; r: number;
  hp: number; maxHp: number; res: number; dead: boolean; diedAt: number; target: number; ally: number; moving: boolean;
  gcd: number; cds: number[]; cast: Cast | null; queued: number; queuedAt: number; auto: boolean; swing: number; swingLen: number; sulk: { who: "rage" | "rest"; until: number } | null; bot: boolean; flasks: number; flaskAt: number; sit: number;
  auras: Aura[]; setups: Record<string, { src: number; start: number; end: number; /** A relic let one combo use it without using it up. */ used?: true }>; locks: Record<string, number>; stun: number; silence: number;
  threat: Record<number, number>; forced: number; forcedEnd: number; engaged: number; home: V; pack: number; leg: number; adds: number; summoned: boolean; evade: boolean; level: number; bar: number; /** Level of the saved character behind a companion; 0 for hired help. */ own: number; plan: string[]; who: string; boons: string[]; gear: Item[]; held: { by: number; until: number } | null; rescue: number; falls: number; dive: { until: number; dir: V } | null; diveAt: number; /** Pacts held, by boss; how restless they are; and when that last changed. */ pacts: string[]; unrest: number; unrestAt: number; /** When this person last moved, last used an ability, and whom they last struck. Kept only while a pact is held. */ moved: number; spoke: number; /** When they were last near an enemy, and last below full. */ beside: number; spent: number; prey: number; /** When this person started heading home, or -1. */ going: number; /** The storied piece this person has pinned, and how many times each piece's boss has died without dropping it while pinned. */ wish: string; dry: Record<string, number>; /** Pinned pieces whose boss died without dropping them this run. */ near: string[]; /** Tricks in use: the ones kept for good and equipped, then those taken this run. Then the choices still open, oldest first. */ tricks: string[]; kept: string[]; offers: string[][]; /** The level this character had when levels went to 20, or 0; what a trainer has taught it; whether it has a mount, and is on it. */ old: number; learned: string[]; canRide: boolean; riding: boolean;
}
export interface Fight { name: string; type: string; start: number; end: number; won: boolean; dmg: Record<number, number>; heal: Record<number, number>; taken: Record<number, number>; bonus: Record<number, number>; combos: Record<number, number>; kicks: Record<number, number>; deaths: { id: number; by: string; at: number }[] }
export interface Ev { k: string; src: number; dst: number; n?: number; name?: string; combo?: string; school?: string; drop?: Drop }
export interface Tune { enemyHp: number; enemyDmg: number; combo: number; gcd: number; react: number }
export interface State {
  tick: number; rng: number; next: number; ents: Ent[]; events: Ev[]; fight: Fight | null; last: Fight | null; tune: Tune;
  /** What new enemies spawn at: the average of the people playing. */ level: number; stage: number; xp: number; drops: Drop[]; /** Relics won so far. */ relics: string[]; /** Which relic each boss guards this run. */ prizes: Record<string, string>; /** The order the party means to take the bosses in. Anyone can change it. */ route: string[]; phase: "run" | "won" | "lost"; water: number; /** What is coming this run, and which wave of it takes each boss. A boss that isn't here is safe. */ forecast: string; doom: Record<string, number>; /** Rewards that open only if the last boss dies, as places in `match.purse`. */ purse: number[]; /** Times the whole party has fallen this run. */ fell: number;
  /** Which numbered valley this run is in. */ land: number; areas: Area[]; /** Bosses killed, in order. */ slain: string[]; /** Times the whole party fell since the last boss died. */ tries: number; /** How many tides have been set off, when each was, and seconds added to each one's warning. */ tide: number; tideAt: number[]; delay: number[]; /** Strikes still to come. */ later: { at: number; src: number; e: number; x: number; z: number; secs: number; r: number; id: string }[]; /** Ground that hurts enemies. */ pools: { src: number; id: string; name: string; x: number; z: number; r: number; next: number; end: number; dps: number; sets?: string }[]; /** Fruit on the ground, and who has had some. */ fruit: { src: number; x: number; z: number; end: number; left: number; heal: number; had: number[] }[];
}
/** What has happened to one area. Its enemies exist only while someone is near. `gone` lists camps that are dead for good. */
export interface Area { awake: boolean; gone: number[]; slain: boolean; drowned: boolean }
/** On the harder stages bosses never weaken, and falling too often ends the run. */
export const strict = (c: Content, s: State) => !!c.progress.stages[s.stage].strict;
/** Bosses give a little ground each time the whole party falls. */
export const worn = (c: Content, s: State) => strict(c, s) ? 1 : Math.max(c.match.worn.least, 1 - c.match.worn.each * s.tries);
/** Better loot the more bosses you have killed this run, a little worse for each time everyone fell. */
export const luck = (s: State) => s.slain.length;

const sources = (c: Content, p: Ent): { mods?: Mods; ability?: string; set?: Record<string, any> }[] => [...p.boons.map(id => c.nodes.find(n => n.id === id)!), ...p.pacts.map(k => ({ mods: c.pacts[k].mods })), ...new Set(p.gear.map(g => effectOf(c, g)).filter(x => !!x)), ...p.tricks.map(id => c.tricks.find(t => t.id === id)!)]; // tricks come last, so they win;  wearing the same effect twice counts once
const kits = new Map<string, Ability[]>();
/** A class's six abilities, then its subclass's two, then one for each pact held, with any upgrades this player has picked applied. */
export function kit(c: Content, who: string | Ent, picks: string[] = [], old = 0, learned: string[] = []): Ability[] {
  if (typeof who === "string") return known(c, who, picks[0], old, learned);
  const was = Math.min(who.old, who.level), key = who.type + "," + was + "," + who.learned.join() + "," + who.boons.join() + "," + who.gear.map(g => g.effect ?? "").join() + "," + who.pacts.join() + "," + who.tricks.join(); let k = kits.get(key);
  if (!k) kits.set(key, k = [...kit(c, who.type, who.boons, was, who.learned), ...who.pacts.map(b => c.abilities.find(a => a.pact === b)!)].map(a => { const m: any = { ...a }; for (const b of sources(c, who)) if (b.ability === a.id) { const was = c.tricks.includes(b as Trick) ? m.buff : null; Object.assign(m, b.set); if (was && m.buff) m.buff = { ...m.buff, ...was }; } /* a trick adds to what gear and talents did to a buff */ for (const f in m) if (m[f] === null) delete m[f]; return m as Ability; }));
  return k;
}
const sums = new Map<string, Partial<Record<keyof Mods, number>>>();
/** Total of one modifier from talents, worn gear and the relics found this match. */
export const mod = (c: Content, s: State, p: Ent, k: keyof Mods) => {
  const key = p.boons.join() + "|" + p.pacts.join() + "|" + p.tricks.join() + "|" + p.gear.map(g => g.id + (g.effect ?? "") + JSON.stringify(g.stats)).join() + "|" + s.relics.join(); let m = sums.get(key);
  if (!m) { m = {}; if (sums.size > 400) sums.clear(); const put = (o?: Mods) => { for (const x in o) { const y = x as keyof Mods; m![y] = (m![y] ?? 0) + (o[y] ?? 0); } };
    for (const b of sources(c, p)) put(b.mods); for (const id of s.relics) put(c.relics.find(r => r.id === id)?.mods); for (const g of p.gear) for (const n in g.stats) { const st = c.gear.stats[n]; for (const e of [st, ...(st.also ?? [])]) put({ [e.mod]: g.stats[n] * e.per } as Mods); } for (const g of p.gear) put(c.gear.kinds.find(k => k.id === g.kind)?.mods); sums.set(key, m); }
  return m[k] ?? 0; };
/** The rule of a relic the party holds, if its kind is this one and it is about this setup. */
export function relic(c: Content, s: State, kind: string, setup?: string) { for (const id of s.relics) { const r = c.relics.find(x => x.id === id)?.rule; if (r && r.kind === kind && (!r.setup || r.setup === setup)) return r; } }
export const NEAR = 4;
/** The basic attack right now: a ranged class draws its melee weapon when the target is in its face. */
export function swingOf(c: Content, p: Ent, foe?: { x: number; z: number; r: number }): Ability { const a = kit(c, p)[0], b = c.classes[p.type].side; return b && foe && dist(p, foe) <= NEAR + foe.r ? { ...a, id: "side", name: p.gear.find(g => g.slot === "offhand")?.name.split(" of ")[0] ?? b.name, swing: b.swing, dmg: b.dmg, gain: b.gain, range: NEAR, mobile: true, radius: undefined } : a; }
const at = (p: number[], L: number) => p[0] + p[1] * L;
export const base = (c: Content, L: number) => ({ hp: at(c.curves.playerHp, L), dps: at(c.curves.playerDps, L), ehp: at(c.curves.enemyHp, L), edps: at(c.curves.enemyDps, L) });
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z));
export const norm = (x: number, z: number): V => { const l = Math.sqrt(x * x + z * z); return l > 1e-6 ? [x / l, z / l] : [0, 0]; };
export function rand(s: State) { // mulberry32, state kept in the world
  s.rng = (s.rng + 0x6d2b79f5) | 0; let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const get = (s: State, id: number) => s.ents.find(e => e.id === id);
export const players = (s: State) => s.ents.filter(e => e.kind === "player");
export const engaged = (s: State) => s.ents.filter(e => e.kind === "enemy" && !e.dead && e.engaged >= 0);
export const inCombat = (s: State, p: Ent) => s.ents.some(e => e.kind === "enemy" && !e.dead && e.engaged >= 0 && e.threat[p.id] !== undefined);
export const CONE = 0.64; // cosine of 50 degrees, so a 100 degree cone
export const inCone = (e: Ent, p: { x: number; z: number }, dir: V, range: number) => {
  const d = dist(e, p); if (d > range) return false; if (d < 0.4) return true;
  return ((p.x - e.x) * dir[0] + (p.z - e.z) * dir[1]) / d > CONE;
};
/** How many pacts this person can hold. */
export const holds = (c: Content, s: State, p: Ent) => { const R = c.rules.pact; return c.classes[p.type]?.pacts ? R.hold + (p.level >= R.more ? 1 : 0) + mod(c, s, p, "seats") : 0; };
/** What Unrest does right now, as shares added to damage dealt and taken. */
export function restless(c: Content, s: State, p: Ent) { if (!p.unrest) return { dmg: 0, taken: 0 }; const n = p.unrest * c.rules.pact.each * (1 - Math.min(1, mod(c, s, p, "calm"))), up = mod(c, s, p, "unrest"); return { dmg: up ? p.unrest * up : -n, taken: n }; }
/** The pact with this rule, if it is held. */
export const bound = (c: Content, p: Ent, kind: Pact["rule"]["kind"]) => p.pacts.find(k => c.pacts[k].rule.kind === kind);
/** Someone did what a pact forbids, or didn't do what it asks. */
function breach(c: Content, s: State, p: Ent, kind: Pact["rule"]["kind"]) {
  const k = bound(c, p, kind), R = c.rules.pact; if (!k || p.dead || (p.unrest && s.tick - p.unrestAt < T(R.grace))) return;
  p.unrest = Math.min(R.max, p.unrest + 1); p.unrestAt = s.tick; s.events.push({ k: "breach", src: p.id, dst: p.id, name: k, n: p.unrest });
}
function stepPacts(c: Content, s: State, p: Ent, fighting: boolean) {
  if (p.unrest && s.tick - p.unrestAt >= T(c.rules.pact.fade)) { p.unrest--; p.unrestAt = s.tick; }
  if (!p.pacts.length) return; if (!fighting) { p.moved = p.spoke = p.beside = p.spent = s.tick; p.prey = 0; } else if (p.moving) p.moved = s.tick;
  if (p.res < 99.5) p.spent = s.tick; if (engaged(s).some(e => dist(e, p) < 12 + e.r)) p.beside = s.tick;
  for (const [kind, at] of [["still", p.moved], ["quiet", p.spoke], ["far", p.beside], ["full", p.spent]] as const) { const k = bound(c, p, kind); if (k && s.tick - at >= T(c.pacts[k].rule.secs!)) { breach(c, s, p, kind); if (kind === "still") p.moved = s.tick; else if (kind === "quiet") p.spoke = s.tick; else if (kind === "far") p.beside = s.tick; else p.spent = s.tick; } }
}
/** The three tricks a boss offers this person. One they hold, can't use yet or would get nothing from gives way to another of their class's. */
export function offer(c: Content, p: Ent, boss: string, rnd: () => number): string[] {
  const all = c.tricks.filter(t => t.cls === p.type), k = kit(c, p), idle = (t: Trick) => { if (p.tricks.includes(t.id)) return true; if (!t.ability) return false; const a: any = k.find(x => x.id === t.ability); return !a || a.level > p.level || (t.set?.mobile && !a.cast) || Object.entries(t.set ?? {}).every(([x, v]) => JSON.stringify(a[x]) === JSON.stringify(v)); };
  const out = all.filter(t => t.from.includes(boss) && !idle(t)).map(t => t.id), rest = all.filter(t => !t.from.includes(boss) && !idle(t)).map(t => t.id);
  while (out.length < 3 && rest.length) out.push(rest.splice(Math.floor(rnd() * rest.length), 1)[0]); return out;
}
/** Seconds until an ability can be used, ignoring resource and range. */
export const wait = (s: State, e: Ent, a: Ability, i: number) => a.swing ? Math.max(0, e.swing - s.tick) / TPS : Math.max(0, e.cds[i] - s.tick, a.offGcd ? 0 : e.gcd - s.tick) / TPS;

function ent(s: State, kind: Ent["kind"], type: string, name: string, p: V, hp: number, r: number): Ent {
  const e: Ent = { id: s.next++, kind, type, name, x: p[0], z: p[1], fx: 0, fz: kind === "player" ? -1 : 1, r, hp, maxHp: hp, res: 0, dead: false, diedAt: 0, target: 0, ally: 0, moving: false, gcd: 0, cds: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], cast: null, queued: -1, queuedAt: 0, auto: false, swing: 0, swingLen: 1, sulk: null, bot: false, flasks: 0, flaskAt: 0, sit: -1, auras: [], setups: {}, locks: {}, stun: 0, silence: 0, threat: {}, forced: 0, forcedEnd: 0, engaged: -1, home: [p[0], p[1]], pack: -1, leg: 0, adds: 0, summoned: false, evade: false, level: 1, bar: 0, own: 0, plan: [], who: "", boons: [], gear: [], held: null, rescue: 0, falls: 0, dive: null, diveAt: 0, going: -1, pacts: [], unrest: 0, unrestAt: 0, moved: 0, spoke: 0, beside: 0, spent: 0, prey: 0, wish: "", dry: {}, near: [], tricks: [], kept: [], offers: [], old: 0, learned: [], canRide: false, riding: false };
  s.ents.push(e); return e;
}
/** Low-level enemies are softer, because low-level characters have few abilities. */
export const ease = (c: Content, L: number) => c.progress.ease[L - 1] ?? 1;
function spawnEnemy(c: Content, s: State, type: string, p: V, pack: number, level: number) {
  const d = c.enemies[type], e = ent(s, "enemy", type, d.name, p, Math.round(base(c, level).ehp * d.hp * s.tune.enemyHp * c.progress.stages[s.stage].hp * ease(c, level) * (d.rank === "boss" ? (1 + c.match.grow.hp * s.slain.length) * worn(c, s) : 1) * (grouped(s) ? 1 + Math.max(0, players(s).length / c.match.crowd.from - 1) * c.match.crowd.hp : c.match.alone.hp * (d.rank === "boss" ? c.match.alone.boss : 1))), 0.5 * d.size);
  e.pack = pack; e.level = level; return e;
}
export const defaultTune = (): Tune => ({ enemyHp: 1, enemyDmg: 1, combo: 1, gcd: 1, react: 1 });
export interface Member { cls: string; name: string; picks?: string[]; gear?: Item[]; level?: number; xp?: number;
  /** The person this character belongs to. */ who?: string; /** Played by the computer. Assumed when there are no picks. */ bot?: boolean; /** A pinned storied piece, and the near misses so far. */ wish?: string; dry?: Record<string, number>; /** Tricks kept for good that are equipped. */ tricks?: string[]; /** See `Ent`. */ old?: number; learned?: string[]; ride?: boolean }
/** The people playing. With none, the first in line stands in. */
export const leads = (s: State) => { const ps = players(s), h = ps.filter(p => !p.bot); return h.length ? h : ps.slice(0, 1); };
/** Set the match level from the people playing, then bring companions within range of it. Hired help wears as many plain items as the first person does. */
function muster(c: Content, s: State) {
  const h = leads(s), R = c.progress.companion, r = () => rand(s); s.level = Math.round(h.reduce((a, p) => a + p.level, 0) / h.length);
  for (const p of players(s)) if (p.bot && !h.includes(p)) {
    p.level = Math.max(1, Math.min(c.progress.maxLevel, Math.max(s.level - R.behind, Math.min(s.level + R.ahead, p.own))));
    const old = Math.min(p.old, p.level); p.boons = autoPicks(c, p.type, p.level, r, legal(c, p.type, p.level, p.plan, old), old); if (!p.who) p.learned = c.abilities.filter(a => a.cls === p.type && a.trainer && a.level <= p.level).map(a => a.id); if (p.boons.length > p.plan.length) p.plan = p.boons;
    if (!p.who) while (p.gear.length < h[0].gear.length) p.gear.push(rollItem(c, p.type, order(c)[p.gear.length], 1, r));
  }
  for (const p of players(s)) resize(c, s, p);
}
/** Everyone playing earns XP, and anyone below the group's level earns more. Levels arrive mid-match, with full health and whatever they unlock. */
export function gain(c: Content, s: State, n: number) {
  s.xp += n; let up = false; const top = c.progress.maxLevel;
  for (const p of leads(s)) { if (p.level < top) p.bar += n * (1 + c.progress.catchUp * Math.max(0, s.level - p.level));
    while (p.level < top && p.bar >= need(c, p.level)) { p.bar -= need(c, p.level); p.level++; up = true; if (p.bot) p.boons = autoPicks(c, p.type, p.level, () => rand(s), p.boons, p.old); s.events.push({ k: "level", src: 0, dst: p.id, n: p.level }); } if (p.level >= top) p.bar = 0; }
  if (up) { muster(c, s); for (const p of players(s)) if (!p.dead) p.hp = p.maxHp; }
}
function enlist(c: Content, s: State, m: Member, at: V, L: number) {
  const p = ent(s, "player", m.cls, m.name, at, base(c, L).hp, 0.5); p.res = c.classes[m.cls].start; p.flasks = c.gear.flask.start; seat(p, m, L); return p;
}
function seat(p: Ent, m: Member, L: number) { p.bot = m.bot ?? !m.picks; p.who = m.who ?? ""; p.own = m.level ?? 0; p.level = m.level ?? L; p.bar = m.xp ?? 0; p.plan = m.picks ?? []; p.boons = p.plan; p.old = m.old ?? 0; p.learned = m.learned ?? []; p.canRide = !!m.ride; p.riding = false; p.gear = m.gear ?? []; p.wish = m.wish ?? ""; p.dry = { ...m.dry }; equip(p, m.tricks ?? []); }
/** Swap the tricks someone brought with them and leave the ones they took this run. */
export function equip(p: Ent, kept: string[]) { const run = p.tricks.filter(x => !p.kept.includes(x)); p.kept = kept; p.tricks = [...new Set([...kept, ...run])]; }
/** Someone sits down mid-match: into their own character if it is here, else in place of hired help, else as an extra. */
export function join(c: Content, s: State, m: Member) {
  const ps = players(s), spare = (p: Ent) => p.bot && !p.who, old = ps.find(p => m.who && p.who === m.who) ?? ps.find(p => spare(p) && p.type === m.cls) ?? ps.find(p => spare(p) && c.classes[p.type].role === c.classes[m.cls].role) ?? ps.find(spare);
  if (old && old.type === m.cls) seat(old, m, s.level);
  else { if (!old && ps.length >= c.match.crowd.max) return; const by = old ?? ps[0], p = enlist(c, s, m, [by.x + 1, by.z + 1], s.level); if (old) { s.ents = s.ents.filter(e => e !== old); for (const e of s.ents) delete e.threat[old.id]; } p.maxHp = 1; }
  muster(c, s); const p = players(s).find(p => p.who === m.who)!; if (!p.dead) p.hp = Math.max(p.hp, p.maxHp * 0.5); for (const e of engaged(s)) e.threat[p.id] ??= 0;
}
/** Someone comes back to a run they stopped, perhaps after levelling elsewhere. The party and the enemies move to the level they are now. */
export function rejoin(c: Content, s: State) {
  const was = s.level; muster(c, s); if (s.level === was) return;
  s.ents = s.ents.filter(e => e.kind === "player"); s.fight = null; for (const v of s.areas) v.awake = false; for (const p of players(s)) { p.target = 0; p.held = null; if (!p.dead) p.hp = p.maxHp; } nearby(c, s);
}
/** `picks` left out means hired help, built automatically. */
export function create(c: Content, party: Member[], seed: number, o: { tune?: Tune; level?: number; stage?: number; xp?: number; forecast?: string; /** Which numbered valley. */ land?: number } = {}): State {
  c = lay(c, o.land ?? 0);
  const L = o.level ?? 1;
  const w = c.world, s: State = { tick: 0, rng: seed | 0, next: 1, ents: [], events: [], fight: null, last: null, tune: o.tune ?? defaultTune(), level: L, stage: o.stage ?? 0, xp: 0, drops: [], relics: [], prizes: {}, route: [], phase: "run", water: w.water, forecast: "", land: o.land ?? 0, doom: {}, purse: [], fell: 0, areas: [], slain: [], tries: 0, tide: 0, tideAt: [], delay: c.match.tides.map(() => 0), later: [], pools: [], fruit: [] };
  party.forEach((m, i) => { const p = enlist(c, s, m, [w.spawn[0] + (i % 2 ? 2 : 0), w.spawn[1] + i * 1.2], L); if (!i) p.bar = m.xp ?? o.xp ?? 0; if (!i && !m.picks) p.boons = autoPicks(c, m.cls, p.level, () => rand(s)); });
  muster(c, s); for (const p of players(s)) p.hp = p.maxHp;
  s.areas = w.areas.map(a => ({ awake: false, gone: a.camps.flatMap((k, i) => k.rare && rand(s) >= c.match.rare ? [i] : []), slain: false, drowned: false }));
  foretell(c, s, o.forecast); deal(c, s); nearby(c, s); return s;
}
/** Which wave of the forecast takes this area: 1, 2, or 0 for neither. */
export const takenBy = (c: Content, s: State, i: number) => s.doom[c.world.areas[i].boss ?? ""] ?? 0;
/** Draw the run's forecast. Everything about it is settled here, so the map can show it from the start. */
function foretell(c: Content, s: State, want?: string) {
  const F = c.match.forecasts, drawn = Math.floor(rand(s) * F.length), f = F.find(x => x.id === want) ?? F[drawn]; s.forecast = f.id;
  const all = c.world.areas.filter(a => a.boss && !a.needs).map(a => ({ boss: a.boss!, h: height(c, a.bossAt![0], a.bossAt![1]) }));
  if (f.kind === "water") { for (const a of all) { const n = c.match.tides.findIndex(t => t.water - a.h > c.rules.deep) + 1; if (n) s.doom[a.boss] = n; } return; }
  if (f.kind === "high") all.sort((a, b) => b.h - a.h); else for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  let k = 0; f.takes.forEach((n, w) => { for (let i = 0; i < n; i++) s.doom[all[k++].boss] = w + 1; });
}
export const forecastOf = (c: Content, s: State) => c.match.forecasts.find(f => f.id === s.forecast)!;
/** Inside ground that rock or fire has taken. */
export const buried = (c: Content, s: State, p: { x: number; z: number }) => forecastOf(c, s).kind === "water" ? -1 : c.world.areas.findIndex((a, i) => s.areas[i].drowned && a.boss && dist(p, { x: a.at[0], z: a.at[1] }) < a.radius);
/** Give each boss a relic to guard, no two alike. A boss that is safe this run never gets one of the strongest. The last boss has none. */
function deal(c: Content, s: State) {
  const left = [...c.relics], take = (ok: (r: Content["relics"][number]) => boolean) => { const fit = left.filter(ok), r = fit[Math.floor(rand(s) * fit.length)]; left.splice(left.indexOf(r), 1); return r.id; }, all = c.world.areas.map((a, i) => ({ a, i })).filter(({ a }) => a.boss && !a.needs);
  for (const { a, i } of all) if (!takenBy(c, s, i)) s.prizes[a.boss!] = take(r => !r.strong); for (const { a, i } of all) if (takenBy(c, s, i)) s.prizes[a.boss!] = take(() => true);
}
/** What a pin is worth to one person now: the piece, and what is added to its chance. */
export const pin = (c: Content, s: State | null, p: { wish?: string; dry?: Record<string, number> }) => ({ id: p.wish ?? "", more: p.wish ? c.gear.chase.dry * (p.dry?.[p.wish] ?? 0) + (s && relic(c, s, "magpie")?.n || 0) : 0 });
export const BOSS = 19, packOf = (area: number, camp: number) => area * 20 + camp;
/** Fill an area with whatever is still alive in it. */
export function wake(c: Content, s: State, i: number) {
  const a = c.world.areas[i], v = s.areas[i]; if (v.awake || v.drowned || (a.needs ?? 0) > s.slain.length) return; v.awake = true;
  a.camps.forEach((k, n) => { if (!v.gone.includes(n)) k.mobs.forEach((m, j) => spawnEnemy(c, s, m, [k.at[0]! + (j % 3) * 2.6, k.at[1] + (j % 2) * 1.8 + (j > 2 ? 2.4 : 0)], packOf(i, n), s.level)); });
  if (a.boss && !v.slain) spawnEnemy(c, s, a.boss, a.bossAt! as V, packOf(i, BOSS), s.level);
}
/** Areas come to life as someone gets close, and go quiet again when everyone has left. */
function nearby(c: Content, s: State) {
  c.world.areas.forEach((a, i) => { const v = s.areas[i], d = Math.min(...players(s).filter(p => !p.dead).map(p => dist(p, { x: a.at[0], z: a.at[1] }))) - a.radius; if (d < c.match.wake) wake(c, s, i);
    else if (v.awake && d > c.match.wake + 40 && d < 1e9 && !s.ents.some(e => e.kind === "enemy" && !e.dead && e.engaged >= 0 && Math.floor(e.pack / 20) === i)) { v.awake = false; s.ents = s.ents.filter(e => e.kind === "player" || Math.floor(e.pack / 20) !== i); } });
}
export function resize(c: Content, s: State, p: Ent) { const m = Math.round(base(c, p.level).hp * (1 + mod(c, s, p, "hp"))); p.hp = p.dead ? 0 : Math.min(m, p.hp + Math.max(0, m - p.maxHp)); p.maxHp = m; }
/** Each time someone falls since the last boss, they take longer to get up. */
export const rescueTime = (c: Content, s: State, p: Ent) => (c.rules.rescueSeconds + c.rules.rescueExtra * Math.max(0, p.falls - 1)) / (mod(c, s, p, "rise") ? 2 : 1);
/** Where the party wakes up after everyone falls: the nearest fire that is still above water. */
export function hearth(c: Content, s: State, from: { x: number; z: number }) { const d = (f: { at: readonly number[] }) => dist(from, { x: f.at[0], z: f.at[1] }), dry = c.world.fires.filter(f => height(c, f.at[0], f.at[1]) > s.water + 0.3); return [...dry].sort((a, b) => d(a) - d(b))[0] ?? c.world.fires.at(-1)!; }
/** Height the water settles at after `n` tides. */
export const tideLevel = (c: Content, s: State, n: number) => n && forecastOf(c, s).kind === "water" ? c.match.tides[n - 1].water : c.world.water;
/** Seconds until the water starts to rise, then until it has finished; both 0 when it is still. */
export function tideOf(c: Content, s: State, n: number) { const t = c.match.tides[n - 1]; if (!t || n > s.tide) return { warn: 0, rise: 0 }; const x = (s.tick - s.tideAt[n - 1]) / TPS, warn = t.warn + s.delay[n - 1]; return { warn: Math.max(0, warn - x), rise: Math.max(0, warn + t.rise - x) }; }
/** The same for the first flood that hasn't finished. Two can be on their way at once. */
export function tideIn(c: Content, s: State) { for (let n = 1; n <= s.tide; n++) { const t = tideOf(c, s, n); if (t.rise) return { ...t, n }; } return { warn: 0, rise: 0, n: 0 }; }
function match(c: Content, s: State) {
  const ps = players(s), wetter = forecastOf(c, s).kind === "water"; let at = c.world.water; if (s.phase === "lost") return;
  for (let n = 1; n <= s.tide; n++) { const t = c.match.tides[n - 1], x = s.tick - s.tideAt[n - 1], warn = T(t.warn + s.delay[n - 1]); if (wetter) at += (t.water - at) * Math.max(0, Math.min(1, (x - warn) / T(t.rise))); if (x === warn) s.events.push({ k: "flood", src: 0, dst: 0, n }); }
  const last = s.fight && c.world.areas.find(a => a.needs)!.boss === s.fight.type ? (s.tick - s.fight.start) / TPS : 0, [after, over] = c.match.drown; // the last boss can't be fought forever
  if (last > after) at += (c.match.drownLevel - at) * Math.min(1, (last - after) / over); if (last === after) s.events.push({ k: "drown", src: 0, dst: 0 });
  s.water = at > s.water ? at : Math.max(at, s.water - 3 / TPS);
  if (s.tick % TPS === 0) { nearby(c, s); const shut = (i: number) => { const n = takenBy(c, s, i); return !wetter && n > 0 && n <= s.tide && s.tick - s.tideAt[n - 1] >= T(c.match.tides[n - 1].warn + s.delay[n - 1] + c.match.shut); };
    for (const e of s.ents) if (e.kind === "enemy" && !e.dead && !(last && c.world.areas[Math.floor(e.pack / 20)]?.needs) && e.engaged < 0 && !e.evade && (s.water - height(c, e.home[0], e.home[1]) > c.rules.deep || shut(Math.floor(e.pack / 20)))) die(c, s, e, "");
    c.world.areas.forEach((a, i) => { const v = s.areas[i], p = a.bossAt ?? a.at; if (!v.drowned && !a.needs && (s.water - height(c, p[0], p[1]) > c.rules.deep || shut(i))) { v.drowned = true; s.route = s.route.filter(k => k !== a.boss); if (a.boss && !v.slain) s.events.push({ k: "lost", src: 0, dst: 0, name: a.name }); } }); }
  // Nobody left standing: everyone wakes by a fire. Nothing found is lost, but the newest reward leaves the purse. On the harder stages the third time ends the run.
  if (ps.every(p => p.dead) && ps.every(p => s.tick - p.diedAt > T(4))) { const f = hearth(c, s, ps[0]); s.fell++; const gone = s.purse.pop();
    if (strict(c, s) && s.fell >= c.match.falls) { s.phase = "lost"; s.purse = []; for (const d of s.drops) s.events.push({ k: "loot", src: d.to, dst: d.to, drop: d }); s.drops = []; s.events.push({ k: "ruin", src: 0, dst: 0 }); return; } const was = worn(c, s); s.tries++; for (const e of s.ents) if (c.enemies[e.type]?.rank === "boss" && !e.dead) { e.maxHp = Math.round(e.maxHp * worn(c, s) / was); e.hp = Math.min(e.hp, e.maxHp); } s.events.push({ k: "wipe", src: 0, dst: 0, name: f.name, n: gone }); for (const p of ps) { p.falls = 0; revive(c, s, p, f.at, 1); } }
  const rate = c.rules.floodPerSecond * (last ? 1 + Math.max(0, last - after) / 20 : 1); // rises, so nobody can out-heal it
  if (s.tick % TPS === 0) for (const p of ps) if (!p.dead && (depth(c, s, p) > c.rules.deep || buried(c, s, p) >= 0)) { const wet = p.maxHp * rate * (mod(c, s, p, "dry") ? 0.5 : 1); p.hp -= wet; s.events.push({ k: "ouch", src: 0, dst: p.id, n: wet, name: "flood" }); if (p.hp <= 0) die(c, s, p, depth(c, s, p) > c.rules.deep ? "the flood" : forecastOf(c, s).killer); }
  // Standing beside a fallen friend gets them up.
  for (const p of ps) if (p.dead) { if (ps.some(o => !o.dead && !o.moving && !o.cast && dist(o, p) < 2.6)) { if (++p.rescue >= T(rescueTime(c, s, p))) revive(c, s, p, [p.x, p.z], 0.5); } else p.rescue = Math.max(0, p.rescue - 1); }
}

const grouped = (s: State) => players(s).length > 1; // role bonuses and penalties apply only in a party
function engage(s: State, e: Ent, by: Ent, amount = 1) {
  if (e.dead || e.evade || by.dead) return;
  for (const o of s.ents) if (o.kind === "enemy" && !o.dead && !o.evade && o.pack === e.pack && (o === e || o.engaged < 0)) {
    if (o.engaged < 0) { o.engaged = s.tick; o.cds = o.cds.map(() => -1); }
    for (const p of players(s)) if (!p.dead && o.threat[p.id] === undefined && dist(o, p) < 50) o.threat[p.id] = 0;
    o.threat[by.id] = (o.threat[by.id] ?? 0) + (o === e ? amount : 1);
  }
}
function openFight(c: Content, s: State, e: Ent) {
  if (s.fight || c.enemies[e.type].rank !== "boss") return;
  s.fight = { name: e.name, type: e.type, start: s.tick, end: 0, won: false, dmg: {}, heal: {}, taken: {}, bonus: {}, combos: {}, kicks: {}, deaths: [] };
}
const add = (r: Record<number, number>, id: number, n: number) => { r[id] = (r[id] ?? 0) + n; };

function die(c: Content, s: State, e: Ent, by: string) {
  e.hp = 0; e.dead = true; e.diedAt = s.tick; e.cast = null; e.auras = []; e.setups = {}; e.auto = false; e.queued = -1; e.sit = -1; e.stun = 0;
  e.held = null; e.dive = null; s.events.push({ k: "death", src: 0, dst: e.id, name: by });
  if (e.kind === "player") { e.falls++; e.unrest = 0; for (const o of s.ents) delete o.threat[e.id]; if (s.fight) s.fight.deaths.push({ id: e.id, by, at: s.tick - s.fight.start }); return; }
  const d = c.enemies[e.type], area = Math.floor(e.pack / 20), camp = e.pack % 20, here = s.areas[area];
  if (by && !e.summoned) { gain(c, s, c.progress.kill[d.rank ?? "normal"] * c.progress.stages[s.stage].xp);
    for (const p of players(s)) if (!p.bot) { const l = d.rank === "boss" ? rollBoss(c, p.type, e.type, s.stage, luck(s), () => rand(s), pin(c, s, p), openSlots(c, p.level, p.old)) : rollDrop(c, p.type, d.rank ?? "normal", s.stage, luck(s), () => rand(s), openSlots(c, p.level, p.old)); if (l) { const o = { id: s.next++, to: p.id, x: e.x, z: e.z, from: e.name, ...l }; s.drops.push(o); s.events.push({ k: "drop", src: 0, dst: p.id, drop: o }); if (d.rank === "boss") hoped(c, s, p, l.items, e.type); } } }
  if (here && !e.summoned && camp !== BOSS && !here.gone.includes(camp) && s.ents.every(o => o.kind !== "enemy" || o.pack !== e.pack || o.dead)) here.gone.push(camp);
  if (s.fight && s.fight.type === e.type) { s.fight.end = s.tick; s.fight.won = !!by; s.last = s.fight; s.fight = null; s.events.push({ k: "report", src: 0, dst: 0 }); for (const o of s.ents) if (o.summoned && !o.dead && o.pack === e.pack) die(c, s, o, ""); }
  if (by && d.rank === "boss" && !e.summoned && here) { here.slain = true; s.tries = 0; s.slain.push(e.type);
    s.route = s.route.filter(k => k !== e.type); const got = c.relics.find(x => x.id === s.prizes[e.type]); if (!c.world.areas[area].needs) s.purse.push(Math.min(c.match.purse.length, s.slain.length) - 1);
    if (got) { s.relics.push(got.id); s.events.push({ k: "relic", src: 0, dst: 0, name: got.id }); const more = got.rule?.kind === "later" ? got.rule.n : 0; // it helps the flood already on its way if it hasn't begun to rise, else the one after
      if (more) { let n = 1; while (n <= s.tide && !tideOf(c, s, n).warn) n++; if (n <= s.delay.length) s.delay[n - 1] += more; } }
    for (const p of players(s)) { resize(c, s, p); p.falls = 0; if (p.dead) revive(c, s, p, [p.x, p.z], 1); else p.hp = p.maxHp; }
    if (!c.world.areas[area].needs) for (const p of players(s)) { const o = offer(c, p, e.type, () => rand(s)); if (o.length) { p.offers.push(o); s.events.push({ k: "offer", src: 0, dst: p.id }); } }
    s.events.push({ k: "slain", src: 0, dst: 0, name: e.type, n: s.slain.length }); const next = c.match.tides[s.tide], a = c.world.areas[area];
    if (a.needs) { s.phase = "won"; openPurse(c, s, e); gain(c, s, c.progress.win * c.progress.stages[s.stage].xp); s.events.push({ k: "over", src: 0, dst: 0 }); }
    else { if (next && s.slain.length >= next.after) { s.tide++; s.tideAt.push(s.tick); s.events.push({ k: "tide", src: 0, dst: 0, n: s.tide }); } if (c.world.areas.some(x => x.needs === s.slain.length)) s.events.push({ k: "open", src: 0, dst: 0 }); } }
  e.threat = {}; e.engaged = -1;
}
/** A pinned piece dropped, and the pin comes off, or it didn't. A near miss waits in `near` and only counts if the party goes on to win. */
function hoped(c: Content, s: State, p: Ent, items: Item[], boss?: string) {
  const w = c.gear.storied.find(x => x.id === p.wish); if (!w || (boss && w.from !== boss) || !openSlots(c, p.level, p.old).some(k => takes(k) === w.slot)) return; const hit = items.some(i => i.effect === w.id); if (!hit && !boss) return;
  if (hit) { delete p.dry[w.id]; p.near = p.near.filter(k => k !== w.id); p.wish = ""; } else p.near.push(w.id); s.events.push({ k: "wish", src: 0, dst: p.id, name: w.id, n: hit ? 0 : -1 });
}
/** The last boss is dead: everyone playing gets their own share of every reward still in the purse. */
function openPurse(c: Content, s: State, e: Ent) {
  for (const p of players(s)) if (!p.bot) { if (s.purse.length) { const l = rollPurse(c, p.type, s.purse, s.slain, () => rand(s), p.wish, openSlots(c, p.level, p.old)), o: Drop = { id: s.next++, to: p.id, x: e.x + 2, z: e.z + 2, from: "The purse", ...l }; s.drops.push(o); s.events.push({ k: "drop", src: 0, dst: p.id, drop: o }); hoped(c, s, p, l.items); }
    for (const k of p.near) { p.dry[k] = (p.dry[k] ?? 0) + 1; s.events.push({ k: "wish", src: 0, dst: p.id, name: k, n: p.dry[k] }); } p.near = []; }
}
/** Someone stopped an enemy's cast. */
function kicked(c: Content, s: State, p: Ent, e: Ent, a?: Ability) {
  s.events.push({ k: "kick", src: p.id, dst: e.id }); const o = a?.onKick, own = kit(c, p);
  if (o?.ready) own.forEach((x, i) => { if (x.id === o.ready) p.cds[i] = s.tick; }); if (o?.gain) p.res = Math.min(100, p.res + o.gain);
  if (o?.use) { const i = own.findIndex(x => x.id === o.use), x = own[i]; if (x && x.level <= p.level && !e.dead) resolve(c, s, p, i, e.id, { ...x, cost: undefined, cd: undefined }); }
  const r = relic(c, s, "hush"); if (!r) return;
  for (const o of players(s)) if (!o.dead) healPlayer(c, s, p, o, r.n, false);
  p.auras = p.auras.filter(a => a.name !== "Hush"); p.auras.push({ name: "Hush", src: p.id, end: s.tick + T(6), next: s.tick + TPS, dmg: 1 + r.n2! });
}
/** How well each half of a balanced pair is working right now: both do well near the middle, one gains and the other loses toward an end. */
export function lean(c: Content, s: State, p: Ent) {
  const b = c.classes[p.type]?.balance; if (!b) return { dmg: 1, heal: 1, mid: false };
  const keel = mod(c, s, p, "keel"), k = (p.res - 50) / 50, mid = Math.abs(p.res - 50) <= b.band * (keel ? 2 : 1); if (mid) return { dmg: 1 + b.step, heal: 1 + b.step, mid };
  return { dmg: 1 + b.lean * (keel ? Math.min(0, k) : k), heal: 1 - b.lean * (keel ? Math.max(0, k) : k), mid };
}
function tip(c: Content, s: State, p: Ent, a: Ability) {
  const b = c.classes[p.type].balance; if (!b) return; if (a.center) { p.res = 50; return; }
  p.res = Math.max(0, Math.min(100, p.res + (a.tilt ?? 0))); const who = p.res >= 100 ? "rage" : p.res <= 0 ? "rest" : null; if (!who || (who === "rage" && mod(c, s, p, "stay"))) return;
  p.sulk = { who, until: s.tick + T(b.sulk * (p.level >= b.quick.level ? b.quick.to : 1)) }; p.res = who === "rage" ? 100 - b.back : b.back; s.events.push({ k: "sulk", src: p.id, dst: p.id, name: b[who] });
}
function hurtEnemy(c: Content, s: State, src: Ent, e: Ent, secs: number, o: { threat?: number; bonus?: number; name?: string; combo?: string; quiet?: boolean } = {}) {
  if (e.dead || e.evade) return;
  const role = grouped(s) ? c.roles[c.classes[src.type].role].dps : 1; let D = base(c, src.level).dps * role * lean(c, s, src).dmg * Math.max(0.1, 1 + mod(c, s, src, "dmg") + restless(c, s, src).dmg + mod(c, s, src, "desperate") * (1 - src.hp / src.maxHp));
  for (const a of src.auras) if (a.dmg) D *= a.dmg;
  const n = Math.min(e.hp, (secs + (o.bonus ?? 0)) * D), b = Math.min(n, (o.bonus ?? 0) * D);
  engage(s, e, src, n * (o.threat ?? 1)); openFight(c, s, e);
  if (s.fight) { add(s.fight.dmg, src.id, n); if (b) add(s.fight.bonus, src.id, b); }
  const leech = mod(c, s, src, "leech") + (relic(c, s, "leech")?.n ?? 0); if (leech) healPlayer(c, s, src, src, n * leech / src.maxHp, false);
  e.hp -= n; s.events.push({ k: "hit", src: src.id, dst: e.id, n, name: o.name, combo: o.combo, school: src.type });
  if (e.hp <= 0.001) { die(c, s, e, src.name); kit(c, src).forEach((a, i) => { if (a.killReady) src.cds[i] = Math.min(src.cds[i], s.tick); }); }
}
function hurtPlayer(c: Content, s: State, src: Ent, p: Ent, n: number, name: string) {
  if (p.dead) return;
  if (grouped(s)) n *= c.roles[c.classes[p.type].role].taken;
  n *= Math.max(0.2, 1 + mod(c, s, p, "taken") + restless(c, s, p).taken); for (const a of p.auras) if (a.taken) n *= a.taken; for (const a of src.auras) if (a.dmg && src.kind === "enemy") n *= a.dmg;
  p.going = -1; n = Math.min(p.hp, n * s.tune.enemyDmg * (name === "the flood" ? 1 : c.progress.stages[s.stage].dmg * (c.enemies[src.type]?.rank === "boss" ? c.progress.stages[s.stage].boss ?? 1 : 1) * (1 + c.match.grow.dmg * s.slain.length) * ease(c, src.level))); p.hp -= n; p.sit = -1;
  if (c.classes[p.type].builds) p.res = Math.min(100, p.res + 4);
  if (s.fight) add(s.fight.taken, p.id, n);
  s.events.push({ k: "ouch", src: src.id, dst: p.id, n, name });
  if (p.hp <= 0.001) return die(c, s, p, `${src.name}'s ${name}`);
  if (src.kind === "enemy" && c.classes[p.type].role === "tank") { const r = relic(c, s, "thorns"); if (r) for (const o of engaged(s)) if (dist(o, p) < r.n2! + o.r) hurtEnemy(c, s, p, o, r.n, { threat: 2, name: "Thorns" }); }
  if (src.kind === "enemy") for (const a of [...p.auras]) if (a.thorns) hurtEnemy(c, s, p, src, a.thorns, { threat: 3, name: a.name });
}
/** `cast` is false for healing that comes from something other than a healing ability, which relics about healing leave alone. */
function healPlayer(c: Content, s: State, src: Ent, p: Ent, frac: number, cast = true) {
  if (p.dead) return;
  const all = p.maxHp * frac * (src.kind === "player" ? lean(c, s, src).heal : 1) * Math.max(0, 1 + mod(c, s, src, "heal")) * Math.max(0, 1 + mod(c, s, p, "healed")) * (cast ? 1 - (relic(c, s, "leech")?.n2 ?? 0) : 1), n = Math.min(p.maxHp - p.hp, all), over = all - Math.max(0, n), waste = cast && over > 0.5 && src.kind === "player" && c.classes[src.type].role === "healer" ? relic(c, s, "spill") : undefined;
  if (waste) { const foe = get(s, src.target), e = foe && !foe.dead && foe.kind === "enemy" && foe.engaged >= 0 ? foe : engaged(s).sort((a, b) => dist(a, src) - dist(b, src))[0]; if (e) hurtEnemy(c, s, src, e, over / p.maxHp * waste.n, { name: "Overflow", threat: 0.3 }); }
  if (n <= 0) return;
  p.hp += n; if (s.fight) add(s.fight.heal, src.id, n);
  s.events.push({ k: "heal", src: src.id, dst: p.id, n });
  const foes = engaged(s); for (const e of foes) if (e.threat[src.id] !== undefined) e.threat[src.id] += n * c.rules.healThreat / foes.length;
}

/** The first setup on `e` that this payoff could consume. Your own setups count only with the right talent, and then any kind will do. */
export const ready = (c: Content, s: State, p: Ent, a: Ability, e: Ent) => a.consumes?.find(n => { const u = e.setups[n]; return u && u.end > s.tick && u.src !== p.id; }) ?? (a.consumes && mod(c, s, p, "own") ? Object.keys(e.setups).find(n => e.setups[n].src === p.id && e.setups[n].end > s.tick) : undefined);
const bloodCost = (p: Ent, cost: number) => p.maxHp * cost * 0.002;
/** Why an ability can't be used right now, or "" if it can. */
export function blocked(c: Content, s: State, p: Ent, i: number, targetId = p.target): string {
  const a = kit(c, p)[i]; if (p.dead) return "You are dead"; if (p.held) return "Something has hold of you"; if (a.level > p.level) return `Unlocks at level ${a.level}`;
  if (p.sulk && a.by === p.sulk.who && p.sulk.until > s.tick) return `${c.classes[p.type].balance![p.sulk.who]} needs a minute`;
  if (p.cds[i] > s.tick) return "Not ready";
  if (!a.offGcd && p.gcd > s.tick) return "Not ready";
  if (p.cast && !a.offGcd) return "Already casting";
  if (a.cost && mod(c, s, p, "blood")) { if (p.hp <= bloodCost(p, a.cost) + 1) return "Not enough health"; }
  else if (a.cost && p.res < a.cost) return `Not enough ${c.classes[p.type].resource}`;
  if (a.cast && !a.mobile && p.moving) return "Can't cast while moving";
  if (a.on === "enemy") {
    const e = get(s, targetId); if (!e || e.dead || e.kind !== "enemy") return "No target";
    if (dist(p, e) > a.range! + e.r) return "Too far away";
  }
  if (a.on === "ally") { const f = get(s, p.ally) ?? p; if (f.dead) return "They're dead"; if (dist(p, f) > a.range!) return "Too far away"; }
  return "";
}
/** Knock something straight back. Bosses don't move. */
function shove(c: Content, p: Ent, o: Ent, far: number) { if (c.enemies[o.type].rank === "boss") return; const g = norm(o.x - p.x + 0.001, o.z - p.z); for (let k = 0; k < far * 2; k++) { o.x += g[0] / 2; o.z += g[1] / 2; collide(c, o); } }
/** Leave something on an enemy that slows it or weakens its blows. */
function blight(s: State, p: Ent, o: Ent, name: string, dur: number, what: { speed?: number; dmg?: number }) { o.auras = o.auras.filter(x => x.name !== name); o.auras.push({ name, src: p.id, end: s.tick + T(dur), next: s.tick + TPS, ...what }); }
function resolve(c: Content, s: State, p: Ent, i: number, targetId: number, as?: Ability) {
  const a = as ?? kit(c, p)[i];
  if (a.cost) { if (mod(c, s, p, "blood")) p.hp -= bloodCost(p, a.cost); else p.res -= a.cost; } if (a.gain) p.res = Math.min(100, p.res + a.gain * (a.swing ? 1 + mod(c, s, p, "swing") : 1));
  if (a.cd) p.cds[i] = s.tick + T(a.cd / (1 + mod(c, s, p, "cool")));
  s.events.push({ k: "use", src: p.id, dst: a.on === "enemy" ? targetId : a.on === "ally" ? p.ally || p.id : p.id, name: a.id });
  if (a.buff) { for (const f of a.partyBuff ? players(s).filter(o => !o.dead && dist(o, p) < 40) : [a.on === "ally" ? get(s, p.ally) ?? p : p]) { f.auras = f.auras.filter(x => x.name !== a.buff!.name); f.auras.push({ name: a.buff.name, src: p.id, end: s.tick + T(a.buff.dur), next: s.tick + TPS, taken: a.buff.taken, hot: a.buff.hot, speed: a.buff.speed, dmg: a.buff.dmg, thorns: a.buff.thorns }); } }
  if (a.blink) { const d: V = [p.fx, p.fz]; for (let k = 0; k < a.blink * 2; k++) { p.x += d[0] / 2; p.z += d[1] / 2; collide(c, p); } }
  if (!a.swing) p.spoke = s.tick; if (a.settle) p.unrest = 0; if (a.recall) kit(c, p).forEach((x, j) => { if (x.pact) p.cds[j] = s.tick; });
  if (a.heal) healPlayer(c, s, p, get(s, p.ally) ?? p, a.heal);
  if (a.healParty) for (const f of players(s)) if (dist(f, p) < 34) healPlayer(c, s, p, f, a.healParty);
  if (a.readies) kit(c, p).forEach((x, j) => { if (a.readies!.includes(x.id)) p.cds[j] = s.tick; });
  if (a.flip) p.res = 100 - p.res;
  if (a.fruit) { const f = get(s, p.ally) ?? p; s.fruit.push({ src: p.id, x: f.x, z: f.z, end: s.tick + T(a.fruit.dur), left: a.fruit.n, heal: a.fruit.heal, had: [] }); }
  if (a.on === "ally" && a.leap) { const f = get(s, p.ally) ?? p, d = norm(f.x - p.x, f.z - p.z); for (let k = 0; k < 60 && dist(p, f) > 2; k++) { p.x += d[0] / 2; p.z += d[1] / 2; collide(c, p); } if (d[0] || d[1]) [p.fx, p.fz] = d; }
  if (a.on !== "enemy") {
    if (a.radius) for (const o of engaged(s)) if (dist(o, p) < a.radius + o.r) { p.sit = -1; if (a.push) shove(c, p, o, a.push); if (a.weak) blight(s, p, o, a.name, a.weak.dur, { dmg: a.weak.to }); if (a.dmg) hurtEnemy(c, s, p, o, a.dmg * (1 + mod(c, s, p, "abil")), { name: a.name }); }
    if (a.clear) for (const o of engaged(s)) if (o.cast && c.enemies[o.type].abilities[o.cast.ab].kind === "circle" && dist(p, { x: o.cast.at[0], z: o.cast.at[1] }) < a.radius!) { s.events.push({ k: "clear", src: p.id, dst: o.id }); o.cast = null; }
    tip(c, s, p, a); return; }
  const e = get(s, targetId)!; const d = norm(e.x - p.x, e.z - p.z); if (d[0] || d[1]) [p.fx, p.fz] = d;
  if (a.dmg) { const was = p.prey && p.prey !== e.id ? get(s, p.prey) : undefined; if (was && !was.dead && was.engaged >= 0) breach(c, s, p, "switch"); p.prey = e.id; }
  if (a.leap) for (let k = 0; k < 40 && dist(p, e) > 2.4 + e.r; k++) { p.x += d[0] / 2; p.z += d[1] / 2; collide(c, p); }
  p.auto = true; if (a.selfHeal) healPlayer(c, s, p, p, a.selfHeal); if (a.lowHeal) { const l = players(s).filter(o => !o.dead).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0]; healPlayer(c, s, p, l, a.lowHeal); }
  // Combos: only a different player's payoff can consume a setup.
  const beat = a.swing ? 1 + mod(c, s, p, "swing") : 1, force = a.swing ? beat * (1 + mod(c, s, p, "auto") + (a.id === "side" ? mod(c, s, p, "close") : 0)) : (1 + mod(c, s, p, "abil")) * (a.cast ? 1 + (relic(c, s, "slow")?.n ?? 0) : 1); // a slower weapon lands each hit harder
  let bonus = 0, combo: string | undefined;
  if (a.stir) { p.unrest = Math.min(c.rules.pact.max, p.unrest + a.stir); p.unrestAt = s.tick; } const spent = a.vent ? p.unrest * a.vent * force : 0; if (a.vent) p.unrest = 0;
  const live = ready(c, s, p, a, e), su = live ? e.setups[live] : undefined;
  if (live && su) {
    combo = live; if (!su.used && relic(c, s, "twice", combo)) su.used = true; else { delete e.setups[combo]; e.locks[combo] = s.tick + T(c.rules.setupLock); }
    const bu = relic(c, s, "burst", combo), re = relic(c, s, "refund", combo), more = ["spread", "burst", "twice", "refund"].reduce((n, k) => n + (relic(c, s, k, combo!)?.n2 ?? 0), 0), by = get(s, su.src);
    bonus = (a.payDmg ?? 0) * s.tune.combo * (1 + mod(c, s, p, "combo") + more) * force;
    if (bu) for (const o of engaged(s)) if (o !== e && dist(o, e) < bu.n + o.r) hurtEnemy(c, s, p, o, bonus, { name: a.name });
    if (a.payRadius) for (const o of engaged(s)) if (o !== e && dist(o, e) < a.payRadius + o.r) hurtEnemy(c, s, p, o, bonus, { name: a.name });
    if (re && by?.kind === "player") by.cds = by.cds.map(x => x > s.tick ? x - T(re.n) : x);
    if (a.payReset) p.cds[i] = s.tick;
    if (a.payRefund) p.res = Math.min(100, p.res + a.payRefund);
    if (a.paySelf) healPlayer(c, s, p, p, a.paySelf);
    if (a.payParty) for (const f of players(s)) healPlayer(c, s, p, f, a.payParty);
    if (a.payHeal) { const f = get(s, su.src); if (f) healPlayer(c, s, p, f, a.payHeal); }
    if (s.fight) add(s.fight.combos, p.id, 1);
    s.events.push({ k: "combo", src: p.id, dst: e.id, name: a.name, combo });
  }
  if (a.taunt) for (const o of a.tauntRadius ? s.ents.filter(x => x.kind === "enemy" && !x.dead && !x.evade && (x === e || (x.engaged >= 0 && dist(x, p) < a.tauntRadius!))) : [e]) { engage(s, o, p); o.threat[p.id] = Math.max(...Object.values(o.threat)) + 1; o.forced = p.id; o.forcedEnd = s.tick + T(a.taunt); }
  if (a.interrupt) for (const o of a.stopAll ? s.ents.filter(x => x.kind === "enemy" && !x.dead && (x === e || (x.engaged >= 0 && dist(x, e) < a.radius! + x.r))) : [e]) {
    engage(s, o, p); if (players(s).some(q => q.held?.by === o.id)) { o.silence = s.tick + T(a.interrupt); if (s.fight) add(s.fight.kicks, p.id, 1); kicked(c, s, p, o, a); }
    if (o.cast && c.enemies[o.type].abilities[o.cast.ab].interruptible) { o.cast = null; o.silence = s.tick + T(a.interrupt); openFight(c, s, o); if (s.fight) add(s.fight.kicks, p.id, 1); kicked(c, s, p, o, a); }
  }
  const hit = a.line ? s.ents.filter(o => { if (o.kind !== "enemy" || o.dead) return false; if (o === e) return true; const x = o.x - p.x, z = o.z - p.z, far = x * d[0] + z * d[1]; return o.engaged >= 0 && far > 0 && far < a.range! + o.r && Math.abs(x * d[1] - z * d[0]) < a.line! + o.r; }) : a.radius ? s.ents.filter(o => o.kind === "enemy" && !o.dead && (o === e || (o.engaged >= 0 && dist(o, e) < a.radius! + o.r))) : [e];
  const to = a.pull === "me" ? p : e; if (a.pull) for (const o of hit) if (o !== to && c.enemies[o.type].rank !== "boss") { const g = norm(to.x - o.x, to.z - o.z); for (let k = 0; k < 40 && dist(o, to) > 1.8; k++) { o.x += g[0] / 2; o.z += g[1] / 2; } collide(c, o); }
  for (const o of hit) {
    if (a.slow && !o.dead && (!a.slow.boss || c.enemies[o.type].rank === "boss")) blight(s, p, o, a.name, a.slow.dur, { speed: a.slow.to }); if (a.push) shove(c, p, o, a.push);
    if (a.dmg) hurtEnemy(c, s, p, o, (a.dmg * force + spent) * (a.execute && o.hp < o.maxHp * 0.35 ? a.execute : 1), { threat: a.threat, bonus: o === e ? bonus : 0, name: a.name, combo: o === e ? combo : undefined });
    if (a.stun && !o.dead) { const cut = !!o.cast && c.enemies[o.type].abilities[o.cast.ab].interruptible; if (c.enemies[o.type].rank !== "boss") { o.stun = Math.max(o.stun, s.tick + T(a.stun)); o.cast = null; } else if (cut) { o.cast = null; o.silence = s.tick + T(a.stun); } if (cut) kicked(c, s, p, o); }
    if (combo && a.payStun && !o.dead && c.enemies[o.type].rank !== "boss") { o.stun = s.tick + T(a.payStun); o.cast = null; }
  }
  const place = (n: string, o: Ent) => { if (o.dead || (o.locks[n] ?? 0) > s.tick) return; o.setups[n] = { src: p.id, start: s.tick, end: s.tick + T(c.rules.setupLasts + mod(c, s, p, "setup")) }; s.events.push({ k: "setup", src: p.id, dst: o.id, name: n }); };
  if (a.jump) for (const o of engaged(s).filter(o => !hit.includes(o) && dist(o, e) < 10 + o.r).sort((x, y) => dist(x, e) - dist(y, e) || x.id - y.id).slice(0, a.jump.n)) { s.events.push({ k: "jump", src: e.id, dst: o.id, name: a.id }); if (a.jump.sets && a.sets) place(a.sets, o); if (a.taunt) { engage(s, o, p); o.threat[p.id] = Math.max(...Object.values(o.threat)) + 1; o.forced = p.id; o.forcedEnd = s.tick + T(a.taunt); } if (a.dmg) hurtEnemy(c, s, p, o, a.dmg * force * a.jump.share, { threat: a.threat, name: a.name }); }
  if (a.again && a.dmg) for (let k = 1; k <= a.again.n; k++) s.later.push({ at: s.tick + T(a.again.every * k), src: p.id, e: e.id, x: e.x, z: e.z, secs: a.dmg * force * a.again.share, r: a.radius ?? 0, id: a.id });
  if (a.pool) { s.pools = s.pools.filter(o => o.src !== p.id || o.id !== a.id); s.pools.push({ src: p.id, id: a.id, name: a.pool.name, x: e.x, z: e.z, r: a.pool.r, next: s.tick + TPS, end: s.tick + T(a.pool.dur), dps: a.pool.dps * (1 + mod(c, s, p, "abil")), sets: a.sets }); }
  if (combo && a.leaves) place(a.leaves, e);
  tip(c, s, p, a);
  if (a.swing) { const wind = T(mod(c, s, p, "opening")), echo = mod(c, s, p, "echo") + (a.id !== "side" && !c.classes[p.type].melee ? relic(c, s, "dice")?.n ?? 0 : 0); if (wind) p.cds = p.cds.map(x => x > s.tick ? x - wind : x); if (echo && !e.dead && rand(s) < echo) hurtEnemy(c, s, p, e, a.dmg! * force, { threat: a.threat, name: a.name }); }
  // Bosses shrug off the stun, but it still breaks an interruptible cast.
  if (combo && a.payStun && !e.dead && c.enemies[e.type].rank === "boss" && e.cast && c.enemies[e.type].abilities[e.cast.ab].interruptible) { e.cast = null; e.silence = s.tick + T(a.payStun); kicked(c, s, p, e); }
  const wide = a.sets ? relic(c, s, "spread", a.sets) : undefined;
  if (a.sets) for (const o of wide ? engaged(s).filter(x => x === e || hit.includes(x) && a.spread || dist(x, e) < wide.n + x.r) : a.spread ? hit : [e]) if (!o.dead && !((o.locks[a.sets] ?? 0) > s.tick)) { o.setups[a.sets] = { src: p.id, start: s.tick, end: s.tick + T(c.rules.setupLasts + mod(c, s, p, "setup")) }; s.events.push({ k: "setup", src: p.id, dst: o.id, name: a.sets }); }
  if (e.dead) return;
  if (a.dot) for (const o of a.spread ? hit : [e]) { if (o.dead) continue; o.auras = o.auras.filter(x => !(x.name === a.dot!.name && x.src === p.id)); o.auras.push({ name: a.dot.name, src: p.id, end: s.tick + T(a.dot.dur), next: s.tick + TPS, dps: a.dot.dps * (1 + mod(c, s, p, "abil")) }); }
}
function tryCast(c: Content, s: State, p: Ent, i: number, loud: boolean): boolean {
  const a = kit(c, p)[i]; if (!a) return false;
  if (a.swing) return p.auto = true;
  const why = blocked(c, s, p, i);
  if (why) {
    const left = Math.max(p.cds[i], a.offGcd ? 0 : p.gcd, p.cast && !a.offGcd ? p.cast.end : 0) - s.tick;
    if (loud && left > 0 && left <= T(c.rules.queueWindow)) { p.queued = i; p.queuedAt = s.tick; }
    else if (loud) s.events.push({ k: "fail", src: p.id, dst: p.id, name: why });
    return false;
  }
  p.sit = -1; if (!a.offGcd) p.gcd = s.tick + T(c.rules.gcd * s.tune.gcd / (1 + mod(c, s, p, "haste")));
  if (a.cast) { const e = get(s, p.target); p.cast = { start: s.tick, end: s.tick + T(a.cast * s.tune.gcd / (1 + mod(c, s, p, "haste"))), ab: i, target: a.on === "enemy" ? p.target : p.ally || p.id, at: [0, 0], dir: [0, 0] }; if (a.on === "enemy" && e) [p.fx, p.fz] = norm(e.x - p.x, e.z - p.z); }
  else resolve(c, s, p, i, p.target);
  return true;
}

let ring: [number, number, number][] = []; let ringFor: Content | null = null;
export function solids(c: Content) {
  if (ringFor !== c) { // evenly spaced pillars by repeated rotation; avoids trig in the step
    ringFor = c; const { at: o, radius, pillars } = c.world.arena; ring = [...c.world.solids];
    const k = 14, cs = 0.9009688679024191, sn = 0.4338837391175581; let x = sn / 2 * 1.0257, z = 0.9749279121818236; const l = Math.sqrt(x * x + z * z); x /= l; z /= l;
    for (let i = 0; i < Math.min(k, pillars); i++) { ring.push([o[0] + x * radius, o[1] + z * radius, 1.1]); [x, z] = [x * cs - z * sn, x * sn + z * cs]; }
  }
  return ring;
}
function collide(c: Content, e: Ent) {
  for (const [x, z, r] of solids(c)) { const dx = e.x - x, dz = e.z - z, m = r + 0.5, d2 = dx * dx + dz * dz; if (d2 < m * m) { const d = Math.sqrt(d2) || 1; e.x = x + dx / d * m; e.z = z + dz / d * m; } }
  const [cx, cz] = c.world.center, dx = e.x - cx, dz = e.z - cz, d = Math.sqrt(dx * dx + dz * dz); if (d > c.world.radius) { e.x = cx + dx / d * c.world.radius; e.z = cz + dz / d * c.world.radius; }
}
export { height };
export const depth = (c: Content, s: State, e: { x: number; z: number }) => s.water - height(c, e.x, e.z);
export function walk(c: Content, s: State, e: Ent, d: V, speed: number) {
  const here = height(c, e.x, e.z), grade = (height(c, e.x + d[0], e.z + d[1]) - here); if (grade > 0) speed /= 1 + grade * c.rules.climb;
  if (e.kind === "player" && !mod(c, s, e, "dry")) { const w = s.water - here; if (w > c.rules.deep) speed *= c.rules.swimSpeed; else if (w > c.rules.wade) speed *= c.rules.wadeSpeed; }
  const was = e.kind === "player" ? buried(c, s, e) : -1; e.x += d[0] * speed / TPS; e.z += d[1] * speed / TPS; e.fx = d[0]; e.fz = d[1]; collide(c, e);
  // Ground that rock or fire has taken can be left but not entered.
  const now = e.kind === "player" && was < 0 ? buried(c, s, e) : -1; if (now >= 0) { const a = c.world.areas[now], o = norm(e.x - a.at[0], e.z - a.at[1]); e.x = a.at[0] + o[0] * (a.radius + 0.01); e.z = a.at[1] + o[1] * (a.radius + 0.01); } }

function stepPlayer(c: Content, s: State, p: Ent, it: Intent) {
  const cls = c.classes[p.type], fighting = inCombat(s, p);
  if (it.mark) { const i = c.world.areas.findIndex(a => a.boss === it.mark && !a.needs), v = s.areas[i]; if (v && !v.slain && !v.drowned) { const had = s.route.includes(it.mark); s.route = had ? s.route.filter(k => k !== it.mark) : [...s.route, it.mark]; s.events.push({ k: "route", src: p.id, dst: 0, name: it.mark, n: had ? 0 : s.route.length }); } }
  if (it.wish !== undefined && (!it.wish || c.gear.storied.some(x => x.id === it.wish && (x.any || x.cls === p.type)))) { p.wish = it.wish; s.events.push({ k: "pin", src: p.id, dst: 0, name: it.wish }); }
  if (p.offers.length) { const o = p.offers[0], id = p.bot ? o[Math.floor(rand(s) * o.length)] : it.trick; if (id && o.includes(id)) { p.offers.shift(); p.tricks = [...p.tricks, id]; p.offers = p.offers.map(x => x.filter(k => k !== id)).filter(x => x.length); resize(c, s, p); s.events.push({ k: "trick", src: p.id, dst: p.id, name: id }); } }
  if (p.dead) return;
  if (it.target !== undefined) { if (it.target !== p.target && !((get(s, it.target)?.engaged ?? -1) >= 0)) p.auto = false; p.target = it.target; }
  if (it.attack !== undefined) p.auto = it.attack;
  if (it.bind) { const want = [...new Set(it.bind)].filter(k => s.slain.includes(k) && c.pacts[k]).slice(0, holds(c, s, p));
    if (fighting) s.events.push({ k: "fail", src: p.id, dst: p.id, name: "Not while something is fighting you" });
    else if (want.join() !== p.pacts.join()) { const nu = want.find(k => !p.pacts.includes(k)); p.pacts = want; p.cast = null; p.queued = -1; resize(c, s, p); s.events.push({ k: "bound", src: p.id, dst: p.id, name: nu }); } }
  if (it.build && !fighting) { p.boons = p.plan = legal(c, p.type, p.level, it.build.picks, p.old); p.gear = it.build.gear; if (it.build.learned) p.learned = it.build.learned; if (it.build.ride !== undefined) p.canRide = it.build.ride; p.pacts = p.pacts.slice(0, holds(c, s, p)); p.cast = null; p.queued = -1; muster(c, s); }
  if (it.grab !== undefined) { const d = s.drops.find(o => o.id === it.grab && o.to === p.id); if (d && dist(d, p) < 5) { s.drops = s.drops.filter(o => o !== d); p.flasks = Math.min(c.gear.flask.max, p.flasks + d.flask); s.events.push({ k: "loot", src: p.id, dst: p.id, drop: d }); } }
  if (it.take) { const [id, what] = it.take, d = s.drops.find(o => o.id === id && o.to === p.id); if (d && dist(d, p) < 5) {
    const got: Drop = { ...d, items: d.items.filter(i => i.id === what), scrap: what === "scrap" ? d.scrap : 0, flask: what === "flask" ? d.flask : 0 };
    if (got.items.length || got.scrap || got.flask) { d.items = d.items.filter(i => i.id !== what); d.scrap -= got.scrap; d.flask -= got.flask; if (!d.items.length && !d.scrap && !d.flask) s.drops = s.drops.filter(o => o !== d); p.flasks = Math.min(c.gear.flask.max, p.flasks + got.flask); s.events.push({ k: "loot", src: p.id, dst: p.id, drop: got }); } } }
  if (it.drink) { const F = c.gear.flask; if (!p.flasks || p.flaskAt > s.tick) s.events.push({ k: "fail", src: p.id, dst: p.id, name: p.flasks ? "Not ready" : "No flasks left" }); else { if (fighting) breach(c, s, p, "drink"); p.flasks--; p.flaskAt = s.tick + T(F.cd); healPlayer(c, s, p, p, F.heal); } }
  if (it.ally !== undefined) p.ally = it.ally;
  if (p.held) { const h = get(s, p.held.by);
    if (!h || h.dead || h.stun > s.tick || h.silence > s.tick || s.tick >= p.held.until) { p.held = null; s.events.push({ k: "freed", src: p.id, dst: p.id }); }
    else { p.cast = null; p.moving = false; p.queued = -1; p.moved = p.spoke = p.beside = p.spent = s.tick; if (s.tick % TPS === 0) hurtPlayer(c, s, h, p, c.enemies[h.type].abilities[0].dmg * p.maxHp, "grip"); return; } }
  if (it.dive && p.diveAt <= s.tick) { const D = c.rules.dive, d = norm(it.dive[0], it.dive[1]); p.dive = { until: s.tick + T(D.secs), dir: d[0] || d[1] ? d : [p.fx, p.fz] }; p.diveAt = s.tick + T(D.cd); if (fighting) breach(c, s, p, "dive"); s.events.push({ k: "dive", src: p.id, dst: p.id }); }
  if (p.dive && p.dive.until <= s.tick) p.dive = null;
  if (it.ride !== undefined) { if (!it.ride) p.riding = false; else if (fighting) s.events.push({ k: "fail", src: p.id, dst: p.id, name: "Not while something is fighting you" }); else if (p.canRide || p.bot) { p.riding = true; p.sit = -1; p.auto = false; p.cast = null; p.going = -1; s.events.push({ k: "ride", src: p.id, dst: p.id }); } }
  if (p.riding && (fighting || p.auto || p.cast || p.dive || it.cast !== undefined || it.sit || depth(c, s, p) > c.rules.deep)) p.riding = false;
  const m = p.dive ? p.dive.dir : it.move ? norm(it.move[0], it.move[1]) : [0, 0] as V; p.moving = !!(m[0] || m[1]);
  if (p.moving) { p.sit = -1; if (p.cast && (p.dive || !kit(c, p)[p.cast.ab].mobile)) { p.cast = null; p.gcd = Math.min(p.gcd, s.tick); s.events.push({ k: "fail", src: p.id, dst: p.id, name: "Interrupted" }); } let sp = c.rules.moveSpeed * (1 + mod(c, s, p, "speed")); for (const a of p.auras) if (a.speed) sp *= a.speed; if (!fighting) sp *= 1 + (relic(c, s, "stride")?.n ?? 0); if (p.riding) sp *= c.rules.mount; if (p.dive) sp = Math.max(sp, c.rules.dive.speed); walk(c, s, p, m, sp); }
  stepPacts(c, s, p, fighting);
  if (it.sit && !fighting && !p.moving) p.sit = p.sit < 0 ? s.tick : -1;
  if (fighting) p.sit = -1;
  if (p.sulk && p.sulk.until <= s.tick) p.sulk = null;
  const pair = cls.balance; if (pair) { const back = cls.regen * (1 + mod(c, s, p, "regen")) * (fighting ? 1 : 8) / TPS; p.res = Math.abs(p.res - 50) <= back ? 50 : p.res + (p.res > 50 ? -back : back); }
  if (p.sit >= 0) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp / T(c.rules.sitSeconds)); if (!cls.builds && !pair) p.res = Math.min(100, p.res + 100 / T(c.rules.sitSeconds)); }
  else if (!fighting) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp / T(c.rules.regenSeconds)); if (!cls.builds && !pair) p.res = Math.min(100, p.res + 100 / T(c.rules.regenSeconds)); }
  else if (!pair) p.res = Math.max(0, Math.min(100, p.res + (cls.builds && !fighting ? 0 : cls.regen * (1 + mod(c, s, p, "regen")) / TPS)));
  if (it.home !== undefined) { if (!it.home) p.going = -1; else if (fighting) s.events.push({ k: "fail", src: p.id, dst: p.id, name: "Not while something is fighting you" }); else if (p.going < 0) { p.going = s.tick; p.sit = -1; p.auto = false; } }
  if (p.going >= 0) { if (fighting || p.moving || p.cast || it.cast !== undefined) p.going = -1; else if (s.tick - p.going >= T(c.rules.home)) { p.going = -1; for (const d of s.drops.filter(d => d.to === p.id)) s.events.push({ k: "loot", src: p.id, dst: p.id, drop: d }); s.drops = s.drops.filter(d => d.to !== p.id); s.events.push({ k: "home", src: p.id, dst: p.id }); } }
  if (p.cast && s.tick >= p.cast.end) { const k = p.cast; p.cast = null; const a = kit(c, p)[k.ab], e = get(s, k.target);
    if (a.on !== "enemy" || (e && !e.dead && dist(p, e) <= a.range! + e.r + 5)) { const keep = p.ally; if (a.on === "ally") p.ally = k.target; resolve(c, s, p, k.ab, k.target); p.ally = keep; } }
  if (it.cast !== undefined) tryCast(c, s, p, it.cast, true);
  else if (p.queued >= 0) { if (s.tick - p.queuedAt > T(c.rules.queueWindow) + 2 || tryCast(c, s, p, p.queued, false)) p.queued = -1; }
  const foe = p.auto ? get(s, p.target) : undefined, a0 = swingOf(c, p, foe); // the basic attack repeats by itself, outside the global cooldown
  if (p.auto && (!foe || foe.dead || foe.kind !== "enemy")) { const next = engaged(s).filter(e => e.threat[p.id] !== undefined && dist(e, p) < Math.max(9, kit(c, p)[0].range!)).sort((x, y) => dist(x, p) - dist(y, p))[0]; if (next) p.target = next.id; else p.auto = false; }
  else if (foe && !p.cast && !(p.sulk?.who === "rage" && p.sulk.until > s.tick) && s.tick >= p.swing && (a0.mobile || !p.moving) && dist(p, foe) <= a0.range! + foe.r) { const f: V = [p.fx, p.fz]; p.sit = -1; p.swingLen = Math.max(1, T(a0.swing! * (1 + mod(c, s, p, "swing")) / (1 + mod(c, s, p, "haste")))); p.swing = s.tick + p.swingLen; resolve(c, s, p, 0, foe.id, a0); if (p.moving) [p.fx, p.fz] = f; }
}
function revive(c: Content, s: State, p: Ent, where: readonly number[], frac: number) { p.dead = false; p.rescue = 0; p.hp = p.maxHp * frac; p.res = c.classes[p.type].start; p.x = where[0] + (p.id % 2); p.z = where[1] + (p.id % 3) * 0.8; p.target = 0; p.gcd = s.tick; s.events.push({ k: "revive", src: p.id, dst: p.id }); for (const e of engaged(s)) e.threat[p.id] ??= 0; }

function reset(s: State, e: Ent) { e.evade = true; e.cast = null; e.threat = {}; e.engaged = -1; e.setups = {}; e.locks = {}; e.auras = []; e.stun = 0; e.adds = 0; e.target = 0; }
function stepEnemy(c: Content, s: State, e: Ent) {
  const d = c.enemies[e.type];
  if (e.dead) return;
  for (const k in e.setups) if (e.setups[k].end <= s.tick) delete e.setups[k];
  if (e.evade) { const h = norm(e.home[0] - e.x, e.home[1] - e.z); walk(c, s, e, h, 11); e.hp = e.maxHp; if (dist(e, { x: e.home[0], z: e.home[1] }) < 1) { e.evade = false; e.fx = 0; e.fz = 1; } return; }
  const live = players(s).filter(p => !p.dead);
  if (e.engaged < 0) {
    for (const p of live) if (dist(p, e) < c.rules.aggro + e.r * 2) { engage(s, e, p); openFight(c, s, e); break; }
    return;
  }
  let top: Ent | undefined, tv = -1; for (const p of live) { const v = e.threat[p.id]; if (v !== undefined && v > tv) { tv = v; top = p; } }
  if (!top || (!e.summoned && dist(e, { x: e.home[0], z: e.home[1] }) > c.rules.leash * (d.rank === "boss" ? 1.3 : 1))) {
    if (e.summoned) { e.dead = true; e.diedAt = s.tick; } else reset(s, e);
    if (s.fight && s.fight.type === e.type) { s.fight.end = s.tick; s.last = s.fight; s.fight = null; s.events.push({ k: "report", src: 0, dst: 0 }); }
    return;
  }
  let cur = get(s, e.target); const forced = e.forcedEnd > s.tick ? get(s, e.forced) : undefined;
  if (forced && !forced.dead) cur = forced;
  else if (!cur || cur.dead || cur.kind !== "player" || tv > (e.threat[cur.id] ?? 0) * c.rules.pullOver) cur = top;
  if (cur.id !== e.target) { e.target = cur.id; s.events.push({ k: "switch", src: e.id, dst: cur.id }); }
  if (e.stun > s.tick) return;
  if (live.some(p => p.held?.by === e.id)) return;
  if (d.addsAt && e.adds < d.addsAt.length && e.hp / e.maxHp < d.addsAt[e.adds]) { e.adds++; s.events.push({ k: "adds", src: e.id, dst: 0 });
    for (const x of [-11, 11]) { const a = spawnEnemy(c, s, d.adds!, [e.home[0] + x, e.home[1] - 4], e.pack, e.level); a.summoned = true; a.engaged = s.tick; a.cds = a.cds.map(() => -1); for (const p of live) a.threat[p.id] = 0; const v = live[Math.floor(rand(s) * live.length)]; a.threat[v.id] = 5; } }
  if (e.cast) { if (s.tick >= e.cast.end) { const k = e.cast; e.cast = null; land(c, s, e, d.abilities[k.ab], k); } return; }
  // Start the first ability that is ready.
  if (e.silence <= s.tick) for (let i = 0; i < d.abilities.length; i++) { const a = d.abilities[i];
    if (e.cds[i] === -1) e.cds[i] = e.engaged + T(a.first);
    if (e.cds[i] > s.tick || (a.kind !== "party" && a.kind !== "circle" && a.kind !== "ring" && a.kind !== "share" && a.kind !== "heal" && dist(e, cur) > a.range)) continue;
    if (a.kind === "heal" && !kin(s, e, a.range).length) continue;
    const soft = a.kind === "grab" ? live.filter(p => !p.held && dist(p, e) < a.range && (live.length === 1 || c.classes[p.type].role !== "tank")) : []; if (a.kind === "grab" && !soft.length) continue;
    const v = a.kind === "grab" ? soft[Math.floor(rand(s) * soft.length)] : a.kind === "circle" || a.kind === "share" ? live[Math.floor(rand(s) * live.length)] : cur, dir = a.kind === "grab" ? norm(v.x - e.x, v.z - e.z) : norm(cur.x - e.x, cur.z - e.z); if (dir[0] || dir[1]) [e.fx, e.fz] = dir;
    e.cast = { start: s.tick, end: s.tick + T(a.cast), ab: i, target: v.id, at: [v.x, v.z], dir: [e.fx, e.fz] }; e.cds[i] = s.tick + T(a.cd);
    for (let j = 0; j < d.abilities.length; j++) if (j !== i && e.cds[j] !== -1) e.cds[j] = Math.max(e.cds[j], e.cast.end + T(2));
    s.events.push({ k: "wind", src: e.id, dst: v.id, name: a.name, school: a.kind }); return; }
  let lag = 1; for (const a of e.auras) if (a.speed) lag = Math.min(lag, a.speed);
  const gap = dist(e, cur), dir = norm(cur.x - e.x, cur.z - e.z), reach = 2.2 + e.r;
  // Same-pack enemies keep a little space so they can be told apart.
  if (gap > reach) { let dx = dir[0], dz = dir[1]; for (const o of s.ents) if (o !== e && o.kind === "enemy" && !o.dead && dist(o, e) < o.r + e.r + 0.7) { const a = norm(e.x - o.x, e.z - o.z); dx += a[0] * 0.8; dz += a[1] * 0.8; } walk(c, s, e, norm(dx, dz), 5.2 * lag); e.moving = true; }
  else { e.moving = false; [e.fx, e.fz] = dir; if (s.tick >= e.swing) { e.swing = s.tick + T(c.rules.swing / lag); hurtPlayer(c, s, e, cur, base(c, e.level).edps * d.dps * (grouped(s) ? 1 : c.match.alone.dps * (d.rank === "boss" ? c.match.alone.boss : 1)) * (d.rank === "boss" ? worn(c, s) : 1) * c.rules.swing, "blow"); s.events.push({ k: "swing", src: e.id, dst: cur.id }); } }
}
/** Allies in the same pack who could use mending, worst first. */
const kin = (s: State, e: Ent, range: number) => s.ents.filter(o => o.kind === "enemy" && !o.dead && o.pack === e.pack && o.hp < o.maxHp * 0.8 && dist(o, e) < range).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
function land(c: Content, s: State, e: Ent, a: EnemyAbility, k: Cast) {
  const n = a.dmg * base(c, e.level).hp * (grouped(s) ? 1 : c.enemies[e.type].rank === "boss" ? 0.6 * c.match.alone.boss : 0.6) * (c.enemies[e.type].rank === "boss" ? worn(c, s) : 1), live = players(s).filter(p => !p.dead && e.threat[p.id] !== undefined);
  s.events.push({ k: "land", src: e.id, dst: k.target, name: a.name, school: a.kind });
  if (a.kind === "heal") { const o = kin(s, e, a.range + 6)[0]; if (o) { const up = Math.min(o.maxHp - o.hp, o.maxHp * a.dmg); o.hp += up; s.events.push({ k: "mend", src: e.id, dst: o.id, n: up }); } return; }
  if (a.kind === "grab") { const p = get(s, k.target); if (p && !p.dead && !p.held && dist(p, e) < a.range + 4) { p.held = { by: e.id, until: s.tick + T(grouped(s) ? c.rules.heldSeconds : c.rules.heldAlone) }; p.x = e.x + k.dir[0] * 1.4; p.z = e.z + k.dir[1] * 1.4; p.cast = null; s.events.push({ k: "held", src: e.id, dst: p.id }); } return; }
  if (a.kind === "share") { const inn = live.filter(p => dist(p, { x: k.at[0], z: k.at[1] }) < a.radius! + 0.5), hit = inn.length ? inn : live; for (const p of hit) hurtPlayer(c, s, e, p, inn.length ? n / inn.length : n / 2, a.name); return; }
  if (a.kind === "ring") { for (const p of live) if (dist(p, e) > a.radius! + 0.5) { hurtPlayer(c, s, e, p, n, a.name); breach(c, s, p, "caught"); } return; }
  if (a.kind === "bolt") { const p = get(s, k.target); if (p) hurtPlayer(c, s, e, p, n, a.name); }
  for (const p of live) if (a.kind === "party" || (a.kind === "circle" && dist(p, { x: k.at[0], z: k.at[1] }) < a.radius!) || (a.kind === "cone" && inCone(e, p, k.dir, a.range))) { hurtPlayer(c, s, e, p, n, a.name); if (a.kind !== "party") breach(c, s, p, "caught"); }
}
/** Strikes that come late, and ground that hurts. */
function stepLater(c: Content, s: State) {
  if (s.later.length) { const now = s.later.filter(x => x.at <= s.tick); s.later = s.later.filter(x => x.at > s.tick);
    for (const x of now) { const p = get(s, x.src), e = get(s, x.e); if (!p || p.dead) continue; const at = e && !e.dead ? e : x, name = kit(c, p).find(a => a.id === x.id)?.name ?? ""; for (const l of s.later) if (l.src === x.src && l.id === x.id) { l.x = at.x; l.z = at.z; }
      const hit = x.r ? engaged(s).filter(o => dist(o, at) < x.r + o.r) : e && !e.dead ? [e] : []; if (hit.length) s.events.push({ k: "again", src: p.id, dst: hit[0].id, name: x.id }); for (const o of hit) hurtEnemy(c, s, p, o, x.secs, { name }); } }
  if (s.pools.length) { s.pools = s.pools.filter(o => o.end >= s.tick && get(s, o.src));
    for (const o of s.pools) if (s.tick >= o.next) { o.next += TPS; const p = get(s, o.src)!; for (const e of engaged(s)) if (dist(e, o) < o.r + e.r) { if (o.sets && !((e.locks[o.sets] ?? 0) > s.tick)) { const had = !!e.setups[o.sets]; e.setups[o.sets] = { src: o.src, start: s.tick, end: s.tick + T(c.rules.setupLasts) }; if (!had) s.events.push({ k: "setup", src: o.src, dst: e.id, name: o.sets }); } hurtEnemy(c, s, p, e, o.dps, { name: o.name, quiet: true }); } } }
}
/** Fruit on the ground goes to whoever walks over it and could use it. */
function stepFruit(c: Content, s: State) { if (!s.fruit.length) return; for (const f of s.fruit) for (const p of players(s)) if (f.left && !p.dead && p.hp < p.maxHp - 1 && !f.had.includes(p.id) && dist(p, f) < 2) { const src = get(s, f.src); if (!src) continue; f.left--; f.had.push(p.id); healPlayer(c, s, src, p, f.heal); } s.fruit = s.fruit.filter(f => f.left && f.end > s.tick); }
function tickAuras(c: Content, s: State, e: Ent) {
  for (const a of [...e.auras]) if (s.tick >= a.next && !e.dead) { a.next += TPS; const src = get(s, a.src)!; if (a.hot) healPlayer(c, s, src, e, a.hot); if (a.dps) hurtEnemy(c, s, src, e, a.dps, { name: a.name, quiet: true }); }
  e.auras = e.auras.filter(a => a.end > s.tick);
}

export function step(c: Content, s: State, intents: Record<number, Intent>) {
  c = lay(c, s.land);
  s.tick++; s.events = [];
  for (const id in intents) { const m = intents[id].seat, p = get(s, +id); if (m) join(c, s, m); else if (m === null && p) { p.bot = true; p.own = p.level; p.plan = p.boons; p.riding = false; p.auto = false; if (players(s).some(o => !o.bot)) muster(c, s); } }
  for (const e of [...s.ents]) { if (!e.dead) tickAuras(c, s, e); if (e.kind === "player") stepPlayer(c, s, e, intents[e.id] ?? {}); else stepEnemy(c, s, e); }
  stepLater(c, s); stepFruit(c, s);
  // Enemies already in a fight notice anyone who joins it.
  for (const e of engaged(s)) for (const p of players(s)) if (!p.dead && e.threat[p.id] === undefined && dist(e, p) < 16) e.threat[p.id] = 0;
  const ps = players(s);
  if (!engaged(s).length) { const up = ps.find(p => !p.dead); if (up) for (const p of ps) if (p.dead && s.tick - p.diedAt > T(2)) revive(c, s, p, [up.x, up.z], 0.7); }
  match(c, s);
  s.ents = s.ents.filter(e => !(e.kind === "enemy" && e.dead && s.tick - e.diedAt > T(3)));
}
export function hash(s: State) { const t = JSON.stringify(s); let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16); }
