'use strict';
/* Ms. World Wide. Native = Android bridge; without it (in a browser) the app runs with stand-ins. */
const N = window.Native || null;
const LS = { get() { try { return localStorage.getItem('fc'); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('fc', v); } catch (e) {} } };
const $ = (s) => document.querySelector(s);
const app = $('#app');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => Math.round(n).toLocaleString('en-US');

/* ---------- state */
let S = { v: 1, set: { look: 'Dark', unit: 'Miles', block: true }, days: {} };
function hydrate(raw) {
  try {
    const o = JSON.parse(raw || 'null');
    if (o && o.v === 1 && o.days && typeof o.days === 'object') { S = { v: 1, set: Object.assign({ look: 'Dark', unit: 'Miles', block: true }, o.set), days: o.days }; return true; }
  } catch (e) {}
  return false;
}
hydrate(N ? N.load() : LS.get());
const save = () => { const j = JSON.stringify(S); N ? N.save(j) : LS.set(j); };

/* ---------- dates */
const pad = (n) => String(n).padStart(2, '0');
const key = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const now = () => (window.__now ? new Date(window.__now) : new Date());
const today = () => key(now());
const dayNo = (k) => Math.round((Date.UTC(...k.split('-').map((x, i) => i === 1 ? x - 1 : +x)) - Date.UTC(2026, 11, 22)) / 864e5);
const addDays = (k, n) => { const d = parse(k); d.setDate(d.getDate() + n); return key(d); };
const rec = (k) => S.days[k] || (S.days[k] = {});

/* ---------- seeded random, so a day's puzzle is the same on every phone */
function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const mod = (a, n) => ((a % n) + n) % n;

/* ---------- data */
let D = null, BY = {};
const waiting = [];
window.FC_READY = (d) => { D = d; d.c.forEach((c) => { BY[c.c] = c; }); waiting.splice(0).forEach((f) => f()); if (N) N.ready(); };
const withData = (f) => D ? f() : (app.innerHTML = '<div class="view"></div>', waiting.push(f));
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/^the /, '').replace(/[^a-z ]/g, '').replace(/\bsaint\b/g, 'st').replace(/\s+/g, ' ').trim();

/* The country order: familiar, middling and obscure countries spread evenly through each cycle. */
const orders = {};
function countryFor(k) {
  const n = dayNo(k), pool = D.c.filter((c) => !D.skip.includes(c.c)), L = pool.length, cyc = Math.floor(n / L);
  if (!orders[cyc]) {
    const r = rng('outline' + cyc), b = [[], [], []];
    pool.forEach((c) => b[c.fm >= 5 ? 0 : c.fm >= 3 ? 1 : 2].push(c.c));
    const all = []; b.forEach((g, i) => shuffle(g, r).forEach((c, j) => all.push([(j + [0.05, 0.5, 0.95][i]) / g.length, c])));
    const q = all.sort((x, y) => x[0] - y[0]).map((x) => x[1]); /* no two days running on the same continent */
    for (let i = 1; i < q.length; i++) if (BY[q[i]].cont === BY[q[i - 1]].cont) { const j = q.findIndex((c, m) => m > i && BY[c].cont !== BY[q[i - 1]].cont); if (j > 0) q.splice(i, 0, q.splice(j, 1)[0]); }
    orders[cyc] = q;
  }
  return { c: BY[orders[cyc][mod(n, L)]], cyc };
}
/* Five prompts a day. The four kinds are spread evenly through one long deck, so a day is always a mix and nothing repeats until the deck runs out. */
const decks = {};
function promptsFor(k) {
  const len = D.p.length, n = dayNo(k) * 5;
  return [0, 1, 2, 3, 4].map((i) => {
    const cyc = Math.floor((n + i) / len);
    if (!decks[cyc]) {
      const r = rng('deck' + cyc), all = [];
      [0, 1, 2, 3].forEach((t) => { const g = shuffle(D.p.filter((p) => p.k === t), r), o = r(); g.forEach((p, j) => all.push([(j + o) / g.length, p])); });
      decks[cyc] = all.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    }
    return decks[cyc][mod(n + i, len)];
  });
}

/* ---------- distance */
const R = 6371.0088, rad = Math.PI / 180;
function dist(a, b) { const p = Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(p))); }
function bearing(a, b) { const m = (y) => Math.log(Math.tan(Math.PI / 4 + y * rad / 2)); let dl = b[0] - a[0]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; return Math.round((Math.atan2(dl * rad, m(b[1]) - m(a[1])) / rad) / 45) * 45; }
const km = () => S.set.unit === 'Kilometers';
const unit = () => km() ? 'km' : 'mi';
const fdist = (d) => num(km() ? d : d * 0.621371) + ' ' + unit();
const fmi = (m) => num(km() ? m * 1.609344 : m);

/* ---------- icons */
const I = {
  back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  set: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="3"/><circle cx="8" cy="16" r="3"/></svg>',
  arrow: (deg) => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(' + deg + 'deg)"><path d="M12 20V4M5 11l7-7 7 7"/></svg>'
};
const head = (t, r) => '<header class="head"><button class="icon back" data-a="home" aria-label="Back">' + I.back + '</button><h1>' + t + '</h1><div class="r">' + (r || '') + '</div></header>';

/* ---------- what counts as played, and how it reads */
const GAMES = [['o', 'Outline'], ['m', 'MapTap'], ['f', 'Farflung'], ['l', 'Long Shot'], ['d', 'Daily Orbs']];
/* games that are the live sites: key, name in sites.json, highest believable score */
const SITES = { m: ['maptap', 1000], f: ['farflung', 1000], d: ['orbs', 12] };
const guessText = (o) => (o.win ? o.g.length : 'X') + '/6';
const played = (g, d) => { const x = d && d[g]; if (!x) return false; return g === 'd' ? !!x.done || x.s >= 6 : g === 'm' || g === 'f' ? x.s != null : !!x.done; };
function label(g, d) {
  const x = d && d[g]; if (!x) return null;
  if (g === 'o') return x.done ? guessText(x) + ', ' + x.b + ' bonus' : x.g.length ? 'In progress' : null;
  if (g === 'l') return x.done ? fmi(x.t) + ' ' + unit() : x.pins.length ? 'In progress' : null;
  if (g === 'm') return num(x.s);
  if (g === 'f') return num(x.s) + ' km'; /* Farflung always counts in kilometers */
  return x.s + ' of 12';
}
function streak() { let k = today(), n = 0; const any = (q) => GAMES.some(([g]) => played(g, S.days[q])); if (!any(k)) k = addDays(k, -1); while (any(k)) { n++; k = addDays(k, -1); } return n; }

/* ---------- navigation */
let view = 'home', arg = null;
function go(v, a) { view = v; arg = a; if (map) { map.stop(); map = null; } render(); }
const V = {};
/* Temporary gift lock. Before 6am on Christmas Day the code opens the app until it leaves the screen; from then on the code removes the lock for good.
   The lock also ends by itself on January 1, 2027, so a reinstall or a new phone never asks for a forgotten code. */
const CODE = '106024', XMAS = new Date(2026, 11, 25, 6), LOCK_END = new Date(2027, 0, 1);
let opened = false, digits = '', wrong = false;
const gated = () => !S.set.open && now() < LOCK_END;
const locked = () => gated() && !opened;
const tellGate = () => { if (N) try { N.gate(gated()); } catch (e) {} };
function lockView() {
  const k = (v, t, l) => '<button data-a="digit" data-v="' + v + '" aria-label="' + (l || t) + '">' + t + '</button>';
  app.innerHTML = '<div class="view lock"><div class="ask6"><h1>' + (wrong ? 'Wrong code' : 'Enter code') + '</h1><div class="dots' + (wrong ? ' shake' : '') + '" role="status" aria-label="' + digits.length + ' of 6 digits entered">' + [0, 1, 2, 3, 4, 5].map((i) => '<i class="' + (i < digits.length ? 'on' : '') + '"></i>').join('') + '</div></div><div class="keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => k(n, n)).join('') + '<span></span>' + k(0, 0) + (digits ? k('x', '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>', 'Delete') : '<span></span>') + '</div></div>';
}
function render(keep) {
  if (globe) { globe.stop(); globe = null; }
  if (locked()) { if (map) { map.stop(); map = null; } lockView(); return; }
  const sc = keep && $('.scroll') ? $('.scroll').scrollTop : 0;
  V[view](); if (keep) { const v = $('.view'); if (v) v.style.animation = 'none'; if ($('.scroll')) $('.scroll').scrollTop = sc; }
}
const A = {};
A.digit = (v) => {
  if (!locked()) return render();
  wrong = false; digits = v === 'x' ? digits.slice(0, -1) : (digits + v).slice(0, 6);
  if (digits.length === 6) {
    if (digits === CODE) { opened = true; digits = ''; if (now() >= XMAS) { S.set.open = true; save(); } tellGate(); return go('home'); }
    digits = ''; wrong = true;
  }
  lockView(); $('.view').style.animation = 'none';
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b); });
A.home = () => go('home'); A.scores = () => go('scores'); A.settings = () => go('settings');
A.play = (g) => { if (g === 'o') go('outline'); else if (g === 'l') go(rec(today()).l && rec(today()).l.done ? 'result' : 'shot'); else { const id = SITES[g][0]; if (N) { covered = true; if (globe) globe.stop(); N.open(id, S.set.block); } else window.__opened = id; } };

/* ---------- home */
V.home = () => {
  const d = S.days[today()], P = GAMES.map(([g]) => played(g, d)), n = P.filter(Boolean).length;
  const next = GAMES.find(([g], i) => !P[i]), st = streak();
  app.innerHTML = '<div class="view"><div class="head" style="grid-template-columns:1fr auto"><span class="mute" style="font-size:17px;font-weight:500">' + now().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '</span><button class="icon" style="margin-right:-12px" data-a="settings" aria-label="Settings">' + I.set + '</button></div>'
    + '<div class="hero"><div class="globe" role="img" aria-label="' + n + ' of ' + GAMES.length + ' games played. Drag the globe to spin it."></div>'
    + '<h1>' + (n === GAMES.length ? 'All ' + n + ' played' : n + ' of ' + GAMES.length + ' played') + '</h1><p>' + (st ? st + '-day streak' : 'A new set every day') + '</p></div>'
    + (next ? '<button class="big" data-a="play" data-v="' + next[0] + '">' + (d && d[next[0]] && label(next[0], d) ? 'Continue ' : 'Play ') + next[1] + '</button>' : '<button class="big" data-a="scores">See scores</button>')
    + '<div class="card" style="margin-top:16px">' + GAMES.map(([g, t]) => { const l = label(g, d); return '<button class="row" data-a="play" data-v="' + g + '"><b>' + t + '</b><span' + (l && l !== 'In progress' ? '>' + l : ' class="mute">' + (l || 'Not played')) + '</span></button>'; }).join('') + '</div>' + tabs('home') + '</div>';
  if (globe) globe.stop(); globe = null; const box = $('.globe'); if (!box || !window.FC_Globe || !box.clientWidth) return;
  const day = today(), css = getComputedStyle(document.body), col = (v) => css.getPropertyValue(v).trim(), colors = { ink: col('--ink'), line: col('--line'), card: col('--card') };
  /* fx remembers how many arcs have been lit today (one more than the number of games = the finale has played), so each effect is seen once */
  globe = new FC_Globe(box, { n, of: GAMES.length, seen: d && d.fx || 0, colors: () => colors, save: (v) => { rec(day).fx = v; save(); }, still: matchMedia('(prefers-reduced-motion:reduce)').matches });
  globe.look = dark(); if (!covered && !document.hidden) globe.start();
};
/* While a live site covers the home screen the globe waits, so its effects play when she is back to see them. */
let globe = null, covered = false, shownAt = -1e9;
function uncover() { covered = false; if (globe && !document.hidden) globe.start(); }
document.addEventListener('pointerdown', () => { if (covered) uncover(); }, true);
const tabs = (v) => '<nav class="seg tabs"><button class="' + (v === 'home' ? 'on' : '') + '" data-a="home">Play</button><button class="' + (v === 'scores' ? 'on' : '') + '" data-a="scores">Scores</button></nav>';

/* ---------- Outline */
const ROUNDS = ['Country', 'Neighbors', 'Capital', 'Flag', 'Populous cities', 'Population', 'Trivia'];
let O = null; /* today's puzzle, built from the date */
function buildOutline(k, code) {
  const f = countryFor(k), c = BY[code] || f.c, cyc = f.cyc, r = rng('o' + k), others = D.c.filter((x) => x !== c), near = shuffle(others.filter((x) => x.cont === c.cont), r);
  const q = { k, c };
  q.nb = c.b.length ? shuffle(c.b, r).slice(0, 6) : c.nr.slice(0, 3);
  q.land = c.b.length > 0;
  const areaQ = () => { const f = shuffle([0.25, 0.45, 2.1, 3.6], r).slice(0, 3); return { q: 'How big is ' + the(c) + '?', a: farea(c.ar), o: [1, ...f].sort((a, b) => a - b).map((x) => farea(c.ar * x)), t: 1 }; };
  q.cap = c.cap ? { q: 'What is the capital of ' + the(c) + '?', a: c.cap, o: shuffle([c.cap, ...c.cd.slice(0, 3)], r), t: 2 } : areaQ();
  const twin = [['TCD', 'ROU'], ['IDN', 'MCO'], ['LUX', 'NLD'], ['IRL', 'CIV']].find((t) => t.includes(c.c)) || [];
  q.fl = shuffle([c, ...near.concat(shuffle(others, r)).filter((x, i, a) => !twin.includes(x.c) && a.indexOf(x) === i).slice(0, 5)], r).map((x) => x.c);
  q.ci = c.ci.length > 2 ? { a: c.ci, o: shuffle(c.ci, r) } : c.cap ? { area: areaQ() } : { area: factQ(c, r) };
  q.pop = { a: fpop(c.p), o: [1, ...shuffle([0.3, 0.55, 1.8, 3.2], r).slice(0, 3)].sort((a, b) => a - b).map((x) => fpop(c.p * x)) };
  const cu = []; near.concat(shuffle(others, r)).forEach((x) => { if (cu.length < 3 && x.cu !== c.cu && !cu.includes(x.cu) && !(/dollar/i.test(x.cu) && (/dollar/i.test(c.cu) || c.c === 'PAN' || cu.some((y) => /dollar/i.test(y))))) cu.push(x.cu); });
  q.cur = { a: c.cu, o: shuffle([c.cu, ...cu], r) };
  q.tr = cyc === 0 ? { q: c.q[0], a: c.q[1], o: shuffle(c.q.slice(1), r), t: 1 } : factQ(c, r, cyc);
  return q;
}
const the = (c) => (/^(United|Republic|Netherlands|Philippines|Bahamas|Maldives|Comoros|Seychelles|Solomon|Marshall|Central|Dominican Rep)/.test(c.n) ? 'the ' : '') + c.n;
const the2 = (c) => { const t = the(c); return t[0].toUpperCase() + t.slice(1); };
const round2 = (n) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };
const fpop = (p) => p >= 1e9 ? (p / 1e9).toFixed(1) + ' billion' : p >= 1e7 ? round2(p) / 1e6 + ' million' : p >= 1e6 ? (p / 1e6).toFixed(1) + ' million' : num(round2(p));
const farea = (a) => { const v = km() ? a : a * 0.386102; return (v < 10 ? v.toFixed(1) : num(round2(v))) + (km() ? ' km²' : ' sq mi'); };
function factQ(c, r, cyc) {
  const o = shuffle(D.c.filter((x) => x !== c), r), pick = (f) => o.filter(f).slice(0, 3);
  if (cyc % 2 && c.tld) return { q: 'Which web address ending belongs to ' + the(c) + '?', a: c.tld, o: shuffle([c.tld, ...pick((x) => x.tld && x.tld !== c.tld && x.cont === c.cont).map((x) => x.tld)], r), t: 1 };
  const big = o.find((x) => x.ar > c.ar * 1.4 && x.ar < c.ar * 12);
  if (big) return { q: 'Which of these is larger than ' + the(c) + '?', a: big.n, o: shuffle([big, ...pick((x) => x.ar < c.ar * 0.75)].map((x) => x.n), r), t: 1 };
  return { q: 'Which of these has more people than ' + the(c) + '?', a: o.find((x) => x.p > c.p * 1.3).n, o: shuffle([o.find((x) => x.p > c.p * 1.3), ...pick((x) => x.p < c.p * 0.75)].map((x) => x.n), r), t: 1 };
}
const shapeSvg = (c, cls) => '<svg viewBox="0 0 240 240" class="' + (cls || '') + '" aria-hidden="true"><path d="' + c.s + '"/></svg>';
const newO = () => ({ g: [], win: false, r: 0, n: [], w: 0, x: [[], [], [], [], []], ok: [], b: 0, done: false });
/* x holds the picks for capital, flag, cities, population+currency, trivia */
function roundState(o) { /* returns {over, pass} for the round on screen */
  if (o.r === 0) return { over: o.win || o.g.length >= 6, pass: o.win };
  if (o.r === 1) { const all = o.n.length >= O.nb.length; return { over: all || o.w >= 3, pass: all }; }
  const p = o.x[o.r - 2], tries = (q) => { const pass = p.includes(q.a); return { over: pass || p.length >= q.t, pass }; };
  if (o.r === 2) return tries(O.cap);
  if (o.r === 3) return tries({ a: O.c.c, t: 2 });
  if (o.r === 4) { if (O.ci.area) return tries(O.ci.area); return { over: !!p.checked || p.length > O.ci.a.length, pass: O.ci.a.every((c, i) => p[i] === c) }; }
  if (o.r === 5) return { over: p.length === 2 && p[0] != null && p[1] != null, pass: p[0] === O.pop.a && p[1] === O.cur.a };
  return tries(O.tr);
}
let typed = '';
V.outline = () => withData(() => {
  const k = arg && arg.k || today(); const d = rec(k), o = d.o || (d.o = newO());
  if (!O || O.k !== k) O = buildOutline(k, o.c); o.c = O.c.c; const c = O.c;
  if (o.done && !(arg && arg.review)) { if (o.r !== 6 || !arg) return outlineDone(o); }
  const st = roundState(o), title = o.r === 4 && O.ci.area ? (c.cap ? 'Area' : 'Size') : o.r === 2 && !c.cap ? 'Area' : ROUNDS[o.r];
  let h = '<div class="view">' + head(title, (o.r + 1) + ' of 7') + '<div class="bars">' + ROUNDS.map((_, i) => '<i class="' + (i <= o.r ? 'on' : '') + '"></i>').join('') + '</div>';
  if (o.r === 0) {
    h += '<div class="shape">' + shapeSvg(c) + '</div>';
    h += st.over ? '<p class="hint">' + (o.win ? 'Correct. It’s ' : 'It was ') + '<b style="color:var(--ink);font-weight:600">' + esc(the(c)) + '</b>.</p>' : o.g.length ? '' : '<p class="hint">Which country is this? You have 6 guesses.</p>';
    for (let i = 0; i < 6; i++) {
      const g = BY[o.g[i]]; if (!g) { h += '<div class="g e"></div>'; continue; }
      const win = g === c, dd = win ? 0 : dist(g.ll, c.ll), p = win ? 100 : Math.floor(100 * (1 - dd / 20015.1));
      h += '<div class="g' + (win ? ' win' : '') + '"><i style="width:' + p + '%"></i><div><span class="n">' + esc(g.n) + '</span><span class="d">' + fdist(dd) + '</span>' + (win ? '<span></span>' : I.arrow(bearing(g.ll, c.ll))) + '<span class="p">' + p + '%</span></div></div>';
    }
    if (!st.over) h += ask('Country name');
  } else {
    h += '<div class="scroll"><div class="mid">';
    if (o.r === 1) {
      const more = O.land && c.b.length > 6;
      h += '<h2>' + (O.land ? (O.nb.length === 1 ? 'Name the only country that borders ' : 'Name ' + (more ? '6 of the ' + c.b.length : O.nb.length === 2 ? 'the 2' : 'the ' + O.nb.length) + ' countries that border ') + esc(the(c)) : esc(the2(c)) + ' has no land borders. Name its 3 nearest countries') + '</h2><div class="nbs">';
      const slots = nbSlots(o);
      h += slots.map((s) => '<div class="nb' + (s.on ? ' on' : '') + '">' + shapeSvg(BY[s.c]) + '<span>' + (s.on || st.over ? esc(BY[s.c].n) : '?') + '</span></div>').join('') + '</div>';
      h += '<p class="note">' + (st.over ? (st.pass ? 'All found.' : 'Out of guesses.') : ['You can miss twice.', 'You can miss once more.', 'No more misses.'][o.w]) + '</p>';
    } else if (o.r === 2) h += (c.cap ? shapeSvg(c, 'mini') : '') + optRound(O.cap, o.x[0], st);
    else if (o.r === 3) h += shapeSvg(c, 'mini') + '<h2>Which flag is ' + esc(the(c)) + '’s?</h2><div class="flags">' + O.fl.map((f, i) => '<button data-a="pick" data-v="' + f + '" aria-label="Flag ' + (i + 1) + '" class="' + cls(f, c.c, o.x[1], st) + '"' + (st.over ? ' disabled' : '') + '><img src="flags/' + BY[f].f + '.svg" alt=""></button>').join('') + '</div><p class="note">' + verdict(st, o.x[1], 2) + '</p>';
    else if (o.r === 4 && O.ci.area) h += optRound(O.ci.area, o.x[2], st);
    else if (o.r === 4) {
      const p = o.x[2];
      h += '<h2>Tap the cities from most to least populous</h2><div class="opts">' + (st.over ? O.ci.a : O.ci.o).map((n) => { const at = p.indexOf(n), right = O.ci.a.indexOf(n) === at; return '<button class="opt' + (st.over ? (right ? ' hit' : ' was') : at >= 0 ? ' hit' : '') + '" data-a="city" data-v="' + esc(n) + '"' + (st.over ? ' disabled' : '') + '><span>' + esc(n) + '</span><em>' + (st.over ? (right ? '' : 'You put ' + (at + 1)) : at >= 0 ? at + 1 : '') + '</em></button>'; }).join('') + '</div><p class="note">' + (st.over ? (st.pass ? 'Correct.' : 'That’s the right order.') : '') + '</p>';
    } else if (o.r === 5) {
      const p = o.x[3], two = (t, q, i) => '<h2>' + t + '</h2><div class="opts two">' + q.o.map((v) => '<button class="opt ' + (p[i] == null ? '' : v === q.a ? (p[i] === v ? 'hit' : 'was') : p[i] === v ? 'no' : '') + '" data-a="pair" data-v="' + i + '|' + esc(v) + '"' + (p[i] != null ? ' disabled' : '') + '>' + esc(v) + '</button>').join('') + '</div>';
      h += two('Population of ' + esc(the(c)), O.pop, 0) + '<span></span>' + two('Currency', O.cur, 1) + '<p class="note">' + (st.over ? (st.pass ? 'Both correct.' : '') : '') + '</p>';
    } else h += optRound(O.tr, o.x[4], st);
    h += '</div></div>';
    if (o.r === 1 && !st.over) h += ask('Name a country');
  }
  if (o.r === 4 && !O.ci.area && !st.over) h += '<div class="foot"><button class="big" data-a="check"' + (o.x[2].length < O.ci.a.length ? ' disabled' : '') + '>Check order</button></div>';
  if (st.over) h += '<div class="foot"><button class="big" data-a="next">' + (o.r === 6 ? 'Finish' : 'Next: ' + (o.r === 3 && O.ci.area ? (c.cap ? 'Area' : 'Size') : o.r === 1 && !c.cap ? 'Area' : ROUNDS[o.r + 1])) + '</button></div>';
  app.innerHTML = h + '</div>';
  const inp = $('.ask input'); if (inp) { inp.value = typed; inp.addEventListener('input', () => { typed = inp.value; suggest(o); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') A.guess(); }); suggest(o); }
});
function nbSlots(o) { /* found countries fill tiles; a correct extra one replaces a tile still open */
  const found = o.n.slice(), rest = O.nb.filter((c) => !found.includes(c)), out = found.map((c) => ({ c, on: true }));
  while (out.length < O.nb.length) out.push({ c: rest.shift(), on: false });
  const pos = O.nb.map((c) => out.find((s) => s.c === c)).filter(Boolean), extra = out.filter((s) => !pos.includes(s));
  return O.nb.map((c) => { const s = out.find((x) => x.c === c); return s || extra.shift(); });
}
const cls = (v, a, p, st) => v === a && st.over ? (p.includes(v) ? 'hit' : 'was') : p.includes(v) ? 'no' : '';
const verdict = (st, p, t) => st.over ? (st.pass ? (p.length === 1 ? 'Correct.' : 'Correct on the second try.') : '') : p.length ? 'Not that one. One try left.' : t > 1 ? 'You have 2 tries.' : '';
const optRound = (q, p, st) => '<h2>' + esc(q.q) + '</h2><div class="opts">' + q.o.map((v) => '<button class="opt ' + cls(v, q.a, p, st) + '" data-a="pick" data-v="' + esc(v) + '"' + (st.over ? ' disabled' : '') + '><span>' + esc(v) + '</span><em>' + (st.over && v === q.a ? (st.pass ? 'Correct' : 'Answer') : '') + '</em></button>').join('') + '</div><p class="note">' + verdict(st, p, q.t) + '</p>';
const ask = (ph) => '<div class="ask"><div class="sug" hidden></div><input type="text" placeholder="' + ph + '" aria-label="' + ph + '" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button class="go" data-a="guess" disabled>Guess</button></div>';
let index = null;
function matches(t) {
  t = norm(t); if (!t) return [];
  if (!index) index = D.c.map((c) => ({ c, k: [c.n, ...c.a].map(norm).filter(Boolean) }));
  const s = []; index.forEach(({ c, k }) => { let b = 9; k.forEach((x, i) => { const v = x === t ? 0 : x.startsWith(t) ? (i ? 2 : 1) : (' ' + x).includes(' ' + t) ? 3 : 9; if (v < b) b = v; }); if (b < 9) s.push([b, c.n, c]); });
  return s.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).map((x) => Object.assign(x[2], { _b: x[0] }));
}
const used = (o) => o.r === 0 ? o.g : o.n.concat(o.wl || [], O.c.c);
function suggest(o) {
  const box = $('.sug'), go2 = $('.go'), u = used(o), m = matches(typed).filter((c) => !u.includes(c.c));
  go2.disabled = !(m.length && (m.length === 1 || m[0]._b === 0));
  const show = m.length && norm(typed).length && !(m[0]._b === 0 && norm(m[0].n) === norm(typed));
  box.hidden = !show; if (show) box.innerHTML = m.slice(0, 4).map((c) => '<button data-a="choose" data-v="' + c.c + '">' + esc(c.n) + '</button>').join('');
}
const cur = () => S.days[O.k].o;
function commit() { save(); render(true); }
A.choose = (v) => submit(BY[v]);
A.guess = () => { const o = cur(), u = used(o), m = matches(typed).filter((c) => !u.includes(c.c)); if (m.length && (m.length === 1 || m[0]._b === 0)) submit(m[0]); };
function submit(c) {
  const o = cur(); if (roundState(o).over) return; typed = '';
  if (o.r === 0) { if (o.g.includes(c.c)) return; o.g.push(c.c); if (c === O.c) o.win = true; }
  else { const good = O.land ? O.c.b.concat(O.c.xb) : O.nb; if (o.n.includes(c.c)) return; if (good.includes(c.c)) o.n.push(c.c); else { o.w++; (o.wl = o.wl || []).push(c.c); } }
  const inp = $('.ask input'), foc = inp && document.activeElement === inp; commit(); const i2 = $('.ask input'); if (foc && i2) i2.focus();
}
A.pick = (v) => { const o = cur(), p = o.x[o.r - 2]; if (roundState(o).over || p.includes(v)) return; p.push(v); commit(); };
A.pair = (v) => { const o = cur(), i = +v[0], t = v.slice(2), p = o.x[3]; if (p[i] != null) return; if (!p.length) p.push(null, null); p[i] = t; commit(); };
A.city = (v) => { const p = cur().x[2], i = p.indexOf(v); if (i >= 0) p.splice(i, 1); else p.push(v); commit(); };
A.check = () => { const p = cur().x[2]; if (p.length === O.ci.a.length) { p.push('checked'); commit(); } };
A.next = () => { const o = cur(), st = roundState(o); if (!st.over) return; typed = ''; if (o.r > 0) { o.ok[o.r - 1] = st.pass; o.b = o.ok.filter(Boolean).length; } if (o.r === 6) o.done = true; else o.r++; save(); if (o.done) { arg = arg || null; go('outline', arg); } else render(); };
function outlineDone(o) {
  const c = O.c, nm = [c.b.length ? 'Neighbors' : 'Nearest countries', c.cap ? 'Capital' : 'Area', 'Flag', O.ci.area ? (c.cap ? 'Area' : 'Size') : 'Populous cities', 'Population and currency', 'Trivia'];
  app.innerHTML = '<div class="view">' + head('Outline') + '<div class="scroll"><div class="shape" style="min-height:190px">' + shapeSvg(c) + '</div><div style="text-align:center;margin-bottom:20px"><h2 style="font-size:34px;line-height:38px;font-weight:600;letter-spacing:-.5px">' + esc(c.n) + '</h2><p class="mute" style="margin-top:4px">' + (o.win ? 'Solved in ' + o.g.length + (o.g.length === 1 ? ' guess' : ' guesses') : 'Not solved') + ', ' + o.b + ' of 6 bonus rounds</p></div><div class="card">' + nm.map((t, i) => '<div class="row" style="min-height:48px"><b style="font-size:17px">' + t + '</b><span class="' + (o.ok[i] ? '' : 'mute') + '">' + (o.ok[i] ? 'Correct' : 'Missed') + '</span></div>').join('') + '</div></div><div class="foot"><button class="big" data-a="home">Done</button></div></div>';
}

/* ---------- Long Shot */
const TIER = ['Common', 'Uncommon', 'Rare', 'Remote', 'Long Shot'];
const tierOf = (m) => m >= 470 ? 4 : m >= 340 ? 3 : m >= 230 ? 2 : m >= 140 ? 1 : 0;
function miles(p, c) { const a = p.a, i = a.indexOf(c); return i < 0 ? 0 : a.length === 1 ? 500 : Math.round((50 + 450 * i / (a.length - 1)) / 10) * 10; }
let map = null, L = null;
const shotOf = (k, l) => { /* the day's prompts are saved by name, so a later update can't change a finished game */
  if (!L || L.k !== k) { const fresh = promptsFor(k); L = { k, p: l && l.q ? l.q.map((q) => D.p.find((p) => p.q === q) || { q, a: [] }) : fresh }; }
  return L.p;
};
V.shot = () => withData(() => {
  const k = today(), d = rec(k), l = d.l || (d.l = { pins: [], t: 0, done: false }), P = shotOf(k, l);
  l.q = P.map((p) => p.q);
  if (l.done) return go('result');
  const i = l.pins.length, p = P[i];
  app.innerHTML = '<div class="view ls"><canvas aria-label="World map. Tap a country to place your pin."></canvas><div class="top">' + head('Long Shot', fmi(l.t) + ' ' + unit()) + '</div><div class="prompt"><p class="mute" style="font-size:15px;font-weight:500">Prompt ' + (i + 1) + ' of 5</p><h2>' + esc(p.q) + '</h2></div><div class="sp"></div><div class="sheet"></div></div>';
  map = new WorldMap($('canvas'), (c) => { L.at = c; sheet(); });
  L.at = null; sheet();
});
function sheet(done) {
  const el = $('.sheet'); if (!el) return;
  if (done) { el.innerHTML = '<div class="pts">' + (done.m ? '+' + fmi(done.m) + ' ' + unit() : 'Miss') + '</div><p>' + esc(done.t) + '</p><button class="big" data-a="nextShot">' + (S.days[L.k].l.pins.length === 5 ? 'See result' : 'Next prompt') + '</button>'; return; }
  el.innerHTML = L.at ? '<div class="nm">' + esc(L.at === 'ESH' ? 'Western Sahara' : BY[L.at].n) + '</div><button class="big" data-a="drop">Drop pin</button>' : '<p style="margin:6px 12px 8px">Tap any country that fits. Rarer answers go farther, and you get one pin per prompt.</p>';
}
A.drop = () => {
  if (!L.at || map.locked) return;
  const l = S.days[L.k].l, p = L.p[l.pins.length], m = miles(p, L.at), n = p.a.length;
  l.pins.push([L.at, m]); l.t += m; map.locked = true; map.draw(); save();
  $('.head .r').textContent = fmi(l.t) + ' ' + unit();
  const note = p.n && p.n[L.at];
  sheet({ m, t: m ? TIER[tierOf(m)] + (m >= 470 ? ', the rarest tier. ' : '. ') + (note || n + ' countries fit this one.') : (L.at === 'ESH' ? 'Western Sahara' : the2(BY[L.at])) + ' doesn’t fit. ' + n + ' countries do.' });
};
A.nextShot = () => { const l = S.days[L.k].l; if (l.pins.length >= 5) { l.done = true; save(); go('result'); } else go('shot'); };
V.result = () => withData(() => {
  const k = arg && arg.k || today(), l = S.days[k].l, P = shotOf(k, l);
  app.innerHTML = '<div class="view">' + head('Long Shot') + '<div class="scroll"><div class="total"><div class="num">' + fmi(l.t) + '</div><p>of ' + fmi(2500) + ' ' + (km() ? 'kilometers' : 'miles') + '</p></div><div class="card">' + P.map((p, i) => { const [c, m] = l.pins[i]; return '<button class="ans" data-a="expand" aria-expanded="false" data-v="' + i + '"><div><span>' + esc(c === 'ESH' ? 'Western Sahara' : BY[c].n) + '</span><span>' + fmi(m) + ' ' + unit() + '</span></div><div><span>' + esc(p.q.replace(/^A country (that |with |where |the |in |on |whose )?/, (s, w) => /that|the/.test(w || '') ? (w === 'the ' ? 'The ' : '') : w || '').replace(/^./, (x) => x.toUpperCase())) + '</span><span style="white-space:nowrap">' + (m ? TIER[tierOf(m)] : 'Miss') + '</span></div></button>'; }).join('') + '</div><p class="fine" style="text-align:center">Tap an answer to see everything that fit.</p></div><div class="foot"><button class="big" data-a="home">Done</button></div></div>';
});
A.expand = (v, b) => {
  const x = b.querySelector('.all'); if (x) { x.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  const p = L.p[+v], g = [[], [], [], [], []]; p.a.forEach((c) => g[tierOf(miles(p, c))].unshift(BY[c].n));
  const s = document.createElement('span'); s.className = 'all'; s.innerHTML = [4, 3, 2, 1, 0].filter((t) => g[t].length).map((t) => '<b>' + TIER[t] + '</b> ' + esc(g[t].join(', '))).join('<br>'); b.appendChild(s); b.setAttribute('aria-expanded', 'true');
};

/* world map: canvas with pan, pinch and tap */
let PATHS = null;
class WorldMap {
  constructor(cv, onPick) {
    this.cv = cv; this.pick = onPick; this.ctx = cv.getContext('2d'); this.W = D.m.w; this.H = D.m.h; this.sel = null; this.pt = null; this.p = new Map(); this.locked = false;
    if (!PATHS) { PATHS = D.m.c.map(([c, d]) => { const b = [1e9, 1e9, -1e9, -1e9]; const n = d.match(/-?[\d.]+/g); for (let i = 0; i < n.length; i += 2) { const x = +n[i], y = +n[i + 1]; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return { c, p: new Path2D(d), b }; }); }
    this.size(); const minS = this.w / this.W; this.s = Math.max(this.h / this.H, minS); this.x = this.w / 2 - 2150 * this.s; this.y = this.h / 2 - 1500 * this.s; this.clamp();
    this.h1 = (e) => this.down(e); this.h2 = (e) => this.move(e); this.h3 = (e) => this.up(e); this.h4 = () => { this.size(); this.clamp(); this.draw(); };
    this.h5 = (e) => { e.preventDefault(); this.zoom(e.offsetX, e.offsetY, Math.exp(-e.deltaY / 400)); };
    cv.addEventListener('pointerdown', this.h1); cv.addEventListener('pointermove', this.h2); cv.addEventListener('pointerup', this.h3); cv.addEventListener('pointercancel', this.h3); cv.addEventListener('wheel', this.h5, { passive: false }); addEventListener('resize', this.h4);
    this.draw();
  }
  stop() { removeEventListener('resize', this.h4); cancelAnimationFrame(this.f); }
  size() { const r = this.cv.getBoundingClientRect(); this.dpr = Math.min(3, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr); }
  clamp() {
    const min = this.w / this.W; this.s = Math.min(14, Math.max(min, this.s));
    this.x = Math.min(0, Math.max(this.w - this.W * this.s, this.x));
    const pad = 200, hh = this.H * this.s; /* room so far north and south can clear the cards */
    this.y = hh < this.h - pad ? (this.h - hh) / 2 : Math.min(pad, Math.max(this.h - hh - pad * 0.8, this.y));
  }
  zoom(px, py, k) { const o = this.s; this.s = Math.min(14, Math.max(this.w / this.W, o * k)); const r = this.s / o; this.x = px - (px - this.x) * r; this.y = py - (py - this.y) * r; this.clamp(); this.draw(); }
  xy(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  down(e) { try { this.cv.setPointerCapture(e.pointerId); } catch (x) {} const q = this.xy(e); this.p.set(e.pointerId, q); if (this.p.size === 1) { this.start = q; this.moved = false; this.t0 = e.timeStamp; } else this.moved = true; }
  move(e) {
    if (!this.p.has(e.pointerId)) return; const q = this.xy(e), a = [...this.p.values()];
    if (this.p.size === 1) { const o = a[0]; if (!this.moved && Math.hypot(q[0] - this.start[0], q[1] - this.start[1]) < 9) return; if (!this.moved) { this.moved = true; } this.x += q[0] - o[0]; this.y += q[1] - o[1]; this.p.set(e.pointerId, q); this.clamp(); this.draw(); return; }
    const d0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), c0 = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; this.p.set(e.pointerId, q); const b = [...this.p.values()], d1 = Math.hypot(b[0][0] - b[1][0], b[0][1] - b[1][1]), c1 = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];
    this.x += c1[0] - c0[0]; this.y += c1[1] - c0[1]; this.zoom(c1[0], c1[1], d1 / Math.max(1, d0));
  }
  up(e) {
    if (!this.p.has(e.pointerId)) return; const q = this.p.get(e.pointerId); this.p.delete(e.pointerId);
    if (e.type === 'pointercancel' || this.moved || this.p.size || this.locked) return;
    if (this.last && e.timeStamp - this.last.t < 300 && Math.hypot(q[0] - this.last.q[0], q[1] - this.last.q[1]) < 30) { this.last = null; this.zoom(q[0], q[1], 2.2); return; }
    this.last = { t: e.timeStamp, q }; this.tap(q);
  }
  hit(q) {
    const mx = (q[0] - this.x) / this.s, my = (q[1] - this.y) / this.s; let near = null, nd = 1e9;
    for (const [c, x, y] of D.m.t) { const d = Math.hypot(x - mx, y - my) * this.s; if (d < nd) { nd = d; near = c; } }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    let land = null; for (const o of PATHS) if (mx >= o.b[0] && mx <= o.b[2] && my >= o.b[1] && my <= o.b[3] && this.ctx.isPointInPath(o.p, mx, my, 'evenodd')) { land = o.c; break; }
    if (near && nd < (land ? 11 : 24)) return near; if (land) return land;
    for (let r = 4; r <= 14; r += 5) for (let a = 0; a < 8; a++) { const x = mx + Math.cos(a * 0.785) * r / this.s, y = my + Math.sin(a * 0.785) * r / this.s; for (const o of PATHS) if (x >= o.b[0] && x <= o.b[2] && y >= o.b[1] && y <= o.b[3] && this.ctx.isPointInPath(o.p, x, y, 'evenodd')) return o.c; }
    return null;
  }
  tap(q) { const c = this.hit(q); if (!c) return; this.sel = c; const t = D.m.t.find((x) => x[0] === c); this.pt = t && Math.hypot(t[1] * this.s + this.x - q[0], t[2] * this.s + this.y - q[1]) < 30 ? [t[1], t[2]] : [(q[0] - this.x) / this.s, (q[1] - this.y) / this.s]; this.pick(c); this.draw(); }
  draw() { cancelAnimationFrame(this.f); this.f = requestAnimationFrame(() => this.paint()); }
  paint() {
    const g = this.ctx, st = getComputedStyle(document.body), v = (n) => st.getPropertyValue(n).trim(), k = this.dpr, s = this.s * k, X = this.x * k, Y = this.y * k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = v('--bg'); g.fillRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(s, 0, 0, s, X, Y); const x0 = -this.x / this.s, y0 = -this.y / this.s, x1 = x0 + this.w / this.s, y1 = y0 + this.h / this.s;
    g.lineWidth = 0.9 / this.s; g.strokeStyle = v('--edge'); g.lineJoin = 'round'; const land = v('--land'), ink = v('--ink');
    for (const o of PATHS) { if (o.b[2] < x0 || o.b[0] > x1 || o.b[3] < y0 || o.b[1] > y1) continue; g.fillStyle = o.c === this.sel ? ink : land; g.fill(o.p, 'evenodd'); g.stroke(o.p); }
    g.lineWidth = 1.4 / this.s;
    if (this.s > 0.42) for (const [c, x, y] of D.m.t) { if (x < x0 || x > x1 || y < y0 || y > y1) continue; g.beginPath(); g.arc(x, y, Math.min(6, 2.6 + this.s) / this.s, 0, 7); g.strokeStyle = v('--mute'); if (c === this.sel) { g.fillStyle = ink; g.fill(); } g.stroke(); }
    if (this.pt) { g.setTransform(k, 0, 0, k, (this.pt[0] * this.s + this.x) * k, (this.pt[1] * this.s + this.y) * k); g.fillStyle = ink; g.strokeStyle = v('--bg'); g.lineWidth = 2; g.fill(PIN); g.stroke(PIN); g.fillStyle = v('--bg'); g.beginPath(); g.arc(0, -31, 6, 0, 7); g.fill(); }
  }
}
const PIN = new Path2D('M0 0c-11-15-17-22-17-31a17 17 0 0 1 34 0c0 9-6 16-17 31z');

/* ---------- Scores */
let tab = 'o';
A.tab = (v) => { tab = v; render(true); };
V.scores = () => {
  const ks = Object.keys(S.days).filter((k) => played(tab, S.days[k])).sort().reverse(), X = (k) => S.days[k][tab];
  const val = { o: (k) => X(k).win ? X(k).g.length : null, m: (k) => X(k).s, f: (k) => X(k).s, l: (k) => X(k).t, d: (k) => X(k).s }[tab], vals = ks.map(val).filter((v) => v != null), max = { o: 6, m: 1000, f: 675, l: 2500, d: 12 }[tab];
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length, f = tab === 'l' ? fmi : tab === 'm' || tab === 'f' ? num : (v) => String(v);
  const lab = { o: 'average guesses', m: 'average out of 1,000', f: 'average kilometers', l: 'average ' + (km() ? 'kilometers' : 'miles') + ' out of ' + fmi(2500), d: 'average orbs out of 12' }[tab];
  const days = Array.from({ length: 12 }, (_, i) => addDays(today(), i - 11));
  let st = 0, q = today(); if (!played(tab, S.days[q])) q = addDays(q, -1); while (played(tab, S.days[q])) { st++; q = addDays(q, -1); }
  let h = '<div class="view"><h1 style="height:48px;line-height:48px;text-align:center;font-size:18px;font-weight:600;flex-shrink:0">Scores</h1><div class="seg games">' + GAMES.map(([g, t]) => '<button class="' + (g === tab ? 'on' : '') + '" data-a="tab" data-v="' + g + '" aria-pressed="' + (g === tab) + '">' + (g === 'd' ? 'Orbs' : t) + '</button>').join('') + '</div><div class="scroll">';
  if (!ks.length) h += '<div class="total" style="flex:1"><div class="num">0</div><p>games of ' + GAMES.find((g) => g[0] === tab)[1] + ' so far</p></div>';
  else {
    h += '<div class="total"><div class="num">' + (vals.length ? tab === 'o' || tab === 'd' ? avg.toFixed(1) : f(avg) : 'X') + '</div><p>' + (vals.length ? lab : 'none solved yet') + '</p></div><div class="chart">' + days.map((k, i) => { const v = played(tab, S.days[k]) ? val(k) : null, p = v == null ? 0 : tab === 'o' ? (7 - v) / 6 : v / max; return '<div><i class="' + (i === 11 && v != null ? 'on' : '') + '" style="height:' + Math.round(p * 96) + 'px"></i><span>' + +k.slice(8) + '</span></div>'; }).join('') + '</div>';
    h += '<div class="stats"><div><b>' + (vals.length ? tab === 'o' ? Math.min(...vals) + '/6' : f(Math.max(...vals)) : 'X') + '</b><span>Best</span></div><div><b>' + st + '</b><span>Day streak</span></div><div><b>' + ks.length + '</b><span>Played</span></div></div>';
    h += '<div class="card log">' + ks.slice(0, 400).map((k) => { const tap = tab === 'o' || tab === 'l', dt = k === today() ? 'Today' : k === addDays(today(), -1) ? 'Yesterday' : parse(k).toLocaleDateString('en-US', dayNo(today()) - dayNo(k) < 7 ? { weekday: 'long' } : k.slice(0, 4) === today().slice(0, 4) ? { month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }); return '<' + (tap ? 'button' : 'div') + ' class="row"' + (tap ? ' data-a="past" data-v="' + k + '"' : '') + '><span>' + dt + '</span><span>' + label(tab, S.days[k]) + '</span></' + (tap ? 'button' : 'div') + '>'; }).join('') + '</div>';
  }
  app.innerHTML = h + '</div>' + tabs('scores') + '</div>';
};
A.past = (k) => go(tab === 'o' ? 'outline' : 'result', { k, from: 'scores' });

/* ---------- Settings */
let upd = null;
const dark = () => S.set.look === 'Dark' || (S.set.look === 'Auto' && (N ? N.night() : matchMedia('(prefers-color-scheme:dark)').matches));
function theme() { const d = dark(); document.body.className = d ? 'dark' : 'light'; if (N) N.theme(d); if (map) map.draw(); if (globe && globe.look !== d) render(true); }
V.settings = () => {
  const seg = (k, o) => '<div class="seg">' + o.map((v) => '<button class="' + (S.set[k] === v ? 'on' : '') + '" data-a="opt" data-v="' + k + '|' + v + '" aria-pressed="' + (S.set[k] === v) + '">' + v + '</button>').join('') + '</div>';
  const ver = N ? N.version() : 'preview';
  app.innerHTML = '<div class="view">' + head('Settings') + '<div class="scroll"><p class="lab" style="margin-top:14px">Appearance</p>' + seg('look', ['Dark', 'Light', 'Auto']) + '<p class="lab">Distance</p>' + seg('unit', ['Miles', 'Kilometers']) + '<p class="lab">Live sites</p><div class="card"><button class="row ' + (S.set.block ? 'on' : '') + '" data-a="block" role="switch" aria-checked="' + S.set.block + '"><b>Block ads and pop-ups</b><span class="sw"><i></i></span></button></div><p class="lab">App</p><div class="card"><button class="row" data-a="update"><b>Version ' + esc(ver) + '</b><span class="mute">' + ({ busy: 'Checking', none: 'Up to date', ready: 'Restart to update', apk: 'Get new version', fail: 'Couldn’t check' }[upd] || 'Check for updates') + '</span></button><button class="row" data-a="backup"><b>Back up scores</b><span class="mute">Save a file</span></button><button class="row" data-a="restore"><b>Restore scores</b><span class="mute">Open a file</span></button></div><p class="fine">Maps from Natural Earth. City data from GeoNames. Population from the World Bank. MapTap, Farflung and Daily Orbs are the live sites by their own makers.</p></div></div>';
};
A.opt = (v) => { const [k, x] = v.split('|'); S.set[k] = x; save(); O = null; theme(); render(true); };
A.block = () => { S.set.block = !S.set.block; save(); render(true); };
A.update = () => { if (!N) { upd = 'none'; return render(true); } if (upd === 'ready') return N.apply(); if (upd === 'apk') return N.getApk(); upd = 'busy'; render(true); N.check(); };
A.backup = () => { if (N) N.backup(JSON.stringify(S)); };
A.restore = () => { if (N) N.restore(); };

/* ---------- called by the Android side */
window.FC = {
  site(id, json) { /* scores read from a live site: {"2026-12-22": {s, done}} */
    let o; try { o = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return; }
    const g = Object.keys(SITES).find((k) => SITES[k][0] === id); if (!g) return; const max = SITES[g][1]; let ch = false;
    for (const k in o || {}) { const x = o[k]; if (!/^\d{4}-\d\d-\d\d$/.test(k) || !x || !(x.s >= 0 && x.s <= max)) continue; const v = { s: Math.round(x.s) }; if (x.done) v.done = true; const d = rec(k); if (JSON.stringify(d[g]) === JSON.stringify(v)) continue; if (g === 'd' && d.d && d.d.s > v.s) continue; d[g] = v; ch = true; }
    if (ch) { save(); if (view === 'home' || view === 'scores') render(true); }
  },
  update(s) { upd = s; if (view === 'settings') render(true); },
  restored(j) { let o; try { o = JSON.parse(j); } catch (e) {} if (!o || o.v !== 1 || !o.days) return false; const mine = S.days, open = S.set.open; hydrate(j); if (open) S.set.open = true; tellGate(); for (const k in mine) S.days[k] = Object.assign({}, mine[k], S.days[k]); save(); theme(); render(true); return true; },
  lock() { if (gated() && opened) { opened = false; digits = ''; wrong = false; view = 'home'; arg = null; render(); } },
  back() { if (locked() || view === 'home') return false; if (arg && arg.from === 'scores') { arg = null; go('scores'); } else go('home'); return true; },
  resume() {
    /* called when a live site closes, and also when the app returns to the screen with the site still open */
    if (covered) setTimeout(() => { if (performance.now() - shownAt > 1500 || document.hasFocus()) uncover(); }, 450); else if (globe && !document.hidden) globe.start();
    theme(); if (lastDay !== today()) { lastDay = today(); O = null; L = null; if (view !== 'settings') go('home'); } }
};
A.homeBack = A.home; A.home = (v, b) => { if (b && b.closest('.head, .foot') && arg && arg.from === 'scores') { arg = null; go('scores'); } else go('home'); };
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (globe) globe.stop(); window.FC.lock(); } else { shownAt = performance.now(); window.FC.resume(); } });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
theme(); tellGate(); render();
