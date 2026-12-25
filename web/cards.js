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
  disabled: '<path fill-rule="evenodd" d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z"/>',
};
export const icon = (kind) => `<svg class="i ${kind}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg>`;

const STATS = [
  ["health", "Health"],
  ["movement", "Move"],
  ["melee", "Melee"],
  ["range", "Range"],
  ["rangePower", "Ranged"],
];

export function cardHtml(id, { tag = "button", extra = "", attributes = "" } = {}) {
  const c = CARDS[id];
  const god = c.kind === "god";
  const free = c.ability?.cost === 0 || c.shot || !c.ability;
  const face = god
    ? `<ul class="stats">${STATS.map(([key, word]) => `<li title="${word}">${icon(key)}<b>${c[key]}</b><span>${word}</span></li>`).join("")}</ul>
       <div class="rule"><h4>${c.power}${free ? "" : '<i class="cost" title="Costs 1 action">1 action</i>'}</h4><p>${c.text}</p></div>`
    : `<div class="rule"><p>${c.text}</p></div>`;
  return `<${tag} class="card ${c.pantheon} ${c.kind} ${extra}" data-card="${id}" ${attributes}>
    <span class="back" style="background-image:url(art/${god ? `${c.pantheon}Sky` : id}.webp)"></span>
    ${god ? `<img class="god" src="art/${id}.webp" alt="" draggable="false">` : ""}
    <span class="text"><h3${c.name.length > 9 && god ? ' class="long"' : ""}>${c.name}</h3><h5>${god ? c.title : `${c.pantheon === "norse" ? "Norse" : "Greek"} power`}</h5>${face}</span></${tag}>`;
}
