// Turns a position into the numbers that the network in network.js reads.
// `emit(i, x)` is called for every number that is not 0. The order is what the
// network was trained with, so any change here, and any new card, needs new
// training (docs/computer.md).
import { BASES } from "./board.js";
import { CARDS, PANTHEONS } from "./cards.js";
import { INDEX, parts, stepsFrom, total, wallsOf } from "./judgement.js";

const DECKS = ["norse", "greek"].map((p) => Object.keys(PANTHEONS[p].cards));
const DECK = DECKS.flat();
const GODS = DECK.filter((id) => CARDS[id].kind === "god");
const GOD = Object.fromEntries(GODS.map((id, i) => [id, i]));
const HOME = BASES.map((hex) => INDEX[hex]);

// Where each group of numbers starts.
const PER_GOD = 12;
const PER_SIDE = 40;
const IN_HAND = GODS.length * PER_GOD; // cards in the hand of `seat`
const TO_COME = IN_HAND + DECK.length; // cards in a hand or a draw pile
const SIDES = TO_COME + DECK.length;
const MOMENT = SIDES + 2 * PER_SIDE; // whose turn, with how many actions
const HINTS = MOMENT + 10; // the parts of judgement.js
export const SIZE = HINTS + 9;

// --- cards -----------------------------------------------------------------
// The cards of one deck as one number: a bit for each, and above those a bit
// for each second copy.

const TWICE = 2 ** 24;
const BIT = {};
for (const deck of DECKS) deck.forEach((id, i) => (BIT[id] = 1 << i));
const GOD_BITS = DECKS.map((deck) =>
  deck.reduce((sum, id) => (id in GOD ? sum | BIT[id] : sum), 0),
);

function setOf(...lists) {
  let one = 0;
  let two = 0;
  for (const list of lists)
    for (const id of list)
      if (one & BIT[id]) two |= BIT[id];
      else one |= BIT[id];
  return two * TWICE + one;
}

function countBits(n) {
  let count = 0;
  for (; n; n &= n - 1) count++;
  return count;
}

/** Emits the cards of such a number, for the group that starts at `at`. */
export function emitCards(at, seat, set, emit) {
  const first = at + (seat ? DECKS[0].length : 0);
  const two = Math.floor(set / TWICE);
  const one = set % TWICE;
  for (let i = 0; i < DECKS[seat].length; i++) {
    const count = ((one >> i) & 1) + ((two >> i) & 1);
    if (count) emit(first + i, count);
  }
}

// --- what a god could do ---------------------------------------------------

/** The most damage `god` can do with `k` actions to something `far` away. */
function reachOf(s, god, now) {
  const { movement, melee, range, rangePower, shot } = CARDS[god.id];
  const { thor } = s.gods;
  const more = god.attack + (now ? s.turn.fury : 0);
  const special =
    shot &&
    !(now && s.turn.used.includes(god.id)) &&
    !(god.id === "magni" && !(thor && !thor.fallen));
  const close = melee + more;
  const usual = range > 1 ? rangePower + more : 0;
  const reach = special ? (shot.range ?? range) : 0;
  const strong = special
    ? (shot.power ?? rangePower + (shot.plus ?? 0)) + more
    : 0;
  const left = (far, from, k) =>
    k - Math.ceil(Math.max(0, far - from) / movement);
  const harm = (far, armor, immune, k) => {
    const c = immune ? 0 : close - armor;
    const u = usual - armor;
    const t = strong - armor;
    let most = 0;
    if (c > 0) most = Math.max(most, left(far, 1, k) * c);
    if (u > 0) most = Math.max(most, left(far, range, k) * u);
    if (t > 0) {
      const n = left(far, reach, k);
      if (n > 0) most = Math.max(most, t + (n - 1) * Math.max(0, u));
    }
    return most;
  };
  return { harm, furthest: Math.max(1, range, reach) };
}

/** Whether `god` can do nothing, now or in the next turn of its side. */
function isHeld(s, god, mine, now) {
  if (s.ground[god.hex]?.trap) return true;
  if (god.disabled === null) return false;
  return now || (!mine && god.disabled !== god.seat);
}

// --- all of it -------------------------------------------------------------

/**
 * `seat` is the player who moves or just moved, and whose hand is known.
 * `cards(at, seat, set)` may take the sets of cards in one go.
 */
export function features(
  s,
  seat,
  emit,
  cards = (at, side, set) => emitCards(at, side, set, emit),
) {
  const acting = s.phase === "actions" && s.turn.seat === seat;
  const points = acting ? s.turn.points : 0;
  const walls = wallsOf(s);
  const gods = Object.values(s.gods);
  const standing = [0, 0];
  const fallen = [0, 0];
  const health = [0, 0];
  const each = [0, 0]; // what every god alone could do to the base, added up
  const best = [new Float64Array(4), new Float64Array(4)]; // all together, by actions
  const danger = new Float64Array(GODS.length); // the most a foe can do to a god

  for (const god of gods) {
    const at = GOD[god.id] * PER_GOD;
    const side = god.seat;
    if (god.fallen) {
      emit(at, 1);
      fallen[side]++;
      continue;
    }
    standing[side]++;
    health[side] += god.health;
    const trap = s.ground[god.hex]?.trap ?? 0;
    emit(at + 1, 1);
    emit(at + 2, god.health / CARDS[god.id].health);
    if (god.armor) emit(at + 3, god.armor / 2);
    if (god.attack) emit(at + 4, god.attack / 2);
    if (god.poison) emit(at + 5, god.poison / god.health);
    if (trap) {
      emit(at + 6, trap / 4);
      emit(at + 7, 1);
    }
    if (god.disabled !== null) emit(at + (god.disabled === side ? 8 : 9), 1);
    const steps = stepsFrom(INDEX[god.hex], walls);
    const home = steps[HOME[1 - side]];
    emit(at + 10, Math.min(9, home) / 5);

    const mine = side === seat;
    const now = mine && points > 0;
    if (isHeld(s, god, mine, now)) continue;
    const actions = now ? points : 3;
    const { harm, furthest } = reachOf(s, god, now);
    // Nobody walks before two gods have entered.
    const penned = s.seats[side].entered < 2 && standing[side] < 2;
    if (!penned || home <= furthest) {
      const sum = best[side];
      const before = sum.slice();
      for (let k = 1; k <= actions; k++) {
        const x = harm(home, 0, false, k);
        if (k === actions) each[side] += x;
        for (let j = k; j <= 3; j++) sum[j] = Math.max(sum[j], before[j - k] + x);
      }
    }
    if (penned) continue;
    for (const foe of gods) {
      if (foe.fallen || foe.seat === side) continue;
      const far = steps[INDEX[foe.hex]];
      const x = harm(far, foe.armor, CARDS[foe.id].immune, actions);
      danger[GOD[foe.id]] = Math.max(danger[GOD[foe.id]], x);
    }
  }
  for (const god of gods) {
    const i = GOD[god.id];
    if (!god.fallen && danger[i] > 0)
      emit(i * PER_GOD + 11, Math.min(1.5, danger[i] / god.health));
  }

  cards(IN_HAND, seat, setOf(s.seats[seat].hand));
  for (let side = 0; side < 2; side++) {
    const { base, hand, draw, entered } = s.seats[side];
    const all = setOf(hand, draw);
    cards(TO_COME, side, all);
    const at = SIDES + side * PER_SIDE;
    emit(at, base / 15);
    [4, 8, 12, 18].forEach((n, i) => emit(at + 1 + i, Math.min(base, n) / n));
    const hit = best[1 - side][1 - side === seat && points ? points : 3];
    if (hit) {
      emit(at + 5, hit / 10);
      emit(at + 6, Math.min(2, hit / base));
      if (hit >= base) emit(at + 7, 1);
      emit(at + 8, Math.min(1, hit / base) ** 3);
    }
    if (each[side]) emit(at + 9, each[side] / 10);
    emit(at + 10, health[side] / 20);
    emit(at + 11 + Math.min(5, standing[side]), 1);
    const waiting = countBits((all % TWICE) & GOD_BITS[side]);
    emit(at + 17 + Math.min(4, waiting), 1);
    if (hand.length) emit(at + 22, hand.length / 5);
    emit(at + 23, draw.length / 19);
    if (entered < 2) emit(at + 24 + entered, 1);
    if (fallen[side]) emit(at + 26, fallen[side]);
    if (!draw.length) emit(at + 27, 1);
  }
  emit(MOMENT + (seat ? 5 : 0) + points, 1);
  if (s.task) emit(MOMENT + (seat ? 9 : 4), 1);

  const hints = parts(s, seat, points, walls);
  const { wealth, now, next, danger: threat } = hints;
  const all = total(hints, seat);
  emit(HINTS, (wealth[0] - wealth[1]) / 20);
  emit(HINTS + 1 + seat, now / 10);
  emit(HINTS + 3 + seat, next / 10);
  emit(HINTS + 5 + seat, threat / 10);
  emit(HINTS + 7, (seat ? -all : all) / 20);
}
