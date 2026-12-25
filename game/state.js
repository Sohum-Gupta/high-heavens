// The state of a game, and the small steps every rule is made of. Everything
// here is plain data, so a game can be copied, saved and replayed.
import { BASES, INVOKING, NEIGHBOURS } from "./board.js";
import { CARDS, deckOf } from "./cards.js";

export const CHIPS = {
  health: 60,
  poison: 6,
  armor: 8,
  attack: 8,
  black: 6,
  arch: 12,
};
export const BONUS_LIMIT = 2;
export const BASE_HEALTH = 30;
export const HAND = 5;

export class RuleError extends Error {}

/** A small seeded generator (mulberry32), kept in the state. */
export function random(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function shuffle(s, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export const log = (s, type, data = {}) => s.log.push({ type, ...data });

/**
 * What a turn remembers: gods that used their once-a-turn special, Berserk's
 * bonus to every attack, single raised numbers, and gods that may be invoked
 * anywhere.
 */
export const NEW_TURN = () => ({ used: [], fury: 0, boost: {}, anywhere: 0 });

export function newState({
  seed = 1,
  first = null,
  pantheons = ["norse", "greek"],
} = {}) {
  if (pantheons[0] === pantheons[1])
    throw new RuleError("Two different pantheons have to meet");
  const s = {
    version: 1,
    rng: seed | 0,
    phase: "actions",
    turn: { seat: 0, number: 1, points: 2, ...NEW_TURN() },
    seats: pantheons.map((pantheon) => ({
      pantheon,
      base: BASE_HEALTH,
      entered: 0,
      hand: [],
      draw: deckOf(pantheon),
      discard: [],
    })),
    gods: {},
    ground: {},
    snares: [],
    spent: [],
    chips: { ...CHIPS },
    task: null,
    result: null,
    log: [],
  };
  s.turn.seat = first ?? (random(s) < 0.5 ? 0 : 1);
  return s;
}

// --- chips -----------------------------------------------------------------

export const available = (s, kind, n) => s.chips[kind] >= n;

export function takeChips(s, kind, n) {
  if (!available(s, kind, n)) throw new RuleError(`Not enough ${kind} chips`);
  s.chips[kind] -= n;
}

export const returnChips = (s, kind, n) => {
  s.chips[kind] += n;
};

const EMPTY_GROUND = { armor: 0, attack: 0, trap: 0, arch: 0 };

/** Chips lying on a hex: dropped bonuses, a trap, or architecture. */
export const groundAt = (s, hex) => s.ground[hex] ?? EMPTY_GROUND;

export function changeGround(s, hex, kind, by) {
  const now = { ...groundAt(s, hex) };
  now[kind] += by;
  if (now[kind] < 0) throw new RuleError(`No ${kind} there`);
  if (Object.values(now).some(Boolean)) s.ground[hex] = now;
  else delete s.ground[hex];
  if (!now.trap) s.snares = s.snares.filter((h) => h !== hex);
}

// --- gods and hexes --------------------------------------------------------

export const godsOf = (s, seat) =>
  Object.values(s.gods).filter((g) => g.seat === seat);

export const standingGods = (s) =>
  Object.values(s.gods).filter((g) => !g.fallen);

export const standingAt = (s, hex) =>
  Object.values(s.gods).find((g) => g.hex === hex && !g.fallen) ?? null;

export const fallenAt = (s, hex) =>
  Object.values(s.gods).filter((g) => g.hex === hex && g.fallen);

/** An occupied hex stops movement and range. A fallen god does not. */
export function isOccupied(s, hex) {
  return (
    BASES.includes(hex) || hex in s.ground || standingAt(s, hex) !== null
  );
}

export const isTrapped = (s, god) => groundAt(s, god.hex).trap > 0;
export const canAct = (s, god) =>
  !god.fallen && god.disabled === null && !isTrapped(s, god);

/** One of a god's printed numbers, with anything that raises it this turn. */
export const stat = (s, god, name) =>
  CARDS[god.id][name] + (s.turn.boost[god.id] === name ? 1 : 0);

/** A god's attack power. Bonuses count even for a god with a power of 0. */
export const strength = (s, god, power) => power + god.attack + s.turn.fury;

/**
 * Hexes within `range` of `from`, with their distance. The path has to run
 * through hexes that are not occupied; the last hex may be.
 */
export function reach(s, from, range) {
  const found = new Map();
  let edge = [from];
  for (let d = 1; d <= range && edge.length; d++) {
    const next = [];
    for (const hex of edge)
      for (const to of NEIGHBOURS[hex]) {
        if (to === from || found.has(to)) continue;
        found.set(to, d);
        if (!isOccupied(s, to)) next.push(to);
      }
    edge = next;
  }
  return found;
}

/** Everything on a hex that an attack can be aimed at. */
export function targetsAt(s, hex) {
  const list = [];
  const base = BASES.indexOf(hex);
  if (base >= 0) list.push({ kind: "base", hex, seat: base });
  const god = standingAt(s, hex);
  if (god) list.push({ kind: "god", hex, god: god.id });
  const { trap, arch } = groundAt(s, hex);
  if (trap) list.push({ kind: "trap", hex });
  if (arch) list.push({ kind: "arch", hex });
  return list;
}

export const targetKey = (t) =>
  t.kind === "trap" || t.kind === "arch" ? `${t.kind}@${t.hex}` : t.hex;

// --- what happens to gods --------------------------------------------------

export function addBonus(s, god, kind, n) {
  const room = Math.min(n, BONUS_LIMIT - god[kind], s.chips[kind]);
  if (room <= 0) return 0;
  takeChips(s, kind, room);
  god[kind] += room;
  log(s, "gain", { god: god.id, what: kind, n: room });
  return room;
}

export function fall(s, god) {
  for (const kind of ["armor", "attack"])
    if (god[kind]) {
      changeGround(s, god.hex, kind, god[kind]);
      god[kind] = 0;
    }
  returnChips(s, "poison", god.poison);
  god.poison = 0;
  enable(s, god);
  god.fallen = true;
  log(s, "fall", { god: god.id, hex: god.hex });
}

export function perish(s, god) {
  delete s.gods[god.id];
  s.seats[god.seat].discard.push(god.id);
  log(s, "perish", { god: god.id, hex: god.hex });
}

export const fullHealth = (god) => CARDS[god.id].health;

/**
 * Give health back, never past the full number. A fallen god stands up on top
 * of the bonuses it dropped, so it has them again, and a snare catches it.
 */
export function heal(s, god, n) {
  const got = Math.min(n, fullHealth(god) - god.health);
  takeChips(s, "health", got);
  god.health += got;
  log(s, "heal", { god: god.id, hex: god.hex, n: got });
  if (!god.fallen) return;
  god.fallen = false;
  for (const kind of ["armor", "attack"])
    pickUp(s, god, god.hex, kind, groundAt(s, god.hex)[kind]);
  catchInSnare(s, god);
}

/** A god gets bonus chips that lie on a hex. */
export function pickUp(s, god, hex, kind, n) {
  if (!n) return;
  changeGround(s, hex, kind, -n);
  god[kind] += n;
}

export function catchInSnare(s, god) {
  if (s.snares.includes(god.hex)) addPoison(s, god, 1);
}

/** Put a god on a hex. Whoever lies there perishes; a snare poisons it. */
export function place(s, god, hex) {
  for (const other of fallenAt(s, hex)) {
    if (other === god) continue;
    log(s, "smite", { god: other.id, by: god.id, hex });
    perish(s, other);
  }
  log(s, "step", { god: god.id, from: god.hex, to: hex });
  god.hex = hex;
  catchInSnare(s, god);
}

/** Traps and columns may stand on any hex but a base or an invoking hex. */
export const canBuild = (hex) =>
  !BASES.includes(hex) && !INVOKING.flat().includes(hex);

export function layTrap(s, hex, n) {
  takeChips(s, "black", n);
  changeGround(s, hex, "trap", n);
  log(s, "trap", { hex, n });
}

/** Take `n` health, with nothing in the way. Used by poison too. */
export function loseHealth(s, god, n) {
  const lost = Math.min(n, god.health);
  god.health -= lost;
  returnChips(s, "health", lost);
  if (god.health === 0 && !god.fallen) fall(s, god);
  return lost;
}

export function disable(s, god, by) {
  if (god.disabled !== null) {
    god.disabled = by;
    return;
  }
  takeChips(s, "black", 1);
  god.disabled = by;
  log(s, "disable", { god: god.id });
}

export function enable(s, god) {
  if (god.disabled === null) return;
  returnChips(s, "black", 1);
  god.disabled = null;
}

export function addPoison(s, god, wanted) {
  const n = Math.min(wanted, s.chips.poison);
  if (!n) return;
  takeChips(s, "poison", n);
  god.poison += n;
  log(s, "poison", { god: god.id, n });
}

/**
 * Deal damage to one target. `how.by` is the attacking god's id, if a god did
 * it; `ranged` marks a ranged attack; `pierce` ignores armor. Returns what got
 * through.
 */
export function damage(s, target, amount, how = {}) {
  const { by = null, pierce = false } = how;
  let dealt = 0;
  if (target.kind === "god") {
    const god = s.gods[target.god];
    if (!god || god.fallen) return 0;
    const immune = CARDS[god.id].immune?.(s, god, how);
    const armor = pierce ? 0 : god.armor;
    dealt = immune ? 0 : loseHealth(s, god, Math.max(0, amount - armor));
    log(s, "damage", { god: god.id, hex: target.hex, n: dealt, by });
    if (dealt) CARDS[god.id].onDamaged?.(s, god, by);
  } else if (target.kind === "base") {
    const seat = s.seats[target.seat];
    dealt = Math.min(amount, seat.base);
    seat.base -= dealt;
    log(s, "base", { seat: target.seat, n: dealt, by });
  } else {
    dealt = Math.min(amount, groundAt(s, target.hex)[target.kind]);
    changeGround(s, target.hex, target.kind, -dealt);
    returnChips(s, target.kind === "trap" ? "black" : "arch", dealt);
    log(s, "break", { what: target.kind, hex: target.hex, n: dealt, by });
  }
  return dealt;
}
