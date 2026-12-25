// How things look on the strategic map: everything here answers with SVG. A hex
// has a radius of 100, and whatever stands on it is drawn around its middle.
import { BASES, CENTRAL, HEXES, INVOKING } from "../../game/board.js";
import { CARDS } from "../../game/cards.js";
import { ICONS, portrait } from "../cards.js";
import { name } from "../words.js";

const HALF = 100 * Math.sqrt(3) / 2;
/** Where a hex lies when Asgard is on the left. */
export const PLACES = Object.fromEntries(HEXES.map(({ id, r, x }) => [id, { x: (x - 9) * HALF, y: (r - 2) * 150 }]));
/** The sheet of parchment, a little larger than the board. */
export const SHEET = { x: 1235, y: 526 };

const corner = (i, radius = 100) => {
  const a = (Math.PI / 3) * i + Math.PI / 6;
  return [Math.cos(a) * radius, Math.sin(a) * radius];
};
const at = (n) => n.toFixed(1);
export const hexPath = ({ x, y }, radius = 100) =>
  `M${Array.from({ length: 6 }, (_, i) => corner(i, radius)).map(([a, b]) => `${at(x + a)} ${at(y + b)}`).join("L")}Z`;

/** The line around a group of hexes. */
export function outline(hexes) {
  const inside = new Set([...hexes].map((hex) => `${Math.round(PLACES[hex].x)},${Math.round(PLACES[hex].y)}`));
  let path = "";
  for (const hex of hexes) {
    const { x, y } = PLACES[hex];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * (i + 1);
      if (inside.has(`${Math.round(x + Math.cos(a) * 2 * HALF)},${Math.round(y + Math.sin(a) * 150 / Math.sin(Math.PI / 3))}`)) continue;
      const [p, q] = [corner(i), corner(i + 1)];
      path += `M${at(x + p[0])} ${at(y + p[1])}L${at(x + q[0])} ${at(y + q[1])}`;
    }
  }
  return path;
}

export const symbol = (kind, size, x = 0, y = 0) =>
  `<g class="i ${kind}" transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})">${ICONS[kind]}</g>`;
const ring = (r, kind = "") => `<circle r="${r}" class="${kind}"/>`;
const around = (n, draw) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${draw(i)}</g>`).join("");

/** The parchment, the painted heavens cut into hexes, and the signs on them. */
export function land() {
  const all = (radius) => HEXES.map(({ id }) => hexPath(PLACES[id], radius)).join("");
  const put = (hex, what) => `<g transform="translate(${at(PLACES[hex].x)} ${at(PLACES[hex].y)})">${what}</g>`;
  const seal = `<g class="seal">${ring(56)}${ring(74)}${around(12, (i) => `<path d="M0-61v-8"${i % 2 ? ' transform="skewX(24)"' : ""}/>`)}</g>`;
  const star = `<g class="star">${ring(47)}${around(16, (i) => `<path d="M0-53v${i % 2 ? -8 : -15}"/>`)}${symbol("attack", 62)}</g>`;
  return `
    <image class="parchment" href="art/map/sheet.webp" x="${-SHEET.x}" y="${-SHEET.y}" width="${SHEET.x * 2}" height="${SHEET.y * 2}" preserveAspectRatio="none"/>
    <path class="under" d="${all(106)}"/>
    <image href="art/map/heavens.webp" x="-880" y="-404" width="1760" height="808" preserveAspectRatio="none" clip-path="url(#map-hexes)"/>
    <path class="gold" d="${CENTRAL.map((hex) => hexPath(PLACES[hex], 97)).join("")}"/>
    ${INVOKING.map((hexes, seat) => `<path class="entry seat${seat}" d="${hexes.map((hex) => hexPath(PLACES[hex], 97)).join("")}"/>`).join("")}
    ${BASES.map((hex, seat) => `<path class="home seat${seat}" d="${hexPath(PLACES[hex], 97)}"/>`).join("")}
    <path class="rim" d="${all(93.5)}"/>
    <path class="gold-rim" d="${CENTRAL.map((hex) => hexPath(PLACES[hex], 92.5)).join("")}"/>
    ${INVOKING.flatMap((hexes, seat) => hexes.map((hex) => put(hex, `<g class="seat${seat}">${seal}</g>`))).join("")}
    ${CENTRAL.map((hex) => put(hex, star)).join("")}`;
}
export const defs = () => `
  <clipPath id="map-hexes"><path d="${HEXES.map(({ id }) => hexPath(PLACES[id], 97)).join("")}"/></clipPath>
  <clipPath id="map-face"><circle r="47"/></clipPath>
  <filter id="map-stone" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".17 .33 .08 0 .05 .17 .33 .08 0 .06 .17 .33 .08 0 .1 0 0 0 1 0"/></filter>
  <filter id="map-held" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .3 .1 0 .06 .22 .32 .1 0 .02 .3 .4 .25 0 .16 0 0 0 1 0"/></filter>
  <radialGradient id="map-shade"><stop offset=".72" stop-color="#05060f" stop-opacity=".62"/><stop offset="1" stop-color="#05060f" stop-opacity="0"/></radialGradient>
  <radialGradient id="map-gold"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".85"/><stop offset="1" stop-color="#c8872f" stop-opacity=".55"/></radialGradient>`;

/** A number with its sign, on a small dark plate. */
const pill = (kind, n, x, y) =>
  `<g class="pill ${kind}" transform="translate(${x} ${y})"><rect x="-27" y="-16" width="54" height="32" rx="16"/>${symbol(kind, 23, -11)}<text x="12" y="8.500">${n}</text></g>`;

/** A god as a medallion: face, health all around it, name, what it carries, and the trap that holds it. */
export function medal(god, trap = 0) {
  const { pantheon, health: full } = CARDS[god.id];
  const { x, y, width, height, view } = portrait(god.id, 100);
  const face = (more = "") => `<g clip-path="url(#map-face)"${more}><svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${view}"><image href="art/portraits.webp" width="600" height="400"/></svg></g>`;
  const frame = `<image href="art/ui/ring-${pantheon}.webp" x="-57" y="-57" width="114" height="114"/>`;
  const plate = (x, text) => `<rect class="plate" x="${x}" y="48" width="${68 - x}" height="29" rx="8"/><text class="name" x="${(x + 68) / 2 + (x < -60 ? 0 : 5)}" y="69" ${text.length > 9 ? 'textLength="100" lengthAdjust="spacingAndGlyphs"' : ""}>${text}</text>`;
  if (god.fallen)
    return `<g class="medal fallen ${pantheon}"><g transform="translate(0 -12) scale(.82) rotate(-14)"><circle r="72" fill="url(#map-shade)"/>${face(' filter="url(#map-stone)"')}${frame}<path class="crack" d="M-34-31-12-14-19 2 6 13 0 27 24 38"/></g>${plate(-68, name(god.id))}</g>`;
  const dots = "0.86 0.14 ";
  const held = god.disabled !== null;
  return `<g class="medal ${pantheon}">
    <g transform="translate(0 -12)">
      <circle r="84" fill="url(#map-shade)"/><circle class="back" r="68"/>
      <circle class="lost" r="62" pathLength="${full}" stroke-dasharray="${dots}" transform="rotate(-90)"/>
      ${god.health ? `<circle class="left" r="62" pathLength="${full}" stroke-dasharray="${dots.repeat(Math.min(god.health, full))}0 ${full * 2}" transform="rotate(-90)"/>` : ""}
      ${face(held ? ' filter="url(#map-held)"' : "")}${frame}<circle class="aim" r="70"/>
      ${held ? `<g class="held">${ring(24)}${symbol("disabled", 32)}</g>` : ""}
    </g>
    ${plate(-52, name(god.id))}
    <g class="heart">${symbol("health", 50, -58, 58)}<text x="-58" y="64">${god.health}</text></g>
    ${god.armor ? pill("armor", god.armor, 56, -64) : ""}${god.attack ? pill("attack", god.attack, 66, -28) : ""}${god.poison ? pill("poison", god.poison, -56, -64) : ""}${trap ? pill("disabled", trap, -66, -28) : ""}
  </g>`;
}

/** What lies on a hex: a trap, a column, or bonuses that a fallen god dropped. */
export function lying({ armor = 0, attack = 0, trap = 0, arch = 0 }, { snare = false, god = false, held = false } = {}) {
  const picture = (what, size, y = 0) => `<image href="art/map/${what}.webp" x="${-size / 2}" y="${y - size / 2}" width="${size}" height="${size}"/>`;
  return `${trap ? picture(snare ? "snare" : "trap", god ? 192 : 150, god ? -12 : -6) + (held ? "" : pill("disabled", trap, god ? -66 : 0, god ? -28 : 56)) : ""}
    ${arch ? picture("column", 158, -14) + pill("column", arch, 0, 64) : ""}
    ${armor ? pill("armor", armor, attack ? -30 : 0, god ? -66 : 0) : ""}${attack ? pill("attack", attack, armor ? 30 : 0, god ? -66 : 0) : ""}`;
}

/** One of the two homes, with what it can still take. */
export function home(seat, n) {
  const what = ["asgard", "olympus"][seat];
  const fallen = n <= 0;
  return `<g class="keep seat${seat}${n < 10 ? " low" : ""}">
    <image href="art/map/${what}.webp" x="-96" y="-114" width="192" height="192" ${fallen ? 'filter="url(#map-stone)" transform="rotate(9) translate(0 14) scale(1 .8)"' : ""}/>
    <rect class="plate" x="-60" y="50" width="120" height="33" rx="9"/><rect class="bar" x="-56" y="54" width="${(112 * Math.max(0, Math.min(30, n))) / 30}" height="25" rx="6"/>
    <text y="76">${n}</text></g>`;
}
