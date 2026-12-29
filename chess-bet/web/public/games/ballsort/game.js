// Ball Sort — offline UI built on the shared games player shell.
import {
  BALLS, CAPACITY, activeStreak, applyDailyCompletion, canMove, cloneTubes, dailyPuzzle,
  dateKey, isDateKey, isSolved, levelColors, levelPuzzle, normalizeHistory,
  normalizeProgress, normalizeTubes, tubeIsComplete,
} from "./logic.js";
import { el, fmtTime, stat } from "../core/helpers.js";

function nowMs() {
  return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
}

function ballSignature(tubes) {
  return tubes.flat().slice().sort((a, b) => a - b).join(",");
}

export function createBallSort() {
  let root = null, ctx = null;
  let tabsEl = null, tabLevel = null, tabDaily = null, metaEl = null;
  let statsEl = null, movesStat = null, timeStat = null, streakStat = null;
  let statusEl = null, winEl = null, winTitle = null, winText = null, sharePreview = null;
  let shareBtn = null, nextBtn = null, shareStatusEl = null;
  let tubesEl = null, hintEl = null;
  let state = null, progress = null;
  let selected = -1, paused = false, destroyed = false, shareStatus = "";
  let timerId = null, timerStart = null;

  const t = (key, params) => (ctx && ctx.i18n ? ctx.i18n.t(key, params) : key);

  function todayKey() { return dateKey(new Date()); }

  function makeLevel(level) {
    const n = Math.max(1, Math.floor(Number(level) || 1));
    const puzzle = levelPuzzle(n);
    return {
      level: n,
      startTubes: cloneTubes(puzzle.startTubes),
      tubes: cloneTubes(puzzle.tubes),
      history: [],
      elapsedMs: 0,
      won: false,
    };
  }

  function makeDaily(day) {
    const puzzle = dailyPuzzle(day);
    return {
      date: day,
      startTubes: cloneTubes(puzzle.startTubes),
      tubes: cloneTubes(puzzle.tubes),
      history: [],
      elapsedMs: 0,
      won: false,
    };
  }

  function freshState() {
    return {
      v: 1,
      activeMode: "level",
      level: makeLevel(progress.unlocked),
      daily: makeDaily(todayKey()),
    };
  }

  function activeGame() { return state ? state[state.activeMode] : null; }

  function ensureDailyToday() {
    if (!state) return false;
    const today = todayKey();
    if (!state.daily || state.daily.date !== today) {
      state.daily = makeDaily(today);
      return true;
    }
    return false;
  }

  function loadProgress() {
    progress = normalizeProgress(ctx.storage.loadRecords("ballsort"));
  }

  function saveProgress() {
    ctx.storage.saveRecords("ballsort", progress);
  }

  function currentElapsed() {
    const g = activeGame();
    if (!g) return 0;
    if (timerStart === null) return g.elapsedMs;
    return g.elapsedMs + Math.max(0, nowMs() - timerStart);
  }

  function clearTimer() {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
    timerStart = null;
  }

  function accumulate() {
    const g = activeGame();
    if (g && timerStart !== null) {
      g.elapsedMs += Math.max(0, nowMs() - timerStart);
    }
    clearTimer();
  }

  function startTimer() {
    if (destroyed || paused || !state || timerId !== null) return;
    const g = activeGame();
    if (!g || g.won) return;
    timerStart = nowMs();
    timerId = setInterval(() => {
      if (!destroyed) renderStats();
    }, 500);
  }

  function formatTime(ms) {
    return fmtTime(Math.floor(Math.max(0, ms) / 1000));
  }

  function phaseLabel() {
    const g = activeGame();
    if (!g) return "";
    return state.activeMode === "daily"
      ? t("ballsort.dailyMeta", { date: g.date })
      : t("ballsort.levelMeta", { level: g.level, colors: levelColors(g.level) });
  }

  function announce(message) {
    if (statusEl) statusEl.textContent = message || "";
  }

  function setShareStatus(message) {
    shareStatus = message || "";
    if (shareStatusEl) shareStatusEl.textContent = shareStatus;
  }

  function shareUrl() {
    const mode = state.activeMode === "daily" ? "daily" : "level";
    return `https://himeet.online/offline-games/?game=ballsort&mode=${mode}`;
  }

  function shareLines(g) {
    const isDaily = state.activeMode === "daily";
    const day = isDaily ? g.date : todayKey();
    const streak = activeStreak(progress.daily, day);
    const lines = [
      isDaily ? t("ballsort.shareTitleDaily") : t("ballsort.shareTitleLevel", { level: g.level }),
      t("ballsort.shareDate", { date: day }),
      t("ballsort.shareMoves", { moves: g.history.length }),
      t("ballsort.shareTime", { time: formatTime(g.elapsedMs) }),
      t("ballsort.shareStreak", { streak }),
      t("ballsort.shareAppLink", { url: "https://himeet.online" }),
      t(isDaily ? "ballsort.sharePuzzleDaily" : "ballsort.sharePuzzleLevel", { url: shareUrl() }),
    ];
    return lines;
  }

  function currentShareText() {
    if (!sharePreview) return "";
    return Array.from(sharePreview.children).map((n) => n.textContent || "").filter(Boolean).join("\n");
  }

  async function copyText(text) {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      return document.execCommand("copy");
    } finally {
      ta.remove();
    }
  }

  async function onShare() {
    const g = activeGame();
    if (!g || !g.won) return;
    const text = currentShareText();
    if (!text) return;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        try {
          await navigator.share({ title: t("ballsort.title"), text });
          setShareStatus(t("ballsort.shared"));
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      const ok = await copyText(text);
      if (!ok) throw new Error("copy failed");
      setShareStatus(t("ballsort.copied"));
    } catch {
      setShareStatus(t("ballsort.copyFailed"));
    }
  }

  function buildDom(container) {
    root = el("div", "hmg-bs");
    tabsEl = el("div", "hmg-bs-tabs");
    tabsEl.setAttribute("role", "group");
    tabsEl.setAttribute("aria-label", t("ballsort.modeLabel"));
    tabLevel = el("button", "hmg-bs-tab");
    tabLevel.type = "button";
    tabLevel.addEventListener("click", () => switchMode("level"));
    tabDaily = el("button", "hmg-bs-tab");
    tabDaily.type = "button";
    tabDaily.addEventListener("click", () => switchMode("daily"));
    tabsEl.append(tabLevel, tabDaily);
    metaEl = el("p", "hmg-bs-meta");

    statsEl = el("div", "hmg-stats");
    movesStat = stat(t("ballsort.moves"), "0");
    timeStat = stat(t("ballsort.time"), "0:00");
    streakStat = stat(t("ballsort.streak"), "0");
    statsEl.append(movesStat.box, timeStat.box, streakStat.box);

    statusEl = el("p", "hmg-bs-status");
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");

    winEl = el("section", "hmg-bs-win");
    winEl.hidden = true;
    winTitle = el("h4", "hmg-bs-win-title");
    winTitle.tabIndex = -1;
    winTitle.setAttribute("aria-live", "polite");
    winText = el("p", "hmg-bs-win-text");
    sharePreview = el("div", "hmg-bs-share-preview");
    sharePreview.setAttribute("dir", "auto");
    const actions = el("div", "hmg-bs-win-actions");
    shareBtn = el("button", "hmg-btn hmg-btn-primary", t("ballsort.share"));
    shareBtn.type = "button";
    shareBtn.addEventListener("click", () => { void onShare(); });
    nextBtn = el("button", "hmg-btn", t("ballsort.nextLevel"));
    nextBtn.type = "button";
    nextBtn.addEventListener("click", onNextLevel);
    actions.append(shareBtn, nextBtn);
    shareStatusEl = el("p", "hmg-bs-share-status");
    shareStatusEl.setAttribute("role", "status");
    shareStatusEl.setAttribute("aria-live", "polite");
    winEl.append(winTitle, winText, sharePreview, actions, shareStatusEl);

    tubesEl = el("div", "hmg-bs-tubes");
    tubesEl.setAttribute("role", "group");
    tubesEl.setAttribute("aria-label", t("ballsort.tubesLabel"));
    tubesEl.addEventListener("click", (e) => {
      const target = e.target.closest(".hmg-bs-tube");
      if (!target || !tubesEl.contains(target)) return;
      handleTubeTap(Number(target.dataset.index));
    });

    hintEl = el("p", "hmg-bs-hint", t("ballsort.hint"));
    root.append(tabsEl, metaEl, statsEl, statusEl, winEl, tubesEl, hintEl);
    container.appendChild(root);
  }

  function renderTabs() {
    const daily = state.activeMode === "daily";
    tabLevel.textContent = t("ballsort.modeLevels");
    tabDaily.textContent = t("ballsort.modeDaily");
    tabLevel.classList.toggle("is-active", !daily);
    tabDaily.classList.toggle("is-active", daily);
    tabLevel.setAttribute("aria-pressed", String(!daily));
    tabDaily.setAttribute("aria-pressed", String(daily));
    hintEl.textContent = t("ballsort.hint");
  }

  function renderMeta() {
    metaEl.textContent = phaseLabel();
  }

  function renderStats() {
    const g = activeGame();
    if (!g) return;
    movesStat.value.textContent = String(g.history.length);
    timeStat.value.textContent = formatTime(currentElapsed());
    const today = todayKey();
    streakStat.value.textContent = String(activeStreak(progress.daily, today));
  }

  function renderWin() {
    const g = activeGame();
    const show = !!(g && g.won);
    winEl.hidden = !show;
    nextBtn.hidden = !(show && state.activeMode === "level");
    shareStatusEl.textContent = shareStatus;
    if (!show) return;
    const isDaily = state.activeMode === "daily";
    winTitle.textContent = isDaily ? t("ballsort.winTitleDaily") : t("ballsort.winTitleLevel", { level: g.level });
    const moves = g.history.length;
    const time = formatTime(g.elapsedMs);
    if (isDaily) {
      winText.textContent = t("ballsort.winTextDaily", { moves, time, streak: activeStreak(progress.daily, g.date) });
    } else {
      winText.textContent = t("ballsort.winTextLevel", { level: g.level, moves, time });
    }
    sharePreview.textContent = "";
    for (const line of shareLines(g)) {
      sharePreview.appendChild(el("div", "hmg-bs-share-line", line));
    }
  }

  function renderTubes(preserveFocus = true) {
    if (!tubesEl) return;
    let focusIndex = null;
    if (preserveFocus && document.activeElement && tubesEl.contains(document.activeElement)) {
      const focused = document.activeElement.closest(".hmg-bs-tube");
      if (focused) focusIndex = Number(focused.dataset.index);
    }
    tubesEl.textContent = "";
    const g = activeGame();
    if (!g) return;
    g.tubes.forEach((tube, index) => {
      const complete = tubeIsComplete(tube);
      const cls = "hmg-bs-tube" + (selected === index ? " is-selected" : "") + (complete ? " is-complete" : "");
      const tubeBtn = el("button", cls);
      tubeBtn.type = "button";
      tubeBtn.dataset.index = String(index);
      tubeBtn.setAttribute("aria-pressed", String(selected === index));
      const topSymbol = tube.length ? BALLS[tube[tube.length - 1]].letter : "–";
      tubeBtn.setAttribute("aria-label", t("ballsort.tubeAria", { n: index + 1, count: tube.length, symbol: topSymbol }));
      const glass = el("span", "hmg-bs-glass");
      for (let slot = 0; slot < tube.length; slot++) {
        const ball = BALLS[tube[slot]] || BALLS[0];
        const node = el("span", "hmg-bs-ball", ball.letter);
        node.style.background = ball.bg;
        node.style.color = ball.fg;
        node.setAttribute("aria-hidden", "true");
        glass.appendChild(node);
      }
      tubeBtn.appendChild(glass);
      if (complete) {
        const check = el("span", "hmg-bs-check", "✓");
        check.setAttribute("aria-hidden", "true");
        tubeBtn.appendChild(check);
      }
      tubesEl.appendChild(tubeBtn);
    });
    if (focusIndex !== null && Number.isInteger(focusIndex)) {
      const nextFocus = tubesEl.children[focusIndex];
      if (nextFocus && nextFocus.focus) nextFocus.focus({ preventScroll: true });
    }
  }

  function renderAll() {
    if (!root || !state) return;
    renderTabs();
    renderMeta();
    renderStats();
    renderWin();
    renderTubes(false);
  }

  function saveAndSync() {
    if (ctx) {
      ctx.sync();
      ctx.save();
    }
  }

  function finishGame() {
    const g = activeGame();
    if (!g) return;
    accumulate();
    g.won = true;
    selected = -1;
    shareStatus = "";
    announce(t("ballsort.solvedAnnounce"));
    if (state.activeMode === "level") {
      progress.unlocked = Math.max(progress.unlocked, g.level + 1);
    } else {
      progress.daily = applyDailyCompletion(progress.daily, g.date);
    }
    saveProgress();
    renderAll();
    saveAndSync();
    if (winTitle && winTitle.focus) winTitle.focus({ preventScroll: true });
  }

  function tryMove(from, to) {
    const g = activeGame();
    if (!g || g.won || paused) return false;
    if (!canMove(g.tubes, from, to)) return false;
    const src = g.tubes[from];
    const ball = src.pop();
    g.tubes[to].push(ball);
    g.history.push({ from, to });
    selected = -1;
    if (isSolved(g.tubes)) {
      finishGame();
    } else {
      announce("");
      renderTubes();
      renderStats();
      saveAndSync();
    }
    return true;
  }

  function handleTubeTap(index) {
    if (!state || paused || destroyed) return;
    const g = activeGame();
    if (!g || g.won || !Number.isInteger(index) || !g.tubes[index]) return;
    if (selected === -1) {
      const tube = g.tubes[index];
      if (!tube.length) { announce(t("ballsort.pickNonEmpty")); return; }
      if (tubeIsComplete(tube)) { announce(t("ballsort.alreadySorted")); return; }
      selected = index;
      announce(t("ballsort.selected", { n: index + 1 }));
      renderTubes();
      return;
    }
    if (selected === index) {
      selected = -1;
      announce("");
      renderTubes();
      return;
    }
    if (canMove(g.tubes, selected, index)) {
      tryMove(selected, index);
      return;
    }
    const target = g.tubes[index];
    if (target.length && !tubeIsComplete(target)) {
      selected = index;
      announce(t("ballsort.selected", { n: index + 1 }));
      renderTubes();
      return;
    }
    announce(t("ballsort.invalidMove"));
  }

  function switchMode(mode) {
    if (!state || (mode !== "level" && mode !== "daily") || state.activeMode === mode) return;
    accumulate();
    state.activeMode = mode;
    selected = -1;
    paused = false;
    announce("");
    setShareStatus("");
    if (mode === "daily") ensureDailyToday();
    renderAll();
    startTimer();
    saveAndSync();
  }

  function onNextLevel() {
    if (!state || state.activeMode !== "level") return;
    const g = activeGame();
    if (!g || !g.won) return;
    const next = g.level + 1;
    progress.unlocked = Math.max(progress.unlocked, next);
    saveProgress();
    clearTimer();
    selected = -1;
    shareStatus = "";
    paused = false;
    state.level = makeLevel(next);
    announce("");
    renderAll();
    startTimer();
    saveAndSync();
  }

  function validateMode(raw, daily) {
    if (!raw || typeof raw !== "object") return null;
    const tubes = normalizeTubes(raw.tubes);
    const startTubes = normalizeTubes(raw.startTubes);
    if (!tubes || !startTubes || tubes.length !== startTubes.length) return null;
    if (ballSignature(tubes) !== ballSignature(startTubes)) return null;
    const elapsedMs = Number.isFinite(raw.elapsedMs) && raw.elapsedMs >= 0
      ? Math.min(raw.elapsedMs, 366 * 24 * 3600 * 1000)
      : 0;
    const won = raw.won === true || isSolved(tubes);
    const history = normalizeHistory(raw.history, tubes.length);
    if (daily) {
      if (!isDateKey(raw.date)) return null;
      return { date: raw.date, startTubes, tubes, history, elapsedMs, won };
    }
    if (!Number.isInteger(raw.level) || raw.level < 1 || raw.level > 9999) return null;
    return { level: raw.level, startTubes, tubes, history, elapsedMs, won };
  }

  function init(container, context) {
    ctx = context;
    destroyed = false;
    paused = false;
    selected = -1;
    shareStatus = "";
    loadProgress();
    state = freshState();
    if (context && context.initialMode === "daily") state.activeMode = "daily";
    buildDom(container);
    renderAll();
    startTimer();
  }

  function loadState(raw) {
    if (!state) return;
    clearTimer();
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== "object") throw new Error("bad state");
      const next = { v: 1, activeMode: parsed.activeMode === "daily" ? "daily" : "level" };
      const savedLevel = validateMode(parsed.level, false);
      if (savedLevel) {
        next.level = savedLevel;
        progress.unlocked = Math.max(progress.unlocked, savedLevel.level);
      } else {
        next.level = makeLevel(progress.unlocked);
      }
      const today = todayKey();
      const savedDaily = validateMode(parsed.daily, true);
      if (savedDaily && savedDaily.date === today) {
        next.daily = savedDaily;
      } else {
        next.daily = makeDaily(today);
      }
      state = next;
      selected = -1;
      paused = false;
      shareStatus = "";
      if (state.daily.won) {
        const before = JSON.stringify(progress.daily);
        progress.daily = applyDailyCompletion(progress.daily, state.daily.date);
        if (JSON.stringify(progress.daily) !== before) saveProgress();
      }
    } catch {
      state = freshState();
      selected = -1;
      paused = false;
      shareStatus = "";
    }
    renderAll();
    startTimer();
    if (ctx) ctx.sync();
  }

  function saveState() {
    if (!state) return null;
    const copyGame = (g) => g ? {
      ...g,
      startTubes: cloneTubes(g.startTubes),
      tubes: cloneTubes(g.tubes),
      history: g.history.map((m) => ({ from: m.from, to: m.to })),
    } : null;
    const snap = {
      v: 1,
      activeMode: state.activeMode,
      level: copyGame(state.level),
      daily: copyGame(state.daily),
    };
    const mode = state.activeMode;
    if (snap[mode] && timerStart !== null) {
      const g = state[mode];
      snap[mode].elapsedMs = g.elapsedMs + Math.max(0, nowMs() - timerStart);
    }
    return snap;
  }

  function pause() {
    if (!state) return;
    accumulate();
    paused = true;
  }

  function resume() {
    if (destroyed || !state) return;
    paused = false;
    const before = state.daily ? state.daily.date : null;
    const refreshed = state.activeMode === "daily" ? ensureDailyToday() : false;
    if (refreshed || before === null) {
      selected = -1;
      shareStatus = "";
      announce("");
      renderAll();
    }
    startTimer();
    renderStats();
    if (refreshed && ctx) ctx.save();
  }

  function canUndo() {
    const g = activeGame();
    return !!(g && !g.won && g.history.length > 0);
  }

  function undo() {
    const g = activeGame();
    if (!g || g.won || !g.history.length) return;
    const m = g.history[g.history.length - 1];
    const src = g.tubes[m.from], dst = g.tubes[m.to];
    if (!src || !dst || !dst.length || src.length >= CAPACITY) {
      g.history = [];
      renderTubes();
      saveAndSync();
      return;
    }
    g.history.pop();
    src.push(dst.pop());
    selected = -1;
    announce("");
    setShareStatus("");
    renderTubes();
    renderStats();
    saveAndSync();
  }

  function restart() {
    if (!state) return;
    clearTimer();
    if (state.activeMode === "daily") ensureDailyToday();
    const g = activeGame();
    if (!g) return;
    g.tubes = cloneTubes(g.startTubes);
    g.history = [];
    g.elapsedMs = 0;
    g.won = false;
    selected = -1;
    paused = false;
    shareStatus = "";
    announce("");
    renderAll();
    startTimer();
    if (ctx) ctx.sync();
    if (ctx) ctx.save();
  }

  function recordRows() {
    if (!progress) return [];
    const today = todayKey();
    const streak = activeStreak(progress.daily, today);
    return [
      { label: t("ballsort.recordsStreak"), value: String(streak) },
      { label: t("ballsort.recordsUnlocked"), value: String(progress.unlocked) },
      { label: t("ballsort.recordsDailyToday"), value: progress.daily.lastDate === today ? t("ballsort.yes") : t("ballsort.no") },
    ];
  }

  function destroy() {
    if (state) accumulate();
    destroyed = true;
    clearTimer();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    state = null;
    ctx = null;
    progress = null;
    tabsEl = tabLevel = tabDaily = metaEl = statsEl = movesStat = timeStat = streakStat = null;
    statusEl = winEl = winTitle = winText = sharePreview = shareBtn = nextBtn = shareStatusEl = null;
    tubesEl = hintEl = null;
  }

  return {
    init, loadState, saveState, pause, resume, restart, undo, canUndo, setMode: switchMode, recordRows, destroy,
  };
}
