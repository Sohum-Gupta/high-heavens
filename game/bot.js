// A computer opponent. `choose` answers with the id of one of the choices in a
// player's view. It knows what that player knows: where it looks ahead, it
// deals the cards it cannot see at random and plays on with the real rules.
//
//   easy    looks at one action at a time, and misjudges a little
//   medium  plans its whole turn, and misjudges a little less
//   hard    plans more widely, and looks at the other player's best answer
//
// A plan is found with a beam search: try every action, keep the most promising
// positions, and go on from those. `worth` says how promising one is.
import { BASES, HEXES, NEIGHBOURS, distance } from "./board.js";
import { CARDS, deckOf, isGod } from "./cards.js";
import { act, actorOf, decision } from "./engine.js";
import { HAND, godsOf, groundAt, isTrapped } from "./state.js";

const LEVELS = {
  easy: { width: Infinity, depth: 1, noise: 3 },
  medium: { width: 2, noise: 1.5 },
  hard: { width: 10, plans: 8, deals: 2, reply: { width: 2 } },
};
export const BOT_LEVELS = Object.keys(LEVELS);
const ACTIONS = 3; // in a turn
const WIN = 1000;

// --- a position, from what a player sees -----------------------------------

function shuffled(list, random) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

const SILENT = { push() {} }; // looking ahead needs no log

/** A whole game that looks like `view`, with the unseen cards dealt anew. */
export function imagine(view, random) {
  const { task = null } = view.decision;
  const seats = view.seats.map((p, seat) => {
    const { pantheon, base, entered, discard, handCount } = p;
    const seen = [...discard, ...(p.hand ?? [])];
    for (const god of godsOf(view, seat)) seen.push(god.id);
    // Odin's Eye shows two cards of the other hand.
    const shown = p.hand ? [] : (task?.cards ?? []);
    const unseen = deckOf(pantheon);
    for (const id of [...seen, ...shown]) unseen.splice(unseen.indexOf(id), 1);
    const draw = shuffled(unseen, random);
    const hand = p.hand ?? [
      ...shown,
      ...draw.splice(0, handCount - shown.length),
    ];
    return { pantheon, base, entered, discard, hand, draw };
  });
  const { version, phase, turn, gods, ground, snares, spent, chips, result } =
    view;
  const rng = Math.floor(random() * 2 ** 32) | 0;
  return copy({
    ...{ version, rng, phase, turn, seats, gods, ground, snares, spent },
    ...{ chips, task, result, log: SILENT },
  });
}

/** Like structuredClone, but it knows what a game looks like and is quicker. */
function copy(s) {
  const gods = {};
  for (const id in s.gods) gods[id] = { ...s.gods[id] };
  return {
    ...s,
    turn: { ...s.turn, used: [...s.turn.used], boost: { ...s.turn.boost } },
    seats: s.seats.map((p) => ({
      ...p,
      hand: [...p.hand],
      draw: [...p.draw],
      discard: [...p.discard],
    })),
    gods,
    ground: { ...s.ground }, // its entries are replaced, never changed
    snares: [...s.snares],
    spent: [...s.spent],
    chips: { ...s.chips },
  };
}

function after(s, choice) {
  const next = copy(s);
  act(next, choice);
  return next;
}

// --- what a position is worth ----------------------------------------------
// Everything is counted in points of base health.

const INDEX = Object.fromEntries(HEXES.map(({ id }, i) => [id, i]));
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
const powerWorth = (id) => POWER[id] ?? 2.5;

/** What a god is worth on the board while it is unharmed. */
const GOD = {};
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
function wallsOf(s) {
  const full = new Set([...BASES, ...Object.keys(s.ground)]);
  for (const id in s.gods) if (!s.gods[id].fallen) full.add(s.gods[id].hex);
  let walls = 0;
  for (const hex of full) walls += 2 ** INDEX[hex];
  return walls;
}

/** Steps from a hex to every other one. The last step may be into something. */
function stepsFrom(from, walls) {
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
const known = new Map(); // what stepsFrom found for the choice at hand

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

/** How good a position is for `seat`, who has `points` actions left to do. */
function worth(s, seat, points) {
  if (s.result)
    return s.result.winner === null ? 0 : s.result.winner === seat ? WIN : -WIN;
  const walls = wallsOf(s);
  const other = 1 - seat;
  return (
    wealth(s, seat) -
    wealth(s, other) +
    0.8 * threat(s, seat, points, true, walls) +
    0.25 * threat(s, seat, ACTIONS, false, walls) -
    0.5 * threat(s, other, ACTIONS, false, walls)
  );
}

// --- looking ahead ---------------------------------------------------------

/** Leaves out what is never worth a try, such as an earthquake far from all. */
function sensible(s, seat) {
  const foe = 1 - seat;
  const mine = new Set();
  const theirs = new Set();
  for (const god of Object.values(s.gods))
    if (!god.fallen) (god.seat === seat ? mine : theirs).add(god.hex);
  const near = (hex) =>
    theirs.has(hex) ||
    hex === BASES[foe] ||
    NEIGHBOURS[hex].some((h) => theirs.has(h) || h === BASES[foe]);
  const onFoe = (key) => theirs.has(key.split(">")[0]);
  const trap = (hex) => theirs.has(hex) && !groundAt(s, hex).trap;
  const own = (hex) => mine.has(hex);
  // prettier-ignore
  const aims = {
    norseEarthquake: near, greekEarthquake: near, thunderbolt: near,
    doubleAxe: own, battleAxe: own, kopis: own, armored: own, aresArmor: own,
    snare: trap, artemis: trap, ringOfFire: onFoe, ensorcel: onFoe,
    columns: (hex) =>
      distance(hex, BASES[seat]) < 3 &&
      distance(hex, BASES[foe]) < distance(BASES[seat], BASES[foe]),
  };
  return ({ card, god, type, key }) => {
    const aim = type === "ability" ? aims[god] : card && aims[card];
    return !aim || key === undefined || aim(key);
  };
}

/** Every sensible choice in `s`, with the position it leads to. */
function* tries(s) {
  const seat = actorOf(s);
  const good = s.phase === "actions" ? sensible(s, seat) : () => true;
  for (const choice of decision(s, seat).choices)
    if (good(choice)) yield { choice, next: after(s, choice) };
}

/**
 * Plans the rest of this turn, or `depth` choices of it. Answers with the
 * positions it may end in, best first, each with the first choice on the way:
 * [{ s, first, value }].
 */
function plan(start, { width, depth = 12 }, late) {
  const seat = actorOf(start);
  const ends = [];
  let edge = [{ s: start, first: null }];
  for (let ply = 0; ply < depth && edge.length && !(ply && late()); ply++) {
    const found = new Map(); // by worth: two orders of the same actions agree
    for (const { s, first } of edge) {
      if (ply && late()) break;
      for (const { choice, next } of tries(s)) {
        const over = choice.type === "end" || next.result;
        const value = worth(next, seat, over ? 0 : next.turn.points);
        const node = { s: next, first: first ?? choice, value };
        if (over) ends.push(node);
        else if (!found.has(value)) found.set(value, node);
      }
    }
    edge = [...found.values()].sort(byValue).slice(0, width);
  }
  return [...ends, ...edge].sort(byValue);
}
const byValue = (a, b) => b.value - a.value;

/** The other player's best answers decide between the best few plans. */
function judge(ends, seat, { deals, reply }, late, random) {
  const foe = 1 - seat;
  const { pantheon } = ends[0].s.seats[foe];
  const rounds = [];
  while (rounds.length < deals) {
    // The same cards for every plan, so that luck does not decide.
    const order = shuffled(deckOf(pantheon), random);
    const values = ends.map((end) => {
      if (end.s.result) return end.value; // the turn itself ended the game
      const s = copy(end.s);
      const { hand, draw } = s.seats[foe];
      const pool = [...hand, ...draw].sort(
        (a, b) => order.indexOf(a) - order.indexOf(b),
      );
      s.seats[foe].hand = pool.splice(0, hand.length);
      s.seats[foe].draw = pool;
      act(s, { type: "draw" });
      return -plan(s, reply, late)[0].value;
    });
    if (late()) break; // not every plan had a fair hearing
    rounds.push(values);
  }
  if (!rounds.length) return;
  for (const [i, end] of ends.entries())
    end.value = rounds.reduce((sum, values) => sum + values[i], 0);
}

// --- discarding ------------------------------------------------------------

/** What a card in hand is worth at the end of a turn. */
function cardWorth(s, seat, id) {
  if (id === "blessing" && s.seats[seat].base > 26) return 2;
  if (!isGod(id)) return powerWorth(id);
  const others = s.seats[seat].hand.filter((c) => c !== id && isGod(c)).length;
  const standing = godsOf(s, seat).filter((g) => !g.fallen).length;
  return GOD[id] * (others + standing > 4 ? 0.25 : 0.5);
}

/** Lets go of a card when a new one is likely to be clearly better. */
function discardOrDraw(s, choices) {
  const seat = actorOf(s);
  const { hand, draw } = s.seats[seat];
  const value = (id) => cardWorth(s, seat, id);
  const usual = draw.reduce((sum, id) => sum + value(id), 0) / draw.length;
  const worst = [...hand].sort((a, b) => value(a) - value(b))[0];
  const enough = draw.length > HAND - hand.length;
  const go = enough && value(worst) + 1.5 < usual;
  return go ? choices.find((c) => c.card === worst) : choices.at(-1);
}

// --- choosing --------------------------------------------------------------

/**
 * The id of the choice this level makes in `view`, a player's viewFor(game,
 * seat). It stops thinking after about `limit` milliseconds.
 */
export function choose(
  view,
  { level = "medium", random = Math.random, limit = 1200 } = {},
) {
  const { choices, kind } = view.decision;
  if (!choices.length) throw new Error("There is nothing to choose now.");
  if (choices.length === 1) return choices[0].id;
  const s = imagine(view, random);
  known.clear();
  if (kind === "discard") return discardOrDraw(s, choices).id;
  const until = performance.now() + limit;
  const late = () => performance.now() > until;
  const how = LEVELS[level];
  let ends = plan(s, how, late);
  if (how.noise)
    for (const end of ends) end.value += how.noise * random();
  // A plan that wins needs no second look, and one cut short cannot get it.
  if (how.plans && ends[0].value < WIN) {
    const whole = ends.filter((end) => end.s.phase === "discard");
    if (whole.length) ends = whole.slice(0, how.plans);
    if (whole.length) judge(ends, view.seat, how, late, random);
  }
  return ends.sort(byValue)[0].first.id;
}
