// How long runs really take. Every run on this PC is written down here, and it never leaves it unless someone copies it out.
import type { Content } from "../content/schema.ts";
import { need } from "../sim/progress.ts";
export interface Run { id: string; game: string; name: string; cls: string; at: number; /** Test characters are kept apart from the averages. */ test?: true; stage: number; people: number; party: number; from: number; to: number; xp: number; /** Seconds in the valley, over every sitting. */ secs: number; /** Seconds by the clock on the wall while it was open. */ wall: number; sittings: number; end: "" | "won" | "lost" | "left"; falls: number; /** Seconds in when each boss died, and each level came. */ kills: [string, number][]; ups: [number, number][] }
const KEY = "climate-runs-1", N = 400; let list: Run[] = []; try { const l = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (Array.isArray(l)) list = l.filter(r => r && typeof r.id === "string" && +r.secs >= 0 && Array.isArray(r.kills) && Array.isArray(r.ups)); } catch {}
export const runs = () => list;
export const write = () => { list = list.slice(-N); try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} };
/** Start writing a run down, or pick up the one this character left open. */
export function record(r: Omit<Run, "id" | "secs" | "wall" | "sittings" | "end" | "kills" | "ups" | "xp" | "falls">, resume: boolean): Run {
  const was = resume && [...list].reverse().find(x => x.game === r.game && !x.end); if (was) { was.sittings++; return was; }
  for (const x of list) if (x.game === r.game && !x.end) x.end = "left"; // a new run is started, so the old one is over
  const n: Run = { ...r, id: `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, secs: 0, wall: 0, sittings: 1, end: "", falls: 0, xp: 0, kills: [], ups: [] }; list.push(n); return n;
}
export const mmss = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
const avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
/** What the guess says, what the clock says, and what that makes of the road to 60. */
export function summary(c: Content) {
  const P = c.progress.pace, real = list.filter(r => !r.test && r.secs > 60), whole = real.filter(r => r.end === "won" || r.end === "lost"), late = whole.filter(r => r.from >= 10), use = late.length ? late : whole, mins = use.length ? avg(use.map(r => r.secs)) / 60 : 0, xp = late.length ? avg(late.map(r => r.xp)) : P.run;
  let left = 0; for (let l = c.progress.xp.length + 1; l < 60; l++) left += need(c, l); return { real, whole, late, mins, guess: P.minutes, planned: P.hours, hours: mins ? P.early * mins / P.minutes + left / xp * mins / 60 : 0 };
}
const ENDS: Record<Run["end"], string> = { "": "Open", won: "Won", lost: "Lost", left: "Went home" };
export function page(c: Content) {
  const q = summary(c), day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `<p>Every run you play on this PC is timed here. The levels are planned around ${q.guess} minutes a run and ${q.planned} hours to level 60, and both are guesses until there are real times to replace them.</p>` + (q.whole.length ? `<p><b>Your runs take ${mmss(q.mins * 60)} on average</b>, over ${q.late.length || q.whole.length} finished run${(q.late.length || q.whole.length) === 1 ? "" : "s"}${q.late.length ? " from level 10 on" : ""}. At that pace level 60 is ${Math.round(q.hours)} hours away from level 1.${q.whole.length < 5 ? " That’s too few runs to trust yet." : ""}</p>` : `<p><b>No finished runs yet.</b> Runs you leave open don’t count towards the average until they end.</p>`)
    + (list.length ? `<table class="runs"><tr><th>Run</th><th>Time</th><th>Bosses</th><th>Levels</th><th>XP</th><th>Falls</th><th>Result</th></tr>${[...list].reverse().slice(0, 40).map(r => `<tr><td>${r.name}, ${c.classes[r.cls]?.name.toLowerCase() ?? ""} <span class="dim">${day(r.at)}, ${c.progress.stages[r.stage]?.name ?? ""}${r.test ? ", test" : ""}${r.people > 1 ? `, ${r.people} people` : ""}</span></td><td>${mmss(r.secs)}${r.sittings > 1 ? ` <span class="dim">in ${r.sittings}</span>` : ""}</td><td>${r.kills.length}</td><td>${r.from === r.to ? r.to : `${r.from} to ${r.to}`}</td><td>${Math.round(r.xp)}</td><td>${r.falls}</td><td>${ENDS[r.end]}</td></tr>`).join("")}</table><div class="row"><button id="runcopy">Copy all runs</button></div>` : "");
}
/** Everything, for a spreadsheet. */
export const table = (c: Content) => [["date", "name", "class", "test", "weather", "people", "party", "from", "to", "xp", "minutes", "clock minutes", "sittings", "falls", "result", "bosses", "level times"].join("\t"), ...list.map(r => [new Date(r.at).toISOString(), r.name, r.cls, r.test ? "yes" : "", c.progress.stages[r.stage]?.name, r.people, r.party, r.from, r.to, Math.round(r.xp), (r.secs / 60).toFixed(1), (r.wall / 60).toFixed(1), r.sittings, r.falls, ENDS[r.end], r.kills.map(k => `${k[0]} ${mmss(k[1])}`).join(", "), r.ups.map(k => `${k[0]} ${mmss(k[1])}`).join(", ")].join("\t"))].join("\n");
