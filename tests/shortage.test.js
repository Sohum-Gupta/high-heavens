// The supply of chips is shared and ends: who needs more than is left has to wait.
import assert from "node:assert/strict";
import test from "node:test";
import { CARDS } from "../game/cards.js";
import { decision } from "../game/engine.js";
import { shortages } from "../game/shortage.js";
import { viewFor } from "../game/view.js";
import { table } from "./table.js";

const offered = (s, id) => decision(s, s.turn.seat).choices.some((c) => (c.card ?? (c.type === "ability" ? c.god : null)) === id);
/** Leaves only `n` chips of a kind. */
const leave = (s, chips) => ({ ...s, chips: { ...s.chips, ...chips } });

const hurt = { health: 2 };
// What to have on the table, and what the card then needs.
const CASES = [
  ...Object.values(CARDS).filter((c) => c.kind === "god").map((c) => [c.id, { hand: true }, "health", c.health]),
  ["athena", { hand: true }, "armor", 2],
  ["idunn", { gods: [["idunn", "1,3", hurt]] }, "health", 3],
  ["asclepius", { gods: [["asclepius", "1,5", hurt]] }, "health", 3],
  ["kronos", { gods: [["kronos", "1,5"], ["thor", "1,4", { health: 0, fallen: true }]] }, "attack", 1],
  ["hephaestus", { gods: [["hephaestus", "1,5"], ["zeus", "1,4"]] }, "armor", 1],
  ["artemis", { gods: [["artemis", "1,5"]] }, "black", 1],
  ["doubleAxe", { hand: true, gods: [["thor", "1,3"]] }, "attack", 2],
  ["battleAxe", { hand: true, gods: [["thor", "1,3"]] }, "attack", 1],
  ["kopis", { hand: true, gods: [["ares", "1,3"]] }, "attack", 1],
  ["armored", { hand: true, gods: [["thor", "1,3"]] }, "armor", 1],
  ["aresArmor", { hand: true, gods: [["ares", "1,3"]] }, "armor", 2],
  ["ringOfFire", { hand: true, gods: [["thor", "1,3"]] }, "black", 1],
  ["disable", { hand: true, gods: [["thor", "1,3"], ["ares", "1,5"]] }, "black", 1],
  ["snare", { hand: true, gods: [["thor", "1,3"]] }, "black", 4],
  ["ensorcel", { hand: true, gods: [["thor", "1,3"], ["ares", "1,5"]] }, "poison", 2],
  ["ensorcel", { hand: true, gods: [["thor", "1,3"], ["ares", "1,5"]] }, "black", 1],
  ["columns", { hand: true, gods: [["ares", "1,5"]] }, "arch", 6],
  ["morph", { hand: true, gods: [["thor", "1,3", { health: 3 }]] }, "health", 5],
];

for (const [id, { hand, gods = [] }, kind, needs] of CASES)
  test(`${CARDS[id].name} needs ${needs} ${kind}${hand ? "" : " on the table"}`, () => {
    const seat = CARDS[id].pantheon === "norse" ? 0 : 1;
    const s = table(gods, { seat, hand: hand ? [id] : [] });
    const enough = leave(s, { [kind]: needs });
    assert.ok(offered(enough, id));
    assert.ok(!shortages(enough, seat)[id] || shortages(enough, seat)[id].some);
    const few = leave(s, { [kind]: needs - 1 });
    assert.ok(!offered(few, id));
    assert.deepEqual(shortages(few, seat)[id], { short: [{ kind, needs, left: needs - 1 }], some: false });
  });

test("a god that has a bonus already needs one chip less", () => {
  const s = table([["ares", "1,5", { armor: 1 }], ["zeus", "1,3"]], { seat: 1, hand: ["aresArmor"] });
  assert.deepEqual(shortages(leave(s, { armor: 1 }), 1).aresArmor, { short: [{ kind: "armor", needs: 2, left: 1 }], some: true });
  assert.deepEqual(shortages(leave(s, { armor: 0 }), 1).aresArmor, { short: [{ kind: "armor", needs: 1, left: 0 }], some: false });
});

test("two kinds can be short at once", () => {
  const s = leave(table([["ares", "1,5"]], { seat: 1, hand: ["ensorcel"] }), { black: 0, poison: 1 });
  assert.deepEqual(shortages(s, 1).ensorcel.short, [{ kind: "poison", needs: 2, left: 1 }, { kind: "black", needs: 1, left: 0 }]);
});

test("nobody learns the other hand from what is short", () => {
  const s = leave(table([], { seat: 1, hand: ["kronos", "odin"] }), { health: 5 });
  assert.deepEqual(Object.keys(viewFor(s, 0).short), ["odin"]);
  assert.deepEqual(Object.keys(viewFor(s, 1).short), ["kronos"]);
  assert.deepEqual(viewFor(s, null).short, {});
});
