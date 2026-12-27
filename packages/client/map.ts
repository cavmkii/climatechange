// The minimap and the big map: the valley seen from above, with the water at its current height.
import type { Content } from "../content/schema.ts";
import { height } from "../sim/sim.ts";
export interface Dot { x: number; z: number; color: string; r?: number; shape?: "diamond"; name?: string; /** Crossed out: dealt with. */ done?: boolean; /** Its place in the party's plan. */ n?: number }
/** An area the forecast takes: a ring before, filled in after. */
export interface Zone { x: number; z: number; r: number; color: string; full: boolean }
export function chart(c: Content) {
  const N = 280, R = c.world.radius + 4, [cx, cz] = c.world.center, hs = new Float32Array(N * N), land = document.createElement("canvas"); land.width = land.height = N;
  const at = (i: number) => (i / (N - 1) * 2 - 1) * R; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hs[j * N + i] = height(c, cx + at(i), cz + at(j));
  let painted = NaN; const g = land.getContext("2d")!;
  function paint(water: number) {
    if (Math.abs(water - painted) < 0.08) return; painted = water; const im = g.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, h = hs[k], lit = (h - (hs[k - 1 - N] ?? h)) * 26, t = Math.min(1, Math.max(0, h) / 21), d = water - h, out = Math.hypot(at(i), at(j)) > c.world.radius;
      const [r, a, b] = d > 0 ? [52 - Math.min(24, d * 5), 104 - Math.min(44, d * 9), 128 - Math.min(40, d * 8)] : [84 + t * 96 + lit, 98 + t * 72 + lit, 58 + t * 78 + lit]; im.data.set(out ? [20, 33, 31, 255] : [r, a, b, 255], k * 4); }
    g.putImageData(im, 0, 0); const p = (v: number, m: number) => ((v - m) / R + 1) / 2 * (N - 1); g.strokeStyle = "#d8bd8480"; g.lineWidth = 1.6; g.lineCap = "round"; for (const l of c.world.roads ?? []) { g.beginPath(); l.forEach(([x, z], i) => i ? g.lineTo(p(x, cx), p(z, cz)) : g.moveTo(p(x, cx), p(z, cz))); g.stroke(); }
  }
  /** Draw `span` metres across, centred on a point, north up. */
  return function draw(cv: HTMLCanvasElement, x: number, z: number, span: number, water: number, dots: Dot[], you: { x: number; z: number; aim: number }, route: [number, number][] = [], zones: Zone[] = []) {
    paint(water); const q = cv.getContext("2d")!, S = cv.width, k = S / span, u = S / cv.clientWidth || 1, px = (a: number) => S / 2 + (a - x) * k, pz = (b: number) => S / 2 + (b - z) * k; q.fillStyle = "#14211f"; q.fillRect(0, 0, S, S); q.imageSmoothingEnabled = true;
    q.drawImage(land, px(cx - R), pz(cz - R), 2 * R * k, 2 * R * k); q.lineWidth = 1.5 * u; q.strokeStyle = "#14110c";
    for (const o of zones) { q.save(); q.beginPath(); q.arc(px(o.x), pz(o.z), o.r * k, 0, 7); if (o.full) { q.fillStyle = "#14110cb0"; q.fill(); } q.strokeStyle = o.color; q.globalAlpha = 0.85; q.lineWidth = 2 * u; if (!o.full) q.setLineDash([5 * u, 4 * u]); q.stroke(); q.restore(); }
    if (route.length) { q.save(); q.strokeStyle = "#f0c75e"; q.lineWidth = 2.5 * u; q.setLineDash([7 * u, 6 * u]); q.beginPath(); q.moveTo(px(you.x), pz(you.z)); for (const [a, b] of route) q.lineTo(px(a), pz(b)); q.stroke(); q.restore(); }
    const taken: number[][] = []; for (const d of dots) { const R0 = ((d.r ?? 4) + 2) * u; taken.push([px(d.x) - R0, pz(d.z) - R0, px(d.x) + R0, pz(d.z) + R0]); }
    for (const d of dots) { const X = px(d.x), Y = pz(d.z), r = (d.r ?? 4) * u; q.fillStyle = d.color; q.beginPath(); if (d.shape) { q.moveTo(X, Y - r); q.lineTo(X + r, Y); q.lineTo(X, Y + r); q.lineTo(X - r, Y); q.closePath(); } else q.arc(X, Y, r, 0, 7); q.stroke(); q.fill();
      if (d.done) { q.save(); q.strokeStyle = "#f3ead6"; q.lineWidth = 2 * u; q.beginPath(); q.moveTo(X - r * 0.8, Y - r * 0.8); q.lineTo(X + r * 0.8, Y + r * 0.8); q.moveTo(X + r * 0.8, Y - r * 0.8); q.lineTo(X - r * 0.8, Y + r * 0.8); q.stroke(); q.restore(); }
      if (d.n && !d.done) { q.fillStyle = "#f0c75e"; q.beginPath(); q.arc(X, Y, 9.5 * u, 0, 7); q.stroke(); q.fill(); q.fillStyle = "#14110c"; q.font = `800 ${14 * u}px "Alegreya Sans",sans-serif`; q.textAlign = "center"; q.fillText(`${d.n}`, X, Y + 4.8 * u); }
      if (d.name) { q.font = `600 ${14 * u}px "Alegreya Sans",sans-serif`; q.textAlign = "center"; q.lineWidth = 3.5 * u; const w = q.measureText(d.name).width / 2 + 2 * u, spot = (y: number, x = X) => [x - w, y - 12 * u, x + w, y + 3 * u], hits = (b: number[]) => taken.filter(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]).length + (b[0] < 0 || b[2] > S ? 1 : 0); /* above, below, then beside, wherever it covers least */ const ways = [[X, Y - r - 5 * u], [X, Y + r + 14 * u], [X + w + r + 3 * u, Y + 4 * u], [X - w - r - 3 * u, Y + 4 * u], [X, Y - r - 19 * u], [X, Y + r + 28 * u]], [lx, ly] = ways.map(p => ({ p, n: hits(spot(p[1], p[0])) })).sort((a, b) => a.n - b.n)[0].p; taken.push(spot(ly, lx)); q.strokeText(d.name, lx, ly); q.fillStyle = "#f3ead6"; q.fillText(d.name, lx, ly); q.lineWidth = 1.5 * u; } }
    q.save(); q.translate(px(you.x), pz(you.z)); q.rotate(-you.aim); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -9 * u); q.lineTo(6 * u, 7 * u); q.lineTo(0, 3.5 * u); q.lineTo(-6 * u, 7 * u); q.closePath(); q.stroke(); q.fill(); q.restore();
  };
}
