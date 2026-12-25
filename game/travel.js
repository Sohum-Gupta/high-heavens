// How gods get from one hex to another: by themselves, or pushed and pulled.
import { BASES, INVOKING, NEIGHBOURS, distance } from "./board.js";
import { CARDS } from "./cards.js";
import {
  fallenAt,
  groundAt,
  isOccupied,
  isTrapped,
  log,
  perish,
  place,
  standingAt,
  standingGods,
} from "./state.js";

/** A pushed god may land in a trap; anything else in the way stops it. */
export function canPushTo(s, hex) {
  if (BASES.includes(hex) || standingAt(s, hex)) return false;
  const { armor, attack, arch } = groundAt(s, hex);
  return armor + attack + arch === 0;
}

/**
 * Every way `god` can go, up to `steps` hexes: where it stops, how far that
 * was, and the fallen gods it smites on the way. `next(from, to)` says whether
 * it may take that step.
 */
function paths(s, god, steps, next) {
  const start = { hex: god.hex, smite: [], steps: 0 };
  const key = (n) => `${n.hex}|${n.smite.join("+")}`;
  const seen = new Set([key(start)]);
  const found = [];
  let edge = [start];
  for (let d = 1; d <= steps; d++) {
    const further = [];
    for (const at of edge) {
      if (at.steps && groundAt(s, at.hex).trap) continue;
      for (const hex of NEIGHBOURS[at.hex]) {
        if (!next(at.hex, hex)) continue;
        const lying = fallenAt(s, hex)
          .map((g) => g.id)
          .filter((id) => !at.smite.includes(id));
        const node = { hex, smite: [...at.smite, ...lying].sort(), steps: d };
        if (seen.has(key(node))) continue;
        seen.add(key(node));
        further.push(node);
        if (hex !== god.hex || node.smite.length) found.push(node);
      }
    }
    edge = further;
  }
  return found;
}

/** Where a god can walk. */
export function walks(s, god, steps) {
  // Until two of its gods have entered, none may leave its invoking hexes. One
  // that entered somewhere else is free to go.
  const home = INVOKING[god.seat];
  const penned = s.seats[god.seat].entered < 2;
  const holders = standingGods(s).filter(
    (g) => g.seat !== god.seat && CARDS[g.id].holds,
  );
  return paths(
    s,
    god,
    steps,
    (from, to) =>
      (to === god.hex || !isOccupied(s, to)) &&
      !(penned && home.includes(from) && !home.includes(to)) &&
      holders.every(
        ({ hex }) =>
          !NEIGHBOURS[hex].includes(from) || NEIGHBOURS[hex].includes(to),
      ),
  );
}

/**
 * Where a god ends up when it is pulled up to `steps` hexes towards a base. It
 * may be led around what is in the way, never backwards, and it is pulled as
 * close as it can get.
 */
export function pulls(s, god, steps, base) {
  if (isTrapped(s, god)) return [];
  const far = (hex) => distance(hex, base);
  const closer = paths(
    s,
    god,
    steps,
    (from, to) => far(to) <= far(from) && canPushTo(s, to),
  ).filter(({ hex }) => far(hex) < far(god.hex));
  const nearest = Math.min(...closer.map(({ hex }) => far(hex)));
  return closer.filter(({ hex }) => far(hex) === nearest);
}

export function travel(s, god, { hex, smite }) {
  for (const id of smite) {
    const other = s.gods[id];
    if (other.hex === hex) continue; // place() deals with the last hex
    log(s, "smite", { god: id, by: god.id, hex: other.hex });
    perish(s, other);
  }
  place(s, god, hex);
}

export const pathKey = ({ hex, smite }) =>
  smite.length ? `${hex}:${smite.join("+")}` : hex;
export const readPath = (key) => {
  const [hex, smite] = key.split(":");
  return { hex, smite: smite ? smite.split("+") : [] };
};
