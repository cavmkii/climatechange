// Everything that lasts between matches: levels, talent picks and gear. Pure; the caller supplies randomness.
import { arenas } from "./layout.ts";
import type { Content, ItemSlot } from "../content/schema.ts";
/** Places to wear something. Two of them take trinkets. */
export type Slot = ItemSlot | "trinket2";
export const SLOTS: Slot[] = ["weapon", "chest", "trinket", "head", "shoulders", "cloak", "hands", "legs", "feet", "ring", "trinket2", "offhand"];
export const takes = (k: Slot): ItemSlot => k === "trinket2" ? "trinket" : k;
/** Where an item goes: an empty place for it if there is one. */
export const placeFor = (worn: Partial<Record<Slot, Item>>, slot: ItemSlot): Slot => slot === "trinket" && worn.trinket && !worn.trinket2 ? "trinket2" : slot;
export const dressed = (gear: Item[]) => { const worn: Partial<Record<Slot, Item>> = {}; for (const g of gear) if (g?.slot) worn[placeFor(worn, g.slot)] ??= g; return worn; };
export interface Item { id: string; slot: ItemSlot; cls: string; q: number; kind?: string; name: string; stats: Record<string, number>; effect?: string }
export interface Hero { level: number; xp: number; picks: string[]; worn: Partial<Record<Slot, Item>>; bag: Item[] }
export const newHero = (): Hero => ({ level: 1, xp: 0, picks: [], worn: {}, bag: [] });
export const need = (c: Content, level: number) => c.progress.xp[level - 1] ?? Infinity;
export function addXp(c: Content, h: Hero, xp: number) { const from = h.level; h.xp += Math.round(xp); while (h.level < c.progress.maxLevel && h.xp >= need(c, h.level)) { h.xp -= need(c, h.level); h.level++; } if (h.level >= c.progress.maxLevel) h.xp = 0; return h.level - from; }

/** XP earned while a friend brought this character along. It can fill the bar, but never lifts anyone past the level of the friend who did the playing. */
export function lift(c: Content, h: Hero, xp: number, top: number) {
  const from = h.level; if (h.level >= c.progress.maxLevel) return 0; h.xp += xp;
  while (h.level < c.progress.maxLevel && h.xp >= need(c, h.level)) { if (h.level >= top) { h.xp = need(c, h.level) - 1; break; } h.xp -= need(c, h.level); h.level++; }
  if (h.level >= c.progress.maxLevel) h.xp = 0; return h.level - from;
}

/** The choices at fork `i`: three subclasses first, then two each time, given what was picked before. Null until the fork before it that matters is decided. */
export function fork(c: Content, cls: string, picks: string[], i: number): string[] | null {
  const t = c.trees[cls]; if (i === 0) return t.branches.map(b => b.root);
  const b = t.branches.find(x => x.root === picks[0]); if (!b) return null;
  return i === 1 ? b.mid : i === 2 ? t.six : i === 3 ? t.eight : b.keystones;
}
/** How many kept tricks can be equipped at once. */
export const slots = (c: Content, level: number) => c.progress.slots.filter(l => level >= l).length;
export const forksOpen = (c: Content, level: number) => c.progress.forks.filter(l => level >= l).length;
/** Take a talent. Choosing the other first branch clears what depended on it. Returns the new picks, or null if not allowed. */
export function choose(c: Content, cls: string, level: number, picks: string[], id: string): string[] | null {
  const open = forksOpen(c, level);
  for (let i = 0; i < open; i++) { if (i > picks.length) return null; const f = fork(c, cls, picks, i); if (f?.includes(id)) { if (i === 0 && picks[0] !== id) return [id]; const out = [...picks]; out[i] = id; return out; } }
  return null;
}
export const legal = (c: Content, cls: string, level: number, picks: string[]) => { let p: string[] = []; for (const id of picks) { const n = choose(c, cls, level, p, id); if (!n || n.length !== p.length + 1) break; p = n; } return p; };
/** Bots stick to the branch that suits their role, and roll the rest. */
export function autoPicks(c: Content, cls: string, level: number, rnd: () => number, start: string[] = []) {
  let p = [...start]; const role = c.classes[cls].role; for (let i = p.length; i < forksOpen(c, level); i++) { const f = fork(c, cls, p, i)!; p = [...p, f[i === 0 && role !== "damage" ? 0 : Math.min(f.length - 1, Math.floor(rnd() * f.length))]]; } return p;
}

const pick = <X,>(a: X[], rnd: () => number) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
/** Every item has the same stat total. Better quality means more say over where it goes, and an effect. */
export function rollStats(c: Content, q: number, rnd: () => number) {
  const names = Object.keys(c.gear.stats), a = pick(names, rnd), B = c.gear.budget; if (c.gear.qualities[q].stats < 2) return { [a]: B };
  const b = pick(names.filter(n => n !== a), rnd), k = Math.round(B * (0.4 + rnd() * 0.3)); return { [a]: k, [b]: B - k };
}
const rename = (c: Content, base: string, effect?: string) => { const e = c.gear.effects.find(x => x.id === effect); return e ? `${base} ${e.name}` : base; };
const baseName = (it: Item) => it.name.split(" of ")[0];
const mine = (e: { cls?: string; any?: true }, cls: string) => e.any || e.cls === cls;
export function rollItem(c: Content, cls: string, at: Slot, q: number, rnd: () => number): Item {
  const slot = takes(at);
  const id = Math.floor(rnd() * 2 ** 32).toString(36) + Math.floor(rnd() * 2 ** 32).toString(36), stats = rollStats(c, q, rnd);
  if (q === 3) { const u = pick(c.gear.storied.filter(x => mine(x, cls) && x.slot === slot), rnd); return { id, slot, cls, q, name: u.name, stats, effect: u.id }; }
  const names = c.gear.names[slot][cls], base = pick(names, rnd), kind = slot === "weapon" ? c.gear.kinds[names.indexOf(base)].id : undefined, effect = q === 2 ? pick(c.gear.effects.filter(e => e.slot === slot && (e.any || e.cls === cls)), rnd).id : undefined;
  return { id, slot, cls, q, name: rename(c, base, effect), stats, effect, ...(kind && { kind }) };
}
export interface Drop { id: number; /** Who can pick it up. */ to: number; x: number; z: number; from: string; items: Item[]; scrap: number; flask: number }
/** What one enemy leaves behind. Most ordinary enemies leave nothing. */
export function rollDrop(c: Content, cls: string, rank: string, stage: number, relics: number, rnd: () => number): Omit<Drop, "id" | "to" | "x" | "z" | "from"> | null {
  const d = c.gear.drops[rank], n = d.items >= 1 ? d.items : rnd() < d.items ? 1 : 0, odds = chestOdds(c, stage, d.luck ? d.luck + relics : 0), items: Item[] = [], off = Math.floor(rnd() * SLOTS.length);
  for (let i = 0; i < n; i++) { let r = rnd(), q = 0; while (q < 3 && r >= odds[q]) r -= odds[q++]; items.push(rollItem(c, cls, SLOTS[(i * 4 + off) % SLOTS.length], q, rnd)); }
  const scrap = rnd() < d.scrap ? 1 + (d.luck ? 2 : 0) : 0, flask = rnd() < d.flask ? 1 : 0; return items.length || scrap || flask ? { items, scrap, flask } : null;
}
/** The piece someone has pinned, and what that adds to its chance. */
export interface Pin { id: string; more: number }
/** What a boss can leave for one class: ordinary items by slot, and its storied pieces with their real chances. */
export function lootTable(c: Content, cls: string, boss: string, stage: number, luck: number, pin: Pin = { id: "", more: 0 }) {
  const g = c.gear.chase, list = c.gear.storied.filter(e => e.from === boss && mine(e, cls)), p = (g.base + g.luck * luck + g.stage * stage) * (arenas(c).find(a => a.boss === boss)?.needs ? g.last : 1);
  return { slots: c.enemies[boss].loot!, odds: chestOdds(c, stage, c.gear.drops.boss.luck + luck), count: c.gear.drops.boss.items, chase: list.map(e => ({ e, p: Math.min(1, e.id === pin.id ? p + pin.more : p) })) };
}
export function rollBoss(c: Content, cls: string, boss: string, stage: number, luck: number, rnd: () => number, pin?: Pin): Omit<Drop, "id" | "to" | "x" | "z" | "from"> {
  const t = lootTable(c, cls, boss, stage, luck, pin), items: Item[] = [], n = t.slots.length, off = Math.floor(rnd() * n);
  for (let i = 0; i < t.count; i++) { let r = rnd(), q = 0; while (q < 2 && r >= t.odds[q]) r -= t.odds[q++]; items.push(rollItem(c, cls, t.slots[(off + i) % n], q, rnd)); }
  for (const { e, p } of t.chase) if (rnd() < p) items.push({ ...rollItem(c, cls, e.slot, 1, rnd), kind: undefined, q: 3, name: e.name, effect: e.id });
  return { items, scrap: 3, flask: 1 };
}
/** One person's share of the purse. Its storied pieces come from the bosses killed this run, and what they have pinned comes first. */
export function rollPurse(c: Content, cls: string, purse: number[], slain: string[], rnd: () => number, wish = ""): Omit<Drop, "id" | "to" | "x" | "z" | "from"> {
  const items: Item[] = []; let from = c.gear.storied.filter(e => slain.includes(e.from!) && mine(e, cls)), scrap = 0;
  for (const k of purse) { const r = c.match.purse[k]; scrap += r.scrap; for (let i = 0; i < r.items; i++) items.push(rollItem(c, cls, SLOTS[Math.floor(rnd() * SLOTS.length)], r.q, rnd)); if (rnd() < r.storied && from.length) { const e = from.find(x => x.id === wish) ?? pick(from, rnd); from = from.filter(x => x !== e); items.push({ ...rollItem(c, cls, e.slot, 1, rnd), kind: undefined, q: 3, name: e.name, effect: e.id }); } }
  return { items, scrap, flask: 0 };
}
/** Chance that the purse, as it stands, holds a pinned piece, if its boss is dead. */
export const purseOdds = (c: Content, purse: number[]) => 1 - purse.reduce((n, k) => n * (1 - c.match.purse[k].storied), 1);
/** Luck and the stage both raise the odds of better items. */
export function chestOdds(c: Content, stage: number, relics: number): number[] { const n = relics + c.progress.stages[stage].chest, storied = Math.min(0.08, 0.004 * n), fine = Math.min(0.6, 0.05 * n), sound = Math.min(1 - storied - fine, 0.35 + 0.04 * n); return [1 - storied - fine - sound, sound, fine, storied]; }
export function openChest(c: Content, cls: string, stage: number, relics: number, count: number, rnd: () => number): Item[] {
  const odds = chestOdds(c, stage, relics), out: Item[] = [], off = Math.floor(rnd() * SLOTS.length);
  for (let i = 0; i < count; i++) { let r = rnd(), q = 0; while (q < 3 && r >= odds[q]) r -= odds[q++]; out.push(rollItem(c, cls, SLOTS[(i * 4 + off) % SLOTS.length], q, rnd)); } return out;
}
export const reforge = (c: Content, it: Item, rnd: () => number): Item => ({ ...it, stats: rollStats(c, it.q, rnd) });
export function rework(c: Content, it: Item, rnd: () => number): Item { const e = pick(c.gear.effects.filter(x => x.slot === it.slot && (x.any || x.cls === it.cls) && x.id !== it.effect), rnd); return { ...it, effect: e.id, name: rename(c, baseName(it), e.id) }; }
export const itemOk = (c: Content, it: Item) => Object.values(it.stats).reduce((a, b) => a + b, 0) === c.gear.budget && Object.keys(it.stats).every(k => c.gear.stats[k]);
export const effectOf = (c: Content, it: Item) => it.effect ? [...c.gear.effects, ...c.gear.storied].find(e => e.id === it.effect) : undefined;
/** A small seeded generator for use outside a match, such as opening a chest. */
export function seeded(n: number) { let a = n | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
