// The rules. A game is plain data; `decision` lists every legal choice for the
// seat to move, and `play` answers with the next state. Nothing else changes a
// game, so a client only ever sends back the id of a choice it was offered.
import { HEXES, INVOKING, NEIGHBOURS } from "./board.js";
import { CARDS, isGod } from "./cards.js";
import {
  BONUS_LIMIT,
  HAND,
  NEW_TURN,
  RuleError,
  available,
  canAct,
  damage,
  enable,
  fallenAt,
  godsOf,
  groundAt,
  isOccupied,
  log,
  loseHealth,
  newState,
  perish,
  pickUp,
  reach,
  shuffle,
  stat,
  strength,
  takeChips,
  targetKey,
  targetsAt,
} from "./state.js";
import { pathKey, travel, walks } from "./travel.js";

export { RuleError };

/** Gods in an opening hand. The rulebook asks for 1, but 2 have to enter before any may walk off. */
export const FIRST_GODS = 2;

export function createGame(options) {
  const s = newState(options);
  for (const [seat, me] of s.seats.entries()) {
    shuffle(s, me.draw);
    // A hand with too few gods is shown, shuffled back and drawn again.
    for (;;) {
      me.hand = me.draw.splice(0, HAND);
      if (me.hand.filter(isGod).length >= FIRST_GODS) break;
      log(s, "redraw", { seat, cards: [...me.hand] });
      me.draw.push(...me.hand);
      shuffle(s, me.draw);
    }
  }
  log(s, "turn", { seat: s.turn.seat, number: 1 });
  return s;
}

/** The seat that has to choose now, or null when the game is over. */
export const actorOf = (s) => (s.result ? null : s.turn.seat);

// --- choices ---------------------------------------------------------------

const attackable = (seat) => (target) =>
  target.kind !== "base" || target.seat !== seat;

function meleeAttacks(s, god) {
  const power = strength(s, god, stat(s, god, "melee"));
  if (!power) return [];
  const targets = NEIGHBOURS[god.hex]
    .flatMap((hex) => targetsAt(s, hex))
    .filter(attackable(god.seat));
  const list = targets.map((target) => ({
    id: `melee:${god.id}:${targetKey(target)}`,
    type: "melee",
    hex: target.hex,
    hits: [{ target, power }],
  }));
  if (!CARDS[god.id].splits) return list;
  for (const [i, one] of targets.entries())
    for (const two of targets.slice(i + 1)) {
      if (one.hex === two.hex) continue;
      for (let n = 1; n < power; n++)
        list.push({
          id: `split:${god.id}:${targetKey(one)}=${n}+${targetKey(two)}=${power - n}`,
          type: "melee",
          hex: one.hex,
          split: true,
          hits: [
            { target: one, power: n },
            { target: two, power: power - n },
          ],
        });
    }
  return list;
}

function rangedAttacks(s, god) {
  const { shot, rangePower } = CARDS[god.id];
  const range = stat(s, god, "range");
  // A range of 1 is only the melee reach printed again.
  if (range < 2) return [];
  const aim = (kind, distance, base) => {
    const power = strength(s, god, base);
    if (!power) return [];
    return [...reach(s, god.hex, distance).keys()]
      .flatMap((hex) => targetsAt(s, hex))
      .filter(attackable(god.seat))
      .map((target) => ({
        id: `${kind}:${god.id}:${targetKey(target)}`,
        type: "range",
        hex: target.hex,
        shot: kind === "shot",
        hits: [{ target, power }],
      }));
  };
  const usual = aim("range", range, stat(s, god, "rangePower"));
  if (!shot || s.turn.used.includes(god.id) || shot.when?.(s) === false)
    return usual;
  const special = aim(
    "shot",
    shot.range ?? range,
    shot.power ?? rangePower + (shot.plus ?? 0),
  );
  // A shot that is only longer is worth offering only beyond the usual range.
  const near = new Set(shot.range ? usual.map((a) => a.hex) : []);
  return [...special.filter((a) => !near.has(a.hex)), ...usual];
}

function acquisitions(s, god) {
  return NEIGHBOURS[god.hex].flatMap((hex) => {
    const lying = groundAt(s, hex);
    const most = (kind) => Math.min(lying[kind], BONUS_LIMIT - god[kind]);
    const list = [];
    for (let armor = most("armor"); armor >= 0; armor--)
      for (let attack = most("attack"); attack >= 0; attack--)
        if (armor + attack)
          list.push({
            id: `acquire:${god.id}:${hex}:${armor}+${attack}`,
            type: "acquire",
            god: god.id,
            hex,
            armor,
            attack,
          });
    return list;
  });
}

function invocations(s, seat) {
  const where = s.turn.anywhere ? HEXES.map((h) => h.id) : INVOKING[seat];
  const free = where.filter((hex) => !isOccupied(s, hex));
  return s.seats[seat].hand.filter(isGod).flatMap((id) => {
    const { health, needs = {} } = CARDS[id];
    const enough = Object.entries({ health, ...needs }).every(([kind, n]) =>
      available(s, kind, n),
    );
    if (!enough) return [];
    return free.map((hex) => ({
      id: `invoke:${id}:${hex}`,
      type: "invoke",
      card: id,
      hex,
    }));
  });
}

/** A god that is disabled or trapped may still use a free ability. */
const mayUse = (s, god, { cost, once }) =>
  cost <= s.turn.points &&
  (!cost || canAct(s, god)) &&
  !(once === "turn" && s.turn.used.includes(god.id)) &&
  !(once === "game" && s.spent.includes(god.id));

function actions(s) {
  const { seat, points } = s.turn;
  const list = [];
  if (points) list.push(...invocations(s, seat));
  for (const god of godsOf(s, seat)) {
    if (god.fallen) continue;
    const { ability } = CARDS[god.id];
    if (ability && mayUse(s, god, ability))
      for (const key of ability.options(s, god))
        list.push({
          id: `ability:${god.id}:${key}`,
          type: "ability",
          god: god.id,
          key,
          cost: ability.cost,
        });
    if (!points || !canAct(s, god)) continue;
    for (const path of walks(s, god, stat(s, god, "movement")))
      list.push({
        id: `move:${god.id}:${pathKey(path)}`,
        type: "move",
        god: god.id,
        hex: path.hex,
        smite: path.smite,
      });
    for (const attack of [...meleeAttacks(s, god), ...rangedAttacks(s, god)])
      list.push({ ...attack, god: god.id });
    list.push(...acquisitions(s, god));
  }
  for (const id of new Set(s.seats[seat].hand)) {
    const card = CARDS[id];
    if (card.kind !== "power" || card.cost > points) continue;
    for (const key of card.options(s, seat))
      list.push({
        id: `power:${id}:${key}`,
        type: "power",
        card: id,
        key,
        cost: card.cost,
      });
  }
  list.push({ id: "end", type: "end" });
  return list;
}

const stepOf = (task) => {
  const card = CARDS[task.card];
  return (card.ability ?? card).steps[task.step];
};

/** The next choice of a card that is only half played. */
function step(s) {
  const task = s.task;
  const { options, optional } = stepOf(task);
  const choices = options(s, task).map((key) => ({
    id: `pick:${task.card}:${key}`,
    type: "pick",
    card: task.card,
    key,
  }));
  if (optional) choices.push({ id: "done", type: "done" });
  return { kind: "step", card: task.card, step: task.step, task, choices };
}

/** What `seat` may choose now; no choices when it is not their move. */
export function decision(s, seat) {
  if (s.result || seat !== s.turn.seat) return { kind: "wait", choices: [] };
  if (s.task) return step(s);
  if (s.phase === "actions") return { kind: "act", choices: actions(s) };
  return {
    kind: "discard",
    choices: [
      ...new Set(s.seats[seat].hand.map((card) => `discard:${card}`)),
      "draw",
    ].map((id) =>
      id === "draw"
        ? { id, type: "draw" }
        : { id, type: "discard", card: id.slice(8) },
    ),
  };
}

// --- playing a choice ------------------------------------------------------

/** A card that needs one more choice leaves a task behind. */
function follow(s, card, task) {
  s.task = task ? { card, seat: s.turn.seat, ...task } : null;
  if (s.task && !stepOf(s.task).options(s, s.task).length) s.task = null;
}

const fromHand = (s, seat, card) => {
  const { hand } = s.seats[seat];
  hand.splice(hand.indexOf(card), 1);
};

const perform = {
  invoke(s, { card: id, hex }) {
    const { seat } = s.turn;
    const { health, onInvoke } = CARDS[id];
    fromHand(s, seat, id);
    takeChips(s, "health", health);
    const god = {
      id,
      seat,
      hex,
      health,
      poison: 0,
      armor: 0,
      attack: 0,
      disabled: null,
      fallen: false,
    };
    log(s, "invoke", { god: id, hex, seat });
    for (const other of fallenAt(s, hex)) {
      log(s, "smite", { god: other.id, by: id, hex });
      perish(s, other);
    }
    if (!INVOKING[seat].includes(hex)) s.turn.anywhere -= 1;
    s.gods[id] = god;
    s.seats[seat].entered += 1;
    onInvoke?.(s, god);
  },
  move: (s, { god, hex, smite }) => travel(s, s.gods[god], { hex, smite }),
  melee(s, { god, hex, hits }) {
    const also = hits[1] && { also: hits[1].target.hex };
    log(s, "attack", { god, hex, how: "melee", ...also });
    for (const { target, power } of hits) damage(s, target, power, { by: god });
  },
  range(s, { god, hex, hits: [{ target, power }], shot }) {
    if (shot) s.turn.used.push(god);
    log(s, "attack", { god, hex, how: "range", ...(shot && { shot }) });
    damage(s, target, power, { by: god, ranged: true });
    CARDS[god].onRange?.(s, s.gods[god], target);
  },
  acquire(s, { god: id, hex, ...take }) {
    const god = s.gods[id];
    for (const kind of ["armor", "attack"])
      pickUp(s, god, hex, kind, take[kind]);
    log(s, "acquire", { god: id, hex, armor: take.armor, attack: take.attack });
  },
  ability(s, { god, key }) {
    const { ability } = CARDS[god];
    log(s, "ability", { god, on: key });
    if (ability.once === "turn") s.turn.used.push(god);
    if (ability.once === "game") s.spent.push(god);
    follow(s, god, ability.use(s, s.gods[god], key));
  },
  power(s, { card, key }) {
    const { seat } = s.turn;
    fromHand(s, seat, card);
    s.seats[seat].discard.push(card);
    log(s, "power", { card, seat, on: key });
    follow(s, card, CARDS[card].use(s, seat, key));
  },
  pick(s, { card, key }) {
    const { task } = s;
    follow(s, card, stepOf(task).use(s, task, key));
  },
  done(s) {
    s.task = null;
  },
};

/** A pantheon is gone when none of its gods stand, lie, or wait in a deck. */
const eliminated = (s, seat) =>
  godsOf(s, seat).length === 0 &&
  ![...s.seats[seat].hand, ...s.seats[seat].draw].some(isGod);

function checkEnd(s) {
  if (s.result) return;
  const lost = [0, 1].map((seat) =>
    s.seats[seat].base === 0
      ? "base"
      : eliminated(s, seat)
        ? "pantheon"
        : null,
  );
  if (!lost.some(Boolean)) return;
  const winner = lost.every(Boolean) ? null : lost[0] ? 1 : 0;
  s.result = { winner, by: lost[winner === null ? 0 : 1 - winner] };
  log(s, "over", s.result);
}

function cleanUp(s) {
  for (const god of godsOf(s, s.turn.seat)) if (god.fallen) perish(s, god);
  s.phase = "discard";
  checkEnd(s);
}

function nextTurn(s) {
  const seat = 1 - s.turn.seat;
  s.phase = "actions";
  s.turn = { seat, number: s.turn.number + 1, points: 3, ...NEW_TURN() };
  log(s, "turn", { seat, number: s.turn.number });
  for (const god of Object.values(s.gods))
    if (god.disabled === seat) {
      enable(s, god);
      log(s, "free", { god: god.id });
    }
  for (const god of godsOf(s, seat))
    if (god.poison) {
      const n = loseHealth(s, god, god.poison);
      log(s, "poisoned", { god: god.id, n });
    }
}

/** Does what `choice` says, in place. */
export function act(s, choice) {
  const { seat } = s.turn;
  if (choice.type === "end") cleanUp(s);
  else if (choice.type === "discard") {
    fromHand(s, seat, choice.card);
    s.seats[seat].discard.push(choice.card);
    log(s, "discard", { seat, card: choice.card });
    checkEnd(s);
  } else if (choice.type === "draw") {
    const me = s.seats[seat];
    const drawn = me.draw.splice(0, Math.max(0, HAND - me.hand.length));
    me.hand.push(...drawn);
    log(s, "draw", { seat, n: drawn.length });
    nextTurn(s);
  } else {
    const free = choice.type === "pick" || choice.type === "done";
    s.turn.points -= free ? 0 : (choice.cost ?? 1);
    perform[choice.type](s, choice);
    checkEnd(s);
  }
}

/** Play one choice by its id, and answer with the new state. */
export function play(before, seat, id) {
  const choice = decision(before, seat).choices.find((c) => c.id === id);
  if (!choice) throw new RuleError("That is not one of the choices now");
  const s = structuredClone(before);
  act(s, choice);
  // The turn ends by itself once nothing is left to choose.
  const acting = choice.type !== "draw" && s.phase === "actions";
  if (acting && !s.result && !s.task && actions(s).length === 1) cleanUp(s);
  return s;
}
