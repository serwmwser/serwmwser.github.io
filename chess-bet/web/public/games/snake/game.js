// Snake: Canvas 20x20, 3 speeds, acceleration every 5 food, wall/wrap mode, D-pad.
const CELLS = 20;
const SPEEDS = {
  slow: { labelKey: "snake.slow", base: 190, min: 120, step: 10 },
  normal: { labelKey: "snake.normal", base: 140, min: 85, step: 8 },
  fast: { labelKey: "snake.fast", base: 105, min: 60, step: 6 },
};
const SPEED_IDS = ["slow", "normal", "fast"];
const DIRS = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
};
const KEY_DIR = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
  ц: "up", ы: "down", ф: "left", в: "right",
};

function freeCells(snake) {
  const taken = new Set(snake.map((p) => p.y * CELLS + p.x));
  const free = [];
  for (let i = 0; i < CELLS * CELLS; i++) if (!taken.has(i)) free.push(i);
  return free;
}

function placeFood(snake) {
  const free = freeCells(snake);
  if (!free.length) return null;
  const id = free[Math.floor(Math.random() * free.length)];
  return { x: id % CELLS, y: Math.floor(id / CELLS) };
}

function isUnitDir(d) {
  return d && ((d.x === 0 && Math.abs(d.y) === 1) || (d.y === 0 && Math.abs(d.x) === 1));
}

function freshState(speed = "normal", wrap = false) {
  const snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
  return {
    v: 1, snake, dir: { x: 1, y: 0 }, queue: [],
    food: placeFood(snake), score: 0,
    speed: SPEEDS[speed] ? speed : "normal", wrap: !!wrap,
    paused: false, over: false,
  };
}

export function createSnake() {
  let root = null, ctx = null, stage = null, canvas = null, c2d = null;
  let scoreEl = null, bestEl = null, lenEl = null;
  let overlay = null, overlayTitle = null, overlayText = null, overlayBtn = null, overlayRestart = null;
  let speedWrap = null, wrapWrap = null, pauseBtn = null;
  let state = null, best = 0, paused = false, autoPaused = false, over = false;
  let rafId = null, lastTs = null, acc = 0;
  let observer = null, resizeHandler = null;
  let touch = null;
  let lastCssW = 0;
  const t = (key, params) => ctx.i18n.t(key, params);

  function loadRecords() {
    const r = ctx.storage.loadRecords("snake");
    const out = {};
    for (const id of SPEED_IDS) out[id] = Number.isFinite(r[id]) && r[id] > 0 ? Math.floor(r[id]) : 0;
    return out;
  }

  function bestFor(speedId) { return loadRecords()[speedId] || 0; }

  function interval() {
    const cfg = SPEEDS[state.speed] || SPEEDS.normal;
    const steps = Math.floor(state.score / 5);
    return Math.max(cfg.min, cfg.base - steps * cfg.step);
  }

  function stopLoop() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    lastTs = null;
  }

  function startLoop() {
    if (!state || paused || over || rafId !== null) return;
    lastTs = null;
    rafId = requestAnimationFrame(frame);
  }

  function frame(ts) {
    rafId = null;
    if (!state || paused || over) return;
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(Math.max(0, ts - lastTs), 250);
    lastTs = ts;
    acc += dt;
    let moved = false;
    while (acc >= interval() && !paused && !over) {
      acc -= interval();
      step();
      moved = true;
    }
    if (moved) draw();
    if (!paused && !over) rafId = requestAnimationFrame(frame);
  }

  function queueDir(name) {
    if (!state || paused || over) return;
    const d = DIRS[name];
    if (!d) return;
    const ref = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
    if (d.x === -ref.x && d.y === -ref.y) return;
    if (d.x === ref.x && d.y === ref.y) return;
    if (state.queue.length < 2) state.queue.push(d);
  }

  function step() {
    if (!state || over) return;
    if (state.queue.length) {
      const next = state.queue.shift();
      if (!(next.x === -state.dir.x && next.y === -state.dir.y)) state.dir = next;
    }
    const head = state.snake[0];
    let nx = head.x + state.dir.x;
    let ny = head.y + state.dir.y;
    if (state.wrap) {
      nx = (nx + CELLS) % CELLS;
      ny = (ny + CELLS) % CELLS;
    } else if (nx < 0 || ny < 0 || nx >= CELLS || ny >= CELLS) {
      gameOver();
      return;
    }
    const willEat = state.food && nx === state.food.x && ny === state.food.y;
    const body = willEat ? state.snake : state.snake.slice(0, -1);
    if (body.some((p) => p.x === nx && p.y === ny)) {
      gameOver();
      return;
    }
    state.snake.unshift({ x: nx, y: ny });
    if (willEat) {
      state.score += 1;
      const nb = bestFor(state.speed);
      if (state.score > nb) {
        const rec = loadRecords();
        rec[state.speed] = state.score;
        ctx.storage.saveRecords("snake", rec);
      }
      state.food = placeFood(state.snake);
      if (!state.food) {  // the whole board is filled
        over = true;
        stopLoop();
        renderStats();
        showOverlay("win");
        ctx.clearSave();
        if (ctx.finish) ctx.finish({ outcome: "win", title: t("snake.win"), text: `${t("snake.score")}: ${state.score}` });
        return;
      }
    } else {
      state.snake.pop();
    }
    state.paused = paused;
    ctx.save();
    renderStats();
  }

  function gameOver() {
    over = true;
    stopLoop();
    state.over = true;
    state.paused = false;
    const nb = bestFor(state.speed);
    if (state.score > nb) {
      const rec = loadRecords();
      rec[state.speed] = state.score;
      ctx.storage.saveRecords("snake", rec);
    }
    ctx.clearSave();
    renderStats();
    showOverlay("over");
    if (ctx.finish) ctx.finish({
      outcome: "lose",
      title: t("snake.over"),
      text: `${t("snake.score")}: ${state.score} · ${t("snake.best")}: ${bestFor(state.speed)}`,
    });
  }

  function showOverlay(kind) {
    if (!overlay) return;
    if (!kind) { overlay.hidden = true; return; }
    overlay.hidden = false;
    if (kind === "paused") {
      overlayTitle.textContent = t("snake.paused");
      overlayText.textContent = t("snake.pausedText");
      overlayBtn.hidden = false;
      overlayBtn.textContent = t("snake.resume");
      overlayRestart.hidden = true;
    } else if (kind === "over") {
      overlayTitle.textContent = t("snake.over");
      overlayText.textContent = `${t("snake.score")}: ${state.score} · ${t("snake.best")}: ${bestFor(state.speed)}`;
      overlayBtn.hidden = true;
      overlayRestart.hidden = false;
      overlayRestart.textContent = t("snake.restart");
    } else {
      overlayTitle.textContent = t("snake.win");
      overlayText.textContent = `${t("snake.score")}: ${state.score}`;
      overlayBtn.hidden = true;
      overlayRestart.hidden = false;
      overlayRestart.textContent = t("snake.restart");
    }
  }

  function renderStats() {
    if (!state) return;
    scoreEl.textContent = String(state.score);
    bestEl.textContent = String(Math.max(bestFor(state.speed), state.score));
    lenEl.textContent = String(state.snake.length);
  }

  function renderControls() {
    if (!state) return;
    for (const b of speedWrap.querySelectorAll("button")) {
      const on = b.dataset.value === state.speed;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
    for (const b of wrapWrap.querySelectorAll("button")) {
      const val = b.dataset.value === "wrap";
      const on = val === state.wrap;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
    pauseBtn.textContent = paused && !over ? t("snake.resume") : t("snake.pause");
  }

  function cssVar(name, fallback) {
    try {
      const v = getComputedStyle(root).getPropertyValue(name).trim();
      return v || fallback;
    } catch { return fallback; }
  }

  function resizeCanvas() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || stage.clientWidth || 300));
    if (cssW === lastCssW && canvas.width > 0) return;
    lastCssW = cssW;
    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const px = Math.round(cssW * dpr);
    canvas.width = px;
    canvas.height = px;
    draw();
  }

  function rounded(x, y, w, h, r) {
    c2d.beginPath();
    if (typeof c2d.roundRect === "function") c2d.roundRect(x, y, w, h, r);
    else c2d.rect(x, y, w, h);
    c2d.fill();
  }

  function draw() {
    if (!canvas || !c2d || !state) return;
    const w = canvas.width;
    if (!w) return;
    const size = w / CELLS;
    c2d.fillStyle = cssVar("--hmg-surface-2", "#efece5");
    c2d.fillRect(0, 0, w, w);
    c2d.fillStyle = cssVar("--hmg-line", "#e2ddd6");
    c2d.globalAlpha = 0.55;
    for (let i = 1; i < CELLS; i++) {
      const p = Math.round(i * size);
      c2d.fillRect(p, 0, 1, w);
      c2d.fillRect(0, p, w, 1);
    }
    c2d.globalAlpha = 1;

    if (state.food) {
      const cx = (state.food.x + 0.5) * size;
      const cy = (state.food.y + 0.5) * size;
      c2d.fillStyle = "#e05a47";
      c2d.beginPath();
      c2d.arc(cx, cy, size * 0.36, 0, Math.PI * 2);
      c2d.fill();
      c2d.fillStyle = "rgba(255,255,255,.65)";
      c2d.beginPath();
      c2d.arc(cx - size * 0.12, cy - size * 0.13, size * 0.09, 0, Math.PI * 2);
      c2d.fill();
    }

    const gap = Math.max(1, size * 0.1);
    for (let i = state.snake.length - 1; i >= 0; i--) {
      const seg = state.snake[i];
      const isHead = i === 0;
      c2d.fillStyle = isHead ? cssVar("--hmg-orange", "#ffa05c") : (i % 2 ? cssVar("--hmg-orange-strong", "#e97d2f") : "#d86f24");
      rounded(seg.x * size + gap, seg.y * size + gap, size - gap * 2, size - gap * 2, Math.max(2, size * 0.24));
      if (isHead) {
        const d = state.dir;
        const ex = ((seg.x + 0.5) * size) + d.x * size * 0.16;
        const ey = ((seg.y + 0.5) * size) + d.y * size * 0.16;
        c2d.fillStyle = "#071a3a";
        const off = size * 0.16;
        c2d.beginPath();
        c2d.arc(ex - d.y * off, ey - d.x * off, Math.max(1, size * 0.07), 0, Math.PI * 2);
        c2d.arc(ex + d.y * off, ey + d.x * off, Math.max(1, size * 0.07), 0, Math.PI * 2);
        c2d.fill();
      }
    }
  }

  function persistPaused() {
    if (!state) return;
    state.paused = paused;
    state.over = over;
    ctx.save();
  }

  function pause(kind = "manual") {
    if (!state || over) return;
    if (kind === "auto" && paused && !autoPaused) return; // keep a manual pause
    paused = true;
    autoPaused = kind === "auto";
    state.paused = true;
    stopLoop();
    renderControls();
    showOverlay("paused");
    if (kind !== "auto") persistPaused();
  }

  function resume() {
    if (!state || over) return;
    if (!paused) return;
    paused = false;
    autoPaused = false;
    state.paused = false;
    renderControls();
    showOverlay(null);
    startLoop();
    ctx.save();
  }

  function togglePause() {
    if (over) return;
    if (paused) resume(); else pause("manual");
  }

  function onVisible() { if (autoPaused && paused) resume(); }
  function onFocus() { if (autoPaused && paused) resume(); }

  function restart(speed = state ? state.speed : "normal", wrap = state ? state.wrap : false) {
    stopLoop();
    state = freshState(speed, wrap);
    paused = false; autoPaused = false; over = false;
    lastCssW = 0;
    ctx.clearSave();
    renderStats();
    renderControls();
    showOverlay(null);
    resizeCanvas();
    draw();
    ctx.save();
    startLoop();
    ctx.sync();
  }

  function onKey(e) {
    if (!state) return;
    const target = e.target;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
    if (document.querySelector(".hmg-modal-backdrop")) return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape" || e.code === "KeyP" || e.code === "Escape") {
      e.preventDefault();
      togglePause();
      return;
    }
    const name = KEY_DIR[e.key] || KEY_DIR[e.code];
    if (!name) return;
    e.preventDefault();
    queueDir(name);
  }

  function onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) { touch = null; return; }
    const p = e.touches[0];
    touch = { x: p.clientX, y: p.clientY };
  }
  function onTouchMove(e) { if (touch && e.cancelable) e.preventDefault(); }
  function onTouchEnd(e) {
    if (!touch || !e.changedTouches || !e.changedTouches.length) { touch = null; return; }
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x, dy = p.clientY - touch.y;
    touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    queueDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  }
  function onTouchCancel() { touch = null; }

  function onClick(e) {
    const target = e.target.closest("[data-action]");
    if (!target || !root.contains(target)) return;
    const action = target.dataset.action;
    if (action === "pause") togglePause();
    else if (action === "resume-overlay") resume();
    else if (action === "restart-overlay") restart();
    else if (action === "dir") queueDir(target.dataset.dir);
    else if (action === "speed") {
      const v = target.dataset.value;
      if (state && v !== state.speed && SPEEDS[v]) restart(v, state.wrap);
    } else if (action === "wrap") {
      if (!state) return;
      state.wrap = target.dataset.value === "wrap";
      renderControls();
      ctx.save();
    }
  }

  function mkSeg(labelKey, action, options) {
    const field = document.createElement("div");
    field.className = "hmg-field";
    const label = document.createElement("span");
    label.className = "hmg-label";
    label.textContent = t(labelKey);
    const group = document.createElement("div");
    group.className = "hmg-seg";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", t(labelKey));
    for (const opt of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.action = action;
      b.dataset.value = opt.value;
      b.textContent = t(opt.labelKey);
      b.setAttribute("aria-pressed", "false");
      group.appendChild(b);
    }
    field.append(label, group);
    return { field, group };
  }

  function mkOverlay() {
    overlay = document.createElement("div");
    overlay.className = "hmg-overlay";
    overlay.hidden = true;
    const card = document.createElement("div");
    card.className = "hmg-overlay-card";
    overlayTitle = document.createElement("h4"); overlayTitle.className = "hmg-overlay-title";
    overlayText = document.createElement("p"); overlayText.className = "hmg-overlay-text";
    const acts = document.createElement("div"); acts.className = "hmg-overlay-actions";
    overlayBtn = document.createElement("button"); overlayBtn.type = "button"; overlayBtn.className = "hmg-btn hmg-btn-primary"; overlayBtn.dataset.action = "resume-overlay";
    overlayRestart = document.createElement("button"); overlayRestart.type = "button"; overlayRestart.className = "hmg-btn"; overlayRestart.dataset.action = "restart-overlay";
    acts.append(overlayBtn, overlayRestart);
    card.append(overlayTitle, overlayText, acts);
    overlay.appendChild(card);
    return overlay;
  }

  return {
    init(container, context) {
      ctx = context;
      best = 0;
      root = document.createElement("div");
      root.className = "hmg-snake";

      const stats = document.createElement("div");
      stats.className = "hmg-stats";
      const mkStat = (label) => {
        const s = document.createElement("div"); s.className = "hmg-stat";
        const l = document.createElement("span"); l.textContent = label;
        const v = document.createElement("strong"); v.textContent = "0";
        s.append(l, v); stats.appendChild(s); return v;
      };
      scoreEl = mkStat(t("snake.score"));
      bestEl = mkStat(t("snake.best"));
      lenEl = mkStat(t("snake.length"));

      const controls = document.createElement("div");
      controls.className = "hmg-controls hmg-snake-controls";
      const sp = mkSeg("snake.speed", "speed", SPEED_IDS.map((id) => ({ value: id, labelKey: SPEEDS[id].labelKey })));
      speedWrap = sp.group;
      const wp = mkSeg("snake.walls", "wrap", [
        { value: "solid", labelKey: "snake.wallSolid" }, { value: "wrap", labelKey: "snake.wallWrap" },
      ]);
      wrapWrap = wp.group;
      pauseBtn = document.createElement("button");
      pauseBtn.type = "button";
      pauseBtn.className = "hmg-btn hmg-snake-pause";
      pauseBtn.dataset.action = "pause";
      controls.append(sp.field, wp.field, pauseBtn);

      stage = document.createElement("div");
      stage.className = "hmg-stage hmg-snake-stage";
      canvas = document.createElement("canvas");
      canvas.className = "hmg-snake-canvas";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", t("snake.boardLabel"));
      c2d = canvas.getContext("2d");
      stage.append(canvas, mkOverlay());

      const pad = document.createElement("div");
      pad.className = "hmg-snake-dpad";
      const mkDir = (dir, glyph, labelKey) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `hmg-snake-dir is-${dir}`;
        b.dataset.action = "dir";
        b.dataset.dir = dir;
        b.textContent = glyph;
        b.setAttribute("aria-label", t(labelKey));
        pad.appendChild(b);
      };
      mkDir("up", "↑", "snake.up");
      mkDir("left", "←", "snake.left");
      mkDir("right", "→", "snake.right");
      mkDir("down", "↓", "snake.down");

      const hint = document.createElement("p");
      hint.className = "hmg-hint";
      hint.textContent = t("snake.hint");

      root.append(stats, controls, stage, pad, hint);
      container.appendChild(root);

      root.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
      stage.addEventListener("touchstart", onTouchStart, { passive: true });
      stage.addEventListener("touchmove", onTouchMove, { passive: false });
      stage.addEventListener("touchend", onTouchEnd, { passive: true });
      stage.addEventListener("touchcancel", onTouchCancel, { passive: true });

      if (typeof ResizeObserver === "function") {
        observer = new ResizeObserver(() => resizeCanvas());
        observer.observe(canvas);
      } else {
        resizeHandler = () => resizeCanvas();
        window.addEventListener("resize", resizeHandler);
      }

      state = freshState("normal", false);
      paused = false; autoPaused = false; over = false;
      renderStats();
      renderControls();
      resizeCanvas();
      draw();
      startLoop();
    },
    destroy() {
      stopLoop();
      root && root.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
      if (stage) {
        stage.removeEventListener("touchstart", onTouchStart);
        stage.removeEventListener("touchmove", onTouchMove);
        stage.removeEventListener("touchend", onTouchEnd);
        stage.removeEventListener("touchcancel", onTouchCancel);
      }
      if (observer) { observer.disconnect(); observer = null; }
      if (resizeHandler) { window.removeEventListener("resize", resizeHandler); resizeHandler = null; }
      if (root) root.remove();
      root = null; ctx = null; state = null; canvas = null; c2d = null; rafId = null; touch = null;
    },
    pause,
    resume,
    onVisible,
    onFocus,
    restart,
    saveState() {
      if (!state) return null;
      state.paused = paused;
      state.over = over;
      return JSON.stringify(state);
    },
    loadState(raw) {
      let d = null;
      try { d = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { d = null; }
      const snakeOk = d && Array.isArray(d.snake) && d.snake.length >= 1 && d.snake.length <= CELLS * CELLS
        && d.snake.every((p) => p && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < CELLS && p.y < CELLS)
        && new Set(d.snake.map((p) => p.y * CELLS + p.x)).size === d.snake.length;
      const foodOk = d && d.food && Number.isInteger(d.food.x) && Number.isInteger(d.food.y)
        && d.food.x >= 0 && d.food.y >= 0 && d.food.x < CELLS && d.food.y < CELLS
        && !d.snake.some((p) => p.x === d.food.x && p.y === d.food.y);
      const ok = d && typeof d === "object" && snakeOk && foodOk && isUnitDir(d.dir)
        && Array.isArray(d.queue) && d.queue.every(isUnitDir)
        && Number.isFinite(d.score) && d.score >= 0 && !!SPEEDS[d.speed];
      if (!ok) {
        stopLoop();
        state = freshState("normal", false);
        paused = false; autoPaused = false; over = false;
        if (ctx) ctx.clearSave();
        renderStats(); renderControls(); showOverlay(null);
        resizeCanvas(); draw(); startLoop();
        return;
      }
      stopLoop();
      state = {
        v: 1,
        snake: d.snake.map((p) => ({ x: p.x, y: p.y })),
        dir: { x: d.dir.x, y: d.dir.y },
        queue: d.queue.slice(0, 2).map((p) => ({ x: p.x, y: p.y })),
        food: { x: d.food.x, y: d.food.y },
        score: Math.floor(d.score),
        speed: d.speed,
        wrap: d.wrap === true,
        paused: d.paused === true,
        over: false,
      };
      paused = state.paused;
      autoPaused = false;
      over = false;
      if (state.score > bestFor(state.speed)) {
        const rec = loadRecords(); rec[state.speed] = state.score; ctx.storage.saveRecords("snake", rec);
      }
      renderStats(); renderControls();
      resizeCanvas(); draw();
      if (paused) showOverlay("paused"); else { showOverlay(null); startLoop(); }
    },
    recordRows() {
      const rec = loadRecords();
      return SPEED_IDS.map((id) => ({ label: t(SPEEDS[id].labelKey), value: rec[id] ? String(rec[id]) : "—" }));
    },
  };
}
