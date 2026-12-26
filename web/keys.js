// The keyboard, for whoever has played a few times.

/** Every key and what it does, for the menu. The third part says at which tables. */
export const KEYS = [
  ["E", "End your turn, then pass it on"],
  ["Enter", "Confirm, when the menu at a hex has one answer"],
  ["U", "Undo"],
  ["Y", "Redo"],
  ["Space", "Skip what the other side does"],
  ["R", "Watch the last turn again", ({ online, players }) => online || players.some((p) => p?.computer)],
  ["1 to 9", "Choose a card in your hand"],
  ["G", "Choose your next god"],
  ["Esc", "Let go, or open the menu"],
  ["M", "Strategic map"],
  ["D", "On the map: where the enemy can strike"],
  ["V", "Look from above or from your side"],
  ["C", "Bring the camera back"],
  ["S", "Silence, or sound again"],
  ["T", "Write to the other player", ({ online }) => online],
];

/** `keys` maps a key to what it does while the game is `free`, `card(n)` gets the digits. */
export function onKeys({ free, escape, enter, keys, card }) {
  addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const { target } = event;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "Escape") {
      // In a field, it only leaves the field.
      if (target.closest?.("#hud input")) return target.blur();
      return escape();
    }
    if (target.closest?.("input, textarea, select") || event.repeat) return;
    const undo = (event.metaKey || event.ctrlKey) && !event.altKey && key === "z";
    if (!undo && (event.metaKey || event.ctrlKey || event.altKey)) return;
    // A button reached with the tab key takes these two itself.
    if ([" ", "Enter"].includes(key) && target.closest?.("button, a")) return;
    if (key === "Enter") return enter();
    if (!free()) return;
    const what = undo ? keys[event.shiftKey ? "y" : "u"] : /^[1-9]$/.test(key) ? () => card(Number(key)) : Object.hasOwn(keys, key) ? keys[key] : null;
    if (!what) return;
    event.preventDefault();
    what(event);
  });
}

// Two fingers on a trackpad in Safari, which tells only wheels to Chrome's pages.
let before = 1;
addEventListener("gesturestart", (event) => {
  before = 1;
  event.preventDefault();
}, { passive: false });
addEventListener("gesturechange", (event) => {
  if (event.defaultPrevented) return; // the Mac app does the same
  event.preventDefault();
  const deltaY = -100 * Math.log(event.scale / before);
  before = event.scale;
  const { clientX, clientY } = event;
  document.elementFromPoint(clientX, clientY)?.dispatchEvent(new WheelEvent("wheel", { deltaY, clientX, clientY, ctrlKey: true, bubbles: true, cancelable: true }));
}, { passive: false });
