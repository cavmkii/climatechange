// A game is a group of friends with one character each. Each PC keeps its own characters and the last it heard of everyone
// else's. Friends swap news whenever they are in the game at the same time.
import type { Content } from "../content/schema.ts";
import { type Hero, SLOTS, itemOk, openSlots, rollItem, takes, legal, lift, need, newHero, slots } from "../sim/progress.ts";
import { type Line, identity, open, reachable } from "../net/rooms.ts";
import type { Host, Guest, Leave, Peer, Save, Wire } from "../net/lockstep.ts";
export interface Char extends Hero { cls: string; /** What the player called this character. */ name: string; scrap: number; /** Highest weather stage this character has opened, and bosses killed there towards the next. */ stage: number; marks?: number; at: number; /** What is on the action bar: ability ids, "flask" or "" for each of the twelve slots. */ bar?: string[]; /** Abilities that have had their turn being put on the bar, so one you dragged off stays off. */ placed?: string[]; /** The storied piece this character has pinned, and each piece's near misses. */ wish?: string; dry?: Record<string, number>; /** Tricks kept for good, the ones equipped, and choices won but not yet made. */ kept?: string[]; tricks?: string[]; owed?: string[][]; /** What this character has paid for at camp: lessons by ability id, "bench", "mount". Everything a player buys is there for all their characters. */ got?: string[]; ride?: boolean; /** Made for testing. It buys nothing for the others and gets nothing from them. */ test?: boolean }
/** `run` names this character for good. `carried` is the XP earned here for each friend's character, and `claimed` is what this character has already collected from each friend. Both only ever grow. */
interface Entry { name: string; made: number; char: Char; gone?: boolean; run: string; joined: number; carried: Record<string, number>; claimed: Record<string, number> }
export interface Folk { uid: string; me: boolean; char: Char; run: string; joined: number }
export interface Place { id: string; name: string; made: number; folk: Folk[] }
export const LOCAL = "me", mine: Record<string, Entry> = {}; const theirs = new Map<string, Record<string, Entry>>(), before: Record<string, Char> = {};
export let uid = LOCAL;
const KEY = "climate-games-1", FRIENDS = "climate-friends-1", ID = "climate-id-1", lines = new Map<string, Line>(); let c: Content, ready = false, pushing = false, told = () => {};
export const total = (h: Hero) => { let n = h.xp; for (let l = 1; l < h.level; l++) n += need(c, l); return n; };
/** A name someone typed, made safe to show and store. */
export const tidyName = (x: unknown) => typeof x === "string" ? x.replace(/[<>&"\\\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 16) : "";
const MOVED: Record<string, string> = { armor: "chest", charm: "trinket" }, moved = (i: any) => { if (i?.stats?.Power > 0) { const { Power: n, ...st } = i.stats, half = Math.floor(n / 2); st.Force = (st.Force ?? 0) + n - half; if (half) st.Might = (st.Might ?? 0) + half; i = { ...i, stats: st }; } /* Power became Force and Might */ if (i && MOVED[i.slot]) i = { ...i, slot: MOVED[i.slot] }; return typeof i?.name === "string" && i.name.endsWith(" of Good Habits") ? { ...i, name: i.name.replace("Good Habits", "Short Breaks") } : i; }; // from when there were three slots, and an effect renamed since
/** Stored data can be out of date or written by someone else: keep only what makes sense. */
export function clean(raw: any): Char | null {
  if (!raw || typeof raw !== "object" || !c.classes[raw.cls]) return null; const cls = raw.cls as string, h: Char = { ...newHero(), cls, name: tidyName(raw.name) || c.classes[cls].name, scrap: Math.max(0, raw.scrap | 0), stage: Math.max(0, Math.min(c.progress.stages.length - 1, raw.stage | 0)), marks: Math.max(0, Math.min(c.progress.marks - 1, raw.marks | 0)), at: +raw.at || 0 };
  h.level = Math.max(1, Math.min(c.progress.maxLevel, raw.level | 0 || 1)); h.xp = Math.max(0, +raw.xp || 0); /* Saved before levels went to 20: whatever it had then, it keeps. */ h.old = raw.old === undefined ? (h.level > 1 || Object.keys(raw.worn ?? {}).length ? Math.min(10, h.level) : 0) : Math.max(0, Math.min(10, raw.old | 0)); h.picks = legal(c, cls, h.level, Array.isArray(raw.picks) ? raw.picks.map(String) : [], h.old);
  const list = (x: any): string[] => Array.isArray(x) ? [...new Set(x.map(String))] : [], sold = (id: string) => id === "bench" || id === "mount" || c.abilities.some(a => a.trainer && a.id === id); h.got = list(raw.got).filter(sold); h.learned = list(raw.learned).filter(id => c.abilities.some(a => a.trainer && a.cls === cls && a.id === id)); h.ride = !!raw.ride; if (raw.test) h.test = true;
  const known = new Set([...c.gear.effects, ...c.gear.storied].map(e => e.id)), ok = (i: any) => i && typeof i === "object" && i.stats && c.gear.names[i.slot as "weapon"] && !/[<>&"]/.test(`${i.name}${i.id}${i.kind ?? ""}`) && c.gear.qualities[i.q] && itemOk(c, i) && (!i.effect || known.has(i.effect));
  h.bag = (Array.isArray(raw.bag) ? raw.bag : []).map(moved).filter(ok).slice(0, 80); for (const k of SLOTS) { const i = moved(raw.worn?.[k] ?? raw.worn?.[k === "chest" ? "armor" : k === "trinket" ? "charm" : k]); if (ok(i) && i.slot === takes(k)) h.worn[k] = i; }
  if (Array.isArray(raw.bar)) h.bar = Array.from({ length: 12 }, (_, i) => raw.bar[i] === "flask" || c.abilities.some(a => a.cls === cls && !a.swing && a.id === raw.bar[i]) ? raw.bar[i] : ""); h.placed = Array.isArray(raw.placed) ? raw.placed.map(String).filter((x: string) => c.abilities.some(a => a.id === x)).slice(0, 20) : [];
  const fit = (x: any): string[] => Array.isArray(x) ? [...new Set(x.map(String))].filter(id => c.tricks.some(t => t.id === id && t.cls === cls)) : []; h.kept = fit(raw.kept); h.tricks = fit(raw.tricks).filter(id => h.kept!.includes(id)).slice(0, slots(c, h.level)); h.owed = (Array.isArray(raw.owed) ? raw.owed : []).map(fit).map((o: string[]) => o.filter(id => !h.kept!.includes(id))).filter((o: string[]) => o.length).slice(0, 12);
  const could = (id: string) => c.gear.storied.some(e => e.id === id && (e.any || e.cls === cls)); if (could(raw.wish)) h.wish = raw.wish; h.dry = {}; if (raw.dry && typeof raw.dry === "object") for (const k in raw.dry) if (could(k)) h.dry[k] = Math.max(0, Math.min(20, raw.dry[k] | 0)); return h;
}
const tally = (raw: any) => { const out: Record<string, number> = {}; if (raw && typeof raw === "object") for (const k of Object.keys(raw).slice(0, 80)) if (/^r[a-z0-9]{4,24}$/.test(k) && +raw[k] > 0 && +raw[k] < 1e7) out[k] = +raw[k]; return out; };
/** A game's id is also its invite code: ten characters, none that look alike. */
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), n => "abcdefghjkmnpqrstuvwxyz23456789"[n % 31]).join("");
const newRun = () => "r" + Date.now().toString(36) + Math.floor(Math.random() * 1e8).toString(36);
const entry = (raw: any): Entry | null => { const ch = clean(raw?.char); return ch && typeof raw.name === "string" ? { name: raw.name.slice(0, 40), made: +raw.made || 0, char: ch, run: /^r[a-z0-9]{4,24}$/.test(raw.run) ? raw.run : "", joined: +raw.joined || 0, carried: tally(raw.carried), claimed: tally(raw.claimed), ...(raw.gone && { gone: true }) } : null; };
const entries = (raw: any) => { const out: Record<string, Entry> = {}; if (raw && typeof raw === "object") for (const k of Object.keys(raw).slice(0, 60)) { const e = /^[a-z0-9]{4,20}$/.test(k) && entry(raw[k]); if (e) out[k] = e; } return out; };
export function places(): Place[] {
  const out = new Map<string, Place>(), put = (id: string, who: string, e: Entry) => { if (e.gone) return; const p = out.get(id) ?? { id, name: e.name, made: e.made, folk: [] }; if (!out.has(id)) out.set(id, p); p.folk.push({ uid: who, me: who === uid, char: e.char, run: e.run, joined: e.joined }); };
  for (const id in mine) put(id, uid, mine[id]); for (const [w, g] of theirs) for (const id in g) put(id, w, g[id]);
  for (const p of out.values()) p.folk.sort((a, b) => +b.me - +a.me || b.char.level - a.char.level); return [...out.values()].sort((a, b) => +b.folk[0].me - +a.folk[0].me || b.made - a.made);
}
export const place = (id: string) => places().find(p => p.id === id);
/** Progress from before games existed. */
export const earlier = (cls: string) => before[cls] && total(before[cls]) > 0 ? before[cls] : null;
/** True if someone else in this game got to the same character first. */
export function clash(id: string) { const f = place(id)?.folk ?? [], m = f.find(p => p.me); return ready && !!m && f.some(p => !p.me && p.char.cls === m.char.cls && (p.joined < m.joined || (p.joined === m.joined && p.uid < m.uid))); }
/** Log XP earned for friends' characters that came along. They collect it themselves, because nobody can write another person's record. */
export function carry(id: string, who: string, xp: number) { const r = theirs.get(who)?.[id]?.run; if (r && xp > 0) mine[id].carried[r] = (mine[id].carried[r] ?? 0) + xp; }
/** Collect what friends have earned for this character since last time. */
export function collect(id: string): { from: string[]; xp: number; up: number } | null {
  const m = mine[id]; if (!ready || !m?.run || m.gone) return null; const from: string[] = []; let xp = 0, up = 0, any = false;
  for (const g of theirs.values()) { const e = g[id]; if (!e?.run || e.gone) continue; const n = Math.floor((e.carried[m.run] ?? 0) - (m.claimed[e.run] ?? 0)); if (n < 1) continue; m.claimed[e.run] = (m.claimed[e.run] ?? 0) + n; const was = total(m.char); up += lift(c, m.char, n, e.char.level); const got = total(m.char) - was; if (got > 0) { xp += got; from.push(e.char.name); } any = true; }
  if (!any) return null; save(id); return xp ? { from, xp, up } : null;
}
export function enter(id: string | null, name: string, cls: string, called: string, old: boolean, swap = false) {
  const at = Date.now(), gid = id ?? newId(), was = old ? earlier(cls) : null, p = id ? place(id) : null, now = swap && id ? mine[id].char : null;
  mine[gid] = { name: p?.name ?? name, made: p?.made ?? at, run: newRun(), joined: at, carried: {}, claimed: {}, char: { ...(now ? { ...newHero(), cls, name: "", level: now.level, old: now.old, got: now.got, xp: now.xp, scrap: now.scrap, stage: now.stage, at } : was ? { ...structuredClone(was), at } : { ...newHero(), cls, name: "", scrap: 0, stage: 0, at }), name: tidyName(called) || c.classes[cls].name } }; save(gid); return gid;
}
/** Everything this player's characters have bought. A test character only has its own. */
export const bought = (h: Char) => new Set(h.test ? h.got : Object.values(mine).filter(e => !e.char.test).flatMap(e => e.char.got ?? []));
/** Write what has been bought into each character, which is how a run and friends hear of it. */
function share() { for (const id in mine) { const h = mine[id].char, b = bought(h); h.learned = c.abilities.filter(a => a.trainer && a.cls === h.cls && b.has(a.id)).map(a => a.id); h.ride = b.has("mount"); } }
/** A character to test from a given level, in a group of its own: something plain in every open slot, talents left to choose, and scrap to spend. */
export function enterTest(cls: string, level: number) {
  const id = enter(null, `Test, level ${level}`, cls, `Test ${level}`, false), h = mine[id].char; h.test = true; h.level = level; h.scrap = level < 5 ? 0 : level * level * 4; h.stage = level < 10 ? 0 : level < 20 ? 1 : c.progress.stages.length - 1; h.learned = []; h.ride = false;
  if (level > 1) for (const k of openSlots(c, level)) h.worn[k] = rollItem(c, cls, k === "trinket2" ? "trinket" : k, level < 10 ? 0 : 1, Math.random); save(id); return id;
}
export function leave(id: string) { mine[id].gone = true; save(id); }
export function save(id: string) { mine[id].char.at = Date.now(); share(); local(); push(); }
/** After this nothing more is written until the game is reloaded. For test fights that must not count. */
let shut = false; export const forget = () => { shut = true; };
function local() { if (shut) return; try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} }
/** Tell friends who are here about this character, at most once a second. */
function push() { if (pushing || shut) return; pushing = true; setTimeout(() => { pushing = false; for (const [id, l] of lines) if (mine[id]) l.tell({ g: id, all: { [uid]: mine[id] } }); }, 1000); }
/** Everyone's characters in a game as we last knew them, so a friend who is offline is still passed along. */
const known = (id: string) => { const all: Record<string, Entry> = {}; if (mine[id]) all[uid] = mine[id]; for (const [w, g] of theirs) if (g[id]) all[w] = g[id]; return { g: id, all }; };
/** News of characters. A friend's own word always counts; second-hand word only if it's newer and they aren't here to ask. */
export function hear(id: string, raw: any, from: string, here: string[]) {
  if (!raw || raw.g !== id || !raw.all || typeof raw.all !== "object") return; let any = false;
  for (const w of Object.keys(raw.all).slice(0, 24)) { if (w === uid || !/^[\w+/=-]{8,120}$/.test(w)) continue; const e = entry(raw.all[w]), had = theirs.get(w)?.[id]; if (!e || !e.run) continue;
    if (w !== from && (here.includes(w) || (had && had.char.at >= e.char.at))) continue;
    if (had?.run === e.run) for (const k in had.carried) e.carried[k] = Math.max(e.carried[k] ?? 0, had.carried[k]);
    if (!theirs.has(w)) theirs.set(w, {}); theirs.get(w)![id] = e; any = true; }
  if (any) { try { localStorage.setItem(FRIENDS, JSON.stringify(Object.fromEntries(theirs))); } catch {} told(); }
}
export async function load(content: Content, onChange: () => void) {
  c = content; told = onChange; const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? "{}"); } catch { return {}; } };
  Object.assign(mine, entries(read(KEY))); for (const id in mine) mine[id].run ||= newRun(); share(); const f = read(FRIENDS); for (const w of Object.keys(f)) theirs.set(w, entries(f[w]));
  const me = await identity(localStorage.getItem(ID)); uid = me.uid; theirs.delete(uid); try { localStorage.setItem(ID, me.keep); } catch {} ready = true; onChange();
}

// ---------- people in the same game right now
export interface Room extends Wire { list(): (Peer & { doing: string })[]; doing(what: string): void; leave(): void; open(): boolean }
/** Everyone in a game shares a room. A match has its own, named by its code, so people from anywhere can meet there. */
export async function enterRoom(id: string, match = false): Promise<Room | null> {
  let l: Line, saved: Save | null = null; const uids = () => l.here().map(p => p.uid);
  try { const urls = localStorage.getItem("climate-relays"); l = await open(`${match ? "m" : "g"}-${id}`, urls ? urls.split(",") : undefined, { join: p => { if (!match) l.tell(known(id), p); }, told: (x, from) => { if (!match) hear(id, x, from, uids()); }, answer: () => saved, trouble: code => { console.warn("connection", code); if (code === "peer-connect-failed") trouble = true; } }); } catch (e) { console.warn(e); return null; }
  if (!match) lines.set(id, l); l.card({ doing: "camp", h: null, i: null, l: null }); const own: any = { doing: "camp", h: null, i: null, l: null }, post = (x: any) => { Object.assign(own, x); l.card(x); };
  const card = (peer: string, who: string, x: any) => ({ peer, uid: who, h: (x.h ?? null) as Host | null, i: (x.i ?? null) as Guest | null, l: (x.l ?? null) as Leave | null, doing: String(x.doing ?? "") }), all = () => [card(l.self, uid, own), ...l.here().map(p => card(p.peer, p.uid, p.card))];
  return { uid, peer: l.self, peers: all, list: all, post, doing: what => post({ doing: what }), open: reachable, leave: () => { if (lines.get(id) === l) lines.delete(id); l.leave(); },
    put: async v => { saved = JSON.parse(JSON.stringify(v)); }, fetch: async who => await l.ask(who) as Save | null };
}
/** True once a friend was found but no direct connection to them could be made. */
export let trouble = false;
