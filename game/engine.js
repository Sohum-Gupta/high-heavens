// The rules. A game is plain data; `decision` lists every legal choice for the
// seat to move, and `play` answers with the next state. Nothing else changes a
// game, so a client only ever sends back the id of a choice it was offered.
import { INVOKING, NEIGHBOURS } from "./board.js";
import { CARDS, isGod } from "./cards.js";
import {
  BONUS_LIMIT,
  HAND,
  RuleError,
  addBonus,
  available,
  canAct,
  changeGround,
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
  reach,
  returnChips,
  shuffle,
  standingAt,
  takeChips,
  targetKey,
  targetsAt,
} from "./state.js";

export { RuleError };

export function createGame(options) {
  const s = newState(options);
  for (const [seat, me] of s.seats.entries()) {
    shuffle(s, me.draw);
    // A hand without a god is shown, shuffled back and drawn again.
    for (;;) {
      me.hand = me.draw.splice(0, HAND);
      if (me.hand.some(isGod)) break;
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

/** Every place a god can stop, and the fallen gods it may smite on the way. */
function moves(s, god) {
  const steps = CARDS[god.id].movement;
  const penned = s.seats[god.seat].entered < 2;
  const start = { hex: god.hex, smite: [] };
  const key = (n) => `${n.hex}|${n.smite.join("+")}`;
  const seen = new Set([key(start)]);
  const found = [];
  let edge = [start];
  for (let d = 0; d < steps; d++) {
    const next = [];
    for (const at of edge)
      for (const hex of NEIGHBOURS[at.hex]) {
        if (hex !== god.hex && isOccupied(s, hex)) continue;
        if (penned && !INVOKING[god.seat].includes(hex)) continue;
        const new_ = fallenAt(s, hex)
          .map((g) => g.id)
          .filter((id) => !at.smite.includes(id));
        const node = { hex, smite: [...at.smite, ...new_].sort() };
        if (seen.has(key(node))) continue;
        seen.add(key(node));
        next.push(node);
        if (hex !== god.hex || node.smite.length) found.push(node);
      }
    edge = next;
  }
  return found;
}

const strength = (god, power) => (power > 0 ? power + god.attack : 0);

function attacks(s, god) {
  const card = CARDS[god.id];
  const list = [];
  const melee = strength(god, card.melee);
  if (melee)
    for (const hex of NEIGHBOURS[god.hex])
      for (const target of targetsAt(s, hex))
        list.push({ type: "melee", target, power: melee });
  const ranged = card.range >= 2 ? strength(god, card.rangePower) : 0;
  if (ranged)
    for (const hex of reach(s, god.hex, card.range).keys())
      for (const target of targetsAt(s, hex)) {
        const spike = card.spike && !s.turn.used.includes(god.id);
        if (spike)
          list.push({
            type: "range",
            target,
            power: ranged + card.spike,
            spike: true,
          });
        list.push({ type: "range", target, power: ranged });
      }
  return list
    .filter((a) => a.target.kind !== "base" || a.target.seat !== god.seat)
    .map((a) => ({
      ...a,
      id: `${a.spike ? "spike" : a.type}:${god.id}:${targetKey(a.target)}`,
      god: god.id,
      hex: a.target.hex,
    }));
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
  const free = INVOKING[seat].filter((hex) => !isOccupied(s, hex));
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

function actions(s) {
  const { seat, points } = s.turn;
  const list = [];
  if (points) list.push(...invocations(s, seat));
  for (const god of godsOf(s, seat)) {
    if (god.fallen) continue;
    const { ability } = CARDS[god.id];
    // A god that is disabled or trapped may still use a free ability.
    if (ability && ability.cost <= points && (!ability.cost || canAct(s, god)))
      for (const key of ability.options(s, god))
        list.push({
          id: `ability:${god.id}:${key}`,
          type: "ability",
          god: god.id,
          key,
          cost: ability.cost,
        });
    if (!points || !canAct(s, god)) continue;
    for (const { hex, smite } of moves(s, god))
      list.push({
        id: `move:${god.id}:${hex}${smite.length ? `:${smite.join("+")}` : ""}`,
        type: "move",
        god: god.id,
        hex,
        smite,
      });
    list.push(...attacks(s, god), ...acquisitions(s, god));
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

/** What `seat` may choose now; no choices when it is not their move. */
export function decision(s, seat) {
  if (s.result || seat !== s.turn.seat) return { kind: "wait", choices: [] };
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

function place(s, god, hex) {
  for (const other of fallenAt(s, hex)) {
    log(s, "smite", { god: other.id, by: god.id, hex });
    perish(s, other);
  }
  log(s, "step", { god: god.id, from: god.hex, to: hex });
  god.hex = hex;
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
    s.gods[id] = god;
    s.seats[seat].entered += 1;
    onInvoke?.(s, god);
  },
  move(s, { god, hex, smite }) {
    for (const id of smite) {
      if (s.gods[id].hex === hex) continue; // place() deals with the last hex
      log(s, "smite", { god: id, by: god, hex: s.gods[id].hex });
      perish(s, s.gods[id]);
    }
    place(s, s.gods[god], hex);
  },
  melee(s, { god, target, power }) {
    log(s, "attack", { god, hex: target.hex, how: "melee" });
    damage(s, target, power, { by: god });
  },
  range(s, { god, target, power, spike }) {
    if (spike) s.turn.used.push(god);
    log(s, "attack", { god, hex: target.hex, how: "range" });
    damage(s, target, power, { by: god });
    CARDS[god].onRange?.(s, s.gods[god], target);
  },
  acquire(s, { god: id, hex, ...take }) {
    const god = s.gods[id];
    for (const kind of ["armor", "attack"])
      if (take[kind]) {
        changeGround(s, hex, kind, -take[kind]);
        returnChips(s, kind, take[kind]);
        addBonus(s, god, kind, take[kind]);
      }
    log(s, "acquire", { god: id, hex, armor: take.armor, attack: take.attack });
  },
  ability(s, { god, key }) {
    log(s, "ability", { god });
    CARDS[god].ability.use(s, s.gods[god], key, { place });
  },
  power(s, { card, key }) {
    const { seat } = s.turn;
    fromHand(s, seat, card);
    s.seats[seat].discard.push(card);
    log(s, "power", { card, seat });
    CARDS[card].use(s, seat, key, { place });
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
  s.turn = { seat, number: s.turn.number + 1, points: 3, used: [] };
  log(s, "turn", { seat, number: s.turn.number });
  for (const god of Object.values(s.gods))
    if (god.disabled === seat) enable(s, god);
  for (const god of godsOf(s, seat))
    if (god.poison) {
      const n = loseHealth(s, god, god.poison);
      log(s, "poisoned", { god: god.id, n });
    }
}

/** Play one choice by its id, and answer with the new state. */
export function play(before, seat, id) {
  const choice = decision(before, seat).choices.find((c) => c.id === id);
  if (!choice) throw new RuleError("That is not one of the choices now");
  const s = structuredClone(before);
  if (choice.type === "end") cleanUp(s);
  else if (choice.type === "discard") {
    fromHand(s, seat, choice.card);
    s.seats[seat].discard.push(choice.card);
    log(s, "discard", { seat, card: choice.card });
    checkEnd(s);
  } else if (choice.type === "draw") {
    const me = s.seats[seat];
    const drawn = me.draw.splice(0, HAND - me.hand.length);
    me.hand.push(...drawn);
    log(s, "draw", { seat, n: drawn.length });
    nextTurn(s);
  } else {
    s.turn.points -= choice.cost ?? 1;
    perform[choice.type](s, choice);
    checkEnd(s);
    // The turn ends by itself once nothing is left to choose.
    if (!s.result && decision(s, seat).choices.length === 1) cleanUp(s);
  }
  return s;
}
