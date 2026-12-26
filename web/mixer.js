// The little panel for music and effects: how loud each is, and off. The button
// in the game opens it, and so does one on the start page. S silences everything.
import { sign } from "./cards.js";
import { MUSIC, musicLevel, refresh, setMusicLevel } from "./music.js";
import { USUAL, setSound, setSoundLevel, sound, soundLevel, soundOn } from "./sound.js";

const ROWS = {
  music: { name: "Music", usual: MUSIC, get: musicLevel, set: setMusicLevel },
  effects: { name: "Effects", usual: USUAL, get: soundLevel, set: setSoundLevel },
};
const before = {}; // how loud it was until it was turned off

const button = document.createElement("button");
button.id = "sound";
button.dataset.tip = "Music and effects (S for silence)";
button.setAttribute("aria-label", "Music and effects");
button.setAttribute("aria-expanded", "false");
const panel = document.createElement("div");
panel.id = "mixer";
panel.setAttribute("role", "dialog");
panel.setAttribute("aria-label", "Music and effects");
panel.hidden = true;
panel.innerHTML = `${Object.entries(ROWS).map(([id, { name }]) =>
  `<div data-row="${id}"><button aria-label="${name}"></button><label for="level-${id}">${name}</label><input id="level-${id}" type="range" min="0" max="100" step="5"></div>`).join("")}
  <button class="all"></button>`;
document.body.append(button, panel);

let opener = null; // the button it belongs to at the moment
const heard = (id) => soundOn() && ROWS[id].get() > 0;
/** Something is to be heard. */
export const audible = () => heard("music") || heard("effects");

function draw() {
  for (const [id, { name, get }] of Object.entries(ROWS)) {
    const row = panel.querySelector(`[data-row="${id}"]`);
    const slider = row.querySelector("input");
    const n = heard(id) ? Math.round(get() * 100) : 0;
    slider.value = n;
    slider.style.setProperty("--part", `${n}%`);
    slider.setAttribute("aria-valuetext", n ? `${n} percent` : "off");
    const off = row.querySelector("button");
    off.innerHTML = sign(n ? "loud" : "mute");
    off.dataset.tip = `Turn ${name.toLowerCase()} ${n ? "off" : "on"}`;
    off.setAttribute("aria-pressed", String(n > 0));
  }
  panel.querySelector(".all").textContent = audible() ? "Silence" : "Sound on";
  button.innerHTML = sign(audible() ? "loud" : "mute");
  dispatchEvent(new Event("mixer"));
}
/** One of the two becomes so loud. Whoever moves a slider wants to hear something. */
function turn(id, n) {
  if (!soundOn()) {
    // Out of the silence comes only what was asked for.
    for (const [other, row] of Object.entries(ROWS)) if (other !== id && row.get()) {
      before[other] = row.get();
      row.set(0);
    }
    setSound(true);
  }
  if (!n && ROWS[id].get()) before[id] = ROWS[id].get();
  ROWS[id].set(n);
  refresh();
  draw();
}
/** Everything off, or back to how it was. */
export function silence(quiet = audible()) {
  if (!quiet && !Object.values(ROWS).some((row) => row.get()))
    for (const [id, row] of Object.entries(ROWS)) row.set(before[id] ?? row.usual);
  setSound(!quiet);
  refresh();
  draw();
  return !quiet;
}

function place() {
  const at = opener.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = panel;
  const beside = at.right + 10 + w < innerWidth ? at.right + 10 : Math.max(8, at.left - 10 - w);
  panel.style.left = `${beside}px`;
  panel.style.top = `${Math.max(8, Math.min(at.top, innerHeight - h - 8))}px`;
}
export function closeMixer() {
  if (panel.hidden) return false;
  panel.hidden = true;
  button.setAttribute("aria-expanded", "false");
  if (panel.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  return true;
}
/** Opens beside a button, or closes when it is open. */
export function toggleMixer(by) {
  if (closeMixer()) return;
  opener = by;
  panel.hidden = false;
  if (by === button) button.setAttribute("aria-expanded", "true");
  draw();
  place();
}

button.addEventListener("click", () => toggleMixer(button));
panel.addEventListener("input", ({ target }) => {
  turn(target.id.slice("level-".length), Number(target.value) / 100);
});
// How loud a blow is now.
panel.addEventListener("change", ({ target }) => target.id === "level-effects" && sound("hit"));
panel.addEventListener("click", ({ target }) => {
  const pressed = target.closest("button");
  if (!pressed) return;
  if (pressed.className === "all") return silence();
  const { row } = pressed.parentElement.dataset;
  turn(row, heard(row) ? 0 : ROWS[row].get() || before[row] || ROWS[row].usual);
});
document.addEventListener("pointerdown", ({ target }) => {
  if (!panel.hidden && !panel.contains(target) && !opener?.contains(target)) closeMixer();
}, true);
addEventListener("resize", closeMixer);
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && closeMixer()) return event.stopImmediatePropagation();
  const typing = event.target.closest?.('input:not([type="range"], [type="radio"])') || event.metaKey || event.ctrlKey || event.altKey;
  if (event.key.toLowerCase() === "s" && !typing && !event.repeat) silence();
}, true);
draw();
