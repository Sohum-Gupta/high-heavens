// What this browser remembers from one visit to the next. Where nothing may be
// kept, as in some private windows, everything still works until the page closes.

export function recall(key, other = null) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? other;
  } catch {
    return other;
  }
}
export function keep(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Then it has to be chosen again.
  }
}

const OPEN = "high-heavens-open";
/** The kind of game on this device that this page has open, also after a reload. */
export function openGame() {
  try {
    return sessionStorage.getItem(OPEN);
  } catch {
    return null;
  }
}
export function setOpenGame(kind) {
  try {
    if (kind) sessionStorage.setItem(OPEN, kind);
    else sessionStorage.removeItem(OPEN);
  } catch {
    // Then a reload leads to the start page.
  }
}
