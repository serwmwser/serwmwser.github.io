import { el, stat, clamp, isTypingTarget, modalOpen } from "../core/helpers.js";

export const ARKANOID_ID = "arkanoid";
const W = 360;
const H = 520;
const COLS = 8;
const ROWS = 5;
const SIDE = 12;
const TOP = 64;
const GAP = 4;
const BW = (W - SIDE * 2 - GAP * (COLS - 1)) / COLS;
const BH = 16;
const PADDLE_W = 74;
const PADDLE_H = 12;
const PADDLE_Y = H - 34;
const PADDLE_SPEED = 430;
const R = 7;
const COLORS = ["#ffa05c", "#e05a5a", "#f2c14e", "#55b97a", "#3b6fd8"];

const allDead = (bricks) => !bricks.some((b) => b);
const freshBricks = () => new Array(ROWS * COLS).fill(1);

function readyBall(state) {
  state.paddleX = W / 2;
  state.ballX = W / 2;
  state.ballY = PADDLE_Y - R - 1;
  state.vx = 0;
  state.vy = 0;
  state.launched = false;
  state.phase = "ready";
}

function fresh() {
  const s = { v: 1, score: 0, lives: 3, level: 1, phase: "ready", paddleX: W / 2, ballX: W / 2, ballY: PADDLE_Y - R - 1, vx: 0, vy: 0, launched: false, bricks: freshBricks() };
  return s;
}

function speeds(level) {
  return Math.min(490, 250 + (level - 1) * 22);
}

export function createArkanoid() {
  let ctx = null;
  let root = null;
  let canvas = null;
  let c2d = null;
  let dpr = 1;
  let hintEl = null;
  let scoreStat = null;
  let livesStat = null;
  let levelStat = null;
  let state = fresh();
  let recorded = false;
  let destroyed = false;
  let paused = false;
  let raf = 0;
  let last = 0;
  const keys = new Set();

  const t = (k, p) => ctx.i18n.t(k, p);

  function save() { ctx?.save(); }

  function renderHud() {
    if (!root) return;
    scoreStat.value.textContent = String(state.score);
    livesStat.value.textContent = String(state.lives);
    levelStat.value.textContent = String(state.level);
    hintEl.hidden = !!state.launched || state.phase === "over";
    ctx?.sync();
  }

  function launch() {
    if (state.phase !== "ready" || state.launched) return;
    const sp = speeds(state.level);
    const angle = (Math.random() - 0.5) * 0.5;
    state.vx = sp * Math.sin(angle);
    state.vy = -sp * Math.cos(angle);
    state.launched = true;
    state.phase = "playing";
    save();
    renderHud();
  }

  function gameOver() {
    if (state.phase === "over") return;
    state.phase = "over";
    state.launched = false;
    if (!recorded) {
      recorded = true;
      const rec = ctx.storage.loadRecords() || {};
      rec.games = (Number(rec.games) || 0) + 1;
      rec.bestScore = Math.max(Number(rec.bestScore) || 0, state.score);
      rec.bestLevel = Math.max(Number(rec.bestLevel) || 0, state.level);
      ctx.storage.saveRecords(rec);
    }
    save();
    renderHud();
    ctx.finish({ outcome: "lose", title: t("arkanoid.loseTitle"), text: t("arkanoid.loseText", { score: state.score, level: state.level }) });
  }

  function loseLife() {
    state.lives = Math.max(0, state.lives - 1);
    if (state.lives <= 0) { gameOver(); return; }
    readyBall(state);
    save();
    renderHud();
  }

  function levelUp() {
    state.level += 1;
    state.score += 100;
    state.bricks = freshBricks();
    readyBall(state);
    save();
    renderHud();
  }

  function brickRect(i) {
    const r = Math.floor(i / COLS);
    const c = i % COLS;
    return { x: SIDE + c * (BW + GAP), y: TOP + r * (BH + GAP), w: BW, h: BH, color: COLORS[r % COLORS.length] };
  }

  function hitBricks() {
    for (let i = 0; i < state.bricks.length; i++) {
      if (!state.bricks[i]) continue;
      const b = brickRect(i);
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const ox = b.w / 2 + R - Math.abs(state.ballX - cx);
      const oy = b.h / 2 + R - Math.abs(state.ballY - cy);
      if (ox <= 0 || oy <= 0) continue;
      state.bricks[i] = 0;
      if (ox < oy) {
        state.vx = -state.vx;
        state.ballX += state.ballX < cx ? -ox : ox;
      } else {
        state.vy = -state.vy;
        state.ballY += state.ballY < cy ? -oy : oy;
      }
      state.score += 10 * state.level;
      if (allDead(state.bricks)) {
        levelUp();
      } else {
        save();
        renderHud();
      }
      return true;
    }
    return false;
  }

  function step(dt) {
    if (state.phase === "over") return;
    let dir = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) dir -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dir += 1;
    if (dir) {
      state.paddleX = clamp(state.paddleX + dir * PADDLE_SPEED * dt, PADDLE_W / 2, W - PADDLE_W / 2);
    }
    if (state.phase === "ready") {
      state.ballX = state.paddleX;
      state.ballY = PADDLE_Y - R - 1;
      return;
    }
    if (state.phase !== "playing") return;
    const sp = Math.hypot(state.vx, state.vy) || 1;
    const steps = Math.max(1, Math.ceil((sp * dt) / 6));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      state.ballX += state.vx * sdt;
      state.ballY += state.vy * sdt;
      if (state.ballX - R < 0) { state.ballX = R; state.vx = Math.abs(state.vx); }
      if (state.ballX + R > W) { state.ballX = W - R; state.vx = -Math.abs(state.vx); }
      if (state.ballY - R < 0) { state.ballY = R; state.vy = Math.abs(state.vy); }
      if (state.vy > 0 && state.ballY + R >= PADDLE_Y && state.ballY - R <= PADDLE_Y + PADDLE_H &&
          state.ballX >= state.paddleX - PADDLE_W / 2 - R && state.ballX <= state.paddleX + PADDLE_W / 2 + R) {
        const off = clamp((state.ballX - state.paddleX) / (PADDLE_W / 2), -1, 1);
        const angle = off * 1.02;
        state.ballY = PADDLE_Y - R;
        state.vx = sp * Math.sin(angle);
        state.vy = -sp * Math.cos(angle);
      }
      if (hitBricks()) {
        if (state.phase !== "playing") return;
      }
      if (state.ballY - R > H) { loseLife(); return; }
    }
  }

  function draw() {
    if (!c2d) return;
    const g = c2d;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#071a3a";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < state.bricks.length; i++) {
      if (!state.bricks[i]) continue;
      const b = brickRect(i);
      g.fillStyle = b.color;
      g.beginPath();
      if (g.roundRect) g.roundRect(b.x, b.y, b.w, b.h, 4);
      else g.rect(b.x, b.y, b.w, b.h);
      g.fill();
    }
    g.fillStyle = "#ffa05c";
    g.beginPath();
    if (g.roundRect) g.roundRect(state.paddleX - PADDLE_W / 2, PADDLE_Y, PADDLE_W, PADDLE_H, 6);
    else g.rect(state.paddleX - PADDLE_W / 2, PADDLE_Y, PADDLE_W, PADDLE_H);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(state.ballX, state.ballY, R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#ffa05c";
    g.lineWidth = 2;
    g.stroke();
  }

  function frame(ts) {
    if (destroyed || paused) { raf = 0; return; }
    const dt = last ? Math.min(0.033, (ts - last) / 1000) : 0;
    last = ts;
    step(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (destroyed || paused || raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function pointerX(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return state.paddleX;
    const x = ((e.clientX - rect.left) / rect.width) * W;
    return clamp(x, PADDLE_W / 2, W - PADDLE_W / 2);
  }

  function onPointerMove(e) {
    if (state.phase === "over") return;
    state.paddleX = pointerX(e);
    if (state.phase === "ready") {
      state.ballX = state.paddleX;
      state.ballY = PADDLE_Y - R - 1;
    }
  }

  function onPointerDown(e) {
    if (state.phase === "over") return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
    state.paddleX = pointerX(e);
    if (state.phase === "ready") launch();
  }

  function onPointerUp(e) {
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* not supported */ }
  }

  function onKeyDown(e) {
    if (destroyed || modalOpen() || isTypingTarget(e.target)) return;
    const code = e.code;
    if (code === "ArrowLeft" || code === "ArrowRight" || code === "KeyA" || code === "KeyD" || code === "Space") {
      e.preventDefault();
      keys.add(code);
      if (code === "Space" && !e.repeat) launch();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onBlur() {
    keys.clear();
  }

  function reset() {
    state = fresh();
    recorded = false;
    keys.clear();
    save();
    renderHud();
  }

  return {
    init(container, context) {
      ctx = context;
      destroyed = false;
      paused = false;
      state = fresh();
      recorded = false;
      keys.clear();
      root = el("div", "hmg-ark");
      const stats = el("div", "hmg-stats");
      scoreStat = stat(t("arkanoid.score"), "0");
      livesStat = stat(t("arkanoid.lives"), "3");
      levelStat = stat(t("arkanoid.level"), "1");
      stats.append(scoreStat.box, livesStat.box, levelStat.box);
      const wrap = el("div", "hmg-ark-wrap");
      canvas = el("canvas", "hmg-ark-canvas");
      canvas.width = Math.round(W * 2);
      canvas.height = Math.round(H * 2);
      canvas.setAttribute("aria-label", t("arkanoid.canvasLabel"));
      canvas.setAttribute("role", "img");
      dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.aspectRatio = `${W} / ${H}`;
      c2d = canvas.getContext("2d");
      wrap.append(canvas);
      hintEl = el("p", "hmg-ark-hint", t("arkanoid.ready"));
      const controls = el("p", "hmg-hint", t("arkanoid.controls"));
      root.append(stats, wrap, hintEl, controls);
      container.append(root);
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointerup", onPointerUp);
      canvas.addEventListener("pointercancel", onPointerUp);
      document.addEventListener("keydown", onKeyDown);
      document.addEventListener("keyup", onKeyUp);
      window.addEventListener("blur", onBlur);
      renderHud();
      draw();
      startLoop();
    },
    destroy() {
      destroyed = true;
      stopLoop();
      keys.clear();
      canvas?.removeEventListener("pointermove", onPointerMove);
      canvas?.removeEventListener("pointerdown", onPointerDown);
      canvas?.removeEventListener("pointerup", onPointerUp);
      canvas?.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      root?.remove();
      root = null;
      canvas = null;
      c2d = null;
      hintEl = null;
    },
    pause() {
      paused = true;
      stopLoop();
    },
    resume() {
      if (destroyed) return;
      paused = false;
      startLoop();
    },
    saveState() { return JSON.stringify(state); },
    loadState(json) {
      try {
        const d = typeof json === "string" ? JSON.parse(json) : json;
        if (!d || d.v !== 1) return false;
        if (!Number.isFinite(d.score) || d.score < 0 || !Number.isInteger(d.lives) || d.lives < 1 || d.lives > 9) return false;
        if (!Number.isInteger(d.level) || d.level < 1 || d.level > 999) return false;
        if (!Array.isArray(d.bricks) || d.bricks.length !== ROWS * COLS) return false;
        if (!d.bricks.every((b) => b === 0 || b === 1) || allDead(d.bricks)) return false;
        if (!["ready", "playing"].includes(d.phase)) return false;
        if (!Number.isFinite(d.paddleX) || !Number.isFinite(d.ballX) || !Number.isFinite(d.ballY)) return false;
        if (!Number.isFinite(d.vx) || !Number.isFinite(d.vy)) return false;
        if (d.paddleX < PADDLE_W / 2 - 1 || d.paddleX > W - PADDLE_W / 2 + 1) return false;
        if (d.ballX < -1 || d.ballX > W + 1 || d.ballY < -1 || d.ballY > H + 1) return false;
        if (d.phase === "playing" && Math.hypot(d.vx, d.vy) < 10) return false;
        state = {
          v: 1, score: Math.floor(d.score), lives: d.lives, level: d.level, phase: d.phase,
          paddleX: d.paddleX, ballX: d.ballX, ballY: d.ballY, vx: d.vx, vy: d.vy,
          launched: !!d.launched || d.phase === "playing", bricks: d.bricks.slice(),
        };
        if (state.phase === "ready") { state.launched = false; state.vx = 0; state.vy = 0; }
        recorded = false;
        keys.clear();
        renderHud();
        draw();
        startLoop();
        return true;
      } catch (_) { return false; }
    },
    restart() { reset(); },
    recordRows() {
      const rec = ctx.storage.loadRecords() || {};
      return [
        { label: t("arkanoid.recordsBestScore"), value: String(Number(rec.bestScore) || 0) },
        { label: t("arkanoid.recordsBestLevel"), value: String(Number(rec.bestLevel) || 0) },
        { label: t("arkanoid.recordsGames"), value: String(Number(rec.games) || 0) },
      ];
    },
  };
}
