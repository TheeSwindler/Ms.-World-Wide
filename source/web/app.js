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
const GAMES = [['o', 'Outline'], ['m', 'MapTap'], ['l', 'Long Shot'], ['d', 'Daily Orbs']];
const guessText = (o) => (o.win ? o.g.length : 'X') + '/6';
const played = (g, d) => { const x = d && d[g]; if (!x) return false; return g === 'd' ? !!x.done || x.s >= 6 : g === 'm' ? x.s != null : !!x.done; };
function label(g, d) {
  const x = d && d[g]; if (!x) return null;
  if (g === 'o') return x.done ? guessText(x) + ', ' + x.b + ' bonus' : x.g.length ? 'In progress' : null;
  if (g === 'l') return x.done ? fmi(x.t) + ' ' + unit() : x.pins.length ? 'In progress' : null;
  if (g === 'm') return num(x.s);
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
A.play = (g) => { if (g === 'o') go('outline'); else if (g === 'l') go(rec(today()).l && rec(today()).l.done ? 'result' : 'shot'); else { const id = g === 'm' ? 'maptap' : 'orbs'; if (N) N.open(id, S.set.block); else window.__opened = id; } };

/* ---------- home */
V.home = () => {
  const d = S.days[today()], P = GAMES.map(([g]) => played(g, d)), n = P.filter(Boolean).length;
  const next = GAMES.find(([g], i) => !P[i]), st = streak();
  const arcs = ['M108.8 5.2A97 97 0 0 1 198.8 95.2', 'M198.8 108.8A97 97 0 0 1 108.8 198.8', 'M95.2 198.8A97 97 0 0 1 5.2 108.8', 'M5.2 95.2A97 97 0 0 1 95.2 5.2'];
  app.innerHTML = '<div class="view"><div class="head" style="grid-template-columns:1fr auto"><span class="mute" style="font-size:17px;font-weight:500">' + now().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '</span><button class="icon" style="margin-right:-12px" data-a="settings" aria-label="Settings">' + I.set + '</button></div>'
    + '<div class="hero"><svg viewBox="0 0 204 204" fill="none" stroke-width="5" stroke-linecap="round" aria-hidden="true"><circle cx="102" cy="102" r="80" fill="var(--card)"/><path d="' + GLOBE + '" fill="var(--ink)"/>' + arcs.map((a, i) => '<path d="' + a + '" stroke="var(--' + (i < n ? 'ink' : 'line') + ')"/>').join('') + '</svg>'
    + '<h1>' + (n === 4 ? 'All 4 played' : n + ' of 4 played') + '</h1><p>' + (st ? st + '-day streak' : 'A new set every day') + '</p></div>'
    + (next ? '<button class="big" data-a="play" data-v="' + next[0] + '">' + (d && d[next[0]] && label(next[0], d) ? 'Continue ' : 'Play ') + next[1] + '</button>' : '<button class="big" data-a="scores">See scores</button>')
    + '<div class="card" style="margin-top:16px">' + GAMES.map(([g, t]) => { const l = label(g, d); return '<button class="row" data-a="play" data-v="' + g + '"><b>' + t + '</b><span' + (l && l !== 'In progress' ? '>' + l : ' class="mute">' + (l || 'Not played')) + '</span></button>'; }).join('') + '</div>' + tabs('home') + '</div>';
};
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
  const val = { o: (k) => X(k).win ? X(k).g.length : null, m: (k) => X(k).s, l: (k) => X(k).t, d: (k) => X(k).s }[tab], vals = ks.map(val).filter((v) => v != null), max = { o: 6, m: 1000, l: 2500, d: 12 }[tab];
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length, f = tab === 'l' ? fmi : tab === 'm' ? num : (v) => String(v);
  const lab = { o: 'average guesses', m: 'average out of 1,000', l: 'average ' + (km() ? 'kilometers' : 'miles') + ' out of ' + fmi(2500), d: 'average orbs out of 12' }[tab];
  const days = Array.from({ length: 12 }, (_, i) => addDays(today(), i - 11));
  let st = 0, q = today(); if (!played(tab, S.days[q])) q = addDays(q, -1); while (played(tab, S.days[q])) { st++; q = addDays(q, -1); }
  let h = '<div class="view"><h1 style="height:48px;line-height:48px;text-align:center;font-size:18px;font-weight:600;flex-shrink:0">Scores</h1><div class="seg" style="grid-auto-columns:auto">' + GAMES.map(([g, t]) => '<button class="' + (g === tab ? 'on' : '') + '" style="font-size:15px;padding:0 10px" data-a="tab" data-v="' + g + '" aria-pressed="' + (g === tab) + '">' + (g === 'd' ? 'Orbs' : t) + '</button>').join('') + '</div><div class="scroll">';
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
function theme() { const d = dark(); document.body.className = d ? 'dark' : 'light'; if (N) N.theme(d); if (map) map.draw(); }
V.settings = () => {
  const seg = (k, o) => '<div class="seg">' + o.map((v) => '<button class="' + (S.set[k] === v ? 'on' : '') + '" data-a="opt" data-v="' + k + '|' + v + '" aria-pressed="' + (S.set[k] === v) + '">' + v + '</button>').join('') + '</div>';
  const ver = N ? N.version() : 'preview';
  app.innerHTML = '<div class="view">' + head('Settings') + '<div class="scroll"><p class="lab" style="margin-top:14px">Appearance</p>' + seg('look', ['Dark', 'Light', 'Auto']) + '<p class="lab">Distance</p>' + seg('unit', ['Miles', 'Kilometers']) + '<p class="lab">MapTap and Daily Orbs</p><div class="card"><button class="row ' + (S.set.block ? 'on' : '') + '" data-a="block" role="switch" aria-checked="' + S.set.block + '"><b>Block ads and pop-ups</b><span class="sw"><i></i></span></button></div><p class="lab">App</p><div class="card"><button class="row" data-a="update"><b>Version ' + esc(ver) + '</b><span class="mute">' + ({ busy: 'Checking', none: 'Up to date', ready: 'Restart to update', apk: 'Get new version', fail: 'Couldn’t check' }[upd] || 'Check for updates') + '</span></button><button class="row" data-a="backup"><b>Back up scores</b><span class="mute">Save a file</span></button><button class="row" data-a="restore"><b>Restore scores</b><span class="mute">Open a file</span></button></div><p class="fine">Maps from Natural Earth. City data from GeoNames. Population from the World Bank. MapTap and Daily Orbs are the live sites by their own makers.</p></div></div>';
};
A.opt = (v) => { const [k, x] = v.split('|'); S.set[k] = x; save(); O = null; theme(); render(true); };
A.block = () => { S.set.block = !S.set.block; save(); render(true); };
A.update = () => { if (!N) { upd = 'none'; return render(true); } if (upd === 'ready') return N.apply(); if (upd === 'apk') return N.getApk(); upd = 'busy'; render(true); N.check(); };
A.backup = () => { if (N) N.backup(JSON.stringify(S)); };
A.restore = () => { if (N) N.restore(); };

/* ---------- called by the Android side */
window.FC = {
  site(id, json) { /* scores read from MapTap or Daily Orbs: {"2026-12-22": {s, done}} */
    let o; try { o = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return; }
    const g = id === 'maptap' ? 'm' : 'd', max = g === 'm' ? 1000 : 12; let ch = false;
    for (const k in o || {}) { const x = o[k]; if (!/^\d{4}-\d\d-\d\d$/.test(k) || !x || !(x.s >= 0 && x.s <= max)) continue; const v = { s: Math.round(x.s) }; if (x.done) v.done = true; const d = rec(k); if (JSON.stringify(d[g]) === JSON.stringify(v)) continue; if (g === 'd' && d.d && d.d.s > v.s) continue; d[g] = v; ch = true; }
    if (ch) { save(); if (view === 'home' || view === 'scores') render(true); }
  },
  update(s) { upd = s; if (view === 'settings') render(true); },
  restored(j) { let o; try { o = JSON.parse(j); } catch (e) {} if (!o || o.v !== 1 || !o.days) return false; const mine = S.days, open = S.set.open; hydrate(j); if (open) S.set.open = true; tellGate(); for (const k in mine) S.days[k] = Object.assign({}, mine[k], S.days[k]); save(); theme(); render(true); return true; },
  lock() { if (gated() && opened) { opened = false; digits = ''; wrong = false; view = 'home'; arg = null; render(); } },
  back() { if (locked() || view === 'home') return false; if (arg && arg.from === 'scores') { arg = null; go('scores'); } else go('home'); return true; },
  resume() { theme(); if (lastDay !== today()) { lastDay = today(); O = null; L = null; if (view !== 'settings') go('home'); } }
};
A.homeBack = A.home; A.home = (v, b) => { if (b && b.closest('.head, .foot') && arg && arg.from === 'scores') { arg = null; go('scores'); } else go('home'); };
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (document.hidden) window.FC.lock(); else window.FC.resume(); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme);
const GLOBE = 'M181.2,113L181.2,113L181.4,112.1L181.4,111.5L181.5,111.2L181.5,110.8L181.6,109.9L181.6,108.8L181.6,107.8L181.6,106.9L181.5,105.7L181.5,105.3L181.6,104.8L181.6,103.7L181.6,102.6L181.6,102.5L181.6,100.8L181.6,99.7L181.4,99L181.4,98.9L181.3,98.4L181.2,98.3L181.2,97.9L181.1,98.8L181,98.8L180.9,99.3L180.8,99.5L180.6,98.9L180.4,98L180.1,97.4L179.9,97.7L179.7,98L179.5,98.4L179.2,99L178.8,100.3L178.6,101L178.3,101.7L177.9,101.6L177.7,101.8L177.3,101.7L177,102L176.5,102.6L176.2,103.2L175.7,104.1L175.6,104.1L175.4,104.2L174.8,103.9L174.2,103.1L173.6,102.7L173.1,102L173,102L172.4,101.7L172,101.1L171.8,100.7L171.6,99.7L171.2,99.1L170.9,98.6L170.7,98.5L170.5,98.4L170.3,97.8L170.1,97.5L169.9,97.4L169.4,97L169.1,97L168.9,96.7L168.9,96.5L168.6,96.3L168.5,96L168.2,95.1L168.1,94.4L167.6,93.5L167.2,93.1L167.4,92.8L167.5,91.7L167.5,90.9L167.3,90.2L167.3,89.5L167.1,88.2L166.6,86.9L166.3,86.2L166.2,85.5L165.8,85L165.3,84.6L165.1,84L165,83.4L165.1,82.9L165.1,82.1L164.9,81.7L164.8,80.7L164.8,79.7L165,79.4L164.8,78.5L164.6,77.8L164.5,76.9L164.7,76.3L164.5,74.8L164.5,74.8L164.6,74.2L165,73.7L165,72.7L165.1,72.2L165.1,70.9L164.1,69.4L163.7,68.3L163.4,67.6L163.3,66.6L163.4,65.8L163.5,65.1L163,63.6L162.6,62.8L162.9,62.6L163.5,63L163.8,62.6L164.3,62.6L164.5,62.5L164.4,61.6L164.6,61.1L164.4,60.4L164.4,59.8L164.7,59.1L165,58.6L165.2,58.6L165.1,57.9L165.2,57.6L165.5,57.7L165.5,57.4L165.3,56.7L165.5,56.6L165.9,57.2L165.7,56.5L165.8,56.7L166.2,57.4L166.6,57.9L166.8,58.1L167.5,59.1L167.8,59.9L168.3,60.4L168.3,60.3L168.7,60.8L168.9,60.8L169.2,60.9L169.1,60.6L169.3,60.6L169.6,60.7L170.3,61.5L170.4,61.5L170.6,61.5L170.9,61.8L170.7,61.3L170.3,60.7L169.8,59.9L169.4,59.2L169,58.5L168.8,58.1L168.7,57.9L169,58.3L168.9,58.2L169,58.3L168.9,58.2L168.9,58.2L170.4,60.6L171.8,63L173.2,65.4L174.4,67.9L175.5,70.5L176.6,73.1L177.5,75.7L178.4,78.3L179.2,81L179.9,83.7L180.5,86.5L181,89.2L181.4,92L181.7,94.7L181.9,97.5L182,100.3L182,103.1L181.9,105.9L181.7,108.7L181.4,111.5ZM163.9,51.3L163.6,51L162.9,50.1L162.6,49.8L161.5,48.5L161.3,48.3L161.3,48.3L163.1,50.4ZM154.6,41.7L154.9,42L155.6,42.6L156.5,43.4L156.7,43.6L157,43.9L157,43.9L158.2,45.1L158.7,45.6L159.5,46.4L159.9,46.8L160.2,47.2L160.3,47.2L160.3,47.2L160.7,47.6L160.9,47.9L161.3,48.3L161.9,49.1L161.6,48.7L161.4,48.5L161.5,48.6L161.5,48.7L162,49.2L162.3,49.6L162.6,49.9L162.7,50.1L162.3,49.7L162.5,50L163,50.5L163.3,50.8L163.6,51.2L163.9,51.5L164.1,51.6L164.6,52.2L164.5,52.2L164.9,52.6L165,52.9L165.7,53.8L165.8,54L165.6,53.7L165,53L164.4,52.4L164.1,52L163.6,51.6L163.4,51.3L163.3,51.3L163.1,51L162.9,50.9L162.5,50.4L161.8,49.7L161.5,49.4L161.4,49.2L161.3,49.2L161.1,49L160.9,48.9L160.6,48.8L160.3,48.6L160,48.5L159.3,48L159.2,47.9L158.8,47.6L158.5,47.3L158.3,47.3L158.8,47.8L158.4,47.6L158.1,47.2L158.1,47.2L158,47.1L157.8,47.1L158.1,47.7L158.6,48.1L158.9,48.4L159.4,48.9L159.9,49.1L160.7,49.8L161.5,50.3L161.5,50.1L161.7,50.2L161.9,50.5L162.2,50.6L162.4,50.7L162.9,51L163,51.2L163.4,51.6L163,51.3L162.9,51.4L163.4,52.1L163.8,52.3L164.2,52.9L164.3,53.1L165,54.1L165.1,54.3L164.9,54L164.4,53.4L164.2,53.1L163.7,52.6L163.2,52.2L163.1,52.1L162.7,51.8L162.6,51.8L162.2,51.5L162.1,51.6L161.7,51.4L161,51L160.4,50.6L159.4,49.6L159.3,49.7L158.9,49.5L158.9,49.8L159.3,50.4L159.3,50.6L159.7,51.4L159.2,51.6L159.2,52.3L159.7,53L160.3,53.6L160.6,54.6L160.5,55.1L160.8,55.5L161.1,56.3L161.7,57.3L162.3,57.8L162.5,58.4L163,59.2L162.9,59.7L163.3,60.7L162.9,61.1L162.5,61.4L162.6,61.9L162.7,62.5L162.5,62.5L162,62.2L161.5,61.6L161,61.7L161,62.1L160.7,62.1L160.5,62.3L160,61.4L159.5,60.7L159.2,60.7L158.8,60.3L158.3,59.6L158.2,59.1L157.9,58.6L157.5,57.9L157.1,57.4L156.7,57.1L156.4,56.7L155.8,55.9L155.3,55.5L155.2,54.4L155.8,54.3L156.3,54L156.8,53.9L157.1,53.6L157.6,53.3L157.2,52.5L155.4,50.4L154.1,49.6L153.3,49.3L152.5,49.2L151.8,48.5L151.9,48L152.7,47.9L151.4,46.9L152.1,47.1L151.8,45.8L151,45L151,44.6L150.9,44.3L150.7,43.9L149.3,42.4L149,41.8L149.1,41.6L148.9,41.4L148.9,41.2L149.2,41.3L148.7,40.8L148.3,40.5L147.6,40.1L147,39.7L145.8,38.9L145.5,38.7L145.2,38.4L145.2,38.2L144.9,37.9L144.6,37.5L145.2,37.9L145.5,38.2L145.9,38.4L146.1,38.4L146.5,38.7L146.4,38.7L147.1,39.4L147.7,39.8L148.2,40.1L148.5,40L148.9,40.3L148.7,40L148.4,39.6L148.9,39.7L149.3,39.9L149,39.5L148.4,38.8L148,38.3L148.2,38.2L148.4,38.4L148.4,38.2L147.9,37.8L147.4,37.3L146.4,36.7L145.6,36.1L144.8,35.6L144.3,35.2L145.1,35.6L145,35.4L144.1,34.8L143.4,34.4L143.6,34.6L143.2,34.5L142.5,34.1L142.1,33.7L141.7,33.4L141.8,33.3L141.6,33.1L140.8,32.5L140.4,32.4L140.7,32.8L141.4,33.3L141.8,33.8L141.2,33.5L140.9,33.5L139.7,32.8L138.6,32.4L137.8,32L137,31.5L135.4,30.5L135.1,30.3L134.6,30.1L134.1,30.1L134.6,30.5L135.6,31L136.3,31.3L137.4,32L138.6,32.8L140.3,33.8L141.2,34.2L141.8,34.3L143.2,35.3L143.5,35.6L145.5,36.9L146.6,37.7L146.5,37.9L147.4,38.6L147.4,38.8L146.3,38.2L145,37.5L143.3,36.6L142.5,36.3L143.7,37.5L143.9,37.9L143.1,37.8L141.8,37.1L139,35.5L138.3,34.9L137.5,33.9L136.4,33L134.7,31.9L132.2,30.5L131.2,29.9L129.5,28.9L128.9,28.5L128.8,28.3L127.6,27.8L127.6,27.6L127.1,27.3L127.7,27.2L128.2,27.5L128.8,27.6L128.3,27.3L128.8,27.4L128.6,27.1L129.2,27.1L129.6,27.1L130.3,27.4L131.2,27.7L131.9,28.1L131.9,28.3L132.1,28.5L132.7,28.6L133.3,28.8L134.5,29.3L134.6,29.2L134.7,29.2L134.1,29L133.7,28.9L133.1,28.6L133.3,28.5L132.8,28.3L132.1,28.1L130.4,27.4L130.3,27.3L130.4,27.3L129.5,27L129,26.9L128.2,26.6L127.7,26.5L127.3,26.2L127.8,26.4L128.3,26.6L128.9,26.8L129.1,26.8L128.4,26.5L127.6,26.3L126.5,25.9L124.5,25.3L124.3,25.2L125.3,25.5L125,25.4L124.4,25.2L123.7,25L122.8,24.8L122.8,24.8L122.8,24.8L125.5,25.5L128.1,26.4L130.8,27.4L133.4,28.4L135.9,29.5L138.4,30.8L140.9,32.1L143.3,33.5L145.7,35L148,36.5L150.2,38.2L152.4,39.9L154.6,41.7ZM121.8,24.5L121.8,24.5L121.3,24.4L121,24.3L121,24.3ZM117.8,23.6L116.7,23.4L115.8,23.2L115.4,23.1L114.7,23L114.9,23L114.9,23L117.7,23.5ZM114,22.9L113.9,22.9L113.7,22.9L113.7,22.9L113.7,22.9ZM111.4,22.6L111.3,22.5L110.6,22.5L110.5,22.4L110.5,22.4ZM108.9,22.3L109,22.3L108.3,22.3L107.9,22.2L107,22.2L106.1,22.1L105.9,22.1L105,22.1L104.8,22.1L104,22.1L103.4,22L103.3,22.1L102.9,22.1L102.2,22.1L101.7,22.1L102.1,22.1L101.4,22.1L101.3,22L101,22L100.1,22.1L99.2,22.1L98.9,22.1L98.9,22.1L99.2,22L99.4,22L99.4,22L102.2,22L105,22.1L107.8,22.2ZM88,23.2L88.4,23.2L88.3,23.2L84.9,23.9L84,24.1L82.5,24.5L81.5,24.8L80.8,25L80.1,25.2L79.4,25.4L78.7,25.6L78.6,25.7L78.2,25.8L77.5,26.1L77.2,26.3L75.7,26.8L75.9,26.8L76.8,26.5L77.2,26.4L76.3,26.9L76,27.1L75,27.6L74.3,28L73,28.6L71.5,29.4L70.7,29.7L70.3,29.9L71.3,29.5L70.9,29.9L69.5,30.7L69.1,30.8L69,30.6L67.8,31.1L67.6,31.2L67.7,31L68.2,30.7L68.7,30.3L69.3,30.1L69.6,29.9L69.6,29.8L70.1,29.5L70.5,29.4L70.4,29.3L69.8,29.6L69.3,29.7L69.3,29.7L69,29.7L69.3,29.5L68.5,29.9L67.4,30.4L67,30.6L66.5,30.9L66.2,31L66.8,30.5L66.5,30.5L66.6,30.4L66.2,30.5L65.9,30.6L65.5,30.8L66.7,30.2L66.7,30.2L66.7,30.2L69.2,29L70,28.7L70.2,28.6L70.4,28.5L70.4,28.5L72.9,27.5L75.6,26.5L78.2,25.6L80.9,24.8L83.6,24.1L86.3,23.6ZM76.7,32.4L76.8,32.8L76.5,33.3L76.7,33.5L77.4,33.3L78,33.2L78.3,33.5L79.1,33.3L79.9,33.3L79.6,33.7L80.1,33.6L80.6,33.3L80.7,33.5L80.3,34.2L81.4,33.9L80.7,34.4L81.2,34.4L81.6,34.3L82,34.4L82.1,34.8L82.6,35.3L83,35.6L83.4,35.6L83.5,36.1L82.5,36.3L83.1,36.7L84.3,36.8L84.8,36.7L84.8,37.3L85.7,37L85.5,36.6L86.1,36.3L86.6,36.4L87,36.4L87.2,36.6L87.3,37.1L87.9,37.1L88.4,37.6L89.3,37.5L90,37.6L90.2,37.1L90.7,37L91.3,37.4L90.9,38.2L91.6,37.5L91.9,37.6L92.6,36.8L92.4,36.3L92,35.9L92.6,35.1L93.4,34.6L93.9,34.7L94.1,35.1L94.3,36L93.7,36.4L94.5,36.6L94.1,37.4L95,36.8L95.4,37.4L95.1,38L95.4,38.6L96.1,38L96.7,37.3L97,36.4L97.6,36.5L98.3,36.7L98.9,37.1L98.8,37.5L98.4,37.9L98.7,38.4L98.5,38.8L97.4,39.4L96.6,39.5L96.1,39.2L95.8,39.6L95,40.3L94.7,40.7L93.9,41.3L93,41.3L92.4,41.6L92.1,42.2L91.4,42.3L90.3,43L89.2,44L88.6,44.7L88.1,45.9L89,46.1L89,47.1L89.1,47.9L90.2,47.7L91.4,48.3L92,48.7L92.5,49.3L93.3,49.6L94.1,50.1L95.4,50.2L96.2,50.3L96,51.2L96.1,52.3L96.5,53.6L97.7,54.7L98.4,54.3L98.9,53.2L98.6,51.5L98.1,50.9L99.4,50.4L100.4,49.7L100.8,49L100.8,48.3L100.3,47.4L99.5,46.6L100.4,45.6L100.1,44.7L100,43.2L100.4,43L101.5,43.2L102.2,43.3L102.8,43.1L103.4,43.4L104.2,43.9L104.4,44.3L105.6,44.3L105.7,45.2L106.1,46.4L106.8,46.6L107.4,47.1L108.3,46.5L108.8,45.4L109.2,44.9L109.9,45.8L111.1,47L112.3,48.2L112.1,48.9L113.3,49.4L114.1,49.9L115.5,50.1L116.1,50.4L116.7,51.3L117.3,51.4L117.8,51.8L118.2,53L117.8,53.4L117.3,53.9L116,54.4L115.2,55.4L113.8,55.7L111.9,55.5L110.6,55.6L109.7,55.7L109,56.6L107.9,57.1L106.7,58.7L105.7,59.8L106.5,59.6L107.9,58L109.7,57L111,56.8L111.9,57.3L111.2,58.1L111.7,59.4L112.1,60.3L113.4,60.8L115,60.5L115.6,59.1L115.9,60L116.6,60.4L115.6,61.3L113.6,62.1L112.7,62.6L111.7,63.6L110.9,63.5L110.8,62.5L112.3,61.4L110.8,61.5L109.7,61.7L109.9,62.1L108.9,62.7L108,63.2L106.9,63.5L106.4,64.3L106.3,64.6L106.3,65.2L106.7,65.9L107.1,65.9L107,65.4L107.3,65.7L107.2,66.1L106.6,66.3L106.1,66.3L105.3,66.5L104.8,66.6L104.2,66.6L103.4,67L104.9,66.8L105.2,67L103.8,67.4L103.1,67.4L103.1,67.2L102.8,67.6L103.1,67.6L102.9,68.6L102.1,69.5L102,69.2L101.8,69.1L101.4,68.8L101.7,69.5L101.9,69.7L101.9,70.2L101.6,70.7L101,71.7L100.9,71.7L101.2,70.8L100.7,70.3L100.5,69.3L100.3,69.8L100.5,70.6L99.8,70.4L100.6,70.8L100.6,72.1L100.9,72.2L101,72.6L101.2,73.9L100.4,74.9L99.2,75.3L98.5,76L97.9,76.1L97.3,76.6L97.1,77L95.8,77.9L95.1,78.5L94.5,79.3L94.2,80.2L94.4,81.1L94.7,82.3L95.2,83.3L95.2,83.9L95.7,85.5L95.6,86.4L95.6,86.9L95.2,87.7L94.8,87.9L94.2,87.7L94,87.1L93.6,86.8L93,85.6L92.5,84.5L92.3,84L92.6,83.1L92.4,82.3L91.5,81.2L91.1,80.9L89.8,81.5L89.6,81.4L89.1,80.8L88.4,80.4L87,80.5L86,80.3L85.1,80.3L84.6,80.5L84.7,80.9L84.6,81.4L84.9,81.7L84.6,81.9L84.2,81.6L83.7,81.9L82.9,81.8L82.1,81L81.1,81.1L80.3,80.7L79.6,80.7L78.5,80.9L77.3,81.8L76.1,82.3L75.3,82.9L75,83.5L74.8,84.4L74.7,85.1L74.9,85.5L74.2,86.7L73.9,87.6L73.5,89.5L73.3,90.1L73.4,90.9L73.6,91.6L73.7,92.7L74.4,93.8L74.6,94.6L75,95.4L76.3,95.9L76.7,96.5L77.9,96.2L78.8,96.1L79.8,96L80.6,95.8L81.5,95.3L81.9,94.5L82.1,93.3L82.3,93L83.2,92.7L84.6,92.4L85.7,92.5L86.5,92.5L86.7,92.8L86.7,93.4L85.9,94.2L85.5,95L85.8,95.3L85.5,95.9L85.1,97L84.8,96.6L84.5,96.6L84.5,96.8L84.8,96.8L84.7,97.2L84.5,97.8L84.6,98L84.4,98.5L84.5,98.6L84.3,99.3L84,99.7L83.8,99.7L83.5,100.2L83.9,100.5L84,100.3L84.4,100.5L84.5,100.5L84.8,100.3L85.2,100.3L85.3,100.4L85.5,100.4L86.1,100.5L86.7,100.5L87.2,100.4L87.3,100.2L87.7,100.3L88,100.4L88.4,100.4L88.7,100.3L89.3,100.5L89.5,100.6L89.9,100.8L90.2,101.2L90.7,101.4L91,101.8L90.9,101.9L90.8,102.2L91,102.8L90.6,103.2L90.5,103.8L90.4,104.4L90.5,104.8L90.5,105.4L90.3,105.5L90.1,106.1L90.2,106.5L89.9,106.8L90,107.2L90.2,107.4L90.5,108.2L91,108.8L91.6,109.4L92.1,109.9L92.1,110.2L92.6,110.3L92.8,110.2L93.1,110.5L93.8,110.5L94.4,110.1L95.2,109.9L95.7,109.4L96.5,109.5L96.4,109.7L97.2,109.7L97.8,110L98.2,110.4L98.8,110.8L99.5,110.9L100.5,109.9L101.1,109.7L101.1,109.3L101.3,108.1L102.1,107.5L103,107.4L103.1,107.1L104.2,107.3L105.2,106.5L105.8,106.2L106.4,105.5L106.9,105.6L107.3,106L107,106.5L107,106.8L106.2,107L106.6,107.6L106.6,108.3L106,109.1L106.6,110.2L107.1,110.1L107.4,109.1L107,108.6L106.9,107.6L108.6,107L108.4,106.3L108.9,105.9L109.4,106.8L110.4,106.8L111.3,107.6L111.3,108.1L112.5,108L114,107.8L114.8,108.4L115.8,108.5L116.6,108.1L116.6,107.7L118.2,107.6L119.8,107.4L118.7,107.9L119.2,108.6L120.3,108.6L121.3,109.2L121.6,110.3L122.3,110.2L122.8,110.5L123.7,111L124.6,111.8L124.6,112.5L125.1,112.5L125.9,113.1L126.4,113.6L128,113.7L128.1,113.4L129.2,113.2L130.6,113.5L131,113.6L132,113.8L133.4,114.8L133.6,115.4L134,115.2L134.4,116L135.1,118.3L135.8,118.4L135.9,119.3L134.9,120.6L135.3,120.9L137.5,120.9L137.6,122.2L138.5,121.2L140.1,121.5L142.1,122L142.7,122.7L142.5,123.5L143.9,122.8L146.1,123.2L147.9,122.8L149.5,123.6L150.8,124.8L151.7,125L152.6,124.9L152.9,125.2L153.2,126.8L153.3,127.5L152.7,129.8L152,130.7L150.3,132.8L149.4,134.4L148.4,135.6L148.2,135.7L147.7,136.7L147.4,139L146.7,140.9L146.5,141.7L146,142.2L145.5,143.9L144,145.6L143.6,146.8L142.6,147.4L142.1,148.1L140.9,148.3L139.1,149L138.2,149.6L136.9,150.1L135.3,151.2L134.1,152.4L133.8,153.2L133.8,153.8L133.3,154.9L132.9,155.4L132,156.1L130.2,158L129,158.8L128.2,159.4L127.4,160.3L126.5,161L125.9,161.6L124.5,162.2L123.8,162.1L123.1,162.3L122.2,161.9L121.5,162L120.9,161.6L120.7,162.1L121.9,162.7L121.6,163.4L122.2,163.7L122,164.1L120.6,165.3L119,165.9L116.8,166.2L115.7,166.2L115.8,166.7L115.4,167.3L115.5,167.7L114.8,168L113.7,168.2L112.8,167.9L112.3,168.1L112.3,168.9L113,169.1L113.6,168.8L113.8,169.2L112.8,169.5L111.9,170L111.6,170.7L111.3,171.1L110.3,171.2L109.5,171.5L109.1,172.1L110,172.5L110.8,172.6L110.4,173.2L109.2,173.6L108.4,174.3L107.6,174.6L107.2,174.9L107.3,175.4L107.8,175.7L107.5,175.7L106.7,175.7L106.3,175.9L105.5,176.1L105.3,176.6L104.9,176.6L104,176.4L103.1,176.1L102,175.8L101.8,175.4L102,175.1L101.6,174.7L101.4,173.7L101.8,173.1L102.8,172.6L101.4,172.4L102.3,171.8L102.6,170.6L103.8,170.9L104.4,169.4L103.7,169.2L103.3,170.1L102.7,170L103,168.9L103.4,167.5L103.9,166.9L103.6,166.1L103.6,165.2L104,165.1L104.8,163.7L105.6,162.3L106.2,160.9L106,159.4L106.4,158.6L106.3,157.4L107.1,156.1L107.4,154.1L107.9,151.9L108.4,149.4L108.3,147.5L108.1,145.9L106.8,145.3L106.7,144.8L104.1,143.6L101.7,142.3L100.6,141.6L100.1,140.6L100.3,140.2L99.1,138.6L97.8,136.3L96.4,133.7L95.9,133.1L95.4,132.1L94.3,131.3L93.3,130.7L93.8,130.2L93.1,128.9L93.5,128L94.6,127.2L95.4,126.2L95,125.6L94.5,126.2L93.7,125.6L94,125.2L93.7,124L94.2,123.8L94.5,123L95,122.1L94.9,121.6L95.7,121.3L96.6,120.8L96.4,120.4L97,120.3L96.9,119.6L97.2,119.1L97.9,119L98.5,118.2L99,117.5L98.5,117.1L98.8,116.3L98.5,115.1L98.8,114.7L98.6,113.5L98,112.8L97.5,112.4L97.3,111.6L97.6,111.3L97.3,111.2L97,110.7L96.3,110.3L95.7,110.4L95.4,110.9L94.9,111.2L94.6,111.2L94.4,111.5L95.1,112.3L94.7,112.5L94.5,112.7L93.9,112.7L93.6,111.9L93.5,112.1L93,112L92.7,111.5L92.2,111.3L91.8,111.2L91.2,111.2L91.2,111.5L91,111.2L90.3,110.9L90,110.6L90.2,110.4L90.1,110.1L89.8,109.7L89.2,109.4L88.8,109.2L88.7,108.8L88.4,108.5L88.4,109L88.2,109.3L87.9,108.9L87.4,108.7L87.2,108.4L87.3,108L87.5,107.6L87.1,107.4L87.4,107.1L87,106.6L86.4,106L86.1,105.6L85.5,105.1L84.9,104.4L85.1,104.2L85.3,104.4L85.4,104.3L85.2,103.9L84.8,103.8L84.6,104.1L83.8,104L83.4,103.8L82.8,103.5L82.1,103.4L81.8,103.1L81.1,102.8L80.3,102.7L79.7,102.4L79.1,101.7L77.7,100.1L77.1,99.6L76.1,99.2L75.4,99.2L74.3,99.6L73.7,99.7L72.9,99.2L72,98.9L70.9,98.1L70,97.8L68.7,97L67.8,96.2L67.5,95.8L66.9,95.6L65.8,95L65.4,94.3L64.3,93.4L63.8,92.4L63.7,91.7L64.1,91.6L64,91.2L64.4,90.9L64.5,90.4L64.2,89.8L64.2,89.2L64,88.4L63.3,86.9L62.5,85.7L62.1,84.8L61.4,84.1L61.3,83.7L61.6,82.9L61.2,82.5L60.8,81.7L60.8,80.8L60.3,80.6L59.9,79.7L59.6,79L59.7,78.6L59.5,77.5L59.5,76.4L59.7,75.9L59.2,75.3L58.9,75.3L58.5,74.8L58.2,75.3L58.1,76L57.8,77L58,77.6L58.4,78.6L58.4,79L58.6,79.1L58.5,79.6L58.7,79.6L58.7,80.5L58.9,80.9L58.9,81.4L59.4,82.2L59.4,83.5L59.5,84.1L59.6,84.8L59.5,85.5L60,85.7L60.3,86.4L60.5,87L60.4,87.3L59.9,87.7L59.7,87.7L59.6,86.8L59.1,85.9L58.5,85.1L58.1,84.6L58.4,83.7L58.4,82.9L58.1,82.4L57.6,81.7L57.4,81.8L57.2,81.4L56.8,81L56.4,80.1L56.5,80L56.9,80.2L57.4,79.7L57.6,79.2L57.2,78.1L56.8,77.6L56.7,76.7L56.7,75.8L56.7,74.6L56.8,73.4L56.9,72.7L56.6,71.8L56.3,71.6L56.3,71.2L55.9,71L55.8,70.6L55.1,70.3L54.9,70L55.2,69.3L55,67.9L55.2,66L55.4,65.7L55.3,65.2L55.2,64L55.7,63L55.7,62.3L56.4,61.4L57,60.3L57.3,59.4L58.3,58.4L59,57.4L59.8,56.4L60.7,54.9L61.1,53.9L61.3,53.3L61.6,53.2L62.2,53.8L61.8,54.9L62.1,54.7L62.7,53.7L63.1,52.8L63,52.8L62.6,51.4L62.6,50.8L61.9,50.1L62.4,49.1L63,48.5L62.8,47.8L63.4,47L63.5,46.1L64,45.6L64.1,45.2L64,44.7L64.7,43.9L65,42.9L65.8,42L65.5,41.8L64.9,41.5L64.8,41.1L65.3,39.9L65.2,39.5L65.1,39L64.7,38.8L64.7,38.1L65,37.6L64.5,37.6L63.7,38.1L63.5,38.1L63.1,38L62.5,38.1L62.1,38.1L62.7,37.6L64,37L64.5,36.9L64.8,36.7L63.9,36.9L63,37.3L62,37.5L61.5,38L60.5,38.4L59.9,38.5L59.4,38.6L58.9,38.9L58.1,39L57.6,39.3L57,39.4L57,39.2L56.6,39.2L56.2,39.3L55.8,39.3L55.4,39.2L55.6,39L56.2,38.9L56.5,38.9L57.2,38.7L57.4,38.8L57.9,38.6L58.7,38.4L59,38.3L59.4,38.2L60.4,37.6L61.1,37.3L60.6,37.3L60.8,37.1L60.3,37.3L60.9,36.8L60.4,37L61,36.6L60.5,36.7L60.5,36.6L61.2,36.1L61.6,35.9L62,35.5L61.8,35.4L62.3,35L62.6,34.7L63.3,34.3L63.8,33.9L64.5,33.6L65.2,33.4L65.9,33.1L66,33.2L65.8,33.4L66.4,33.3L66.3,33.4L66.7,33.4L67.3,33L67.5,32.9L68,32.7L68,32.6L67.7,32.6L67.4,32.7L67.6,32.4L67.5,32.3L67.8,31.9L68.3,31.6L69.1,31.1L69.6,31.1L70.2,31.2L70.2,31.3L69.6,31.5L69.7,31.8L70.4,31.4L70.9,31L71.5,30.6L72.1,30.3L72.5,29.9L73.2,29.8L73.2,30L73.8,29.9L74.5,29.7L75.1,29.6L75.3,29.7L76,29.7L75.9,29.8L76.7,29.8L76.5,30L76,30.3L76.3,30.3L76.4,30.5L76.1,30.6L76,30.9L76.3,31L76.2,31.4L76.3,31.7L76.3,31.8L76.7,31.9L76.6,32.2ZM96.2,42.9L96.8,42.5L97.6,42.6L97.6,42.8L96.8,43.2L96.3,43.2ZM100,34.3L99.7,33.9L99.7,33.6L99.9,33.6L100.8,33.7L101.5,34.1L101.5,34.3L101,34.3L100.6,34.2L100.1,34.3ZM98.5,43.4L98.8,43.1L99.1,43.1L99.2,43.3L98.9,43.8L98.6,43.7L98.5,43.4ZM95.4,32.5L95,32.7L94.6,32.6L94.3,32.4L94.7,32.1L95.3,32L95.4,32.2ZM96.4,30.8L96.3,30.8L95.8,30.7L95.8,30.5L96.4,30.6L96.5,30.7ZM96.2,30L96.4,30.2L96.1,30.4L95.6,30.5L95.5,30.3L95.6,30.1L95.8,29.8L96.1,29.9ZM97.1,33L96.6,32.9L95.7,32.6L95.8,32.2L96,31.9L95.9,31.6L95.3,31.4L95.1,31.2L95.4,30.9L96,31L96.2,31.3L96.8,31.3L96.9,31.5L96.7,31.8L97,32L97.1,32.1L97.6,32.2L98,32.3L98.6,32.2L99.3,32.1L99.9,32.2L100.2,32.5L100.2,32.8L100,32.9L99.4,33.1L99,33L97.9,33ZM92.3,29.8L92.5,29.9L92.2,30.1L91.5,30.2L91.4,29.9L91.9,29.8ZM92.9,29.4L93,29.6L92.6,29.7L92.2,29.6L92.3,29.5L92.8,29.4ZM118.6,53.9L118.4,54.6L118.1,55.7L118.6,55.2L119.2,55.4L119,55.8L119.9,56.1L120.2,55.8L121.2,56L121.2,56.9L121.7,56.6L122,57.2L122.5,57.9L122.5,59L122.1,59.1L121.5,58.9L121.4,57.9L121.1,57.8L120.3,58.9L119.8,58.9L120.3,58.3L119.3,58.1L118.4,58.3L116.6,58.4L116.4,58L116.9,57.6L116.4,57.3L117,56.6L117.4,54.7L117.7,54L118.3,53.6L118.7,53.6ZM96.8,40.5L97.4,40.8L98,41.1L98,41.6L98.5,41.5L98.8,41.8L98.3,42.1L97.3,41.9L97.1,41.4L96.4,41.9L95.4,42.3L95.3,41.8L94.5,41.8L95.1,41.4L95.4,40.7L95.8,39.9L96.2,40L96.2,40.4L96.5,40.3ZM100.4,34.6L100.8,34.3L101.7,34.7L102.3,35.1L102.4,35.4L103.2,35.2L103.7,35.7L104.9,36L105.4,36.3L106,37.1L105.1,37.5L106.4,38L107.3,38.1L108.3,38.9L109.2,38.9L109.2,39.5L108.5,40.6L107.7,40.2L106.6,39.4L105.9,39.5L105.9,40L106.6,40.5L107.5,40.9L107.8,41.1L108.4,42L108.4,42.7L107.5,42.5L105.8,41.8L106.8,42.6L107.6,43.1L107.8,43.4L106,43.1L104.5,42.6L103.7,42.2L103.9,41.9L103,41.4L102.1,41L102.1,41.3L100.4,41.4L99.9,41.1L100.3,40.4L101.4,40.4L102.6,40.3L102.4,40L102.6,39.6L103.3,38.7L103.1,38.3L102.9,38L102.1,37.6L101.1,37.4L101.4,37.2L100.9,36.6L100.5,36.6L100.1,36.3L99.8,36.5L99,36.6L97.3,36.4L96.4,36.1L95.7,35.9L95.4,35.6L96,35.3L95.4,35.3L95.6,34.5L96.2,33.9L96.7,33.6L97.8,33.5L97.4,33.9L97.5,34.4L98.1,33.8L99.1,33.6L99.7,34.3L99.5,34.8ZM94.7,33L95.4,33.1L96.1,33.3L95.1,33.9L94.6,34L93.9,34.5L93.4,34.5L93.6,33.8L93.8,33.4L94.2,33.2ZM87.8,30.3L88.9,30L90,29.8L90.3,29.9L90.7,29.8L90,30.3L89.5,30.4L89.2,30.4L88.4,30.5L87.9,30.5ZM62.3,45.9L62.8,46L61.6,47.1L61.2,48L61.1,47.9L61.2,47.4L61.5,46.9L61.5,46.5L61.9,46L62.2,45.7ZM94.5,29.4L94.8,29.5L95.2,29.8L95.1,30.1L95,30.4L94.6,30.3L94.4,30L93.9,29.9L94.3,29.8L94.2,29.6ZM62.3,53.2L61.9,53.3L61.3,52.5L61.4,52L61.2,51.5L61.3,51.2L60.9,50.8L61.2,50.2L61.4,50L61.8,50.4L62,50.6L62.4,50.9L62.3,51.3L62.2,51.9L62.5,52.5ZM86.4,31.4L86.6,31.6L87.3,31.8L87.3,32.1L87.2,32.4L86.6,32.5L85.2,32.8L84.2,33.1L83.8,33.4L82.5,33.5L82.8,33.2L82.7,32.6L83.2,32.4L84.2,32L85,31.7L85.4,31.2ZM91.4,31.3L91.8,31.3L92,31.3L91.8,31.7L91.2,31.9L90.1,31.9L89,32L88.5,31.9L88.8,31.7L89.7,31.5L88.4,31.4L88.2,31.2L89.4,30.7L89.9,30.6L90.3,30.9L90.3,31.4L90.8,31.5L91.1,30.8L91.6,30.7L91.8,30.8L91.5,31.1ZM89.8,33.2L89.9,33.6L89.5,34.3L89.2,34.8L89.5,35.3L90,35.7L89.7,36.1L89,36L89,36.4L88.6,36.6L87.9,36.4L87.4,36.1L86.8,36.1L85.8,36.2L84.6,36.1L83.9,36L84,35.6L83.7,35.3L83.3,35.3L83.5,34.6L83.9,34.6L84.6,34.6L85,34.8L85.7,34.7L85.2,34.4L84.3,34.3L83.9,34.2L84,33.9L85.1,33.8L84.6,33.7L84.3,33.4L85.2,32.9L85.8,32.7L87.2,32.5L87.3,32.7L86.8,33L87.7,32.9L87.8,33.4L88.6,33.1L88.6,33.4L88.2,34.1L88.7,33.8L89.2,33.1L89.6,33ZM91.8,33.8L91.8,33.3L92.5,33L92.8,33.2L93.5,33.2L93.4,33.4L92.8,33.7L93.2,34L92.7,34.7L91.8,34.9L91.5,34.8L91.4,34.5L90.9,33.8L91.1,33.6ZM90.2,32.8L90.6,32.9L90.8,33.1L90,33.5L90,32.9ZM94.7,31.2L94.7,31.5L94.4,31.8L93.9,32.3L93.3,32.3L93,32.1L93.3,31.8L92.8,31.7L93.3,31.2L93.6,31.3L94.2,31.1L94.6,31.2ZM97.3,28.9L97.6,28.8L97.9,28.7L97.9,28.6L98.4,28.6L98.4,28.9L98.7,29.1L99,29.2L99,29.6L99.2,29.8L98.8,30L98.1,30.4L97.5,30.4L97,30.3L96.9,30L97.1,29.8L97.4,29.7L97,29.6L96.9,29.4L96.9,29.2ZM98.8,28.3L99.1,28.2L99.4,28.2L99.8,28.1L100.1,28L100.3,28L100.5,28.2L100.7,27.9L101,27.8L101.3,27.8L101.8,27.7L101.9,27.8L102.4,27.7L102.7,27.7L103.1,27.8L103.5,27.8L103.9,27.8L104.3,28L104.4,28.1L104.1,28.3L103.7,28.5L103.5,28.6L104,28.6L103.6,28.9L103.3,29.1L102.9,29.6L102.4,29.7L102.3,29.8L101.5,29.9L101.9,30L101.7,30.1L101.9,30.4L101.6,30.6L101.2,30.8L101,31L100.5,31.2L100.5,31.4L101.1,31.3L101.1,31.5L100.1,31.9L99.3,31.7L98.3,31.7L97.9,31.6L97.3,31.6L97.4,31.2L98.1,31.1L98.2,30.7L98.3,30.6L99,30.9L98.8,30.5L98.4,30.4L98.7,30.2L99.2,30L99.4,29.8L99.2,29.6L99.2,29.3L99.8,29.3L100,29.4L100.4,29.2L99.9,29.1L99.1,29.1L98.8,28.9L98.8,28.7L98.7,28.5ZM101.9,38.6L101.5,38.8L100.9,38.9L100.8,38.5L101.1,38L101.5,37.9L101.9,38.1L101.9,38.5ZM91.8,36.4L91.9,36.7L91.5,37L91,36.7L90.6,36.7L90.2,36.3L90.8,36.1L91.3,35.8L91.6,36.1L91.8,36.2ZM111.4,56L111.7,55.9L112.9,56.2L113.9,56.6L114,56.8L113.5,56.8L112.3,56.5ZM112.4,59.3L112.8,59.9L113.5,60L114.4,59.9L114,60.4L113.7,60.5L112.4,60.1L112.1,59.7ZM27.9,78.7L27.9,78.9L27.9,79.1L27.8,79.6L27.8,79.7L27.6,79.9L27.4,80L27.3,80.1L27.3,79.8L27.5,79.5L27.6,79L27.7,78.8L27.8,78.7L27.8,78.4L27.9,78.3L27.9,78.4ZM28.1,77.6L28,77.8L27.9,77.7L28,77.4L28,77.3L28.1,77.2L28.1,77.1L28.1,77.4ZM28.2,76.9L28.1,77L28,76.8L28.1,76.6ZM28.2,75.7L28.2,75.9L28.1,76.4L28,76.4L28,76.4L28,76.2L28.1,75.9L28.1,75.8ZM28.3,74.7L28.2,75L28.1,75.1L28.2,74.7L28.2,74.6L28.3,74.6ZM62.5,34.6L62.4,34.8L61.9,35L61.7,35L61.9,34.8L62.3,34.5ZM60.5,38.7L60.5,38.9L60.2,39.2L59.5,39.4L58.9,39.6L59.1,39.3L59.7,38.9L60.2,38.7ZM66.9,31.6L66.6,31.8L66.7,31.9L66.3,32.1L66.1,32.4L66,32.4L65.8,32.4L66.1,32.2L66.3,32L66.3,31.9L66.4,31.8ZM107.4,175.9L107.6,176.1L108,176.5L108.9,176.8L110,176.9L109.5,177.1L108.8,177.2L108.4,177L108.1,177.2L107.4,177.4L107,177.4L106.6,177.4L106,177.2L105.2,177.2L104.2,176.9L103.4,176.7L102.3,176.1L103,176.2L104.1,176.5L105.2,176.7L105.6,176.5L106,176.1L106.8,175.9ZM106.4,97.7L105.5,97.5L104.9,97.6L104.1,97.5L103.4,97.8L102.7,97.3L102.8,96.9L104.1,97.1L105.1,97.2L105.5,96.9L104.9,96.3L104.9,95.7L104.1,95.5L104.4,95.1L105.2,95.2L106.3,95.4L106.5,95.2L107.5,95.1L108.3,95.5L108.6,95.4L108.9,95.9L109.6,95.9L109.6,96.3L110.2,96.3L110.8,96.8L110.4,97.4L109.7,97.1L109.1,97.2L108.7,97.1L108.4,97.4L107.9,97.5L107.7,97.2L107.3,97.4L106.8,98.3L106.4,98.1ZM104.4,22.5L103.9,22.5L103.6,22.4L103.2,22.3L103.4,22.2L104,22.2L104.6,22.3L105,22.3L105,22.4L105.2,22.4ZM102.6,22.2L101.9,22.2L102,22.1L103.6,22.1L103,22.2L102.8,22.2ZM91.3,22.9L90.6,23L89.2,23.2L88.7,23.2L89.8,23L90.1,22.9L91.2,22.8L91.6,22.8ZM88.1,23.4L87.3,23.6L87.2,23.6L87.7,23.5L88.5,23.3L88.8,23.3ZM88.9,23.1L88.9,23.1L88.6,23.2L87.8,23.3L87.6,23.3L88.1,23.2L88.8,23.1ZM113.3,24.1L112.9,24L112.7,23.9L113,23.9L112.6,23.9L112.3,23.8L112.4,23.8L112.6,23.8L112.9,23.8L113.1,23.9L113.3,23.9L113.7,24L113.6,24L113.1,24ZM119.5,24.2L118,23.9L117.6,23.9L116.6,23.6L115.2,23.4L114.2,23.2L113.4,23.1L112.8,23L113,23L113.4,23L114.8,23.2L116,23.4L117.7,23.8L119.1,24L120.4,24.3L121.2,24.4L121.5,24.4L121.7,24.5L122.6,24.8L122.2,24.7L122.4,24.8L121.9,24.7L121.4,24.6L120.8,24.5L119.4,24.2ZM77.5,27L77.5,27L77.4,27.1L76.9,27.4L76.8,27.4L76.6,27.4L76.6,27.3L76.7,27.1L77.1,27ZM97,85.6L97.6,85.5L98.5,85.6L98.5,85.9L97.1,86.1ZM98.5,85.3L99.5,85.9L99.3,86.9L99,86.7L99.1,86L98.5,85.4ZM98,87.8L98.4,87.8L98.8,89L98.8,89.8L98.4,89.9L98.1,89.1L97.7,88.7ZM113.8,175.2L115,174.8L115.6,174.9L116.2,174.6L116.8,174.8L116.4,175L115.2,175.3L114.9,175.1L114.1,175.4ZM116.3,26L115.9,25.9L115.8,25.8L116.3,25.8L117.2,25.7L117.8,26L118.8,26.2L119.1,26.3L120.2,26.6L120.3,26.7L119.5,26.7L119,26.5L118.6,26.5L117.4,26.4L116.3,26.3L115.9,26L116.4,26.1ZM115.5,25.1L116.3,25.3L116.6,25.5L116.4,25.7L116.1,25.6L116.1,25.7L115.4,25.7L115,25.4L115.3,25.4L114.9,25.3L115.1,25.2ZM118.6,25.7L119.2,26L119,26.1L118.6,25.9L118.2,25.9L117.9,25.7L118.4,25.8ZM106.9,27.7L106.9,27.3L107.5,27.3L107.3,27.1L107.7,27L108.7,26.8L110.2,26.9L110.4,27.1L110,27.3L109.4,27.5L109.7,27.6L110,27.4L110.8,27.4L110.7,27.2L111.2,27.3L111.7,27.6L111.6,27.3L111.7,27L112.2,26.9L112.8,27.1L113.2,27.5L113.4,27.7L113.2,27.9L113.5,27.8L114.2,28.2L114.8,28.5L116.1,29L117,29.3L116.8,29.4L116.8,29.7L117.8,29.8L118.8,30.3L118.7,30.4L119.9,30.8L119.5,31L120.2,31.1L120.5,31.4L120.3,31.6L120,31.7L121,32L121.5,32.3L120.5,32.2L120.7,32.4L121.3,32.4L122.3,32.7L123.2,33.2L122.9,33.5L122.3,33.3L121.4,33L122.1,33.5L122.3,33.9L123.2,33.7L123.6,33.6L123.7,34.5L123.6,35.3L122.8,35.8L122.4,35.9L122.4,36.3L122.7,37.2L122.3,38L122.1,38.1L121.6,38.4L121.1,38.7L121.2,39.3L121.7,39.9L121.9,40.5L121.6,41.4L122.3,42.1L122.6,42.8L122.9,43.8L122.1,44L120.7,43.4L119.5,43.5L118.6,43.1L117.7,42.2L116.1,41.2L115.5,40.7L115,39.9L113.8,39.2L113.6,38.5L113.1,38.3L113.1,37.3L113.6,36.9L113.5,36.5L113.2,35.9L112.9,36.2L112.7,36.4L112.4,36.5L111.7,36.3L111.3,35.8L111.3,35.4L111.7,35.3L112.7,35.4L111.6,35L111.1,34.8L110.7,35L110.3,34.8L110.3,34.1L109.9,33.8L109.3,33.4L108.4,32.7L107.8,32.4L107.7,32.1L106.6,31.8L105.8,31.8L105,31.9L104.2,32L103.8,31.8L103.1,31.3L103.9,31.1L104.5,31.1L103.2,30.9L102.5,30.7L102.5,30.4L103.5,30.1L104.4,29.8L104.4,29.6L103.7,29.4L103.8,29.2L104.4,28.7L104.7,28.7L104.4,28.4L104.8,28.2L105.3,28.1L105.9,28.1L106.2,28.2L106.4,27.9L107,28L107.3,28L107.9,28.1L107.1,27.9ZM160.5,51.3L160.2,50.8L161,51.6L161.7,52.5L161.5,52.4L160.8,51.8ZM113.5,96.9L114.2,97L114.4,97.2L114.1,97.6L113.1,97.6L112.3,97.7L112.2,97.1L112.4,96.9ZM98.6,97.1L99.5,97.2L100.2,97.6L100.4,98L99.5,98L99.1,98.2L98.3,98L97.6,97.5L97.7,97.1L98.3,97.1ZM92.7,90.5L93.8,90.6L94.8,90.6L96,91.1L96.5,91.6L97.7,91.5L98.1,91.8L99.2,92.7L100,93.3L100.4,93.3L101.2,93.6L101.1,94L102.1,94.1L103.1,94.6L102.9,95L102,95.1L101.2,95.2L100.3,95.1L98.4,95.2L99.3,94.4L98.7,94.1L97.9,94L97.5,93.6L97.2,92.8L96.4,92.8L95.2,92.4L94.9,92.1L93.2,91.8L92.8,91.6L93.3,91.2L92,91.1L91.1,91.8L90.5,91.8L90.3,92.1L89.7,92.3L89.1,92.1L89.8,91.7L90.1,91.2L90.7,90.9L91.4,90.7L92.4,90.6ZM166.4,54.5L166.7,54.9L166.5,54.7L166.6,54.9L166.2,54.4L166.4,54.6L166.2,54.3L166.1,54.1L166.2,54.3L166.2,54.2L166.2,54.2ZM146,44L146.8,44.6L147.5,45.6L147.5,46.5L146.8,46.7L146.1,45.5L144.8,44.7L144.5,43.7L144.2,43.1L144.4,42.9L145.4,43.3ZM164.9,54.3L164.8,54L165.5,55L165.8,55.3L166.2,55.9L165.9,55.7L165.8,55.7L165.3,55.6L164.9,55L165,54.7ZM162.1,53.1L161.9,52.7L162.6,53.2L163.7,54.7L163.6,54.7L163.9,55.2L163.6,55L162.5,53.8L162,53.2ZM146.6,38.4L147.2,38.7L148.1,39.5L147.4,39.2L146.9,38.9ZM147.3,43.8L147.3,43.8L146.8,43.2L145.9,42.8L145.9,42.8L145.4,42.9L145,42.7L144.6,42.3L144.3,42.1L144.6,42.6L143.6,41.8L142.9,41.4L141.8,40.5L141.1,39.7L141.4,39.6L141.6,39.4L142.6,40.4L142.7,40.1L142.9,39.9L143.8,40.6L144.5,41.6L144.9,41.4L145,41.5L146.5,42.3L146.8,42.3L148.2,43.2L148.7,43.5L149.1,43.4L149.8,44L150,44.4L150.6,44.7L151,45.4L150.7,45.7L150.5,46.3L150.2,46.2L150.5,46.8L150.1,46.9L150.3,47.4L149.9,47.4L149.3,46.1L149.3,45.7L149.3,45.7L148.7,45.8L148.2,45.5L148.2,45L147.5,44.6L146.8,44ZM129.8,35.2L130.5,35.7L131.5,36.1L132,36.8L131.8,37.7L131.7,38L131.1,38L129.8,38.1L129.7,37.7L128.4,37.6L128.8,37.2L128.5,37L127.6,37L127.2,36.5L127.5,36.2L128.7,36.5L128.7,35.9L129.4,36L129.3,35.4ZM102.5,181.8L102.8,181.8L103.3,181.8L103.5,181.8L103.5,181.7L103.6,181.6L103.9,181.6L104.4,181.5L104.6,181.6L104.7,181.6L104.8,181.7L104.9,181.7L105,181.8L105,181.8L104.8,181.8L104.7,181.9L104.1,181.9L103.6,181.9L103.1,181.9L103.3,181.9L102.8,181.9L102.3,181.9L102,181.9L102,181.9ZM90.6,181.2L90.7,181.2L91.3,181.3L91.9,181.3L92.4,181.4L92.8,181.4L93.3,181.5L93,181.5L92.5,181.4L92,181.4L91.5,181.3L91,181.2ZM90.9,181.2L90.5,181.2L90.9,181.2L91.4,181.3L91.9,181.3L92.4,181.4L92.9,181.5L93.3,181.5L93.8,181.6L94.2,181.6L94.6,181.7L95.1,181.7L95.5,181.7L96,181.8L96.1,181.7L96.6,181.8L97.1,181.8L97.6,181.8L98,181.9L98.5,181.9L99,181.9L99.5,181.9L99.7,181.9L99.9,181.9L100.3,182L100.8,182L101.3,182L101.5,182L102,182L102.5,182L102.9,182L103.4,182L103.9,181.9L104.5,181.9L104.9,181.9L105.2,181.9L105.4,181.8L105.4,181.8L105.3,181.8L105.2,181.7L105.2,181.7L105.1,181.7L105.1,181.6L105.2,181.6L105.5,181.5L105.8,181.4L105.9,181.4L105.9,181.3L105.9,181.2L106.2,181.1L106.6,181.1L107,181L107.5,180.9L108,180.8L108.3,180.7L108.7,180.6L109.1,180.5L109.7,180.5L110.2,180.3L110.6,180.3L111.2,180.2L111.7,180.1L112.1,180L112.6,179.9L112.9,180L112.5,180.1L111.8,180.2L111.5,180.3L111.1,180.3L110.6,180.3L110.1,180.4L109.6,180.5L109.3,180.6L109.1,180.7L109,180.8L109.2,180.8L108.8,180.9L108.2,181L107.8,181L107.5,181.1L107,181.2L106.9,181.3L107,181.4L107.2,181.4L107.5,181.4L107.8,181.4L107.9,181.5L107.9,181.5L107.9,181.6L108,181.6L108,181.6L107.8,181.7L107.8,181.7L107.7,181.8L107.7,181.8L107.5,181.8L107.2,181.8L106.8,181.9L106.3,181.9L106.2,181.9L106.2,181.9L103.4,182L100.6,182L97.8,181.9L95.1,181.7L92.3,181.4ZM120.1,107.4L120.9,107.1L121.1,107.2L121.1,108.2L120,108.4L119.8,108.3L120.2,107.9Z';
theme(); tellGate(); render();
