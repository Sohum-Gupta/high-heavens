import assert from "node:assert/strict";
import { test } from "node:test";
import { BASES, CENTRAL, HEXES, INVOKING, NEIGHBOURS } from "../game/board.js";
import { CARDS, isGod } from "../game/cards.js";
import { createGame, decision } from "../game/engine.js";
import { takeChips } from "../game/state.js";
import { createLocal } from "../web/net.js";
import { line } from "../web/words.js";
import { check } from "../game/invariants.js";
import { viewFor } from "../game/view.js";
import { go, ids, lay, table } from "./table.js";

test("the board has 44 hexes, and bases sit in front of their invoking hexes", () => {
  assert.equal(HEXES.length, 44);
  for (const seat of [0, 1]) {
    assert.equal(NEIGHBOURS[BASES[seat]].length, 6);
    for (const hex of INVOKING[seat]) assert.ok(NEIGHBOURS[BASES[seat]].includes(hex));
  }
  assert.ok(CENTRAL.every((h) => CENTRAL.filter((o) => NEIGHBOURS[h].includes(o)).length >= 2));
});

test("the first turn has two actions and later turns three", () => {
  let s = createGame({ seed: 3 });
  assert.equal(s.turn.points, 2);
  for (const p of s.seats) assert.equal(p.hand.some((c) => CARDS[c].kind === "god"), true);
  s = go(s, "end", "draw");
  assert.equal(s.turn.points, 3);
});

test("a god cannot leave the invoking hexes until two have entered", () => {
  const s = table([["thor", "2,0"]]);
  s.seats[0].entered = 1;
  assert.deepEqual(ids(s, "move").sort(), ["move:thor:1,0", "move:thor:3,0"]);
  s.seats[0].entered = 2;
  assert.ok(ids(s, "move").length > 2);
});

test("range bends around an occupied hex, as in the rulebook's example", () => {
  const s = table([["ares", "2,4"], ["athena", "2,5"], ["thor", "2,6"]], { seat: 1 });
  assert.ok(ids(s).includes("range:ares:2,6"));
  lay(s, "1,4", "arch", 1);
  lay(s, "3,4", "arch", 1);
  assert.ok(!ids(s).includes("range:ares:2,6"));
});

test("a god cannot move onto the base or attack it from its own side", () => {
  const s = table([["thor", "2,2"], ["athena", "2,7"]]);
  assert.ok(!ids(s).includes("move:thor:2,1"));
  assert.ok(!ids(s).some((id) => /(melee|range):thor:2,1$/.test(id)));
});

test("damage counts attack bonuses and armor; poison ignores armor", () => {
  let s = table([["thor", "2,4", { attack: 2 }], ["athena", "2,5", { armor: 2, poison: 3 }]]);
  s = go(s, "melee:thor:2,5");
  assert.equal(s.gods.athena.health, 5);
  s = go(s, "end", "draw");
  assert.equal(s.gods.athena.health, 2);
});

test("a fallen god drops bonuses, which block the hex until they are taken", () => {
  let s = table([["thor", "2,4"], ["athena", "2,5", { health: 1, armor: 2, attack: 1, poison: 1 }]]);
  s = go(s, "melee:thor:2,5");
  assert.equal(s.gods.athena.fallen, true);
  assert.deepEqual(s.ground["2,5"], { armor: 2, attack: 1, trap: 0, arch: 0 });
  assert.equal(s.gods.athena.poison, 0);
  assert.ok(!ids(s).some((id) => id.startsWith("move:thor:2,5")));
  s = go(s, "acquire:thor:2,5:2+1");
  assert.equal(s.gods.thor.armor, 2);
  assert.ok(ids(s).includes("move:thor:2,5:athena"));
  s = go(s, "move:thor:2,5:athena");
  assert.equal(s.gods.athena, undefined);
  assert.ok(s.seats[1].discard.includes("athena"));
});

test("a fallen god is cleared at the end of its owner's turn, not before", () => {
  let s = table([["thor", "2,4"], ["athena", "2,5", { health: 1 }]]);
  s = go(s, "melee:thor:2,5", "end", "draw");
  assert.ok(s.gods.athena);
  s = go(s, "end");
  assert.equal(s.gods.athena, undefined);
});

test("moving can go around a fallen god or through it", () => {
  const s = table([["thor", "2,4"], ["athena", "2,5", { health: 0, fallen: true }]]);
  assert.ok(ids(s).includes("move:thor:2,6"));
  assert.ok(ids(s).includes("move:thor:2,6:athena"));
});

test("a disabled or trapped god cannot act, and a trap can be broken", () => {
  let s = table([["thor", "2,4"], ["vidar", "2,5", { disabled: 1 }]]);
  lay(s, "2,4", "trap", 2);
  assert.deepEqual(ids(s).filter((id) => /thor|vidar/.test(id)), []);
  s.turn.seat = 0;
  s.gods.vidar.disabled = null;
  s.chips.black += 1;
  s = go(s, "melee:vidar:trap@2,4");
  assert.ok(ids(s, "move:thor").length);
});

test("disable lasts through the victim's next turn", () => {
  let s = table([["thor", "2,4"], ["athena", "2,7"]], { seat: 1, hand: ["ensorcel"] });
  s = go(s, "power:ensorcel:2,4>2,5");
  assert.equal(s.gods.thor.hex, "2,5");
  s = go(s, "end", "draw");
  assert.equal(s.gods.thor.health, 6);
  assert.deepEqual(ids(s, "move:thor"), []);
  s = go(s, "end", "draw");
  assert.equal(s.gods.thor.disabled, null);
});

test("a god that lacks its chips cannot be invoked", () => {
  const s = table([], { seat: 1, hand: ["athena"] });
  assert.equal(ids(s, "invoke").length, 3);
  takeChips(s, "armor", 7);
  assert.equal(ids(s, "invoke").length, 0);
});

test("breaking the base wins at once", () => {
  let s = table([["thor", "2,7"], ["athena", "0,0"]]);
  s.seats[1].base = 3;
  s = go(s, "melee:thor:2,8");
  assert.deepEqual(s.result, { winner: 0, by: "base" });
  assert.deepEqual(decision(s, 0).choices, []);
});

test("losing the last god loses the game, once that god has perished", () => {
  let s = table([["thor", "2,4"], ["athena", "2,5", { health: 1 }]]);
  s.seats[1].discard.push(...s.seats[1].draw.splice(0));
  s = go(s, "melee:thor:2,5");
  assert.equal(s.result, null);
  s = go(s, "move:thor:2,5:athena");
  assert.deepEqual(s.result, { winner: 0, by: "pantheon" });
});

test("Thor: Mjolnir adds 1 to one ranged attack a turn", () => {
  let s = table([["thor", "2,4"], ["apollo", "2,6"]]);
  s = go(s, "shot:thor:2,6");
  assert.equal(s.gods.apollo.health, 6);
  assert.deepEqual(ids(s, "shot"), []);
  s = go(s, "range:thor:2,6");
  assert.equal(s.gods.apollo.health, 3);
});

test("Vidar: strikes back once a turn", () => {
  let s = table([["vidar", "2,4"], ["athena", "2,5"]], { seat: 1 });
  s = go(s, "melee:athena:2,4", "melee:athena:2,4");
  assert.equal(s.gods.athena.health, 7);
});

test("Apollo: destroys an attack bonus he can reach", () => {
  let s = table([["thor", "2,4", { attack: 2 }], ["apollo", "2,6"]], { seat: 1 });
  s = go(s, "ability:apollo:2,4");
  assert.equal(s.gods.thor.attack, 1);
});

test("Ares: a ranged attack splashes friend and foe", () => {
  let s = table([["thor", "2,4"], ["vidar", "1,4"], ["athena", "2,5"], ["ares", "2,6"]], { seat: 1 });
  s = go(s, "range:ares:2,4");
  assert.equal(s.gods.thor.health, 4);
  assert.equal(s.gods.vidar.health, 7);
  assert.equal(s.gods.athena.health, 7);
  assert.equal(s.gods.ares.health, 7, "Vidar strikes back at the splash");
});

test("Flight of the Valkyrie: 4 to theirs, 1 to yours, less armor", () => {
  let s = table([["thor", "2,4"], ["athena", "2,7", { armor: 2 }]], { hand: ["valkyrie"] });
  s = go(s, "power:valkyrie:");
  assert.equal(s.gods.thor.health, 7);
  assert.equal(s.gods.athena.health, 6);
});

test("Sickle of Kronos: two random cards go from hand to discard", () => {
  let s = table([], { seat: 1, hand: ["sickle", "thor", "vidar", "battleAxe"] });
  s = go(s, "power:sickle:");
  assert.equal(s.seats[0].hand.length, 1);
  assert.equal(s.seats[0].discard.length, 2);
});

test("a player never sees the other hand, a draw pile or the seed", () => {
  const s = createGame({ seed: 9 });
  const v = viewFor(s, 0);
  assert.equal(v.seats[1].hand, null);
  assert.ok(!("rng" in v) && !("draw" in v.seats[0]));
});

test("an opening hand has at least 2 gods, on both sides and on every table", () => {
  let again = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const s = createGame({ seed });
    for (const { hand, draw } of s.seats) {
      assert.equal(hand.length, 5);
      assert.equal(draw.length, 19);
      assert.ok(hand.filter(isGod).length >= 2, `seed ${seed}`);
    }
    assert.deepEqual(check(s), []);
    // Both players see the hand that did not count.
    for (const e of viewFor(s, 0).log.filter((x) => x.type === "redraw")) {
      assert.ok(e.cards.length === 5 && e.cards.filter(isGod).length < 2);
      assert.ok(e.cards.every((id) => line(e).includes(CARDS[id].name)));
      again++;
    }
  }
  assert.ok(again > 500, "about one hand in six is drawn again");

  const kept = new Map();
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const saved = () => JSON.parse([...kept.values()][0]).session.game;
  const local = createLocal({ storage });
  for (let i = 0; i < 60; i++) {
    for (const { hand } of saved().seats) assert.ok(hand.filter(isGod).length >= 2);
    local.rematch();
  }
  local.leave();
});
