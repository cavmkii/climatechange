// Live matches. Every browser runs the same deterministic match; only what people press is sent.
// One browser, the host, puts everyone's presses in order. If it leaves, whoever is furthest along takes over.
// Messages can be lost, so each side keeps repeating what the other hasn't confirmed yet.
import type { Content } from "../content/schema.ts";
import { type Intent, type Member, type State, TPS, hash, players } from "../sim/sim.ts";
import { type Mind, drive } from "../bots/brain.ts";

type Move = [number, number] | 0;
/** Two ticks of play: who did what, and whose direction changed. */
type Said = [id: number, act: Intent | 0, move?: Move];
export type Frame = Said[] | 0;
export interface Save { m: string; e: number; n: number; s: State; minds: Record<number, Mind>; moves: Record<number, Move> }
export interface Host { m: string; e: number; from: number; k: number; f: Frame[]; q: Record<string, number>; sn: number; hx: [number, string]; over?: boolean }
export interface Guest { m: string; a: number; q: [number, Intent][]; mv: Move; need?: boolean; me?: Member }
/** A host on its way out names who carries on, so nobody waits to notice it has gone. */
export interface Leave { m: string; e: number; to: string }
export interface Peer { peer: string; uid: string; h?: Host | null; i?: Guest | null; l?: Leave | null }
/** What the match needs from the outside: who is here, a way to post our own card, and one stored save per person. */
export interface Wire { peer: string; uid: string; peers(): Peer[]; post(card: { h: Host | null; i: Guest | null; l: Leave | null }): void; put(save: Save): Promise<void>; fetch(uid: string): Promise<Save | null> }

const ROOM = 3000, KEEP = 300, BACK = 60, QUIET = 2.5;
const copy = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
const pack = (v?: [number, number]): Move => { if (!v) return 0; const l = Math.sqrt(v[0] * v[0] + v[1] * v[1]) || 1; return [Math.round(v[0] / l * 100) / 100, Math.round(v[1] / l * 100) / 100]; };
const same = (a: Move, b: Move) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1]);
/** The host among those here: the newest claim wins, then the lowest name. */
export const hostOf = (ps: Peer[], m?: string) => ps.filter(p => p.h && (!m || p.h.m === m)).sort((a, b) => b.h!.e - a.h!.e || (a.peer < b.peer ? -1 : 1))[0];

export class Live {
  s: State | null = null; minds: Record<number, Mind> = {}; hosting = false; ended = false; resyncs = 0;
  private e = 0; private from = 0; private at = 0; private have = 0; private half = 0; private now: Frame = 0;
  private log = new Map<number, Frame>(); private moves: Record<number, Move> = {}; private want: Move = 0;
  private out: [number, Intent][] = []; private seq = 0; private q: Record<string, number> = {}; private mine: Intent[] = [];
  private need = true; private loading = false; private sn = -1; private putting = false; private putAt = -99; private hx: [number, string] = [0, ""]; private own = new Map<number, string>();
  private heard = 0; private seen = new Map<string, number>(); private asked = new Map<string, number>(); private t = 0; private posted = -1; private nextTry = 0;
  constructor(private c: Content, private w: Wire, readonly m: string, private member: () => Member, private tidy: (m: Member, uid: string) => Member | null, now: number) { this.heard = this.t = now; }

  static start(c: Content, w: Wire, m: string, s: State, member: () => Member, tidy: (m: Member, uid: string) => Member | null, now: number) {
    const l = new Live(c, w, m, member, tidy, now); l.s = copy(s); l.hosting = true; l.need = false; l.e = 1; l.save(); l.post(true); return l;
  }
  get me() { return this.s ? players(this.s).find(p => p.who === this.w.uid) : undefined; }
  /** True once we have the match and a seat in it. */
  get ready() { return !!this.s && !this.need && !!this.me && !this.me.bot; }
  /** Ticks that can be played right now. The host makes its own. */
  get backlog() { return !this.s || this.need ? 0 : this.hosting ? Infinity : (this.have - this.at) * 2 + (this.half ? 1 : 0); }
  say(it: Intent) { if (!Object.keys(it).length) return; if (this.hosting) this.mine.push(copy(it)); else { this.out.push([++this.seq, copy(it)]); if (this.out.length > 30) this.out.shift(); } }
  steer(v?: [number, number]) { this.want = pack(v); }

  /** Play one tick. Returns false if there is nothing to play yet. */
  tick(): boolean {
    if (!this.s || this.backlog < 1) return false; let said: Record<number, Intent> = {};
    if (!this.half) { const n = this.at + 1; if (this.hosting) { this.log.set(n, copy(this.compose())); this.have = n; }
      this.now = this.log.get(n) ?? 0; for (const [id, act, mv] of this.now || []) { if (act) said[id] = copy(act); if (mv !== undefined) this.moves[id] = mv; } }
    for (const id in this.moves) { const v = this.moves[id]; if (v) said[id] = { ...said[id], move: [v[0], v[1]] }; }
    drive(this.c, this.s, this.minds, said);
    if (this.half) { this.at++; this.log.delete(this.at - KEEP); if (this.at % 50 === 0) { const h = hash(this.s); this.own.set(this.at, h); this.own.delete(this.at - 500); if (this.hosting) this.hx = [this.at, h]; } }
    this.half = 1 - this.half; return true;
  }
  /** Gather what everyone has pressed since the last frame. Host only. */
  private compose(): Frame {
    const s = this.s!, out: Said[] = [], ps = players(s), here = this.w.peers().filter(p => p.i?.m === this.m && p.peer !== this.w.peer), hot = new Set<string>([this.w.uid]);
    const put = (uid: string, acts: Intent[], mv: Move) => { const p = ps.find(x => x.who === uid && !x.bot); if (!p) return; const act = Object.assign({}, ...acts) as Intent; delete act.seat; delete act.move; const turn = !same(mv, this.moves[p.id] ?? 0); if (Object.keys(act).length || turn) out.push(turn ? [p.id, Object.keys(act).length ? act : 0, mv] : [p.id, act]); };
    let extra = 0; const sit = (uid: string, m?: Member) => { const p = ps.find(x => x.who === uid); if (p && !p.bot) return; if (!m || this.t - (this.asked.get(uid) ?? -9) < 1) return; const ok = this.tidy(m, uid); if (ok) { this.asked.set(uid, this.t); out.push([-(++extra), { seat: { ...ok, who: uid, bot: false } }]); } };
    sit(this.w.uid, this.member()); put(this.w.uid, this.mine, this.want); this.mine = [];
    for (const p of here) { const i = p.i!, last = this.q[p.peer] ?? 0, fresh = (Array.isArray(i.q) ? i.q : []).filter(x => x[0] > last); if (hot.has(p.uid)) continue; hot.add(p.uid); this.seen.set(p.uid, this.t); sit(p.uid, i.me);
      // One press of a kind per frame, so two quick casts don't overwrite each other.
      const take: Intent[] = [], used = new Set<string>(); for (const [n, a] of fresh) { const ks = Object.keys(a); if (ks.some(k => used.has(k))) break; ks.forEach(k => used.add(k)); take.push(a); this.q[p.peer] = n; } put(p.uid, take, Array.isArray(i.mv) ? pack(i.mv as [number, number]) : 0); }
    for (const p of ps) if (p.who && !p.bot && !hot.has(p.who) && this.t - (this.seen.get(p.who) ?? this.seen.set(p.who, this.t).get(p.who)!) > QUIET) out.push([p.id, { seat: null }, 0]);
    return out.length ? out : 0;
  }
  private save() { if (this.putting || !this.s || this.half) return; this.putting = true; this.putAt = this.t; const n = this.at; this.w.put(copy({ m: this.m, e: this.e, n, s: this.s, minds: this.minds, moves: this.moves })).then(() => { this.sn = n; }, () => {}).finally(() => { this.putting = false; }); }

  /** Listen, decide who is in charge and post our card. Call often; `now` is in seconds. */
  pump(now: number) {
    this.t = now; const all = this.w.peers(), others = all.filter(p => p.peer !== this.w.peer), top = hostOf(others, this.m);
    if (this.hosting) { this.heard = now; if (top && (top.h!.e > this.e || (top.h!.e === this.e && top.peer < this.w.peer))) { this.hosting = false; this.need = true; this.sn = -1; } }
    if (!this.hosting) {
      if (top) { const h = top.h!; this.heard = now;
        if (h.e !== this.e) { if (this.have > h.from) this.need = true; this.e = h.e; }
        this.q = { ...h.q }; const got = h.q[this.w.peer] ?? 0; this.out = this.out.filter(x => x[0] > got);
        if (!this.need) { if (h.k > this.have + 1) this.need = true; else h.f.forEach((f, j) => { if (h.k + j === this.have + 1) { this.log.set(h.k + j, f); this.have++; } });
          const mineAt = this.own.get(h.hx[0]); if (mineAt && mineAt !== h.hx[1]) { this.need = true; this.resyncs++; this.own.clear(); } }
        if (this.need && !this.loading && h.sn >= 0 && h.sn >= h.k - 1 && now >= this.nextTry) { this.loading = true; this.nextTry = now + 0.4;
          this.w.fetch(top.uid).then(v => { if (!v || v.m !== this.m || v.e !== this.e || this.hosting || v.n < h.sn) return; this.s = v.s; this.minds = v.minds; this.moves = v.moves; this.at = this.have = v.n; this.half = 0; this.log.clear(); this.own.clear(); this.need = false; }, () => {}).finally(() => { this.loading = false; }); }
      } else { const line = [...others.filter(p => p.i?.m === this.m && p.i.a >= 0).map(p => ({ peer: p.peer, a: p.i!.a })), ...(this.s ? [{ peer: this.w.peer, a: this.have }] : [])].sort((a, b) => b.a - a.a || (a.peer < b.peer ? -1 : 1)), rank = line.findIndex(x => x.peer === this.w.peer), quiet = now - this.heard;
        const named = !this.need && others.some(p => p.l?.m === this.m && p.l.e === this.e && p.l.to === this.w.peer) && !line.some(x => x.a > this.have);
        if (rank >= 0 && (named || quiet > QUIET + rank * 2)) { this.need = false; while (this.backlog >= 1) this.tick(); this.hosting = true; this.e++; this.from = this.at; this.sn = -1; this.hx = [0, ""]; for (const p of players(this.s!)) if (p.who) this.seen.set(p.who, now); }
        else if (!this.s && quiet > 12) this.ended = true; }
    }
    if (this.hosting && others.some(p => p.i?.m === this.m && p.i.need) && (this.sn < 0 || this.at - this.sn > BACK - 20) && now - this.putAt > 1) this.save();
    this.post();
  }
  private post(force = false) {
    const beat = Math.floor(this.t * 10); if (!force && beat === this.posted) return; this.posted = beat;
    if (!this.hosting) { const me = this.me; return this.w.post({ h: null, l: null, i: { m: this.m, a: this.need ? -1 : this.have, q: this.out.slice(0, 8), mv: this.want, ...(this.need && { need: true }), ...((!me || me.bot || this.need) && { me: this.member() }) } }); }
    let k = this.have + 1; for (const p of this.w.peers()) if (p.i?.m === this.m && p.peer !== this.w.peer) { const a = p.i.a >= 0 ? p.i.a : this.sn; if (a >= 0 && a + 1 >= this.have - BACK) k = Math.min(k, a + 1); }
    const f: Frame[] = []; let size = 0; for (let n = Math.max(1, k); n <= this.have; n++) { const x = this.log.get(n); if (x === undefined) { k = n + 1; f.length = 0; continue; } size += JSON.stringify(x).length + 1; if (size > ROOM && f.length) break; f.push(x); }
    const live: Record<string, number> = {}; for (const p of this.w.peers()) if (this.q[p.peer]) live[p.peer] = this.q[p.peer];
    this.w.post({ h: { m: this.m, e: this.e, from: this.from, k: Math.max(1, k), f, q: live, sn: this.sn, hx: this.hx, ...(this.s!.phase === "won" ? { over: true } : {}) }, i: null, l: null });
  }
  /** Step away, for example when the tab is hidden. The computer plays this character until `back`. */
  away() { const next = this.hosting && this.w.peers().filter(p => p.peer !== this.w.peer && p.i?.m === this.m && !p.i.need).sort((a, b) => b.i!.a - a.i!.a)[0], l = next ? { m: this.m, e: this.e, to: next.peer } : null; this.hosting = false; this.need = true; this.sn = -1; this.want = 0; this.out = []; this.mine = []; this.w.post({ h: null, i: null, l }); }
  back(now: number) { this.heard = this.t = now; }
}
export const FRAME = 2 / TPS;
