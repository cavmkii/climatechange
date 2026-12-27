// A tiny Nostr relay for tests: it repeats signed notes to whoever asked for that kind of note.
import { WebSocketServer } from "ws";
export function relay(port) {
  const w = new WebSocketServer({ port, host: "127.0.0.1" }), subs = new Map(); let notes = 0;
  const fits = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f.authors || f.authors.includes(e.pubkey)) && Object.keys(f).filter(k => k[0] === "#").every(k => e.tags.some(t => t[0] === k[1] && f[k].includes(t[1])));
  w.on("connection", s => { subs.set(s, new Map()); s.on("close", () => subs.delete(s)); s.on("message", raw => { const m = JSON.parse(raw);
    if (m[0] === "REQ") { subs.get(s).set(m[1], m.slice(2)); s.send(JSON.stringify(["EOSE", m[1]])); } else if (m[0] === "CLOSE") subs.get(s).delete(m[1]);
    else if (m[0] === "EVENT") { notes++; s.send(JSON.stringify(["OK", m[1].id, true, ""])); for (const [o, map] of subs) for (const [id, fs] of map) if (fs.some(f => fits(f, m[1]))) o.send(JSON.stringify(["EVENT", id, m[1]])); } }); });
  return { url: `ws://127.0.0.1:${port}`, notes: () => notes, stop: () => w.close() };
}
