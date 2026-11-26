// Threadle puzzle engine — pure functions, no DOM.
// Generates a deterministic daily puzzle: a random Hamiltonian path on an
// N×N grid, with numbered checkpoints placed along it.

export const LAUNCH_DATE = '2026-11-26';

// Grid size by weekday (0 = Sunday). Easy early in the week, harder at the weekend.
const SIZE_BY_WEEKDAY = [7, 5, 5, 6, 6, 6, 7];

// --- seeded randomness -----------------------------------------------------

function hashString(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return h1 >>> 0;
}

export function rng(seed) {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- dates ------------------------------------------------------------------

export function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dateFromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function puzzleNumber(dateKey) {
  const ms = dateFromKey(dateKey) - dateFromKey(LAUNCH_DATE);
  return Math.round(ms / 86400000) + 1;
}

export function sizeForDate(dateKey) {
  return SIZE_BY_WEEKDAY[dateFromKey(dateKey).getUTCDay()];
}

// --- grid helpers -----------------------------------------------------------

export function neighbors(cell, n) {
  const r = Math.floor(cell / n), c = cell % n;
  const out = [];
  if (r > 0) out.push(cell - n);
  if (r < n - 1) out.push(cell + n);
  if (c > 0) out.push(cell - 1);
  if (c < n - 1) out.push(cell + 1);
  return out;
}

export function isAdjacent(a, b, n) {
  const ra = Math.floor(a / n), ca = a % n, rb = Math.floor(b / n), cb = b % n;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}

// --- generation ---------------------------------------------------------------

// Random Hamiltonian path via the "backbite" Markov chain, starting from a
// serpentine path. Each move keeps the path Hamiltonian.
export function randomHamiltonianPath(n, rand) {
  const path = [];
  for (let r = 0; r < n; r++) {
    for (let i = 0; i < n; i++) path.push(r * n + (r % 2 === 0 ? i : n - 1 - i));
  }
  const pos = new Int32Array(n * n);
  const reindex = (from, to) => { for (let i = from; i <= to; i++) pos[path[i]] = i; };
  reindex(0, path.length - 1);
  const reverse = (i, j) => {
    while (i < j) { const t = path[i]; path[i] = path[j]; path[j] = t; i++; j--; }
  };

  const steps = n * n * 60;
  const last = path.length - 1;
  for (let s = 0; s < steps; s++) {
    if (rand() < 0.5) {
      // tail end
      const end = path[last];
      const opts = neighbors(end, n).filter((x) => x !== path[last - 1]);
      const nb = opts[Math.floor(rand() * opts.length)];
      const i = pos[nb];
      reverse(i + 1, last);
      reindex(i + 1, last);
    } else {
      // head end
      const end = path[0];
      const opts = neighbors(end, n).filter((x) => x !== path[1]);
      const nb = opts[Math.floor(rand() * opts.length)];
      const i = pos[nb];
      reverse(0, i - 1);
      reindex(0, i - 1);
    }
  }
  return path;
}

function checkpointCount(n) {
  return { 5: 6, 6: 8, 7: 10 }[n] || Math.round(n * 1.4);
}

// Returns { n, numbers: Map<cell, number>, solution: number[], total }
export function generatePuzzle(seed, n) {
  const rand = rng(`threadle:${seed}:${n}`);
  const solution = randomHamiltonianPath(n, rand);
  const total = checkpointCount(n);
  const len = solution.length;
  const idx = [0];
  const gap = (len - 1) / (total - 1);
  for (let k = 1; k < total - 1; k++) {
    const base = Math.round(k * gap);
    const jitter = Math.round((rand() - 0.5) * gap * 0.6);
    let v = Math.min(len - 2, Math.max(idx[idx.length - 1] + 1, base + jitter));
    idx.push(v);
  }
  idx.push(len - 1);
  const numbers = new Map();
  idx.forEach((pathIndex, k) => numbers.set(solution[pathIndex], k + 1));
  return { n, numbers, solution, total };
}

export function dailyPuzzle(dateKey = localDateKey()) {
  const n = sizeForDate(dateKey);
  return { ...generatePuzzle(dateKey, n), dateKey, number: puzzleNumber(dateKey) };
}

// --- rules --------------------------------------------------------------------

// Can the path (array of cells) be extended with `cell`?
export function canExtend(puzzle, path, cell) {
  const { n, numbers, total } = puzzle;
  if (path.length === 0) return numbers.get(cell) === 1;
  const last = path[path.length - 1];
  if (!isAdjacent(last, cell, n)) return false;
  if (path.includes(cell)) return false;
  if (numbers.get(last) === total) return false; // path ends at the final number
  const reached = highestNumber(puzzle, path);
  const num = numbers.get(cell);
  if (num !== undefined && num !== reached + 1) return false;
  if (num === total && path.length + 1 !== n * n) return false; // final number must be last cell
  return true;
}

export function highestNumber(puzzle, path) {
  let h = 0;
  for (const c of path) {
    const v = puzzle.numbers.get(c);
    if (v !== undefined && v > h) h = v;
  }
  return h;
}

export function isSolved(puzzle, path) {
  return path.length === puzzle.n * puzzle.n && puzzle.numbers.get(path[path.length - 1]) === puzzle.total;
}
