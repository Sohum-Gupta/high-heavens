// Effects that more than one card is made of.
import { HEXES, NEIGHBOURS } from "../board.js";
import {
  addBonus,
  available,
  damage,
  disable,
  fullHealth,
  heal,
  returnChips,
  changeGround,
  groundAt,
  standingAt,
  standingGods,
  targetsAt,
  BONUS_LIMIT,
} from "../state.js";

export const targetOf = (god) => ({ kind: "god", hex: god.hex, god: god.id });
export const anyHex = () => HEXES.map((h) => h.id);
export const around = (hex) => NEIGHBOURS[hex];
export const canDisable = (s) => (god) =>
  god.disabled !== null || available(s, "black", 1);

export function hitHexes(s, hexes, amount, how) {
  // Everything is picked before anything is hit, so one blow is one moment.
  const targets = hexes.flatMap((hex) => targetsAt(s, hex));
  for (const target of targets) damage(s, target, amount, how);
}

/** A power that hits a hex, and everything next to it. */
export const quake = (centre, ring, how) => ({
  options: anyHex,
  use(s, seat, hex) {
    hitHexes(s, [hex], centre, how);
    hitHexes(s, around(hex), ring, how);
  },
});

/** A power that gives one god a bonus. The chips for it have to be there. */
export const bestow = (kind, n) => ({
  options: (s) =>
    standingGods(s)
      .filter((g) => g[kind] < BONUS_LIMIT)
      .filter((g) => available(s, kind, Math.min(n, BONUS_LIMIT - g[kind])))
      .map((g) => g.hex),
  use(s, seat, hex) {
    addBonus(s, standingAt(s, hex), kind, n);
  },
});

/** A god's ranged attack that also does 1 to every hex next to the target. */
export const splash = (s, god, target) =>
  hitHexes(s, around(target.hex), 1, { by: god.id, ranged: true });

/** An action that heals a god next to this one, or this one, by 3. */
export const healing = ({ fallen }) => ({
  cost: 1,
  options: (s, god) =>
    Object.values(s.gods)
      .filter((g) => g === god || around(god.hex).includes(g.hex))
      .filter((g) => (fallen || !g.fallen) && g.health < fullHealth(g))
      .filter((g) =>
        available(s, "health", Math.min(3, fullHealth(g) - g.health)),
      )
      .map((g) => g.hex),
  use(s, god, hex) {
    heal(s, Object.values(s.gods).find((g) => g.hex === hex), 3);
  },
});

/** Take one bonus chip off a hex: from the god on it, or from the ground. */
export function destroyBonus(s, hex, kind) {
  const god = standingAt(s, hex);
  if (god?.[kind]) god[kind] -= 1;
  else changeGround(s, hex, kind, -1);
  returnChips(s, kind, 1);
}
export const hasBonus = (s, hex, kind) =>
  Boolean(standingAt(s, hex)?.[kind] || groundAt(s, hex)[kind]);

export const disableGod = (s, hex, seat) =>
  disable(s, standingAt(s, hex), seat);
