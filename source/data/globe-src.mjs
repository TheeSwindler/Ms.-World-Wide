/* The home screen globe: turns on its own axis, follows a finger, and lights the ring. Built into web/globe.js by data/globe.sh. */
import { geoOrthographic, geoPath } from 'd3-geo';
import land from './land.json';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - Math.pow(1 - t, 3);
const mul = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
/* rotation by angle about unit axis; x points at the viewer, y right, z up */
function turn(ax, t) { const [x, y, z] = ax, c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]]; }
function tidy(m) { const n = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); }, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const a = n(m[0]); let b = m[1]; const k = d(a, b); b = n(b.map((q, i) => q - k * a[i])); return [a, b, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]]; }
function euler(m) { const D = 180 / Math.PI, p = Math.asin(clamp(-m[0][2], -1, 1)); return Math.abs(Math.cos(p)) < 1e-6 ? [Math.atan2(m[1][0], m[1][1]) * D, p * D, 0] : [Math.atan2(-m[0][1], m[0][0]) * D, p * D, Math.atan2(-m[1][2], m[2][2]) * D]; }

const IDLE = 0.105, DECAY = 1.15, MAXV = 13; /* radians a second: one idle turn a minute, spin fades over a few seconds */
let M = mul(turn([0, 1, 0], 0.26), turn([0, 0, 1], 75 * Math.PI / 180)); /* kept between visits to the home screen */
let W = [0, 0, 0];
const proj = geoOrthographic().clipAngle(90).precision(0);

class Globe {
  /* o: {n: games finished, of: games in all, seen: arcs already lit, colors: () => {ink, line, card}, save: (seen) => void, still: boolean} */
  constructor(box, o) {
    this.o = o; this.box = box; this.cv = document.createElement('canvas'); box.prepend(this.cv); this.g = this.cv.getContext('2d');
    this.N = o.of; this.all = Array.from({ length: this.N }, (_, i) => i); this.lit = this.all.map((i) => i < Math.min(o.seen, o.n) ? 1 : 0); this.glow = 0; this.dim = 1; this.pop = 0; this.bits = []; this.wave = -1; this.tr = []; this.held = false; this.on = false;
    this.size(); this.paint();
    box.addEventListener('pointerdown', (e) => this.down(e)); box.addEventListener('pointermove', (e) => this.move(e)); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => box.addEventListener(t, (e) => this.up(e)));
  }
  size() { const s = this.box.clientWidth || 204; this.s = s; this.k = Math.min(2.75, devicePixelRatio || 1); this.span = s * 1.9; this.cv.width = this.cv.height = Math.round(this.span * this.k); this.cv.style.cssText = 'position:absolute;pointer-events:none;left:' + (s - this.span) / 2 + 'px;top:' + (s - this.span) / 2 + 'px;width:' + this.span + 'px;height:' + this.span + 'px'; this.u = s / 204; }
  start() {
    if (this.on) return; this.on = true; this.t = 0; this.last = 0;
    if (!this.plan) this.schedule();
    const f = (now) => { if (!this.on) return; if (!this.cv.isConnected) { this.on = false; return; } this.raf = requestAnimationFrame(f); this.step(now); };
    this.raf = requestAnimationFrame(f);
  }
  stop() { this.on = false; cancelAnimationFrame(this.raf); this.held = false; }
  schedule() {
    const { n, seen, still, save } = this.o, N = this.N; this.plan = []; this.at = 0; let t = 0.4;
    if (still) { this.lit = this.all.map((i) => i < n ? 1 : 0); const v = n === N ? N + 1 : n; if (v !== seen) save(v); return; }
    for (let i = Math.min(seen, N); i < n; i++) { this.plan.push({ t, d: 0.75, go: () => save(i + 1), f: (p) => { this.lit[i] = ease(p); this.flash = this.flash || this.all.map(() => 0); this.flash[i] = Math.sin(Math.PI * Math.min(1, p * 1.02)); } }); t += 0.5; }
    if (n === N && seen <= N) {
      if (seen < N) t += 0.55;
      this.plan.push({ t, d: 0.3, f: (p) => { this.dim = 1 - 0.75 * ease(p); } });
      this.plan.push({ t: t + 0.42, d: 0.45, f: (p) => { this.dim = 0.25 + 0.75 * p; this.glow = p * p; } });
      this.plan.push({ t: t + 0.9, d: 1.5, go: () => { save(N + 1); this.burst(); }, f: (p) => { this.glow = Math.pow(1 - p, 2); this.pop = Math.sin(Math.PI * Math.min(1, p * 3.2)) * (p < 0.3125 ? 1 : 0); this.wave = p; } });
    }
  }
  burst() {
    const u = this.u; for (let i = 0; i < 64; i++) { const a = (i + Math.random() * 0.8) / 64 * TAU, v = (70 + Math.random() * 190) * u; this.bits.push({ x: Math.cos(a) * 97 * u, y: Math.sin(a) * 97 * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (0.9 + Math.random() * 1.8) * u, l: 0, d: 0.7 + Math.random() * 0.7 }); }
    if (!this.held) { const z = M.map((r) => r[2]); W = z.map((q) => q * 5); } /* a kick about its own axis */
  }
  point(e) { const r = this.box.getBoundingClientRect(), R = 80 * this.u; let y = (e.clientX - r.left - r.width / 2) / R, z = -(e.clientY - r.top - r.height / 2) / R; const h = Math.hypot(y, z); if (h > 0.985) { y *= 0.985 / h; z *= 0.985 / h; } return [Math.sqrt(1 - y * y - z * z), y, z]; }
  down(e) { if (this.id != null && this.held) return; e.preventDefault(); try { this.box.setPointerCapture(e.pointerId); } catch (x) {} this.id = e.pointerId; this.held = true; this.p = this.point(e); this.tr = [{ t: e.timeStamp, r: [0, 0, 0] }]; W = [0, 0, 0]; }
  move(e) {
    if (!this.held || e.pointerId !== this.id) return;
    const a = this.p, b = this.point(e), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = Math.hypot(...c); this.p = b;
    if (s > 1e-6) { const t = Math.atan2(s, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), ax = c.map((q) => q / s); M = tidy(mul(turn(ax, t), M)); this.tr.push({ t: e.timeStamp, r: ax.map((q) => q * t) }); }
    this.tr = this.tr.filter((q) => e.timeStamp - q.t < 110); this.dirty = true;
  }
  up(e) {
    if (!this.held || e.pointerId !== this.id) return; this.held = false; this.id = null;
    const q = this.tr.filter((x) => e.timeStamp - x.t < 110); if (q.length < 2 || this.o.still) return;
    const dt = Math.max(0.016, (e.timeStamp - q[0].t) / 1000), v = q.slice(1).reduce((s, x) => s.map((y, i) => y + x.r[i]), [0, 0, 0]).map((x) => x / dt), l = Math.hypot(...v); if (l > 0.15) W = v.map((x) => x * Math.min(1, MAXV / l));
  }
  step(now) {
    if (!this.last) this.last = now; const real = (now - this.last) / 1000, busy = this.held || Math.hypot(...W) > 0.25 || this.bits.length || this.plan.length;
    if (!busy && !this.dirty && real < 0.031) return; /* 30 pictures a second is plenty when it only drifts */
    this.last = now; const dt = Math.min(0.05, real); this.at += dt; this.dirty = false;
    if (!this.held) {
      const w = Math.hypot(...W);
      if (w > 0.01) { M = mul(turn(W.map((q) => q / w), w * dt), M); const k = Math.exp(-dt / DECAY); W = W.map((q) => q * k); } else W = [0, 0, 0];
      if (!this.o.still) M = mul(M, turn([0, 0, 1], IDLE * clamp(1 - w / 0.7, 0, 1) * dt)); M = tidy(M);
    }
    this.plan = this.plan.filter((q) => { if (this.at < q.t) return true; if (q.go) { q.go(); q.go = null; } const p = clamp((this.at - q.t) / q.d, 0, 1); q.f(p); return p < 1; });
    this.bits = this.bits.filter((b) => { b.l += dt; const k = Math.exp(-dt * 2.3); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; return b.l < b.d; });
    this.paint();
  }
  paint() {
    const g = this.g, k = this.k, u = this.u, c = this.o.colors(), h = this.span / 2, R = 80 * u * (1 + 0.055 * this.pop);
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, this.span, this.span); g.translate(h, h); g.lineCap = 'round';
    g.fillStyle = c.card; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
    g.fillStyle = c.ink; g.save(); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); g.beginPath(); proj.scale(R).translate([0, 0]).rotate(euler(M)); geoPath(proj, g)(land); g.fill(); g.restore();
    const r = 97 * u, gap = 0.0701;
    for (const i of this.all) {
      const a = -Math.PI / 2 + i * TAU / this.N + gap, b = a + TAU / this.N - 2 * gap, L = this.lit[i];
      g.globalAlpha = 1; g.lineWidth = 5 * u; g.strokeStyle = c.line; g.beginPath(); g.arc(0, 0, r, a, b); g.stroke(); if (!L) continue;
      const e = a + (b - a) * L, fl = Math.max(this.glow, this.flash ? this.flash[i] : 0); g.strokeStyle = c.ink; g.beginPath(); g.arc(0, 0, r, a, e);
      if (fl > 0.01) for (const [w, al] of [[30, 0.05], [21, 0.08], [13, 0.15], [8, 0.3]]) { g.globalAlpha = al * fl; g.lineWidth = w * u; g.stroke(); }
      g.globalAlpha = this.dim; g.lineWidth = (5 + 1.5 * fl) * u; g.stroke();
    }
    if (this.wave >= 0 && this.wave < 0.6) { const p = this.wave / 0.6; g.globalAlpha = 0.55 * (1 - p); g.lineWidth = (4 * (1 - p) + 0.5) * u; g.strokeStyle = c.ink; g.beginPath(); g.arc(0, 0, (97 + 88 * ease(p)) * u, 0, TAU); g.stroke(); }
    g.fillStyle = c.ink; for (const b of this.bits) { const p = b.l / b.d; g.globalAlpha = 1 - p * p; g.beginPath(); g.arc(b.x, b.y, b.r * (1 - 0.5 * p), 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
}
window.FC_Globe = Globe; window.FC_globeState = () => ({ M: M.map((r) => r.slice()), W: W.slice() });
