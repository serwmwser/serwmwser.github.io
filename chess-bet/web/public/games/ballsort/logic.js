// Pure logic for Ball Sort: seeded generator, solver, move rules, daily streak helpers.
// No DOM and no Math.random(): the same date and generator version always give the same puzzle.

export const CAPACITY = 4;
export const MAX_COLORS = 12;
export const MIN_COLORS = 3;
export const DAILY_COLORS = 8;
export const GENERATOR_VERSION = "balls-v1";

// Dark enough for white 4.5:1 letters; every colour also has its own letter for colour-blind players.
export const BALLS = [
  { letter: "A", bg: "#c92a2a", fg: "#ffffff" },
  { letter: "B", bg: "#b45309", fg: "#ffffff" },
  { letter: "C", bg: "#a16207", fg: "#ffffff" },
  { letter: "D", bg: "#2b8a3e", fg: "#ffffff" },
  { letter: "E", bg: "#0f766e", fg: "#ffffff" },
  { letter: "F", bg: "#0e7490", fg: "#ffffff" },
  { letter: "G", bg: "#1d4ed8", fg: "#ffffff" },
  { letter: "H", bg: "#4338ca", fg: "#ffffff" },
  { letter: "I", bg: "#7e22ce", fg: "#ffffff" },
  { letter: "J", bg: "#be185d", fg: "#ffffff" },
  { letter: "K", bg: "#78350f", fg: "#ffffff" },
  { letter: "L", bg: "#475569", fg: "#ffffff" },
];

export function cloneTubes(tubes) {
  return tubes.map((t) => t.slice());
}

export function tubeIsComplete(tube) {
  if (!Array.isArray(tube) || tube.length !== CAPACITY) return false;
  const first = tube[0];
  for (let i = 1; i < tube.length; i++) if (tube[i] !== first) return false;
  return true;
}

export function isSolved(tubes) {
  if (!Array.isArray(tubes) || !tubes.length) return false;
  for (const tube of tubes) {
    if (tube.length && !tubeIsComplete(tube)) return false;
  }
  return true;
}

export function canMove(tubes, from, to) {
  if (!Array.isArray(tubes) || from === to) return false;
  const src = tubes[from], dst = tubes[to];
  if (!src || !dst || !src.length || dst.length >= CAPACITY) return false;
  return dst.length === 0 || dst[dst.length - 1] === src[src.length - 1];
}

/** Applies one legal ball move in place and returns the moved colour, or -1. */
export function applyMove(tubes, from, to) {
  if (!canMove(tubes, from, to)) return -1;
  const ball = tubes[from].pop();
  tubes[to].push(ball);
  return ball;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function shuffleInPlace(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function stateKey(tubes) {
  const parts = tubes.map((t) => t.join(","));
  parts.sort();
  return parts.join("|");
}

function topRun(tube) {
  if (!tube.length) return 0;
  const c = tube[tube.length - 1];
  let n = 0;
  for (let i = tube.length - 1; i >= 0 && tube[i] === c; i--) n++;
  return n;
}

/**
 * Depth-first solver with canonical memoisation. A successful result contains a legal
 * one-ball move sequence, so callers can verify solvability by replaying it.
 */
export function solvePuzzle(input, maxNodes = 300000) {
  const tubes = cloneTubes(input);
  const visited = new Set();
  const path = [];
  let nodes = 0;

  function dfs(depth) {
    if (++nodes > maxNodes) return false;
    if (depth > 700) return false;
    if (isSolved(tubes)) return true;
    const key = stateKey(tubes);
    if (visited.has(key)) return false;
    visited.add(key);

    let firstEmpty = -1;
    for (let j = 0; j < tubes.length; j++) {
      if (!tubes[j].length) { firstEmpty = j; break; }
    }

    const moves = [];
    for (let i = 0; i < tubes.length; i++) {
      const src = tubes[i];
      if (!src.length) continue;
      if (tubeIsComplete(src)) continue;
      const top = src[src.length - 1];
      const run = topRun(src);
      const pure = run === src.length;
      for (let j = 0; j < tubes.length; j++) {
        if (i === j || tubes[j].length >= CAPACITY) continue;
        const dst = tubes[j];
        const empty = dst.length === 0;
        if (empty) {
          if (j !== firstEmpty) continue;
          if (pure || run > 1) continue; // relocating a pure tube or splitting a run into empty adds nothing
        } else if (dst[dst.length - 1] !== top) {
          continue;
        }
        let score = 0;
        if (!empty) score += 30;
        if (!empty && dst.length + run >= CAPACITY) score += 100;
        if (src.length === run && !empty) score += 40;
        if (pure && !empty) score += 50;
        if (src.length === 1) score += 20;
        moves.push({ from: i, to: j, score });
      }
    }
    moves.sort((a, b) => b.score - a.score);

    for (const m of moves) {
      const ball = tubes[m.from].pop();
      tubes[m.to].push(ball);
      path.push({ from: m.from, to: m.to });
      if (dfs(depth + 1)) return true;
      path.pop();
      tubes[m.to].pop();
      tubes[m.from].push(ball);
      if (nodes > maxNodes) return false;
    }
    return false;
  }

  const ok = dfs(0);
  return { ok, moves: ok ? path.map((m) => ({ from: m.from, to: m.to })) : [], nodes };
}

/** Replays a solution on a copy and reports whether it is legal and reaches a solved state. */
export function verifySolution(input, moves) {
  if (!Array.isArray(moves)) return false;
  const tubes = cloneTubes(input);
  for (const m of moves) {
    if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return false;
    if (applyMove(tubes, m.from, m.to) < 0) return false;
  }
  return isSolved(tubes);
}

export function levelColors(level) {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  return Math.min(MAX_COLORS, MIN_COLORS + n - 1);
}

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function nextDateKey(key) {
  if (!isDateKey(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return dateKeyUtc(next);
}

function dateKeyUtc(dt) {
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function dailySeed(day) {
  return `${GENERATOR_VERSION}:daily:${day}`;
}

export function levelSeed(level) {
  return `${GENERATOR_VERSION}:level:${level}`;
}

/** Deals shuffled colour tubes and verifies the deal with the solver. Deterministic for a seed. */
export function generatePuzzle(seed, colors, maxAttempts = 500) {
  const count = Math.max(MIN_COLORS, Math.min(MAX_COLORS, Math.floor(Number(colors) || MIN_COLORS)));
  const rng = mulberry32(hashSeed(seed));
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const balls = [];
    for (let c = 0; c < count; c++) for (let k = 0; k < CAPACITY; k++) balls.push(c);
    shuffleInPlace(balls, rng);
    const tubes = [];
    for (let t = 0; t < count; t++) tubes.push(balls.slice(t * CAPACITY, (t + 1) * CAPACITY));
    tubes.push([], []);
    if (isSolved(tubes)) continue;
    const solution = solvePuzzle(tubes);
    if (solution.ok && verifySolution(tubes, solution.moves)) {
      return { tubes, startTubes: cloneTubes(tubes), solution: solution.moves, attempts: attempt, nodes: solution.nodes };
    }
  }
  // Practically unreachable with 500 seeded deals; keep a valid, solvable puzzle even then.
  const tubes = [];
  for (let c = 0; c < count; c++) tubes.push([c, c, c, c]);
  tubes.push([], []);
  return { tubes, startTubes: cloneTubes(tubes), solution: [], attempts: maxAttempts, nodes: 0, fallback: true };
}

export function dailyPuzzle(day) {
  return generatePuzzle(dailySeed(day), DAILY_COLORS);
}

export function levelPuzzle(level) {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  return generatePuzzle(levelSeed(n), levelColors(n));
}

/** Returns a fresh daily progress object. */
export function freshDailyProgress() {
  return { lastDate: null, streak: 0 };
}

/** A streak stays active while the last solved day is today or yesterday. */
export function activeStreak(daily, today) {
  const d = daily && typeof daily === "object" ? daily : {};
  const last = isDateKey(d.lastDate) ? d.lastDate : null;
  const streak = Number.isInteger(d.streak) && d.streak > 0 ? d.streak : 0;
  if (!last || !streak || !isDateKey(today)) return 0;
  if (last === today) return streak;
  return nextDateKey(last) === today ? streak : 0;
}

/** Counts a daily solve once per local day. Replaying the same day never increases the streak. */
export function applyDailyCompletion(daily, day) {
  const base = daily && typeof daily === "object" ? daily : freshDailyProgress();
  const prevLast = isDateKey(base.lastDate) ? base.lastDate : null;
  const prevStreak = Number.isInteger(base.streak) && base.streak > 0 ? base.streak : 0;
  if (!isDateKey(day)) return { lastDate: prevLast, streak: prevStreak };
  if (prevLast === day) return { lastDate: prevLast, streak: prevStreak };
  if (prevLast && prevLast > day) return { lastDate: prevLast, streak: prevStreak }; // clock moved back: do not lose progress
  const continued = !!prevLast && nextDateKey(prevLast) === day;
  return { lastDate: day, streak: continued ? prevStreak + 1 : 1 };
}

export function normalizeDailyProgress(raw) {
  const d = raw && typeof raw === "object" ? raw : {};
  const lastDate = isDateKey(d.lastDate) ? d.lastDate : null;
  const streak = Number.isInteger(d.streak) && d.streak > 0 ? Math.min(d.streak, 100000) : 0;
  return { lastDate, streak: lastDate ? streak : 0 };
}

export function normalizeProgress(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const unlocked = Number.isInteger(r.unlocked) && r.unlocked >= 1 ? Math.min(r.unlocked, 9999) : 1;
  return { v: 1, unlocked, daily: normalizeDailyProgress(r.daily) };
}

/** Validates saved tubes: capacity 4, colours 0..11, four balls of every used colour. */
export function normalizeTubes(raw) {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > MAX_COLORS + 2) return null;
  const out = [];
  const counts = new Array(MAX_COLORS).fill(0);
  for (const tube of raw) {
    if (!Array.isArray(tube) || tube.length > CAPACITY) return null;
    const copy = [];
    for (const ball of tube) {
      if (!Number.isInteger(ball) || ball < 0 || ball >= MAX_COLORS) return null;
      counts[ball]++;
      copy.push(ball);
    }
    out.push(copy);
  }
  const used = counts.filter((n) => n > 0).length;
  if (used < MIN_COLORS || used > MAX_COLORS) return null;
  for (const n of counts) if (n !== 0 && n !== CAPACITY) return null;
  return out;
}

export function normalizeHistory(raw, tubeCount) {
  if (!Array.isArray(raw) || raw.length > 5000) return [];
  const out = [];
  for (const m of raw) {
    if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return [];
    if (m.from < 0 || m.from >= tubeCount || m.to < 0 || m.to >= tubeCount || m.from === m.to) return [];
    out.push({ from: m.from, to: m.to });
  }
  return out;
}
