// A computer opponent. `choose` answers with the id of one of the choices in a
// player's view. It knows what that player knows: where it looks ahead, it
// deals the cards it cannot see at random and plays on with the real rules.
//
//   easy    looks at one action at a time, and misjudges a little
//   medium  plans its whole turn, and misjudges a little less
//   hard    plans more widely, thinks about the other player's best answers,
//           and learned from thousands of games what a good position looks like
//
// A plan is found with a beam search: try every action, keep the most promising
// positions, and go on from those. `worth` says how promising one is: by rules
// of thumb (judgement.js), or by what was learned (network.js).
import { BASES, NEIGHBOURS, distance } from "./board.js";
import { deckOf, isGod } from "./cards.js";
import { act, actorOf, decision } from "./engine.js";
import { GOD, parts, powerWorth, total } from "./judgement.js";
import { outlook } from "./network.js";
import { HAND, godsOf, groundAt } from "./state.js";

const LEVELS = {
  easy: { width: Infinity, depth: 1, noise: 3 },
  medium: { width: 2, noise: 1.5 },
  hard: {
    learned: true,
    width: 10,
    plans: 12,
    deals: 2,
    reply: { learned: true, width: 6 },
  },
};
export const BOT_LEVELS = Object.keys(LEVELS);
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

/** How good a position is for `seat`, who has `points` actions left to do. */
function worth(s, seat, points, learned) {
  if (s.result)
    return s.result.winner === null ? 0 : s.result.winner === seat ? WIN : -WIN;
  return learned ? outlook(s, seat) : total(parts(s, seat, points), seat);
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
 * positions it may end in, best first, each with the way there:
 * [{ s, value, path: [{ s, id }] }], a position and the id of what to choose.
 */
function plan(start, { width, depth = 12, learned }, late) {
  const seat = actorOf(start);
  const ends = [];
  let edge = [{ s: start, path: [] }];
  for (let ply = 0; ply < depth && edge.length && !(ply && late()); ply++) {
    const found = new Map(); // by worth: two orders of the same actions agree
    for (const { s, path } of edge) {
      if (ply && late()) break;
      for (const { choice, next } of tries(s)) {
        const over = choice.type === "end" || next.result;
        const value = worth(next, seat, over ? 0 : next.turn.points, learned);
        const way = [...path, { s, id: choice.id }];
        const node = { s: next, value, path: way };
        if (over) ends.push(node);
        else if (!found.has(value)) found.set(value, node);
      }
    }
    edge = [...found.values()].sort(byValue).slice(0, width);
  }
  return [...ends, ...edge].sort(byValue);
}
const byValue = (a, b) => b.value - a.value;

/**
 * The best of a few plans, best first, after the other player's best answers
 * to each. They hold cards nobody sees, so that is tried with several deals.
 */
function judge(plans, seat, { deals, reply }, late, random) {
  const foe = 1 - seat;
  const deck = deckOf(plans[0].s.seats[foe].pantheon);
  const sums = new Map(plans.map((end) => [end, 0]));
  let field = plans;
  for (let deal = 0; deal < deals; deal++) {
    // The same cards for every plan, so that luck does not decide.
    const order = shuffled(deck, random);
    const heard = [];
    for (const end of field) {
      let value = end.value; // the turn itself may have ended the game
      if (!end.s.result) {
        value = -plan(dealt(end.s, foe, order), reply, late)[0].value;
        if (late()) break; // that answer was not thought through
      }
      sums.set(end, sums.get(end) + value);
      heard.push(end);
    }
    // Out of time. The first deal can still choose among the plans it got to.
    if (heard.length < field.length && (deal || !heard.length)) break;
    field = heard.sort((a, b) => sums.get(b) - sums.get(a));
    // Only the better half deserves another look.
    if (deal + 1 < deals) field = field.slice(0, Math.ceil(field.length / 2));
  }
  return field[0];
}

/** `s` with other cards in the hand of `foe`, whose turn then begins. */
function dealt(s, foe, order) {
  const next = copy(s);
  const { hand, draw } = next.seats[foe];
  const pool = [...hand, ...draw].sort(
    (a, b) => order.indexOf(a) - order.indexOf(b),
  );
  next.seats[foe].hand = pool.splice(0, hand.length);
  next.seats[foe].draw = pool;
  act(next, { type: "draw" });
  return next;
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

/** What the player `seat` sees of a position, to know it again. */
const looks = (s, seat) =>
  JSON.stringify([
    ...[s.turn, s.gods, s.ground, s.snares, s.chips, s.seats[seat].hand],
    ...s.seats.map(({ base, discard }) => [base, discard.length]),
  ]);

/** The rest of the last plan that was judged: [{ looks, id }]. */
let kept = [];

/**
 * The id of the choice this level makes in `view`, a player's viewFor(game,
 * seat). It stops thinking after about `limit` milliseconds. The hard computer
 * thinks once a turn, and then does what it planned while nothing surprises it.
 */
export function choose(
  view,
  { level = "medium", random = Math.random, limit = 2000 } = {},
) {
  const { seat, decision: { choices, kind } } = view;
  if (!choices.length) throw new Error("There is nothing to choose now.");
  if (choices.length === 1) return choices[0].id;
  const s = imagine(view, random);
  if (kind === "discard") return discardOrDraw(s, choices).id;
  const how = LEVELS[level];
  const next = kept.shift();
  if (next && how.plans && !s.task && next.looks === looks(s, seat))
    return next.id;
  kept = [];

  const until = performance.now() + limit;
  const late = () => performance.now() > until;
  const ends = plan(s, how, late);
  if (how.noise)
    for (const end of ends) end.value += how.noise * random();
  let best = ends.sort(byValue)[0];
  // A plan that wins needs no second look, and one cut short cannot get it.
  if (how.plans && best.value < WIN) {
    const whole = ends.filter((end) => end.s.phase === "discard");
    if (whole.length)
      best = judge(whole.slice(0, how.plans), seat, how, late, random);
  }
  const [{ id }, ...rest] = best.path;
  if (how.plans)
    kept = rest.map((step) => ({ looks: looks(step.s, seat), id: step.id }));
  return id;
}
