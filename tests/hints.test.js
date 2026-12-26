// What the table says about a choice has to be what the rules then do.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createGame, actorOf, play } from "../game/engine.js";
import { viewFor } from "../game/view.js";
import { ownerOf } from "../web/choices.js";
import { forecast } from "../web/forecast.js";
import { condition, why } from "../web/hints.js";
import { label } from "../web/words.js";

const CHANCE = ["odinsEye", "sickle"];

/** Random games; `look(state, view, choice, next)` sees every step. */
function games(n, look) {
  for (let seed = 1; seed <= n; seed++) {
    let r = seed * 7919;
    let s = createGame({ seed });
    for (let i = 0; i < 300 && !s.result; i++) {
      const seat = actorOf(s);
      const view = viewFor(s, seat);
      const { choices } = view.decision;
      r = (r * 48271) % 2147483647;
      const choice = choices[r % choices.length];
      const next = play(s, seat, choice.id);
      look(s, view, choice, next);
      s = next;
    }
  }
}

test("a forecast is what happens", () => {
  games(12, (s, view, choice, next) => {
    if (["end", "draw", "discard", "done"].includes(choice.type) || CHANCE.includes(choice.card) || next.result) return;
    const said = forecast(view, choice);
    assert.deepEqual(said, next.log.slice(s.log.length, s.log.length + said.length), choice.id);
    for (const words of label(choice, view)) assert.doesNotMatch(words, /undefined|NaN|null/);
  });
});

test("whatever cannot act has a reason, and every god on the board a state", () => {
  games(12, (s, view) => {
    if (view.decision.kind !== "act") return;
    const { seat } = view.turn;
    const able = new Set(view.decision.choices.map(ownerOf));
    for (const id of [...view.seats[seat].hand, ...Object.keys(view.gods)])
      if (!able.has(id)) assert.match(why(view, id, seat), /^[A-Z][^]*\.$/);
    for (const id of Object.keys(view.gods))
      for (const words of Object.values(condition(view, id, seat)).flat(2).map(String)) assert.doesNotMatch(words, /undefined|NaN|null/);
  });
});
