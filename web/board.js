// Draws the Heavens as one SVG. Positions are in board units: a hex is 100 wide.
import { BASES, CENTRAL, HEXES, INVOKING, hexAt } from "../game/board.js";
import { CARDS } from "../game/cards.js";
import { CHIP_ICONS, sigil } from "./sigils.js";
import { HOMES } from "./words.js";

const W = 100;
const SIDE = W / Math.sqrt(3);
export const at = (id) => {
  const { x, r } = hexAt(id);
  return { x: (x * W) / 2 + 60, y: r * SIDE * 1.5 + 100 };
};
const corners = (r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

const ring = (y, kind, w = 27) =>
  `<g class="ring ${kind}"><path d="M${-w} ${y}v4a${w} ${w * 0.36} 0 0 0 ${2 * w} 0v-4z"/><ellipse cy="${y}" rx="${w}" ry="${w * 0.36}"/></g>`;

const pill = (x, y, kind, n) =>
  `<g class="pill ${kind}" transform="translate(${x} ${y})"><rect x="-13" y="-8.500" width="26" height="17" rx="8.500"/><svg x="-11" y="-6" width="12" height="12" viewBox="0 0 16 16">${CHIP_ICONS[kind]}</svg><text x="6" y="4.500">${n}</text></g>`;

/** A god on its stack of rings, in the order the rulebook stacks them. */
function piece(god, ground, chosen) {
  const { x, y } = at(god.hex);
  const card = CARDS[god.id];
  if (god.fallen)
    return `<g class="god fallen side${god.seat}" data-god="${god.id}" transform="translate(${x} ${y + 14})"><g transform="rotate(-78)"><circle r="21"/><svg x="-14" y="-14" width="28" height="28" viewBox="0 0 48 48">${sigil(god.id, card.name)}</svg></g><text class="name" y="27">${card.name}</text></g>`;
  const stack = [
    ...Array(ground?.trap ?? 0).fill("black"),
    ...Array(god.health).fill("health"),
    ...Array(god.attack).fill("attack"),
    ...Array(god.armor).fill("armor"),
    ...Array(god.poison).fill("poison"),
    ...(god.disabled === null ? [] : ["black"]),
  ];
  const step = Math.min(4.2, 46 / stack.length);
  const foot = 30;
  const top = foot - stack.length * step;
  return `<g class="god side${god.seat}${chosen ? " chosen" : ""}${god.disabled === null && !ground?.trap ? "" : " stuck"}" data-god="${god.id}" transform="translate(${x} ${y})">
    <ellipse class="shade" cy="${foot + 5}" rx="34" ry="12"/>
    ${stack.map((kind, i) => ring(foot - i * step, kind)).join("")}
    <circle class="medal" cy="${top - 14}" r="22"/>
    <svg x="-14" y="${top - 28}" width="28" height="28" viewBox="0 0 48 48">${sigil(god.id, card.name)}</svg>
    ${pill(0, foot + 7, "health", god.health)}
    ${god.attack ? pill(-30, foot - 14, "attack", god.attack) : ""}
    ${god.armor ? pill(30, foot - 14, "armor", god.armor) : ""}
    ${god.poison ? pill(30, foot + 4, "poison", god.poison) : ""}
  </g>`;
}

function lying(hex, ground, underGod) {
  const { x, y } = at(hex);
  const list = [
    ...(underGod ? [] : Array(ground.trap).fill("black")),
    ...Array(ground.arch).fill("arch"),
    ...Array(ground.attack).fill("attack"),
    ...Array(ground.armor).fill("armor"),
  ];
  return `<g class="lying" transform="translate(${x} ${y})">${list.map((kind, i) => ring(22 - i * 5, kind, kind === "arch" ? 22 : 25)).join("")}</g>`;
}

function home(seat, health) {
  const { x, y } = at(BASES[seat]);
  const shape = seat
    ? '<path d="M-30-8 0-26 30-8zM-27-4h54v5h-54zM-23 3h7v20h-7zM-9 3h6v20h-6zM4 3h6v20H4zM16 3h7v20h-7zM-29 25h58v6h-58z"/>'
    : '<path d="M-32 0-14-24h28L32 0zM-26 4h52v24H8V14H-8v14h-18zM-20-26l-8-7 13 3zM20-26l8-7-13 3z"/>';
  return `<g class="home side${seat}" transform="translate(${x} ${y})"><title>${HOMES[seat]}</title>${shape}${pill(0, 40, "health", health)}</g>`;
}

/** `lit` maps a hex to the kind of thing that can happen there. */
export function drawBoard(view, { lit = new Map(), chosen = null } = {}) {
  const kindOf = (id) =>
    BASES.includes(id)
      ? "base"
      : CENTRAL.includes(id)
        ? "central"
        : INVOKING[0].includes(id)
          ? "invoke0"
          : INVOKING[1].includes(id)
            ? "invoke1"
            : "";
  const gods = Object.values(view.gods).sort(
    (a, b) => b.fallen - a.fallen || hexAt(a.hex).r - hexAt(b.hex).r,
  );
  const hexes = HEXES.map(({ id }) => {
    const { x, y } = at(id);
    const can = lit.get(id);
    return `<g class="hex ${kindOf(id)} ${can ?? ""}" data-hex="${id}" transform="translate(${x} ${y})"${can ? ' tabindex="0" role="button"' : ""}><polygon points="${corners(SIDE - 3)}"/>${can ? `<polygon class="lit" points="${corners(SIDE - 8)}"/>` : ""}</g>`;
  });
  return `<svg id="board" viewBox="0 28 1020 490" role="group" aria-label="The Heavens">${hexes.join("")}
    ${home(0, view.seats[0].base)}${home(1, view.seats[1].base)}
    <g class="pieces">${Object.entries(view.ground)
      .map(([hex, g]) =>
        lying(hex, g, gods.some((o) => o.hex === hex && !o.fallen)),
      )
      .join("")}
    ${gods.map((g) => piece(g, view.ground[g.hex], g.id === chosen)).join("")}</g></svg>`;
}
