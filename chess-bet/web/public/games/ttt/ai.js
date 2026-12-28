// Tic-tac-toe AI: random for easy 3x3, full minimax for hard 3x3,
// alpha-beta minimax with a heuristic for 5x5 (4 in a row, <= 300 ms).
const LINES3 = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function winLength(size) { return size === 5 ? 4 : 3; }

export function getWinner(board, size, win = winLength(size)) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const mark = board[y * size + x];
      if (!mark) continue;
      for (const [dx, dy] of dirs) {
        const line = [y * size + x];
        let ok = true;
        for (let k = 1; k < win; k++) {
          const nx = x + dx * k;
          const ny = y + dy * k;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size || board[ny * size + nx] !== mark) { ok = false; break; }
          line.push(ny * size + nx);
        }
        if (ok) return { mark, line };
      }
    }
  }
  return null;
}

export function boardFull(board) { return board.every(Boolean); }

function randomMove(board) {
  const empty = [];
  for (let i = 0; i < board.length; i++) if (!board[i]) empty.push(i);
  return empty.length ? empty[Math.floor(Math.random() * empty.length)] : -1;
}

function winner3(board) {
  for (const [a, b, c] of LINES3) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return null;
}

function minimax3(board, turn, ai, human, depth) {
  const w = winner3(board);
  if (w === ai) return 10 - depth;
  if (w === human) return depth - 10;
  if (board.every(Boolean)) return 0;
  const maximizing = turn === ai;
  let best = maximizing ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = turn;
    const score = minimax3(board, turn === ai ? human : ai, ai, human, depth + 1);
    board[i] = null;
    if (maximizing) { if (score > best) best = score; }
    else if (score < best) best = score;
  }
  return best;
}

function hardMove3(board, ai, human) {
  let best = -Infinity;
  let pick = -1;
  const order = [4, 0, 2, 6, 8, 1, 3, 5, 7];
  for (const i of order) {
    if (board[i]) continue;
    board[i] = ai;
    const score = minimax3(board, human, ai, human, 1);
    board[i] = null;
    if (score > best) { best = score; pick = i; }
  }
  return pick;
}

function windows5(size) {
  const out = [];
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const need = 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      for (const [dx, dy] of dirs) {
        const ex = x + dx * (need - 1);
        const ey = y + dy * (need - 1);
        if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
        const line = [];
        for (let k = 0; k < need; k++) line.push((y + dy * k) * size + x + dx * k);
        out.push(line);
      }
    }
  }
  return out;
}
const WINDOWS5 = windows5(5);

function evaluate5(board, ai, human) {
  let score = 0;
  for (const line of WINDOWS5) {
    let a = 0, h = 0;
    for (const i of line) { if (board[i] === ai) a++; else if (board[i] === human) h++; }
    if (a && h) continue;
    if (a === 4) score += 100000;
    else if (a === 3) score += 260;
    else if (a === 2) score += 28;
    else if (a === 1) score += 2;
    else if (h === 4) score -= 120000;
    else if (h === 3) score -= 320;
    else if (h === 2) score -= 34;
    else if (h === 1) score -= 2;
  }
  for (let i = 0; i < 25; i++) {
    if (board[i] !== ai && board[i] !== human) continue;
    const x = i % 5, y = Math.floor(i / 5);
    const center = 4 - (Math.abs(x - 2) + Math.abs(y - 2));
    score += (board[i] === ai ? 1 : -1) * center;
  }
  return score;
}

function candidates5(board, limit) {
  const empty = [];
  for (let i = 0; i < 25; i++) if (!board[i]) empty.push(i);
  const hasStone = board.some(Boolean);
  if (!hasStone) return [12];
  const scored = empty.map((i) => {
    const x = i % 5, y = Math.floor(i / 5);
    let near = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < 5 && ny < 5 && board[ny * 5 + nx]) near++;
      }
    }
    const center = 4 - (Math.abs(x - 2) + Math.abs(y - 2));
    return { i, score: near * 10 + center };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.i);
}

const TIMEOUT = Symbol("timeout");

function search5(board, turn, depth, alpha, beta, ai, human, deadline) {
  if ((++search5.nodes & 31) === 0 && Date.now() > deadline) throw TIMEOUT;
  const w = getWinner(board, 5, 4);
  if (w) return w.mark === ai ? 100000 + depth : -100000 - depth;
  if (depth === 0 || board.every(Boolean)) return evaluate5(board, ai, human);
  const moves = candidates5(board, depth >= 3 ? 10 : 14);
  if (turn === ai) {
    let best = -Infinity;
    for (const i of moves) {
      board[i] = ai;
      const v = search5(board, human, depth - 1, alpha, beta, ai, human, deadline);
      board[i] = null;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const i of moves) {
    board[i] = human;
    const v = search5(board, ai, depth - 1, alpha, beta, ai, human, deadline);
    board[i] = null;
    if (v < best) best = v;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}
search5.nodes = 0;

function hardMove5(board, ai, human, timeLimit = 260) {
  const deadline = Date.now() + timeLimit;
  search5.nodes = 0;
  const moves = candidates5(board, 25);
  let best = -Infinity;
  let pick = moves[0] ?? -1;
  for (const i of moves) {
    board[i] = ai;
    let score;
    try {
      score = search5(board, human, 3, -Infinity, Infinity, ai, human, deadline);
    } catch (e) {
      board[i] = null;
      if (e === TIMEOUT) break;
      throw e;
    }
    board[i] = null;
    if (score > best) { best = score; pick = i; }
    if (Date.now() > deadline) break;
  }
  return pick;
}

export function chooseMove(board, size, ai, human, difficulty = "hard", timeLimit = 260) {
  const copy = board.slice();
  if (size === 3 && difficulty === "easy") return randomMove(copy);
  if (size === 3) return hardMove3(copy, ai, human);
  return hardMove5(copy, ai, human, timeLimit);
}
