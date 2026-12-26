// What a position is worth by rules of thumb, counted in points of base health.
// The easy and medium computer play by it. The hard one takes it as a hint.
import { BASES, HEXES, NEIGHBOURS, distance } from "./board.js";
import { CARDS, isGod } from "./cards.js";
import { godsOf, groundAt, isTrapped } from "./state.js";

const ACTIONS = 3; // in a turn
export const INDEX = Object.fromEntries(HEXES.map(({ id }, i) => [id, i]));
const FAR = 99;
const NEXT = HEXES.map(({ id }) => NEIGHBOURS[id].map((hex) => INDEX[hex]));

/** What a power is worth in hand. One that is not listed is worth 2.5. */
// prettier-ignore
const POWER = {
  valkyrie: 4, doubleAxe: 4, berserk: 4, snare: 3.5, ringOfFire: 3, disable: 3,
  norseEarthquake: 3, odinsEye: 2, armored: 1.5,
  gifts: 4, blessing: 4, ensorcel: 4, thunderbolt: 4, greekEarthquake: 3,
  aresArmor: 3, sickle: 3, pipes: 2, columns: 1,
};
export const powerWorth = (id) => POWER[id] ?? 2.5;

/** What a god is worth on the board while it is unharmed. */
export const GOD = {};
for (const [id, card] of Object.entries(CARDS)) {
  if (card.kind !== "god") continue;
  const { health, movement, melee, range, rangePower, shot, ability } = card;
  const far = shot?.power ?? rangePower + (shot?.plus ?? 0);
  const power = Math.max(melee, range > 1 ? far + 1 : 0);
  GOD[id] = 2 + 0.6 * health + power + 0.3 * movement + (ability ? 1 : 0);
}

/** A base that is nearly gone is worth more for each point. */
const baseWorth = (health) => health + 0.7 * Math.min(health, 12);

const bodyWorth = (id, health) =>
  GOD[id] * (0.35 + (0.65 * health) / CARDS[id].health);

function godWorth(s, god) {
  const full = GOD[god.id];
  if (god.fallen) return 0.1 * full;
  // Poison takes its share again every turn.
  const health = god.health - 2 * god.poison;
  if (health <= 0) return 0.15 * full;
  let worth = bodyWorth(god.id, health);
  worth += 1.5 * god.armor + 2 * god.attack;
  const { trap } = groundAt(s, god.hex);
  // Laying and breaking traps must not go on for ever, so they come to matter
  // less in a long game.
  const patience = Math.max(0, 1 - s.turn.number / 80);
  if (trap) worth *= 1 - patience * (trap > 2 ? 0.5 : 0.3);
  if (god.disabled !== null) worth -= 1;
  return worth;
}

/** What a seat owns: its base, its gods and its cards. */
function wealth(s, seat) {
  const { base, hand, draw } = s.seats[seat];
  let sum = baseWorth(base);
  let standing = 0;
  for (const god of godsOf(s, seat)) {
    sum += godWorth(s, god);
    if (!god.fallen) {
      standing += 1;
      sum -= 0.25 * distance(god.hex, BASES[1 - seat]);
    }
  }
  sum += 7 * (1 - 0.5 ** standing); // the first gods matter most
  let waiting = 0;
  for (const id of hand)
    if (isGod(id)) sum += (0.35 * GOD[id]) / (1 + 0.5 * waiting++);
    else sum += 0.5 * powerWorth(id);
  for (const id of draw) if (isGod(id)) waiting += 1;
  return sum - 15 / (standing + waiting + 0.5); // no gods left is a loss
}

/** The hexes that nobody walks through, as one number with a bit for each. */
export function wallsOf(s) {
  if (known.size > 20000) known.clear();
  let low = 0; // two halves, because a number has 32 bits to work with
  let high = 0;
  const add = (hex) => {
    const i = INDEX[hex];
    if (i < 26) low |= 1 << i;
    else high |= 1 << (i - 26);
  };
  add(BASES[0]);
  add(BASES[1]);
  for (const hex in s.ground) add(hex);
  for (const id in s.gods) if (!s.gods[id].fallen) add(s.gods[id].hex);
  return high * 2 ** 26 + low;
}

/** Steps from a hex to every other one. The last step may be into something. */
export function stepsFrom(from, walls) {
  const key = walls * 64 + from;
  if (known.has(key)) return known.get(key);
  const steps = new Array(HEXES.length).fill(FAR);
  steps[from] = 0;
  const line = [from];
  for (let i = 0; i < line.length; i++) {
    const at = line[i];
    if (i && Math.floor(walls / 2 ** at) % 2) continue;
    for (const to of NEXT[at])
      if (steps[to] === FAR) {
        steps[to] = steps[at] + 1;
        line.push(to);
      }
  }
  known.set(key, steps);
  return steps;
}
const known = new Map(); // what stepsFrom found before

/**
 * What the gods of `seat` could do with `points` actions: the best single aim
 * for one god. `now` is whether that is in this turn, or in their next one.
 */
function threat(s, seat, points, now, walls) {
  if (!points || s.seats[seat].entered < 2) return 0;
  const foes = godsOf(s, 1 - seat).filter((g) => !g.fallen);
  const base = s.seats[1 - seat].base;
  let best = 0;
  let second = 0;
  const count = (worth) => {
    if (worth > best) [best, second] = [worth, best];
    else if (worth > second) second = worth;
  };
  for (const god of godsOf(s, seat)) {
    if (god.fallen || isTrapped(s, god)) continue;
    if (god.disabled !== null && (now || god.disabled !== seat)) continue;
    const { movement, melee, range, rangePower, shot } = CARDS[god.id];
    const more = god.attack + (now ? s.turn.fury : 0);
    const steps = stepsFrom(INDEX[god.hex], walls);
    const spent = now && s.turn.used.includes(god.id);
    const special = shot && !spent && shot.when?.(s) !== false;
    /** Damage to something `far` steps away that takes `armor` off each hit. */
    const harm = (far, armor, immune) => {
      const left = (reach) =>
        points - Math.max(0, Math.ceil((far - reach) / movement));
      const close = immune ? 0 : Math.max(0, melee + more - armor);
      const usual = range > 1 ? Math.max(0, rangePower + more - armor) : 0;
      let most = Math.max(left(1) * close, left(range) * usual);
      if (special) {
        const reach = shot.range ?? range;
        const power =
          (shot.power ?? rangePower + (shot.plus ?? 0)) + more - armor;
        const again = far <= range ? usual : 0;
        const n = left(reach);
        if (n > 0) most = Math.max(most, power + (n - 1) * again);
      }
      return Math.max(0, most);
    };
    const hurt = harm(steps[INDEX[BASES[1 - seat]]], 0, false);
    if (hurt)
      count(
        hurt >= base ? 60 : baseWorth(base) - baseWorth(base - hurt),
      );
    for (const foe of foes) {
      const hit = harm(steps[INDEX[foe.hex]], foe.armor, CARDS[foe.id].immune);
      if (!hit) continue;
      const share = Math.min(1, hit / foe.health);
      const all = bodyWorth(foe.id, foe.health);
      count(share === 1 ? all : 0.65 * share * all);
    }
  }
  return best + 0.3 * second;
}

/** What there is to weigh, for `seat` with `points` actions left to do. */
export function parts(s, seat, points, walls = wallsOf(s)) {
  return {
    wealth: [wealth(s, 0), wealth(s, 1)],
    now: threat(s, seat, points, true, walls),
    next: threat(s, seat, ACTIONS, false, walls),
    danger: threat(s, 1 - seat, ACTIONS, false, walls),
  };
}

/** The sum of those parts, for `seat`. */
export const total = ({ wealth, now, next, danger }, seat) =>
  wealth[seat] - wealth[1 - seat] + 0.8 * now + 0.25 * next - 0.5 * danger;
