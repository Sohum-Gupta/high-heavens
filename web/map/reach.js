// Where a god can go and what it can hit, for the strategic view. It asks the
// rules themselves, with nothing but what everybody at the table can see.
import { BASES, NEIGHBOURS } from "../../game/board.js";
import { CARDS } from "../../game/cards.js";
import { canAct, reach, stat, strength } from "../../game/state.js";
import { walks } from "../../game/travel.js";

/** What is raised for this turn only counts for the side whose turn it is. */
const asSeen = (view, seat) =>
  seat === view.turn.seat ? view : { ...view, turn: { ...view.turn, fury: 0, boost: {}, used: [] } };

/** The hexes a god hits from where it stands, by melee or from afar. */
function hits(s, god) {
  const { shot } = CARDS[god.id];
  const found = new Set(strength(s, god, stat(s, god, "melee")) > 0 ? NEIGHBOURS[god.hex] : []);
  const range = stat(s, god, "range");
  // A range of 1 is only the melee reach printed again.
  if (range > 1) {
    const ready = shot && !s.turn.used.includes(god.id) && shot.when?.(s) !== false;
    if (strength(s, god, stat(s, god, "rangePower")) > 0) for (const hex of reach(s, god.hex, range).keys()) found.add(hex);
    if (ready) for (const hex of reach(s, god.hex, shot.range ?? range).keys()) found.add(hex);
  }
  found.delete(BASES[god.seat]);
  return found;
}

/**
 * `go`: where the god can walk with one action. `hit`: what it can strike from
 * where it stands. `later`: what else it can strike after that walk.
 */
export function reachOf(view, id) {
  const god = view.gods[id];
  const none = { go: new Set(), hit: new Set(), later: new Set() };
  const s = asSeen(view, god?.seat);
  if (!god || !canAct(s, god)) return none;
  const go = new Set(walks(s, god, stat(s, god, "movement")).map((path) => path.hex));
  go.delete(god.hex);
  const hit = hits(s, god);
  const later = new Set();
  for (const hex of go) {
    const there = { ...god, hex };
    for (const far of hits({ ...s, gods: { ...s.gods, [id]: there } }, there)) if (!hit.has(far)) later.add(far);
  }
  return { go, hit, later };
}

/**
 * Which enemies of a seat can strike each hex, if each of them may walk once
 * first. Shots that a god makes once a turn count; other abilities and cards do not.
 */
export function threats(view, seat) {
  const found = new Map();
  for (const god of Object.values(view.gods)) {
    if (god.seat === seat || god.fallen) continue;
    const { hit, later } = reachOf(view, god.id);
    for (const hex of [...hit, ...later]) found.set(hex, [...(found.get(hex) ?? []), god.id]);
  }
  return found;
}
/** How many of them. */
export const dangers = (view, seat) => new Map([...threats(view, seat)].map(([hex, ids]) => [hex, ids.length]));
