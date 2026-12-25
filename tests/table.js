// Sets up a table for a test, and plays on it.
import assert from "node:assert/strict";
import { CARDS } from "../game/cards.js";
import { actorOf, createGame, decision, play } from "../game/engine.js";
import { check } from "../game/invariants.js";
import { changeGround, takeChips } from "../game/state.js";

const SEAT = { norse: 0, greek: 1 };

/** A table with the given gods on it and `seat` to move. */
export function table(gods, { seat = 0, hand = [], points = 3 } = {}) {
  const s = createGame({ seed: 5, first: seat });
  s.turn.points = points;
  for (const p of s.seats) {
    p.draw.push(...p.hand.splice(0));
    p.entered = 2;
  }
  const fetch = (id) => {
    const { draw } = s.seats[SEAT[CARDS[id].pantheon]];
    assert.ok(draw.includes(id), id);
    draw.splice(draw.indexOf(id), 1);
  };
  for (const id of hand) {
    fetch(id);
    s.seats[SEAT[CARDS[id].pantheon]].hand.push(id);
  }
  for (const [id, hex, extra = {}] of gods) {
    fetch(id);
    const god = {
      id, seat: SEAT[CARDS[id].pantheon], hex, health: CARDS[id].health,
      poison: 0, armor: 0, attack: 0, disabled: null, fallen: false, ...extra,
    };
    for (const kind of ["health", "poison", "armor", "attack"])
      if (god[kind]) takeChips(s, kind, god[kind]);
    if (god.disabled !== null) takeChips(s, "black", 1);
    s.gods[id] = god;
  }
  assert.deepEqual(check(s), []);
  return s;
}
export const lay = (s, hex, kind, n) => {
  takeChips(s, { trap: "black", arch: "arch" }[kind] ?? kind, n);
  changeGround(s, hex, kind, n);
};
export const ids = (s, prefix = "") =>
  decision(s, actorOf(s)).choices.map((c) => c.id).filter((id) => id.startsWith(prefix));
export function go(s, ...list) {
  for (const id of list) {
    s = play(s, actorOf(s), id);
    assert.deepEqual(check(s), []);
  }
  return s;
}
