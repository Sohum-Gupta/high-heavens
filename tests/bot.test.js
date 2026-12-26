import assert from "node:assert/strict";
import { test } from "node:test";
import { BOT_LEVELS, choose, imagine } from "../game/bot.js";
import { actorOf, createGame, play } from "../game/engine.js";
import { check } from "../game/invariants.js";
import { shuffle } from "../game/state.js";
import { viewFor } from "../game/view.js";
import { table } from "./table.js";

const dice =
  (seed = 7) =>
  () =>
    (seed = (seed * 48271) % 2147483647) / 2147483647;
const ask = (s, level, random = dice()) =>
  choose(viewFor(s, actorOf(s)), { level, random });

/** Plays on until `stop`, and calls `each` before every choice. */
function run(s, levels, stop, each = () => {}) {
  const random = dice();
  while (!s.result && !stop(s)) {
    each(s);
    // `play` refuses anything that is not a choice.
    s = play(s, actorOf(s), ask(s, levels[actorOf(s)], random));
  }
  return s;
}

test("whole games end, with a legal choice every time", () => {
  for (const levels of [
    ["easy", "easy"],
    ["medium", "easy"],
  ])
    for (const seed of [1, 2, 3]) {
      const s = run(createGame({ seed }), levels, (x) => x.turn.number > 200);
      assert.ok(s.result, `${levels}, seed ${seed}`);
    }
});

test("hard makes legal choices too", () => {
  run(createGame({ seed: 4 }), ["hard", "hard"], (s) => s.turn.number > 8);
});

test("the cards it cannot see do not matter", () => {
  const levels = ["medium", "medium"];
  run(createGame({ seed: 9 }), levels, (s) => s.turn.number > 6, (s) => {
    const seat = actorOf(s);
    if (s.task) return;
    const other = structuredClone(s);
    other.rng = 12345;
    const foe = other.seats[1 - seat];
    const n = foe.hand.length;
    const cards = shuffle(other, [...foe.hand, ...foe.draw]);
    foe.hand = cards.splice(0, n);
    foe.draw = cards;
    shuffle(other, other.seats[seat].draw);
    for (const level of BOT_LEVELS)
      assert.equal(ask(s, level), ask(other, level));
  });
});

test("the game it imagines fits what it sees", () => {
  const levels = ["easy", "easy"];
  run(createGame({ seed: 3 }), levels, (s) => s.turn.number > 40, (s) => {
    for (const seat of [0, 1]) {
      const view = viewFor(s, seat);
      const game = imagine(view, dice());
      const { log, ...seen } = viewFor({ ...game, log: [] }, seat);
      assert.deepEqual({ ...seen, log: view.log }, view);
      assert.deepEqual(check(game), []);
    }
  });
});

test("it also answers what Odin's Eye asks", () => {
  let s = table([["thor", "2,2"]], { hand: ["odinsEye", "zeus", "sickle"] });
  s = play(s, 0, "power:odinsEye:");
  for (const level of BOT_LEVELS) play(s, 0, ask(s, level));
});

test("it takes a win that is on the board", () => {
  // Thor walks up to Olympus and hits it twice, or gets help from Berserk.
  const near = table([["thor", "1,3"], ["zeus", "0,7"], ["ares", "4,7"]]);
  near.seats[1].base = 7;
  const far = table([["heimdallr", "2,5"], ["zeus", "0,7"]], {
    hand: ["berserk", "odin"],
  });
  far.seats[1].base = 6;
  for (const start of [near, far])
    for (const level of ["medium", "hard"]) {
      const s = run(start, [level, level], (x) => x.turn.seat !== 0);
      assert.deepEqual(s.result, { winner: 0, by: "base" }, level);
    }
  // Easy looks one action ahead, so it sees the last blow.
  const next = table([["thor", "2,5"], ["zeus", "0,7"]]);
  next.seats[1].base = 3;
  assert.match(ask(next, "easy"), /^(range|shot):thor:2,8$/);
});

test("it also goes on when it is about to lose its last god", () => {
  const s = table([["odin", "2,2"], ["zeus", "0,7"]], { seat: 1 });
  const all = s.seats[0].draw.splice(0);
  s.seats[0].discard.push(...all);
  s.gods.odin.poison = 1;
  s.chips.poison -= 1;
  s.chips.health += s.gods.odin.health - 1;
  s.gods.odin.health = 1;
  const last = play(play(s, 1, "end"), 1, "draw"); // the poison fells Odin
  assert.ok(last.gods.odin.fallen);
  for (const level of BOT_LEVELS)
    assert.equal(run(last, [level, level], () => false).result.by, "pantheon");
  // With a choice to make before that.
  const poor = structuredClone(last);
  poor.seats[0].discard.splice(poor.seats[0].discard.indexOf("berserk"), 1);
  poor.seats[0].hand.push("berserk");
  for (const level of BOT_LEVELS)
    assert.equal(run(poor, [level, level], () => false).result.by, "pantheon");
});

test("it keeps to its time", () => {
  let s = createGame({ seed: 8 });
  s = run(s, ["medium", "medium"], (x) => x.turn.number > 14);
  assert.equal(s.result, null);
  for (const limit of [0, 50]) {
    const start = performance.now();
    const view = viewFor(s, actorOf(s));
    const id = choose(view, { level: "hard", random: dice(), limit });
    // Generous, for a busy computer. It looks at the clock now and then.
    assert.ok(performance.now() - start < limit + 400);
    play(s, actorOf(s), id);
  }
});
