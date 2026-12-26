// Keeps the screen on while two people play from two places: whoever waits for
// the other touches nothing for a while, and a dark screen would hide the move.

let wanted = false;
let lock = null;

async function ask() {
  if (!wanted || lock || document.hidden || !navigator.wakeLock) return;
  try {
    const one = (lock = await navigator.wakeLock.request("screen"));
    // The browser takes it back when the page is hidden.
    one.addEventListener("release", () => lock === one && (lock = null));
    if (!wanted) stayAwake(false);
  } catch {
    // Not allowed now, such as on a low battery. The screen does what it always does.
  }
}
export function stayAwake(yes) {
  wanted = yes;
  if (yes) return ask();
  lock?.release().catch(() => {});
  lock = null;
}
document.addEventListener("visibilitychange", ask);
