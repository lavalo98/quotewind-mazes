// Today's maze and the past week, the same ones the app shows. daily.js is written by the app's own tool: npm run site
const { first: FIRST, past: PAST, days: MAZES } = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob([...window.DAILY].reverse().join('')), (c) => c.charCodeAt(0))));
const $ = (id) => document.getElementById(id), board = $('board'), reads = $('reads'), KEY = 'quotewind-site';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

// Days are plain "2026-12-28" text in the visitor's own time, as in the app.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const number = (day) => Math.round(Date.parse(day + 'T00:00:00Z') / 864e5), dayFrom = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const say = (day, how) => new Date(day + 'T12:00').toLocaleDateString('en-US', how);
function mazeFor(day) {
  const n = number(day) - number(FIRST), weeks = Math.floor(MAZES.length / 7) * 7;
  return MAZES[n >= 0 && n < MAZES.length ? n : ((n % weeks) + weeks) % weeks];
}
const open7 = () => Array.from({ length: PAST + 1 }, (_, i) => dayFrom(number(today()) - i)).filter((d, i) => !i || d >= FIRST);

// Finished mazes and half-drawn lines stay in this browser only. Playing still works where storage is blocked.
let saved = { done: [], lines: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.done) && s.lines) saved = s; } catch { /* start afresh */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* not kept */ } };

let day, m, line = [], atHead = false, shown = false, done = false, cells = [], stroke, last = null, now = today();
const word = () => line.map((c) => m.letters[c]).join(''), answer = () => m.path.map((c) => m.letters[c]).join('');
const near = (a, b) => Math.abs(a % m.cols - b % m.cols) + Math.abs(Math.floor(a / m.cols) - Math.floor(b / m.cols)) === 1;

function week() {
  const list = open7();
  $('weekname').textContent = list.length > 1 ? 'Today and the past week' : 'Come back tomorrow for the next one';
  $('days').hidden = list.length < 2;
  $('days').replaceChildren(...list.map((d, i) => {
    const solved = saved.done.includes(mazeFor(d).id), b = el('button', '', i ? say(d, { weekday: 'short' }) : 'Today');
    b.type = 'button'; b.append(el('small', '', solved ? 'Solved' : say(d, { month: 'short', day: 'numeric' })));
    b.setAttribute('aria-label', `${say(d, { weekday: 'long', month: 'long', day: 'numeric' })}${solved ? ', solved' : ''}`);
    b.setAttribute('aria-current', d === day); b.onclick = () => { load(d); if (board.getBoundingClientRect().top < 0 || board.getBoundingClientRect().bottom > innerHeight) $('when').scrollIntoView({ block: 'start' }); };
    return b;
  }));
}
function load(d) {
  day = d; m = mazeFor(d); shown = false; atHead = false; last = null;
  const old = saved.lines[m.id];
  line = saved.done.includes(m.id) ? [...m.path] : Array.isArray(old) && old.every((c, i) => m.path.includes(c) && (!i || near(old[i - 1], c))) ? [...old] : [];
  done = false;
  document.documentElement.style.setProperty('--flood', m.ink);
  $('when').textContent = `${say(d, { weekday: 'long', month: 'long', day: 'numeric' })}. ${m.level[0].toUpperCase()}${m.level.slice(1)}, ${m.path.length} letters`;
  $('clue').textContent = m.clue;
  $('blanks').hidden = $('clue').hidden = false; $('over').hidden = true;
  $('blanks').replaceChildren(...m.words.map((n) => { const s = el('span'); s.style.width = `${n * 15 - 4}px`; return s; }));
  $('blanks').setAttribute('aria-label', `Words of ${m.words.join(', ')} letters`);
  const rows = m.letters.length / m.cols, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  board.style.setProperty('--cols', m.cols); board.style.setProperty('--rows', rows);
  board.replaceChildren(...[...m.letters].map((l) => el('div', l === '.' ? 'tile none' : 'tile')));
  svg.setAttribute('viewBox', `0 0 ${m.cols * 10} ${rows * 10}`); svg.setAttribute('aria-hidden', 'true');
  stroke = document.createElementNS(NS, 'path');
  for (const [k, v] of Object.entries({ fill: 'none', stroke: '#FFD23F', 'stroke-width': 7.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) stroke.setAttribute(k, v);
  svg.append(stroke);
  const layer = el('div', 'cells');
  cells = [...m.letters].map((l, c) => {
    if (l === '.') { layer.append(el('span')); return null; }
    const b = el('button', '', l); b.type = 'button';
    b.setAttribute('aria-label', `${l}, row ${Math.floor(c / m.cols) + 1}, column ${c % m.cols + 1}`);
    // Keyboards and screen readers click without a pointer. Fingers and mice are handled below.
    b.addEventListener('click', (e) => { if (e.detail === 0) press(c); });
    layer.append(b); return b;
  });
  board.append(svg, layer); show(); week();
}
function show() {
  stroke.setAttribute('d', line.map((c, i) => `${i ? 'L' : 'M'}${(c % m.cols) * 10 + 5} ${Math.floor(c / m.cols) * 10 + 5}`).join('') + (line.length === 1 ? 'h.01' : ''));
  cells.forEach((b, c) => { if (!b) return; const on = line.includes(c); b.className = shown && c === m.path[0] ? 'start' : on ? 'on' : ''; b.setAttribute('aria-pressed', on); });
  if (done) return;
  if (word() === answer()) return finish();
  if (line.length) saved.lines[m.id] = line; else delete saved.lines[m.id];
  keep();
  $('hint').hidden = $('clear').hidden = false; $('next').hidden = true;
  $('hint').textContent = shown ? 'Next word' : 'Show the start';
  reads.replaceChildren(line.length ? el('p', 'pill serif', word()) : el('p', '', shown ? 'Start at the marked letter' : 'Look for a word you know and begin there'));
}
function finish() {
  done = true; $('blanks').hidden = $('clue').hidden = true; delete saved.lines[m.id]; if (!saved.done.includes(m.id)) saved.done.push(m.id); keep(); week();
  const by = el('p', '', `${m.by}, ${m.work}. `), a = el('a', '', 'Read the source'); a.href = m.url; by.append(a);
  reads.replaceChildren(el('p', 'found serif', m.quote), by);
  $('hint').hidden = $('clear').hidden = true;
  const left = open7().find((d) => !saved.done.includes(mazeFor(d).id));
  $('next').hidden = !left; $('over').hidden = !!left;
  if (left) { $('next').textContent = left === now ? 'Play today’s maze' : `Play ${say(left, { weekday: 'long' })}’s maze`; $('next').onclick = () => { load(left); cells.find(Boolean).focus({ preventScroll: true }); }; }
}
// The line can grow from either end, and dragging back undoes it.
const tip = () => (atHead ? line[0] : line.at(-1)), before = () => (atHead ? line[1] : line.at(-2));
const add = (c) => (atHead ? line.unshift(c) : line.push(c)), cut = () => (atHead ? line.shift() : line.pop());
function press(c) {
  if (done) return;
  const at = line.indexOf(c);
  if (at === 0 && line.length > 1) atHead = true;
  else if (at >= 0) { line.length = at + 1; atHead = false; }
  else if (line.length && near(line.at(-1), c)) { atHead = false; add(c); }
  else if (line.length && near(line[0], c)) { atHead = true; add(c); }
  else { line = [c]; atHead = false; }
  show();
}
function slide(c) {
  if (done || !line.length || c === tip()) return;
  if (c === before()) cut(); else if (!line.includes(c) && near(tip(), c)) add(c); else return;
  show();
}
/** The letter under a point. While dragging, the edges of a tile do not count, so corners are not picked up by accident. */
function under(x, y, inner) {
  const r = board.getBoundingClientRect(), s = r.width / m.cols, u = (x - r.left) / s, v = (y - r.top) / s, c = Math.floor(v) * m.cols + Math.floor(u);
  if (u < 0 || v < 0 || u >= m.cols || !cells[c]) return null;
  return inner && Math.hypot(u % 1 - .5, v % 1 - .5) > .42 ? null : c;
}
board.addEventListener('pointerdown', (e) => {
  if (e.button || done) return;
  const c = under(e.clientX, e.clientY, false); if (c === null) return;
  last = [e.clientX, e.clientY]; board.setPointerCapture(e.pointerId); press(c);
});
board.addEventListener('pointermove', (e) => {
  if (!last) return;
  const [x, y] = last, steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 8));
  for (let i = 1; i <= steps; i++) { const c = under(x + (e.clientX - x) * i / steps, y + (e.clientY - y) * i / steps, true); if (c !== null) slide(c); }
  last = [e.clientX, e.clientY];
});
for (const t of ['pointerup', 'pointercancel']) board.addEventListener(t, () => { last = null; });
$('clear').onclick = () => { line = []; atHead = false; show(); };
$('hint').onclick = () => {
  if (!shown) shown = true;
  else {
    let k = 0, end = 0; while (k < line.length && line[k] === m.path[k]) k++;
    for (const n of m.words) { end += n; if (end > k) break; }
    line = m.path.slice(0, end); atHead = false;
  }
  show(); if (done && !$('next').hidden) $('next').focus({ preventScroll: true });
};
// A page left open past midnight moves on, but never in the middle of a maze.
addEventListener('visibilitychange', () => { if (document.hidden || today() === now) return; const was = now; now = today(); if (day === was && (done || !line.length)) load(now); else week(); });
load(now);
