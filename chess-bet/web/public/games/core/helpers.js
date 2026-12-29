// Небольшие общие помощники для новых офлайн-игр. Ядро оболочки от них не зависит.
export function el(tag, cls = "", text = "") {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export function btn(cls, text, action, label) {
  const node = el("button", cls, text);
  node.type = "button";
  if (action) node.dataset.action = action;
  if (label) node.setAttribute("aria-label", label);
  return node;
}

export function stat(label, value = "—") {
  const box = el("div", "hmg-stat");
  const l = el("span", "hmg-stat-label", label);
  const v = el("span", "hmg-stat-value", value);
  box.append(l, v);
  return { box, value: v };
}

export function fmtTime(total) {
  const s = Math.max(0, Math.floor(Number(total) || 0));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  const h = Math.floor(m / 60);
  if (h) return `${h}:${String(m % 60).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function modalOpen() {
  return !!document.querySelector(".hmg-modal-backdrop, .hmg-end-backdrop");
}
