// What a card looks like.
import { CARDS } from "../game/cards.js";

/** Names and chat come from people, so they never go into HTML as they are. */
export const safe = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const ICONS = {
  health: '<path d="M12 21C5 15.500 2.500 12 2.500 8.300 2.500 5.300 4.800 3 7.600 3c1.800 0 3.500.9 4.400 2.500C12.900 3.900 14.600 3 16.400 3c2.800 0 5.100 2.300 5.100 5.300 0 3.700-2.500 7.200-9.500 12.700z"/>',
  movement: '<path d="M7 2c2.500 0 4 2.200 4 5.200 0 2-.7 3.200-1.200 4.800H5.500C4.800 10.300 3.500 9 3.500 6.500 3.500 4 5 2 7 2zM5.600 13.500h4.200c.2 2-.5 3.700-2 3.700-1.600 0-2.300-1.700-2.200-3.700zM17 5.500c2 0 3.500 2 3.500 4.500 0 2.500-1.300 3.800-2 5.500h-4.300C13.700 13.900 13 12.700 13 10.700c0-3 1.500-5.200 4-5.200zM14.200 17h4.200c.1 2-.6 3.700-2.200 3.700-1.500 0-2.200-1.700-2-3.700z"/>',
  melee: '<path d="M21.500 2.500 20.700 8 11 17.300l1.800 1.800-1.500 1.500-2.700-2.700L5 21.500 2.500 19l3.600-3.600-2.700-2.700 1.500-1.500L6.700 13 16 3.300z"/>',
  range: '<path d="M12 1.500 14.200 6h-1.400v3.300a3 3 0 0 1 1.900 1.900H18V9.800l4.500 2.200-4.500 2.200v-1.400h-3.300a3 3 0 0 1-1.900 1.900V18h1.400L12 22.500 9.800 18h1.400v-3.300a3 3 0 0 1-1.900-1.900H6v1.400L1.500 12 6 9.800v1.400h3.300a3 3 0 0 1 1.900-1.900V6H9.800z"/>',
  rangePower: '<path d="M21.500 2.500 14 4.200l2.600 2.600L11 12.400 9.500 9.500 4 11l3 3-4.500 5.500 2 2L10 17l3 3 1.500-5.500-2.900-1.500 5.600-5.600L19.800 10z"/>',
  armor: '<path d="M12 2 3.500 5v6.500c0 5 3.400 8.700 8.500 10.500 5.100-1.800 8.500-5.500 8.500-10.500V5z"/>',
  attack: '<path d="M13.500 1.500 4 14h6.500L8.500 22.500 20 9.500h-7z"/>',
  poison: '<path d="M12 2s7 7.700 7 12.700A7 7 0 0 1 5 14.700C5 9.700 12 2 12 2z"/>',
  ability: '<path d="M12 1.500 14.600 9.400 22.500 12 14.600 14.600 12 22.500 9.400 14.600 1.500 12 9.400 9.400z"/>',
  column: '<path d="M4 2h16v3.500h-2V8H6V5.500H4zM7 9.500h2.200V17H7zM10.900 9.500h2.200V17h-2.200zM14.800 9.500H17V17h-2.200zM6 18.500h12V20h2v2.500H4V20h2z"/>',
  disabled: '<path fill-rule="evenodd" d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z"/>',
};
export const icon = (kind) => `<svg class="i ${kind}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg>`;

/** Simple line drawings for buttons. */
const SIGNS = {
  menu: "M3 6h18M3 12h18M3 18h18",
  board: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  above: "M12 3v11m-4-4 4 4 4-4M4 16l8 5 8-5",
  map: "m2 6 6.700-3 6.600 3L22 3v15l-6.700 3-6.600-3L2 21zM8.700 3v15M15.300 6v15",
  table: "M12 2.500 20.500 7v10L12 21.500 3.500 17V7zM3.500 7 12 11.500 20.500 7M12 11.500v10",
  danger: "M12 3 2.500 20h19zM12 9.500v5M12 17.300v.2",
  behind: "M3 20 9 6h6l6 14M12 9v2m0 3v3",
  loud: "M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
  mute: "M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5m0-5-5 5",
  story: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6",
  undo: "M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3",
  redo: "m15 5 5 5-5 5M20 10H10a6 6 0 0 0 0 12h3",
  friend: "M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9S9 6 12 3zM12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  computer: "M7 7h10v10H7zM10 3v4m4-4v4m-4 10v4m4-4v4M3 10h4m-4 4h4m10-4h4m-4 4h4",
  together: "M8.500 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.300a3.500 3.500 0 0 1 0 6.500M18 14.500c2.500.7 4 2.600 4 5.500",
  guide: "M12 6c-2-1.500-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14",
  resume: "M7 4l13 8-13 8z",
  again: "M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5M10.500 9l5 3-5 3z",
  back: "M10 5l-7 7 7 7M3 12h18",
  close: "M5 5l14 14M19 5 5 19",
};
export const sign = (what) => `<svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS[what]}"/></svg>`;

const FACES = Object.values(CARDS).filter((c) => c.kind === "god").map((c) => c.id).sort();
/** A small painted portrait of a god. All of them share one picture, six in a row. */
export function face(id) {
  const n = FACES.indexOf(id);
  return `<span class="face ${CARDS[id].pantheon}" style="background-position:${(n % 6) * 20}% ${(Math.floor(n / 6) * 100) / 3}%"></span>`;
}
/** The same portrait for a drawing: where it is cut out of the shared picture, around the middle. */
export function portrait(id, size) {
  const n = FACES.indexOf(id);
  return { x: -size / 2, y: -size / 2, width: size, height: size, view: `${(n % 6) * 100} ${Math.floor(n / 6) * 100} 100 100` };
}
export const crest = (side) => `<img class="crest" src="art/ui/crest-${side}.webp" alt="" draggable="false">`;

const STATS = [
  ["health", "Health", "With no health left, the god falls."],
  ["movement", "Move", "How many hexes the god walks with one action."],
  ["melee", "Melee", "Damage to something on a hex next to the god."],
  ["range", "Range", "How many hexes away a ranged attack reaches. With 0 or 1 the god has none."],
  ["rangePower", "Range power", "Damage of a ranged attack."],
];

export function cardHtml(id, { tag = "button", extra = "", attributes = "", note = "" } = {}) {
  const c = CARDS[id];
  const god = c.kind === "god";
  const free = c.ability?.cost === 0 || c.shot || !c.ability;
  const side = c.pantheon === "norse" ? "Norse" : "Greek";
  return `<${tag} class="card ${c.pantheon} ${c.kind} ${extra}" data-card="${id}" ${attributes}>
    <span class="back" style="background-image:url(art/${god ? `${c.pantheon}Sky` : id}.webp)"></span>
    ${god ? `<img class="god" src="art/${id}.webp" alt="" draggable="false">` : ""}
    <span class="head"><h3${c.name.length > 13 ? ' class="long"' : ""}>${c.name}</h3><h5>${god ? c.title : `${side} power`}</h5></span>
    ${god ? `<ul class="stats">${STATS.map(([key, word, tip]) => `<li data-tip="${word}: ${tip}">${icon(key)}<b>${c[key]}</b><span>${word}</span></li>`).join("")}</ul>` : ""}
    <span class="text${c.text.length > 105 ? " full" : ""}">${god ? `<h4>${c.power}${free ? "" : '<i class="cost">1 action</i>'}</h4>` : ""}<p>${c.text}</p></span><span class="edge"></span>${note ? `<span class="lack">${note}</span>` : ""}</${tag}>`;
}

/** The card of a home, made like those of the gods. `health` is what it has left of `most`. */
export const homeCard = (side, { name, of, head, text }, health, most) => `<div class="card ${side} home">
    <span class="back" style="background-image:url(art/home-${side}.webp)"></span>
    <span class="head"><h3>${name}</h3><h5>${of}</h5></span>
    <ul class="stats"><li data-tip="At 0 the war is lost.">${icon("health")}<b>${health}</b><span>of ${most}</span></li></ul>
    <span class="text"><h4>${head}</h4><p>${text}</p></span><span class="edge"></span></div>`;

/** The same in a few lines, for a small screen. */
export function brief(id, note = "", state = "") {
  const c = CARDS[id];
  const numbers = c.kind === "god" ? STATS.map(([key, word, tip]) => `<span data-tip="${word}: ${tip}">${icon(key)}${c[key]}</span>`).join(" ") : "";
  return `<div class="brief ${c.pantheon}"><b>${c.name}</b>${numbers}<p>${c.kind === "god" ? `${c.power}: ` : ""}${c.text}</p>${note ? `<p class="lack">${note}</p>` : ""}${state}</div>`;
}
