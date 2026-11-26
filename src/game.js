import {
  dailyPuzzle, localDateKey, canExtend, isSolved, highestNumber, isAdjacent,
} from './puzzle.js';

const SITE_URL = 'https://ambduu.github.io/threadle/';

// --- storage (never throws) -------------------------------------------------
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode etc. */ }
  },
};

// --- state ---------------------------------------------------------------------
const today = localDateKey();
const puzzle = dailyPuzzle(today);
const n = puzzle.n;
const stateKey = `threadle:day:${today}`;
const saved = store.get(stateKey, null);

let path = saved?.path?.length ? saved.path : [];
let elapsed = saved?.elapsed || 0; // ms
let solved = !!saved?.solved;
let startedAt = null;
let tick = null;

// --- DOM -------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const board = $('board');
const timerEl = $('timer');
const hintEl = $('hint');
board.style.setProperty('--n', n);
$('puzzle-label').textContent = `#${puzzle.number} · ${n}×${n}`;

const cells = [];
for (let i = 0; i < n * n; i++) {
  const el = document.createElement('div');
  el.className = 'cell';
  el.setAttribute('role', 'gridcell');
  const num = puzzle.numbers.get(i);
  if (num !== undefined) {
    const badge = document.createElement('span');
    badge.className = 'num';
    badge.textContent = num;
    el.appendChild(badge);
    el.setAttribute('aria-label', `Number ${num}`);
  }
  if ((i + 1) % n === 0) el.style.borderRight = 'none';
  if (i >= n * (n - 1)) el.style.borderBottom = 'none';
  board.appendChild(el);
  cells.push(el);
}
const svgNS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(svgNS, 'svg');
svg.setAttribute('class', 'thread');
svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
svg.setAttribute('preserveAspectRatio', 'none');
const line = document.createElementNS(svgNS, 'polyline');
line.setAttribute('stroke-width', '0.34');
svg.appendChild(line);
board.appendChild(svg);

// --- rendering ---------------------------------------------------------------------
function fmt(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function currentElapsed() {
  return elapsed + (startedAt ? performance.now() - startedAt : 0);
}

function render() {
  const onSet = new Set(path);
  cells.forEach((el, i) => el.classList.toggle('on', onSet.has(i)));
  line.setAttribute('points', path.map((c) => `${(c % n) + 0.5},${Math.floor(c / n) + 0.5}`).join(' '));
  board.classList.toggle('solved', solved);
  timerEl.textContent = fmt(currentElapsed());

  if (solved) hintEl.innerHTML = `Solved in <b>${fmt(elapsed)}</b> — come back tomorrow!`;
  else if (!path.length) hintEl.innerHTML = 'Start at <b>1</b> and drag through every square.';
  else {
    const next = highestNumber(puzzle, path) + 1;
    const left = n * n - path.length;
    hintEl.innerHTML = next <= puzzle.total
      ? `Next: <b>${next}</b> · ${left} square${left === 1 ? '' : 's'} left`
      : `${left} squares left`;
  }
}

function persist() {
  store.set(stateKey, { path, elapsed: Math.round(currentElapsed()), solved });
}

// --- timer --------------------------------------------------------------------------
function startTimer() {
  if (solved || startedAt) return;
  startedAt = performance.now();
  tick = setInterval(() => { timerEl.textContent = fmt(currentElapsed()); }, 250);
}
function stopTimer() {
  if (startedAt) { elapsed += performance.now() - startedAt; startedAt = null; }
  clearInterval(tick);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopTimer(); persist(); }
  else if (path.length && !solved) startTimer();
});

// --- input --------------------------------------------------------------------------
function cellAt(x, y) {
  const r = board.getBoundingClientRect();
  const col = Math.floor(((x - r.left) / r.width) * n);
  const row = Math.floor(((y - r.top) / r.height) * n);
  if (col < 0 || row < 0 || col >= n || row >= n) return -1;
  return row * n + col;
}

function shake() {
  board.classList.remove('shake');
  void board.offsetWidth;
  board.classList.add('shake');
}

function tryPush(cell) {
  if (!canExtend(puzzle, path, cell)) return false;
  path.push(cell);
  startTimer();
  return true;
}

// Move the head of the path toward `target`, stepping cell by cell, so fast
// drags that skip cells still work.
function stepToward(target) {
  for (let guard = 0; guard < n * 2 && path.length; guard++) {
    const last = path[path.length - 1];
    if (last === target) return;
    if (path.length > 1 && path[path.length - 2] === target) { path.pop(); return; }
    if (isAdjacent(last, target, n)) { tryPush(target); return; }
    const lr = Math.floor(last / n), lc = last % n;
    const tr = Math.floor(target / n), tc = target % n;
    const dr = Math.sign(tr - lr), dc = Math.sign(tc - lc);
    const options = Math.abs(tr - lr) >= Math.abs(tc - lc)
      ? [dr && last + dr * n, dc && last + dc]
      : [dc && last + dc, dr && last + dr * n];
    const moved = options.some((c) => c !== 0 && c !== false && tryPush(c));
    if (!moved) return;
  }
}

let dragging = false;

board.addEventListener('pointerdown', (e) => {
  if (solved) return;
  const cell = cellAt(e.clientX, e.clientY);
  if (cell < 0) return;
  board.setPointerCapture(e.pointerId);
  const idx = path.indexOf(cell);
  if (idx >= 0) {
    path = path.slice(0, idx + 1);
  } else if (!path.length) {
    if (!tryPush(cell)) { shake(); return; }
  } else if (isAdjacent(path[path.length - 1], cell, n)) {
    if (!tryPush(cell)) shake();
  } else {
    shake();
    return;
  }
  dragging = true;
  render();
});

board.addEventListener('pointermove', (e) => {
  if (!dragging || solved) return;
  const cell = cellAt(e.clientX, e.clientY);
  if (cell < 0) return;
  const before = path.length;
  stepToward(cell);
  if (path.length !== before) { render(); checkWin(); }
});

const endDrag = () => {
  if (!dragging) return;
  dragging = false;
  persist();
  checkWin();
};
board.addEventListener('pointerup', endDrag);
board.addEventListener('pointercancel', endDrag);

$('btn-undo').addEventListener('click', () => {
  if (solved || !path.length) return;
  path.pop();
  render(); persist();
});
$('btn-reset').addEventListener('click', () => {
  if (solved) return;
  path = [];
  render(); persist();
});

// --- winning & stats -------------------------------------------------------------------
function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDateKey(d);
}

function recordWin() {
  const stats = store.get('threadle:stats', { played: 0, streak: 0, maxStreak: 0, lastSolved: null, best: {} });
  if (stats.lastSolved !== today) {
    stats.played += 1;
    stats.streak = stats.lastSolved === yesterdayKey() ? stats.streak + 1 : 1;
    stats.maxStreak = Math.max(stats.maxStreak, stats.streak);
    stats.lastSolved = today;
    const t = Math.round(elapsed);
    if (!stats.best[n] || t < stats.best[n]) stats.best[n] = t;
    store.set('threadle:stats', stats);
  }
  return stats;
}

function readStats() {
  const stats = store.get('threadle:stats', { played: 0, streak: 0, maxStreak: 0, lastSolved: null, best: {} });
  // a missed day breaks the streak
  if (stats.lastSolved && stats.lastSolved !== today && stats.lastSolved !== yesterdayKey()) stats.streak = 0;
  return stats;
}

function statsHTML(stats) {
  const best = stats.best[n] ? fmt(stats.best[n]) : '–';
  return [
    ['Played', stats.played],
    ['Streak', stats.streak],
    ['Max streak', stats.maxStreak],
    [`Best ${n}×${n}`, best],
  ].map(([label, v]) => `<div class="stat"><b>${v}</b><span>${label}</span></div>`).join('');
}

function shareText() {
  const stats = readStats();
  const speed = elapsed < 30000 ? '⚡' : elapsed < 90000 ? '🔥' : '🧵';
  return [
    `Threadle #${puzzle.number} ${n}×${n}`,
    `${speed} ${fmt(elapsed)}${stats.streak > 1 ? `  ·  🔁 ${stats.streak}-day streak` : ''}`,
    SITE_URL,
  ].join('\n');
}

function checkWin() {
  if (solved || !isSolved(puzzle, path)) return;
  solved = true;
  stopTimer();
  persist();
  const stats = recordWin();
  render();
  setTimeout(() => showWin(stats), 650);
}

function showWin(stats = readStats()) {
  $('win-time').textContent = fmt(elapsed);
  $('win-title').textContent = `Threadle #${puzzle.number} solved!`;
  $('win-stats').innerHTML = statsHTML(stats);
  $('share-note').hidden = true;
  $('dlg-win').showModal();
}

$('btn-share').addEventListener('click', async () => {
  const text = shareText();
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try { await navigator.share({ text }); return; } catch { /* cancelled → fall through */ }
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove();
  }
  $('share-note').hidden = false;
});

function updateCountdown() {
  const now = new Date();
  const next = new Date(now); next.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((next - now) / 1000));
  $('countdown').textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((v) => String(v).padStart(2, '0')).join(':');
  if (s === 0) location.reload();
}
setInterval(updateCountdown, 1000);
updateCountdown();

$('btn-help').addEventListener('click', () => $('dlg-help').showModal());
$('btn-stats').addEventListener('click', () => {
  if (solved) return showWin();
  $('stats-body').innerHTML = statsHTML(readStats());
  $('dlg-stats').showModal();
});

// --- boot -----------------------------------------------------------------------------
render();
if (!store.get('threadle:seen-help', false)) {
  store.set('threadle:seen-help', true);
  $('dlg-help').showModal();
} else if (solved) {
  setTimeout(() => showWin(), 300);
} else if (path.length) {
  startTimer();
}
