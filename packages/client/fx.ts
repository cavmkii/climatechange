// Combat effects. Only drawn: nothing here changes the match, and every browser can draw it differently.
import * as THREE from "three";
import type { Ent } from "../sim/sim.ts";
interface Live { o: THREE.Object3D; t: number; d: number; f: (k: number) => void; m?: THREE.Material; g?: THREE.BufferGeometry }
type Hue = string | number;
const R = (n = 1) => (Math.random() - 0.5) * 2 * n;
export function effects(scene: THREE.Scene, H: (x: number, z: number) => number, coarse: boolean, eye: THREE.Vector3) {
  let live: Live[] = []; const C = new THREE.Color(), N = coarse ? 420 : 1100, CAP = coarse ? 40 : 170; /** How strong and how large whatever is drawn next should be, and how much flashing is allowed. */ let gain = 1, grow = 1, flash = 1;
  const add = (o: THREE.Object3D, d: number, f0: (k: number) => void, m?: THREE.Material, g?: THREE.BufferGeometry, wait = 0) => { const dim = gain, f = dim === 1 || !m ? f0 : (k: number) => { f0(k); m.opacity *= dim; }; if (live.length > CAP) { const x = live.shift()!; drop(x); } o.visible = wait <= 0; scene.add(o); if (wait <= 0) f(0); live.push({ o, t: -wait, d, f, m, g }); };
  const drop = (x: Live) => { scene.remove(x.o); x.m?.dispose(); x.g?.dispose(); };
  const flat = (color: Hue, side: THREE.Side = THREE.DoubleSide, vertexColors = false) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side, vertexColors, fog: false });
  // One cloud of points holds every spark. Colour is added on top but still covers a little, so it reads by day and glows by night.
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N), vel = new Float32Array(N * 3), age = new Float32Array(N), life = new Float32Array(N).fill(-1), grav = new Float32Array(N), big = new Float32Array(N), pg = new THREE.BufferGeometry(); let next = 0;
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); pg.setAttribute("tint", new THREE.BufferAttribute(col, 4)); pg.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const uS = { value: 400 }, cloud = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { uS }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "attribute vec4 tint; attribute float size; uniform float uS; varying vec4 vT; void main(){ vT = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(size * uS / max(0.5, -p.z), 120.0); }",
    fragmentShader: "varying vec4 vT; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * vT.a; if (a < 0.01) discard; vec3 c = mix(vT.rgb, vec3(1.0), smoothstep(0.45, 0.0, d) * 0.7); gl_FragColor = vec4(c * a * 1.25, a * 0.6); }" }));
  cloud.frustumCulled = false; cloud.renderOrder = 5; scene.add(cloud);
  /** Throw out glowing specks. `out` is sideways speed, `up` the lift, `fall` gravity. */
  function sparks(x: number, y: number, z: number, color: Hue, n: number, o: { out?: number; up?: number; fall?: number; size?: number; d?: number; wide?: number; tall?: number } = {}) {
    C.set(color); n = Math.ceil(n * (coarse ? 0.5 : 1) * Math.min(1.4, gain)); const dim = Math.min(1, 0.35 + gain * 0.65); const { out = 3, up = 2, fall = 7, size: sz = 0.22, d = 0.55, wide = 0.1, tall = 0.1 } = o;
    for (let i = 0; i < n; i++) { const k = next; next = (next + 1) % N; const a = Math.random() * 6.283, v = out * (0.35 + Math.random() * 0.65), w = wide * Math.sqrt(Math.random()), b = Math.random() * 6.283; pos.set([x + Math.cos(b) * w, y + R(tall), z + Math.sin(b) * w], k * 3); vel.set([Math.cos(a) * v, up * (0.4 + Math.random() * 0.8), Math.sin(a) * v], k * 3); col.set([C.r * dim, C.g * dim, C.b * dim, 1], k * 4); big[k] = sz * (0.6 + Math.random() * 0.8); life[k] = d * (0.6 + Math.random() * 0.6); age[k] = 0; grav[k] = fall; }
  }
  // Two lamps that are always there, so nothing has to be recompiled when one flares.
  const lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 16, 1.6); scene.add(l); return { l, v: 0 }; }); let lamp = 0;
  const flare = (x: number, y: number, z: number, color: Hue, v = 40) => { v *= Math.min(1, gain) * flash; if (v < 4 || (coarse && v < 60)) return; const q = lamps[lamp = 1 - lamp]; q.l.position.set(x, y, z); q.l.color.set(color); q.v = v; };
  const ringG = new THREE.RingGeometry(0.62, 1, 56, 3).rotateX(-Math.PI / 2), discG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), ballG = new THREE.IcosahedronGeometry(1, 2), coneG = new THREE.ConeGeometry(0.22, 1, 5).translate(0, 0.5, 0), pipeG = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0), shaftG = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5).rotateX(Math.PI / 2);
  { const n = pipeG.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([1, 1, 1, pipeG.attributes.position.getY(i) > 0.5 ? 0 : 1], i * 4); pipeG.setAttribute("color", new THREE.BufferAttribute(a, 4)); }
  { const p = ringG.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const q = (Math.hypot(p.getX(i), p.getZ(i)) - 0.62) / 0.38; a.set([1, 1, 1, q > 0.99 ? 0 : q * q * 1.6], i * 4); } ringG.setAttribute("color", new THREE.BufferAttribute(a, 4)); }
  const arcG = new THREE.RingGeometry(0.5, 1, 26, 1, 0, 2.5).rotateX(-Math.PI / 2); { const p = arcG.attributes.position, a = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), th = Math.atan2(-p.getZ(i), p.getX(i)) / 2.5; a.set([1, 1, 1, th * th * (r > 0.75 ? 1 : 0.05)], i * 4); } arcG.setAttribute("color", new THREE.BufferAttribute(a, 4)); }
  /** A ring that races outward along the ground. */
  function ring(x: number, z: number, color: Hue, to: number, d = 0.5, wait = 0) { to *= grow; const m = flat(color, THREE.DoubleSide, true), o = new THREE.Mesh(ringG, m); o.position.set(x, H(x, z) + 0.25, z); o.renderOrder = 3; add(o, d, k => { o.scale.setScalar(0.3 + to * (1 - (1 - k) ** 3)); m.opacity = 1 - k; }, m, undefined, wait); }
  /** A stain on the ground that fades. */
  function scorch(x: number, z: number, color: Hue, r: number, d = 1.4, op = 0.4) { const m = flat(color), o = new THREE.Mesh(discG, m); o.position.set(x, H(x, z) + 0.12, z); o.scale.setScalar(r); o.renderOrder = 1; add(o, d, k => { m.opacity = op * (1 - k); }, m); }
  /** The bright trail of a blade. `whole` sweeps all the way round. */
  function slash(a: Ent, b: { x: number; z: number }, color: Hue, reach = 2.2, whole = false, tilt = R(0.7), wait = 0) { reach *= whole ? 1 : grow;
    const m = flat(color, THREE.DoubleSide, true), o = new THREE.Mesh(arcG, m), g = new THREE.Group(); g.add(o); g.position.set(a.x, H(a.x, a.z) + a.r * 2.4, a.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); o.rotation.set(tilt * 0.4, 0, tilt); o.rotation.order = "ZYX"; const dir = Math.random() < 0.5 ? 1 : -1; if (!whole) o.scale.z = dir;
    add(g, whole ? 0.42 : 0.24, k => { const q = 1 - (1 - k) ** 2; o.rotation.y = whole ? q * 7.5 : -Math.PI / 2 - 1.3 + dir * (q - 0.5) * 2.4; const s = reach * (0.75 + 0.3 * q); o.scale.set(s, 1, s * (whole ? 1 : dir)); m.opacity = Math.min(1, (1 - k) * 1.7); }, m, undefined, wait);
  }
  /** Something thrown. It leaves a trail and bursts when it lands. */
  function shot(a: { x: number; z: number; r?: number }, b: Ent, color: Hue, o: { arrow?: boolean; d?: number; size?: number; arc?: number; n?: number } = {}) {
    const { arrow = false, d = 0.2, size: sz = 0.17, arc = 0.4, n = 8 } = o, m = flat(color), q = new THREE.Mesh(arrow ? shaftG : ballG, m), ax = a.x, az = a.z, ay = H(ax, az) + 1.4, p = new THREE.Vector3(); if (!arrow) q.scale.setScalar(sz); else q.scale.set(1.6, 1.6, 1 + sz * 3); let done = false;
    const at = (k: number) => p.set(ax + (b.x - ax) * k, ay + (H(b.x, b.z) + b.r * 2.4 - ay) * k + Math.sin(k * 3.14) * arc, az + (b.z - az) * k);
    add(q, d, k => { at(Math.min(1, k + 0.05)); const [x, y, z] = [p.x, p.y, p.z]; at(k); q.position.copy(p); if (arrow) q.lookAt(x, y, z); sparks(p.x, p.y, p.z, color, arrow ? 1 : 2, { out: 0.4, up: 0.2, fall: 0, size: arrow ? 0.12 : sz * 1.7, d: 0.28 }); if (k > 0.85 && !done) { done = true; sparks(b.x, H(b.x, b.z) + b.r * 2.4, b.z, color, n, { out: 4, up: 2.5 }); } }, m);
  }
  /** Lightning from above, with a couple of side branches. */
  function strike(x: number, z: number, color: Hue = 0xcfeaff, wide = 0.07, wait = 0) {
    const y = H(x, z), line = (n: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, j: number) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, e = i && i < n ? j : 0; return new THREE.Vector3(x0 + (x1 - x0) * k + R(e), y0 + (y1 - y0) * k, z0 + (z1 - z0) * k + R(e)); });
    const main = line(9, x + R(2), y + 15, z + R(2), x, y, z, 0.8), g = new THREE.Group(), m = flat(color), gs: THREE.BufferGeometry[] = [], tube = (p: THREE.Vector3[], r: number) => { const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, "catmullrom", 0), p.length * 2, r, 4); gs.push(t); g.add(new THREE.Mesh(t, m)); };
    tube(main, wide); for (const i of [3, 5]) { const q = main[i]; tube(line(3, q.x, q.y, q.z, q.x + R(3.5), q.y - 3.5, q.z + R(3.5), 0.4), wide * 0.5); } let lit = false;
    add(g, 0.3, k => { if (!lit) { lit = true; flare(x, y + 2.5, z, color, 110); sparks(x, y + 0.4, z, color, 14, { out: 6, up: 4 }); scorch(x, z, 0x1a2430, 0.9, 1.6, 0.35); } m.opacity = k < 0.25 ? 1 : k < 0.4 ? 1 - 0.75 * flash : (1 - k) * 1.5; }, m, { dispose: () => gs.forEach(t => t.dispose()) } as unknown as THREE.BufferGeometry, wait);
  }
  /** A column of light. */
  function pillar(x: number, z: number, color: Hue, r = 0.8, h = 6, d = 0.7, wait = 0) { r *= grow; h *= grow; const m = flat(color, THREE.DoubleSide, true), o = new THREE.Mesh(pipeG, m); o.position.set(x, H(x, z), z); o.renderOrder = 3; add(o, d, k => { const q = Math.min(1, k * 5); o.scale.set(r * (1 - k * 0.6), h * q, r * (1 - k * 0.6)); m.opacity = 0.75 * (1 - k); }, m, undefined, wait); }
  /** A shell around someone that is being protected. */
  function dome(who: Ent, color: Hue, r = 1.5, d = 0.9) { const m = flat(color, THREE.FrontSide), o = new THREE.Mesh(ballG, m); add(o, d, k => { o.position.set(who.x, H(who.x, who.z) + 1.1, who.z); o.scale.setScalar(r * (0.6 + 0.4 * (1 - (1 - k) ** 4))); m.opacity = 0.42 * (1 - k); }, m); }
  /** Roots, ice or teeth coming out of the ground. */
  function spikes(x: number, z: number, color: Hue, r = 1, n = 8, d = 0.9) { const g = new THREE.Group(), m = flat(color); for (let i = 0; i < n; i++) { const o = new THREE.Mesh(coneG, m), a = i / n * 6.283 + R(0.3), q = r * (0.5 + Math.random() * 0.5); o.position.set(x + Math.cos(a) * q, 0, z + Math.sin(a) * q); o.position.y = H(o.position.x, o.position.z); o.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); o.userData.h = 0.8 + Math.random() * 1.1; g.add(o); } add(g, d, k => { const up = Math.min(1, k * 7) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1); for (const o of g.children) o.scale.set(1, Math.max(0.01, up * o.userData.h), 1); m.opacity = 0.9; }, m); sparks(x, H(x, z) + 0.2, z, color, n * 2, { out: 2.5, up: 3.5, wide: r }); }
  /** Things falling on an area. */
  function hailstorm(x: number, z: number, color: Hue, r: number, n: number, arrow = false, thin = false) { for (let i = 0; i < (coarse ? Math.ceil(n / 2) : n); i++) { const a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, y = H(px, pz); if (Math.hypot(px - eye.x, pz - eye.z) < 3.5) continue; const m = flat(color), o = new THREE.Mesh(arrow ? shaftG : ballG, m); if (arrow) { o.rotation.x = 1.4; o.scale.set(1.2, 1.2, 1.2); } else if (thin) { o.scale.set(0.025, 0.55, 0.025); o.rotation.z = -0.16; } else o.scale.set(0.075, 0.12, 0.075); let hit = false; add(o, 0.34, k => { const f = Math.min(1, k / 0.7); o.position.set(px - (1 - f) * 1.5, y + 0.4 + (1 - f) * 9, pz); m.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; if (f >= 1 && !hit) { hit = true; sparks(px, y + 0.2, pz, color, 4, { out: 2.5, up: 2.5, size: 0.16 }); } }, m, undefined, i / n * 0.45); } }
  function boom(x: number, z: number, color: Hue, r: number) { const y = H(x, z); ring(x, z, color, r, 0.45); ring(x, z, "#ffffff", r * 0.7, 0.3); scorch(x, z, 0x1c1712, r * 0.55, 2, 0.4); flare(x, y + 2, z, color, 130); sparks(x, y + 0.6, z, color, 34, { out: r * 1.5, up: 6, size: 0.38, d: 0.8, wide: 0.6 }); sparks(x, y + 0.8, z, 0x6a5a48, 14, { out: r * 0.6, up: 3, fall: 1, size: 0.8, d: 1.1, wide: r * 0.3 }); const m = flat(color), o = new THREE.Mesh(ballG, m); o.position.set(x, y + 0.8, z); add(o, 0.26, k => { o.scale.setScalar(r * 0.42 * (0.3 + 0.7 * Math.sqrt(k))); m.opacity = 0.75 * (1 - k); }, m); }
  function motes(who: { x: number; z: number }, color: Hue, n = 12, r = 0.8) { sparks(who.x, H(who.x, who.z) + 0.3, who.z, color, n, { out: 0.35, up: 2.6, fall: -0.6, size: 0.26, d: 1, wide: r, tall: 0.3 }); }
  /** Broken ground: jagged glowing lines running out from a point. */
  function crack(x: number, z: number, color: Hue, r: number, d = 1.5) { r *= grow; const n = Math.min(11, 5 + Math.round(r)), P: number[] = []; for (let i = 0; i < n; i++) { let a = i / n * 6.283 + R(0.35), px = x, pz = z, w = 0.15 + r * 0.03; const len = r * (0.7 + Math.random() * 0.4), steps = 4; for (let j = 1; j <= steps; j++) { a += R(0.55); const qx = px + Math.cos(a) * len / steps, qz = pz + Math.sin(a) * len / steps, nx = -Math.sin(a) * w, nz = Math.cos(a) * w, w2 = w * (1 - j / steps) / Math.max(0.01, 1 - (j - 1) / steps), mx = -Math.sin(a) * w2, mz = Math.cos(a) * w2, ya = H(px, pz) + 0.1, yb = H(qx, qz) + 0.1; P.push(px + nx, ya, pz + nz, px - nx, ya, pz - nz, qx + mx, yb, qz + mz, px - nx, ya, pz - nz, qx - mx, yb, qz - mz, qx + mx, yb, qz + mz); px = qx; pz = qz; w = w2; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); const hot = flat(color), o = new THREE.Mesh(g, hot), from = new THREE.Color(color), cold = new THREE.Color(0x1c140e); o.renderOrder = 2; add(o, d, k => { hot.color.copy(from).lerp(cold, Math.min(1, k * 1.7)); hot.opacity = Math.min(1, k * 14) * (1 - k) * 1.2; }, hot, g); }
  /** Solid chips thrown up that fall back down. */
  const chipG = new THREE.TetrahedronGeometry(1);
  function shards(x: number, y: number, z: number, color: Hue, n: number, o: { size?: number; out?: number; up?: number } = {}) { n = Math.ceil(n * Math.min(1.3, gain)); const { size: sz = 0.2, out = 5, up = 5 } = o, m = flat(color), g = new THREE.InstancedMesh(chipG, m, n), d = 0.75, q = new THREE.Object3D(), V = Array.from({ length: n }, () => { const a = Math.random() * 6.283, v = out * (0.4 + Math.random() * 0.6); return [Math.cos(a) * v, up * (0.5 + Math.random() * 0.7), Math.sin(a) * v, sz * grow * (0.5 + Math.random()), R(9), R(9)]; }); g.frustumCulled = false;
    add(g, d, k => { const t = k * d; V.forEach((v, i) => { q.position.set(x + v[0] * t, Math.max(H(x, z) + 0.05, y + v[1] * t - 9 * t * t), z + v[2] * t); q.rotation.set(v[4] * t, v[5] * t, 0); q.scale.setScalar(v[3] * (1 - k * k)); q.updateMatrix(); g.setMatrixAt(i, q.matrix); }); g.instanceMatrix.needsUpdate = true; m.opacity = 1 - k * k; }, m, { dispose: () => g.dispose() } as unknown as THREE.BufferGeometry); }
  /** A crackling line of lightning between two points. */
  function arc(a: { x: number; z: number; r?: number }, b: { x: number; z: number; r?: number }, color: Hue, wide = 0.04, d = 0.22) { const ya = H(a.x, a.z) + (a.r ?? 0.1) * 2.6, yb = H(b.x, b.z) + (b.r ?? 0.1) * 2.4, L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(4, Math.min(12, Math.round(L * 1.2))), j = Math.min(0.55, 0.12 + L * 0.04), pts = Array.from({ length: n + 1 }, (_, i) => { const k = i / n, e = i && i < n ? j : 0; return new THREE.Vector3(a.x + (b.x - a.x) * k + R(e), ya + (yb - ya) * k + R(e) + Math.sin(k * 3.14) * 0.2, a.z + (b.z - a.z) * k + R(e)); }), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), n * 2, wide * grow, 4), m = flat(color); add(new THREE.Mesh(g, m), d, k => { m.opacity = k < 0.3 ? 1 : k < 0.45 ? 1 - 0.6 * flash : (1 - k) * 1.4; }, m, g); }
  /** Wind turning around a point. */
  function swirl(x: number, z: number, color: Hue, r: number, h: number, d = 0.8) { r *= grow; h *= grow; const g = new THREE.Group(), m = flat(color, THREE.DoubleSide, true); for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(arcG, m); o.position.y = h * (i + 0.5) / 5; o.rotation.y = i * 1.4; o.userData.s = r * (0.55 + i * 0.13); g.add(o); } g.position.set(x, H(x, z) + 0.1, z); add(g, d, k => { g.rotation.y = -k * d * 13; const s = 0.4 + 0.6 * Math.min(1, k * 4); for (const o of g.children) o.scale.set(o.userData.s * s, 1, o.userData.s * s); m.opacity = 0.75 * Math.min(1, k * 8) * (1 - k); }, m); }
  /** A dark cloud gathering overhead. Kept off the camera. */
  function cloud2(x: number, z: number, color: Hue, r: number, d = 1.4) { r *= grow; const n = 9, m = flat(color), g = new THREE.InstancedMesh(ballG, m, n), q = new THREE.Object3D(), V = Array.from({ length: n }, () => { const a = Math.random() * 6.283, s = r * 0.7 * Math.sqrt(Math.random()); return [Math.cos(a) * s, R(0.3), Math.sin(a) * s, r * (0.28 + Math.random() * 0.22)]; }), y = H(x, z) + 5.5 + r * 0.25; g.frustumCulled = false; add(g, d, k => { const s = Math.min(1, k * 6); V.forEach((v, i) => { q.position.set(x + v[0] * s, y + v[1], z + v[2] * s); q.scale.set(v[3] * s, v[3] * 0.4 * s, v[3] * s); q.updateMatrix(); g.setMatrixAt(i, q.matrix); }); g.instanceMatrix.needsUpdate = true; m.opacity = 0.42 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 3); }, m, { dispose: () => g.dispose() } as unknown as THREE.BufferGeometry); }
  /** Specks drawn in toward a point, for something being gathered. */
  function gather(x: number, y: number, z: number, color: Hue) { const a = Math.random() * 6.283, q = 1 + Math.random() * 0.8, k = next; next = (next + 1) % N; C.set(color); const dy = R(0.8); pos.set([x + Math.cos(a) * q, y + dy, z + Math.sin(a) * q], k * 3); vel.set([-Math.cos(a) * q * 2.2, -dy * 2.2, -Math.sin(a) * q * 2.2], k * 3); col.set([C.r, C.g, C.b, 1], k * 4); big[k] = 0.22; life[k] = 0.42; age[k] = 0; grav[k] = 0; }
  function update(dt: number, h: number) {
    uS.value = h; live = live.filter(x => { x.t += dt; if (x.t < 0) return true; x.o.visible = true; if (x.t >= x.d) { x.f(1); drop(x); return false; } x.f(x.t / x.d); return true; });
    for (const q of lamps) { q.v *= Math.exp(-dt * 9); q.l.intensity = q.v < 0.5 ? 0 : q.v; }
    for (let i = 0; i < N; i++) { if (life[i] < 0) continue; age[i] += dt; const k = age[i] / life[i]; if (k >= 1) { life[i] = -1; size[i] = 0; continue; } vel[i * 3 + 1] -= grav[i] * dt; for (let j = 0; j < 3; j++) pos[i * 3 + j] += vel[i * 3 + j] * dt; size[i] = big[i] * (1 - k * 0.6); col[i * 4 + 3] = 1 - k * k; }
    for (const n of ["position", "tint", "size"]) pg.attributes[n].needsUpdate = true;
  }
  const clear = () => { live.forEach(drop); live = []; life.fill(-1); size.fill(0); };
  return { as: (g: number, s = 1) => { gain = g; grow = s; }, set flash(v: number) { flash = v; }, crack, shards, arc, swirl, cloud: cloud2, sparks, flare, ring, scorch, slash, shot, strike, pillar, dome, spikes, hailstorm, boom, motes, gather, update, clear, get count() { return live.length; } };
}
export type Effects = ReturnType<typeof effects>;

/** How each ability looks: what kind of effect, and its colour. Anything not listed is a plain swing of a weapon. */
const LOOK: Record<string, [string, Hue]> = {
  loose: ["arrow", 0xf3ead6], quarry: ["arrow", 0xd79bf0], cleanshot: ["bigarrow", 0xffffff], hush: ["arrow", 0x9fe8d6], arrowfall: ["arrows", 0xffe2a0], fan: ["fan", 0xffe2a0], longshot: ["bigarrow", 0xffd070], lastword: ["bigarrow", 0xff6a4a], snaptrap: ["teeth", 0xd8d2c4], pitfall: ["pit", 0xc9a26a], tumble: ["dust", 0xd8c8a0], downhill: ["rush", 0x9ccc6a],
  thornlash: ["orb", 0xa9d86a], snare: ["roots", 0x6fae4a], reap: ["reap", 0xd9f0a0], volley: ["thorns", 0x9cd45a], sap: ["heal", 0xa8dc8a], moss: ["heal", 0x7fcf6a], seedburst: ["bigheal", 0xc8f07a], bloom: ["healall", 0xf7a8d0], harvest: ["healall", 0xffd66a], antlers: ["rush", 0xf08a3c], barkskin: ["guard", 0xa87a48], grove: ["guardall", 0x7fae4a],
  windmill: ["spin", 0xff8f5a], redharvest: ["spin", 0xff4a3a], thresher: ["quake", 0xff7040], finish: ["heavy", 0xffb04a], trophy: ["heavy", 0xff3a2a], pounce: ["slam", 0xc9b27a], fromabove: ["slam", 0xff8a4a], bellow: ["shout", 0xf0c890], warsong: ["shoutall", 0xff9a5a], earsplit: ["shout", 0xffd0a0], splitter: ["heavy", 0xf2b45c],
  witness: ["hammer", 0xffe08a], tongue: ["shout", 0xffe08a], faceme: ["shout", 0xf0a8c4], ground: ["holy", 0xffe08a], palm: ["bigheal", 0xffe9a8], feastday: ["healall", 0xffe08a], burnword: ["fire", 0xffa040], reckon: ["judgement", 0xffd25a], shelter: ["guardall", 0xffe08a], behindme: ["guard", 0xffe9b0], unbroken: ["guard", 0xffffff],
  quake: ["quake", 0xd9b878], challenge: ["shout", 0xcfa77a], brace: ["guard", 0xc8dce4], lockshields: ["guardall", 0xb8d0dc], bristle: ["guard", 0xe07a5a], headbutt: ["heavy", 0xffe0a0], lastround: ["heavy", 0xff4a30], rally: ["shoutall", 0xffc060], formup: ["pit", 0xd9b878], sunder: ["heavy", 0xf2b45c],
  exploit: ["cross", 0xfff08a], bigscore: ["cross", 0xffd24a], bleedout: ["cross", 0xff2a2a], vein: ["cross", 0xe04a3a], redline: ["cross", 0xe0304a], mark: ["cross", 0xd79bf0], pocket: ["cross", 0xf2e06a], firepot: ["bomb", 0xff8a30], keg: ["bigbomb", 0xffa030], slip: ["smoke", 0x6a5a80],
  spark: ["orb", 0x9fd8ff], downpour: ["rain", 0x5fb9ee], fork: ["bolt", 0xcfeaff], hail: ["hail", 0xd8f0ff], balllight: ["bigorb", 0xbfe4ff], skyhammer: ["bolts", 0xe6f6ff], supercell: ["storm", 0xcfeaff], coldsnap: ["ice", 0xa8e4ff], whiteout: ["blizzard", 0xe8f8ff], calm: ["shout", 0xcfeaff], tailwind: ["shoutall", 0xcfeaff], frontride: ["rush", 0x9fd8ff],
  breathe: ["heal", 0xa6e3dc], makeup: ["healall", 0xa6e3dc], picnic: ["healall", 0xffd0e0], holdhands: ["bigheal", 0xc79af0], notnow: ["orb", 0xa6e3dc], seered: ["heavy", 0xff5a4a], letrip: ["flurry", 0xff7a55], tantrum: ["spin", 0xff5a4a], tagteam: ["flurry", 0xc79af0], offleash: ["rush", 0xff5a4a], timing: ["shoutall", 0xc79af0],
  chalk: ["seal", 0xf4f0e0], debt: ["cross", 0x5fd6b0], ward: ["guard", 0x5fd6b0], circle: ["hands", 0x5fd6b0], truename: ["shout", 0xf4f0e0], renew: ["rush", 0xf4e8b0], letter: ["heavy", 0xf4f0e0], provoke: ["heavy", 0xff5a6a], letspeak: ["judgement", 0xc04a6a], chorus: ["hands", 0xb0a0ff], allatonce: ["shout", 0xb0a0ff],
  warnshot: ["bigarrow", 0xf3ead6], windfall: ["motes", 0xf0a848], throwsome: ["hammer", 0xc9a26a], longwalk: ["guard", 0xffe9b0], throwshield: ["wheel", 0xc8dce4], dust: ["smoke", 0xc9b48a], crosswind: ["shout", 0xcfeaff], yourturn: ["rush", 0xc79af0], redtape: ["wheel", 0xff5a5a],
  girder: ["quake", 0xd8714a], loosewheel: ["wheel", 0xc9a26a], dragunder: ["roots", 0x8ac0a0], shallowgrave: ["pit", 0x9fe8ff], tollout: ["shout", 0xffd070], antlerrush: ["slam", 0xe4d9bb], looseswarm: ["thorns", 0xffc040], opengates: ["pit", 0x7fd0e8],
};
/** Draw an ability being used by `a` on `b`. `all` is everyone it helps, `r` how far it reaches around the target. */
export function show(v: Effects, H: (x: number, z: number) => number, name: string, a: Ent, b: Ent, all: Ent[], r: number, own: Hue) {
  const [kind, c] = LOOK[name] ?? ["swing", own], y = (e: Ent) => H(e.x, e.z) + e.r * 2.4, hit = (n: number, o = {}) => v.sparks(b.x, y(b), b.z, c, n, o), area = r || 3;
  switch (kind) {
    case "swing": v.slash(a, b, c, 2.1); if (r) v.slash(a, b, c, r * 0.8, true, 0.1); break;
    case "heavy": v.slash(a, b, c, 2.9, false, 1.25); v.slash(a, b, "#ffffff", 2.3, false, 1.25, 0.04); hit(22, { out: 6, up: 4, size: 0.3 }); v.ring(b.x, b.z, c, 2.4, 0.35); v.flare(b.x, y(b), b.z, c, 60); break;
    case "cross": v.slash(a, b, c, 2.3, false, 0.8); v.slash(a, b, c, 2.3, false, -0.8, 0.07); hit(14, { out: 4.5, up: 2 }); break;
    case "flurry": for (let i = 0; i < 4; i++) v.slash(a, b, c, 2.2, false, (i % 2 ? -1 : 1) * (0.4 + i * 0.25), i * 0.06); hit(24, { out: 6, up: 4 }); v.flare(b.x, y(b), b.z, c, 60); break;
    case "spin": v.slash(a, b, c, Math.max(3, area * 0.85), true, 0.12); v.slash(a, b, "#ffffff", Math.max(2.4, area * 0.6), true, -0.12, 0.06); v.ring(a.x, a.z, c, area, 0.45); hit(16); break;
    case "quake": v.slash(a, b, c, 3.4, false, 1.4); v.ring(b.x, b.z, c, area, 0.6); v.ring(b.x, b.z, c, area * 0.7, 0.55, 0.1); v.scorch(b.x, b.z, 0x3a2c1c, area * 0.6, 2); for (let i = 0; i < 7; i++) { const q = i * 0.9, d = area * 0.6; v.sparks(b.x + Math.cos(q) * d, H(b.x, b.z) + 0.2, b.z + Math.sin(q) * d, 0x9a8260, 6, { out: 1.5, up: 5, size: 0.5, d: 0.8 }); } v.flare(b.x, y(b), b.z, c, 80); break;
    case "slam": v.ring(b.x, b.z, c, 4, 0.5); v.ring(b.x, b.z, "#ffffff", 2.5, 0.3); hit(26, { out: 5, up: 6, size: 0.4 }); v.scorch(b.x, b.z, 0x3a2c1c, 2, 1.6); break;
    case "arrow": v.shot(a, b, c, { arrow: true }); break;
    case "bigarrow": v.shot(a, b, c, { arrow: true, size: 1, arc: 0.1, d: 0.16, n: 30 }); v.ring(a.x, a.z, c, 1.6, 0.3); v.flare(b.x, y(b), b.z, c, 60); break;
    case "fan": for (let i = -3; i <= 3; i++) { const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, q = i * 0.9; v.shot(a, { ...b, x: b.x + (b.z - a.z) / d * q, z: b.z - (b.x - a.x) / d * q }, c, { arrow: true, n: 4 }); } break;
    case "arrows": v.hailstorm(b.x, b.z, c, area, 26, true); v.ring(b.x, b.z, c, area, 0.8); break;
    case "teeth": v.spikes(b.x, b.z, c, 1.1, 10, 0.7); v.ring(b.x, b.z, "#93d46c", 2.2, 0.4); break;
    case "seal": v.ring(b.x, b.z, c, r || 1.7, 0.9); v.ring(b.x, b.z, c, (r || 1.7) * 0.65, 0.9, 0.08); v.scorch(b.x, b.z, c, (r || 1.7) * 0.9, 1.6, 0.35); for (let i = 0; i < 6; i++) v.pillar(b.x + Math.cos(i * 1.047) * (r || 1.7), b.z + Math.sin(i * 1.047) * (r || 1.7), c, 0.12, 1.4, 0.7, i * 0.04); break;
    case "hands": v.ring(b.x, b.z, c, area, 0.7); v.scorch(b.x, b.z, 0x0c1614, area * 0.8, 1.4, 0.55); v.spikes(b.x, b.z, c, area * 0.75, 18, 1.8); hit(16, { up: 5 }); break;
    case "wheel": v.shot(a, b, c, { size: 0.5, arc: 0.15, d: 0.3, n: 26 }); v.ring(b.x, b.z, c, 2.2, 0.4); break;
    case "roots": v.spikes(b.x, b.z, c, 1.2, 9, 1.4); break;
    case "pit": v.ring(b.x, b.z, c, area, 0.6); v.scorch(b.x, b.z, 0x1c140c, area * 0.5, 2, 0.6); for (let i = 0; i < 24; i++) v.gather(b.x, H(b.x, b.z) + 0.6, b.z, c); hit(20, { up: 6, size: 0.4 }); break;
    case "orb": v.shot(a, b, c); break;
    case "bigorb": v.shot(a, b, c, { size: 0.42, d: 0.35, n: 26 }); v.strike(b.x, b.z, c, 0.04, 0.3); break;
    case "thorns": for (let i = 0; i < 6; i++) v.shot(a, { ...b, x: b.x + Math.cos(i) * area * 0.5, z: b.z + Math.sin(i) * area * 0.5 }, c, { size: 0.12, arc: 1.4, d: 0.28, n: 6 }); v.spikes(b.x, b.z, c, area * 0.6, 12, 0.7); break;
    case "reap": v.slash(a, b, c, 1, false); v.slash({ ...b, x: b.x + 0.01 }, a, c, 2.6, true, 0.4); hit(20, { up: 4 }); v.motes(b, c, 10); break;
    case "hammer": v.shot(a, b, c, { size: 0.32, arc: 1.6, d: 0.3, n: 24 }); v.pillar(b.x, b.z, c, 0.6, 5, 0.5, 0.28); break;
    case "holy": v.ring(b.x, b.z, c, area, 0.6); v.scorch(b.x, b.z, c, area, 0.9, 0.3); for (let i = 0; i < 6; i++) v.pillar(b.x + Math.cos(i * 1.047) * area * 0.6, b.z + Math.sin(i * 1.047) * area * 0.6, c, 0.4, 4, 0.7, i * 0.03); v.flare(b.x, y(b), b.z, c, 90); break;
    case "judgement": v.pillar(b.x, b.z, c, 2.4, 14, 0.9); v.pillar(b.x, b.z, "#ffffff", 1.2, 14, 0.6); v.boom(b.x, b.z, c, area); break;
    case "fire": v.shot(a, b, c, { size: 0.3, n: 30 }); v.pillar(b.x, b.z, c, 0.9, 3.4, 0.7, 0.18); break;
    case "bomb": v.shot(a, b, c, { size: 0.22, arc: 2.2, d: 0.24, n: 4 }); v.boom(b.x, b.z, c, area); break;
    case "bigbomb": v.boom(b.x, b.z, c, area); v.boom(b.x + 1, b.z - 1, 0xff5a20, area * 0.6); v.pillar(b.x, b.z, c, 1.6, 8, 0.5); break;
    case "bolt": v.strike(b.x, b.z, c, 0.09); break;
    case "bolts": v.strike(b.x, b.z, c, 0.16); v.boom(b.x, b.z, c, area); break;
    case "storm": v.boom(b.x, b.z, c, area); for (let i = 0; i < 7; i++) v.strike(b.x + Math.cos(i * 2.4) * area * 0.12 * i, b.z + Math.sin(i * 2.4) * area * 0.12 * i, c, 0.08, i * 0.07); break;
    case "rain": v.hailstorm(b.x, b.z, c, Math.max(1.2, r), r ? 40 : 26, false, true); v.ring(b.x, b.z, c, 2.2, 0.5); break;
    case "hail": v.hailstorm(b.x, b.z, c, area, 44); v.ring(b.x, b.z, c, area, 0.8); break;
    case "ice": v.spikes(b.x, b.z, c, area * 0.7, 16, 1.6); v.ring(b.x, b.z, c, area, 0.4); v.scorch(b.x, b.z, c, area, 1.8, 0.35); break;
    case "blizzard": v.hailstorm(b.x, b.z, c, area, 34); v.scorch(b.x, b.z, c, area, 2.4, 0.4); v.spikes(b.x, b.z, 0xa8e4ff, area * 0.6, 14, 1.4); break;
    case "motes": v.motes(b, c, 14); break;
    case "heal": v.motes(b, c, 14); v.ring(b.x, b.z, c, 1.5, 0.6); break;
    case "bigheal": v.motes(b, c, 26); v.pillar(b.x, b.z, c, 0.9, 4, 0.8); v.ring(b.x, b.z, c, 2, 0.6); break;
    case "healall": v.ring(a.x, a.z, c, 9, 0.8); for (const p of all) { v.motes(p, c, 14); v.pillar(p.x, p.z, c, 0.7, 3.4, 0.8); } break;
    case "guard": v.dome(b, c); v.sparks(b.x, y(b), b.z, c, 12, { out: 2, up: 2, fall: 0 }); break;
    case "guardall": v.ring(a.x, a.z, c, 9, 0.7); for (const p of all) v.dome(p, c); break;
    case "shout": v.ring(a.x, a.z, c, 5, 0.4); v.ring(a.x, a.z, c, 4, 0.4, 0.08); hit(10); if (r) v.ring(b.x, b.z, c, r, 0.5, 0.1); break;
    case "shoutall": v.ring(a.x, a.z, c, 9, 0.6); v.ring(a.x, a.z, c, 7, 0.6, 0.12); for (const p of all) v.motes(p, c, 16); break;
    case "rush": v.ring(a.x, a.z, c, 3, 0.4); v.motes(a, c, 24); v.pillar(a.x, a.z, c, 0.9, 3, 0.5); break;
    case "dust": v.sparks(a.x, H(a.x, a.z) + 0.2, a.z, c, 14, { out: 2, up: 1.5, fall: 1, size: 0.5, d: 0.7 }); break;
    case "smoke": v.sparks(a.x, H(a.x, a.z) + 0.8, a.z, c, 30, { out: 1.6, up: 1.4, fall: -0.5, size: 1, d: 1.1, wide: 0.5 }); break;
  }
}
