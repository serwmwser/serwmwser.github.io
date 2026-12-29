// Синтез звука на устройстве через Web Audio API: сигналы дыхания, белый шум и звуки природы.
// Никаких аудиофайлов и сетевых запросов нет.
let ctx = null;
let master = null;
let masterVolume = 0.7;

export function audioSupported() {
  return typeof window !== "undefined" && Boolean(window.AudioContext || window.webkitAudioContext);
}

export async function ensureAudio() {
  if (!audioSupported()) return null;
  if (!ctx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = masterVolume;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    try { await ctx.resume(); } catch { /* пользователь ещё не разрешил звук */ }
  }
  return ctx;
}

export function setMasterVolume(value) {
  masterVolume = Math.max(0, Math.min(1, Number(value) || 0));
  if (master && ctx) master.gain.setTargetAtTime(masterVolume, ctx.currentTime, 0.03);
}

/** Короткий мягкий сигнал смены фазы дыхания или завершения сессии. */
export function playChime(kind = "phase") {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  const notes = kind === "done" ? [523.25, 659.25, 783.99] : kind === "start" ? [440] : [523.25];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.12);
    gain.gain.exponentialRampToValueAtTime(kind === "done" ? 0.22 : 0.16, now + i * 0.12 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + (kind === "done" ? 0.75 : 0.35));
    osc.connect(gain);
    gain.connect(master);
    osc.start(now + i * 0.12);
    osc.stop(now + i * 0.12 + (kind === "done" ? 0.8 : 0.4));
  });
}

function makeNoiseBuffer(audio, kind) {
  const seconds = 4;
  const length = Math.floor(audio.sampleRate * seconds);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  if (kind === "brown") {
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
  } else if (kind === "pink") {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
      b6 = white * 0.115926;
    }
  } else {
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

const PRESETS = {
  white: { buffer: "white", filters: [{ type: "lowpass", freq: 9000, q: 0.5 }], gain: 0.22 },
  pink: { buffer: "pink", filters: [{ type: "lowpass", freq: 7000, q: 0.5 }], gain: 0.36 },
  brown: { buffer: "brown", filters: [{ type: "lowpass", freq: 520, q: 0.5 }], gain: 0.5 },
  rain: { buffer: "white", filters: [{ type: "highpass", freq: 650, q: 0.4 }, { type: "lowpass", freq: 5200, q: 0.6 }], gain: 0.26 },
  ocean: { buffer: "brown", filters: [{ type: "lowpass", freq: 700, q: 0.5 }], gain: 0.48, lfo: { rate: 0.09, depth: 0.28 } },
  forest: { buffer: "pink", filters: [{ type: "bandpass", freq: 1500, q: 0.7 }], gain: 0.2, birds: true },
  wind: { buffer: "pink", filters: [{ type: "bandpass", freq: 520, q: 0.5 }], gain: 0.42, lfo: { rate: 0.11, depth: 0.22, filterDepth: 190 } },
  fireplace: { buffer: "brown", filters: [{ type: "lowpass", freq: 900, q: 0.5 }], gain: 0.48, crackle: true },
};

/** Спокойная синтезированная музыка: мягкие аккорды и редкие ноты без файлов и сети. */
function startSynthMusic(audio, destination) {
  const out = audio.createGain();
  out.gain.value = 0.16;
  out.connect(destination);
  const chord = [];
  [164.81, 196.0, 246.94].forEach((freq) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.value = 0.055;
    osc.connect(gain);
    gain.connect(out);
    osc.start();
    chord.push(osc, gain);
  });
  const melody = [329.63, 392.0, 440.0, 493.88, 587.33, 440.0, 392.0, 329.63];
  const activeNotes = new Set();
  let step = 0;
  const playNote = () => {
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.value = melody[step % melody.length];
    step += 1;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    osc.connect(gain);
    gain.connect(out);
    activeNotes.add(osc);
    osc.onended = () => { activeNotes.delete(osc); try { gain.disconnect(); } catch { /* уже отключено */ } };
    osc.start(now);
    osc.stop(now + 2.25);
  };
  const timer = setInterval(playNote, 1900);
  playNote();
  return () => {
    clearInterval(timer);
    activeNotes.forEach((osc) => { try { osc.stop(); } catch { /* уже остановлен */ } });
    activeNotes.clear();
    chord.forEach((node) => {
      try { node.stop?.(); } catch { /* уже остановлен */ }
      try { node.disconnect(); } catch { /* уже отключено */ }
    });
    try { out.disconnect(); } catch { /* уже отключено */ }
  };
}

/** Один проигрыватель фонового звука. Повторный play заменяет предыдущий звук. */
export function createSoundPlayer(onTimerEnd) {
  let currentId = null;
  let stopCurrent = null;
  let timerId = null;
  let deadline = 0;
  let timerTick = null;

  function clearGraph() {
    if (stopCurrent) { try { stopCurrent(); } catch { /* уже остановлено */ } stopCurrent = null; }
    currentId = null;
  }

  function clearTimer() {
    if (timerId) clearTimeout(timerId);
    if (timerTick) clearInterval(timerTick);
    timerId = null;
    timerTick = null;
    deadline = 0;
  }

  function startExtras(preset, nodeGroup) {
    const timers = new Set();
    const extras = [];
    const schedule = (fn, minMs, maxMs) => {
      const id = setTimeout(() => { timers.delete(id); if (currentId) { fn(); schedule(fn, minMs, maxMs); } }, minMs + Math.random() * (maxMs - minMs));
      timers.add(id);
    };
    if (preset.birds && ctx) {
      schedule(() => {
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = 2 + Math.floor(Math.random() * 2);
        for (let n = 0; n < notes; n += 1) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const at = now + n * 0.17;
          osc.type = "sine";
          osc.frequency.setValueAtTime(1800 + Math.random() * 500, at);
          osc.frequency.exponentialRampToValueAtTime(2500 + Math.random() * 700, at + 0.12);
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.09, at + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
          osc.connect(gain);
          gain.connect(nodeGroup);
          osc.start(at);
          osc.stop(at + 0.18);
          extras.push(osc);
        }
      }, 3500, 11000);
    }
    if (preset.crackle && ctx) {
      schedule(() => {
        if (!ctx) return;
        const now = ctx.currentTime;
        const length = Math.floor(ctx.sampleRate * 0.025);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
        const src = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        src.buffer = buffer;
        filter.type = "highpass";
        filter.frequency.value = 900 + Math.random() * 1200;
        gain.gain.value = 0.35 + Math.random() * 0.25;
        src.connect(filter); filter.connect(gain); gain.connect(nodeGroup);
        src.start(now);
        extras.push(src);
      }, 120, 1100);
    }
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
      extras.forEach((node) => { try { node.stop(); } catch { /* уже остановлен */ } });
    };
  }

  function startTimer(timerSeconds) {
    if (!(timerSeconds > 0)) return;
    deadline = Date.now() + timerSeconds * 1000;
    timerTick = setInterval(() => { if (deadline && Date.now() >= deadline) { clearTimer(); stop(); if (onTimerEnd) onTimerEnd(); } }, 500);
  }

  async function play(id, timerSeconds = 0) {
    if (id !== "music" && !PRESETS[id]) return false;
    const audio = await ensureAudio();
    if (!audio) return false;
    clearGraph();
    clearTimer();
    currentId = id;
    if (id === "music") {
      stopCurrent = startSynthMusic(audio, master);
      startTimer(timerSeconds);
      return true;
    }
    const preset = PRESETS[id];
    const source = audio.createBufferSource();
    source.buffer = makeNoiseBuffer(audio, preset.buffer);
    source.loop = true;
    let node = source;
    const filters = [];
    for (const f of preset.filters) {
      const filter = audio.createBiquadFilter();
      filter.type = f.type;
      filter.frequency.value = f.freq;
      filter.Q.value = f.q;
      node.connect(filter);
      node = filter;
      filters.push(filter);
    }
    const gain = audio.createGain();
    gain.gain.value = preset.gain;
    node.connect(gain);
    gain.connect(master);
    let lfo = null;
    let lfoGain = null;
    let filterLfoGain = null;
    if (preset.lfo) {
      lfo = audio.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = preset.lfo.rate;
      lfoGain = audio.createGain();
      lfoGain.gain.value = preset.lfo.depth;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      if (preset.lfo.filterDepth && filters.length) {
        filterLfoGain = audio.createGain();
        filterLfoGain.gain.value = preset.lfo.filterDepth;
        lfo.connect(filterLfoGain);
        filterLfoGain.connect(filters[0].frequency);
      }
      lfo.start();
    }
    source.start();
    const stopExtras = startExtras(preset, gain);
    stopCurrent = () => {
      stopExtras();
      try { source.stop(); } catch { /* уже остановлен */ }
      try { lfo?.stop(); } catch { /* уже остановлен */ }
      try { source.disconnect(); gain.disconnect(); filters.forEach((f) => f.disconnect()); lfo?.disconnect(); lfoGain?.disconnect(); filterLfoGain?.disconnect(); } catch { /* граф уже разобран */ }
    };
    startTimer(timerSeconds);
    return true;
  }

  function stop() {
    clearGraph();
    clearTimer();
  }

  return {
    play,
    stop,
    isPlaying: (id) => currentId === id,
    current: () => currentId,
    remainingMs: () => (deadline ? Math.max(0, deadline - Date.now()) : 0),
  };
}
