// What the table says to somebody who does not know the cards yet: what a card
// wants to be pointed at, why something cannot act, and how a god is doing.
import { INVOKING, NEIGHBOURS } from "../game/board.js";
import { CARDS } from "../game/cards.js";
import { groundAt, standingAt, standingGods } from "../game/state.js";
import { HOMES, SIDES, lack, name } from "./words.js";

const at = (view, hex) => name(standingAt(view, hex)?.id) || "it";

/** What to click for a power: at first, and once something was picked. */
const WANTS = {
  doubleAxe: "Choose the god who gets 2 attack.",
  battleAxe: "Choose the god who gets 1 attack.",
  kopis: "Choose the god who gets 1 attack.",
  armored: "Choose the god who gets 1 armor.",
  aresArmor: "Choose the god who gets 2 armor.",
  ringOfFire: "Choose the god to disable. The fire hits everything next to it.",
  snare: "Choose where to lay the trap.",
  disable: "Choose the enemy god to disable.",
  morph: "Choose the god whose place Loki takes.",
  norseEarthquake: "Choose the middle. Every hex next to it is hit too.",
  greekEarthquake: "Choose the middle. Every hex next to it is hit too.",
  thunderbolt: "Choose the middle. Every hex next to it is hit too.",
  pipes: "Choose an enemy god to drive back.",
  gifts: "Choose the god to move first.",
  ensorcel: "Choose the god to put the spell on.",
  columns: "Choose an empty hex for the first column.",
};
const THEN = {
  gifts: (view, hex) => `Choose where ${at(view, hex)} goes.`,
  ensorcel: (view, hex) => `Choose where the spell moves ${at(view, hex)}.`,
  hades: (view, hex) => `Choose where ${at(view, hex)} is pulled to.`,
};
/** For cards that ask once more after they were played. */
const AGAIN = {
  columns: "Now an empty hex for the second column.",
  pipes: "Choose another god to drive back, or press Done.",
  gifts: "Choose another god to move, or press Done.",
};
/** What to add when a hex already offers something, and more hexes may follow. */
const MORE = {
  freyr: " Or click a second enemy to split the damage.",
  poseidon: " Or click more gods to hit them too.",
};

const penned = (view, god) => view.seats[god.seat].entered < 2 && INVOKING[god.seat].includes(god.hex);

/** What to click next for the chosen god or card. */
export function prompt(view, id, picks) {
  if (picks.length) return THEN[id]?.(view, picks[0]) ?? "Choose the next lit hex.";
  if (view.decision.kind === "step") return AGAIN[id] ?? "Choose the next lit hex.";
  const god = view.gods[id];
  if (!god) return CARDS[id].kind === "god" ? `Choose a hex for ${name(id)} to enter on.` : (WANTS[id] ?? `Choose a hex for ${name(id)}.`);
  return penned(view, god) ? `${name(id)} has to wait here until you bring in a second god.` : `Choose a hex for ${name(id)}`;
}
/** The question over an open menu. */
export function question(view, id, more, elsewhere) {
  const hex = CARDS[id].kind === "god" ? `What should ${name(id)} do here?` : `Play ${name(id)} here?`;
  return `${hex}${(more && MORE[id]) || (more || elsewhere ? " Or choose another lit hex." : "")}`;
}

/** Why a power cannot be played, when it is neither actions nor chips. */
const FULL = "Every god on the board already has 2, which is the most.";
const NOWHERE = {
  doubleAxe: FULL,
  battleAxe: FULL,
  kopis: FULL,
  armored: FULL,
  aresArmor: FULL,
  morph: "Loki needs one of your other gods on the board to take its place.",
  disable: "There is no enemy god on the board.",
  pipes: "No enemy god can be driven back now.",
  gifts: "None of your gods can move now.",
  blessing: "Olympus still has all of its health.",
  odinsEye: "Your opponent has no cards in hand.",
  sickle: "Your opponent has no cards in hand.",
};
const NEEDS_A_GOD = ["doubleAxe", "battleAxe", "kopis", "armored", "aresArmor", "ringOfFire", "valkyrie", "ensorcel"];

/** When the turn of a side comes, as `seat` would say it. */
const turnOf = (side, seat) => (side === seat ? "your next turn" : `the next ${SIDES[side]} turn`);

/** Why `seat`, whose turn it is, can do nothing with a card or a god; null when there is nothing to say. */
export function why(view, id, seat) {
  const god = view.gods[id];
  const who = name(id);
  const { points } = view.turn;
  if (!god) {
    if (!view.seats[seat].hand?.includes(id)) return null;
    if (!points) return `No actions left. ${who} has to wait for your next turn.`;
    if (view.short[id]) return `${who}: ${lack(view.short[id]).toLowerCase()}.`;
    if (CARDS[id].kind === "god") return `The hexes behind your home are full. Move a god away to make room for ${who}.`;
    if (NEEDS_A_GOD.includes(id) && !standingGods(view).length) return "There is no god on the board yet.";
    return NOWHERE[id] ?? `${who} has no target now.`;
  }
  if (god.seat !== seat) return `${who} is an enemy. To attack, choose one of your own gods first.`;
  if (god.fallen) return `${who} has fallen, and is gone when your turn ends.`;
  const { trap } = groundAt(view, god.hex);
  if (trap) return `${who} is trapped. Let another god hit the trap for ${trap} to break it.`;
  if (god.disabled !== null) return `${who} is disabled until ${turnOf(god.disabled, seat)}.`;
  if (!points) return "No actions left. End your turn, or use a free ability.";
  return `${who} has nothing in reach now.`;
}

const RAISED = { movement: "movement", melee: "melee", range: "range", rangePower: "range power" };
/**
 * How a god on the board is doing, for the space beside its card: `counts` are
 * [icon, number, what it means], `notes` are [icon, words].
 */
export function condition(view, id, seat) {
  const god = view.gods[id];
  if (!god) return { counts: [], notes: [] };
  if (god.fallen) return { counts: [], notes: [["health", `Fallen. Gone when ${god.seat === seat ? "your" : `the ${SIDES[god.seat]}`} turn ends, or when stepped on.`]] };
  const { health, armor, poison, disabled } = god;
  const { boost, fury, used } = view.turn;
  const acting = view.turn.seat === god.seat;
  const attack = god.attack + (acting ? fury : 0);
  const { shot, ability, holds } = CARDS[id];
  const { trap } = groundAt(view, god.hex);
  const holder = standingGods(view).find((g) => g.seat !== god.seat && CARDS[g.id].holds && NEIGHBOURS[g.hex].includes(god.hex));
  const spent = view.spent.includes(id);
  return {
    counts: [
      ["health", `${health} of ${CARDS[id].health}`, "Health left. At 0 the god falls."],
      armor && ["armor", armor, `Armor: every hit takes ${armor} less. It does not help against poison.`],
      attack && ["attack", `+${attack}`, `Attack: every attack hits for ${attack} more.`],
      poison && ["poison", poison, `Poison: loses ${poison} health when ${turnOf(god.seat, seat)} begins.`],
    ].filter(Boolean),
    notes: [
      trap && ["disabled", `Trapped: ${trap} damage to the trap frees it`],
      disabled !== null && ["disabled", `Disabled until ${turnOf(disabled, seat)}`],
      holder && !holds && ["disabled", `${name(holder.id)} does not let it walk away`],
      acting && boost[id] && ["ability", `+1 ${RAISED[boost[id]]} this turn`],
      ((acting && used.includes(id) && (shot || ability)) || spent) && ["ability", `${CARDS[id].power}: used this ${spent ? "game" : "turn"}`],
    ].filter(Boolean),
  };
}

/** What a hex is, for one with nothing on it. */
export function placeName(hex, central) {
  const side = INVOKING.findIndex((hexes) => hexes.includes(hex));
  if (side >= 0) return `The gods of ${HOMES[side]} enter here.`;
  return central.includes(hex) ? "The middle of the Heavens. It looks grand, but has no rule of its own." : "";
}
