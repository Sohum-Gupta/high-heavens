// Where cards meet each other, and where the chips or the rules run out.
import assert from "node:assert/strict";
import { test } from "node:test";
import { actorOf, decision } from "../game/engine.js";
import { play, startSession, undo } from "../game/history.js";
import { layTrap, takeChips } from "../game/state.js";
import { viewFor } from "../game/view.js";
import { go, ids, lay, table } from "./table.js";

const FALLEN = { health: 0, fallen: true };
const nextTurn = (s) => go(s, "end", "draw");
/** Throw away what a seat still has to draw. */
const emptyDeck = (s, seat) => {
  const { draw, discard } = s.seats[seat];
  discard.push(...draw.splice(0));
};
const snare = (s, hex) => {
  layTrap(s, hex, 4);
  s.snares.push(hex);
};

// --- standing up again -----------------------------------------------------

test("a god that stands up again has the bonuses it dropped", () => {
  let s = table([["idunn", "2,4"], ["thor", "2,5", { health: 1, armor: 2, attack: 1 }], ["zeus", "2,6"]], { seat: 1 });
  s = go(s, "range:zeus:2,5");
  assert.equal(s.gods.thor.fallen, true, "3 less 2 armor is still 1");
  assert.equal(s.ground["2,5"].armor, 2);
  s = go(nextTurn(s), "ability:idunn:2,5");
  assert.deepEqual([s.gods.thor.health, s.gods.thor.armor, s.gods.thor.attack], [3, 2, 1]);
  assert.equal(s.ground["2,5"], undefined);
});

test("a god that stands up again in a snare is caught again", () => {
  let s = table([["idunn", "2,4"], ["thor", "2,5", FALLEN]]);
  snare(s, "2,5");
  s = go(s, "ability:idunn:2,5");
  assert.equal(s.gods.thor.poison, 1);
  assert.deepEqual(ids(s, "move:thor"), []);
});

test("a god that fell to poison can be raised in its own turn", () => {
  let s = table([["idunn", "2,4"], ["thor", "2,5", { health: 2, poison: 3 }]], { seat: 1 });
  s = nextTurn(s);
  assert.equal(s.gods.thor.fallen, true);
  assert.equal(s.chips.poison, 6);
  s = go(s, "ability:idunn:2,5");
  assert.equal(s.gods.thor.health, 3);
});

// --- Loki's Morph ----------------------------------------------------------

test("Morph: Loki is caught in the snare of the god he replaces, wherever he came from", () => {
  for (const loki of [[], [["loki", "0,0"]]]) {
    let s = table([["thor", "2,4", { poison: 1 }], ...loki], { hand: ["morph"] });
    snare(s, "2,4");
    s = go(s, "power:morph:2,4");
    assert.equal(s.gods.loki.poison, 1);
    assert.deepEqual(ids(s, "move:loki"), []);
  }
});

test("Morph: a fallen Loki stands up in the other god's place", () => {
  let s = table([["thor", "2,4", { health: 1, disabled: 1 }], ["loki", "0,0", FALLEN]], { hand: ["morph"] });
  s = go(s, "power:morph:2,4");
  assert.deepEqual([s.gods.loki.hex, s.gods.loki.health, s.gods.loki.disabled], ["2,4", 8, 1]);
  assert.equal(s.gods.loki.fallen, false);
});

test("Morph: Loki's own health chips count", () => {
  const s = table([["thor", "2,4", { health: 1 }], ["loki", "0,0", { health: 6 }]], { hand: ["morph"] });
  takeChips(s, "health", s.chips.health - 1);
  assert.deepEqual(ids(s, "power:morph"), ["power:morph:2,4"]);
  takeChips(s, "health", 1);
  assert.equal(ids(s, "power:morph").length, 0);
});

test("Morph: a Loki who joins counts as the second god to enter", () => {
  let s = table([["thor", "2,0"]], { hand: ["morph"] });
  s.seats[0].entered = 1;
  s = go(s, "power:morph:2,0");
  assert.ok(ids(s).includes("move:loki:2,2"));
});

// --- Vidar -----------------------------------------------------------------

test("Vidar: an attacker he fells still finishes a splash", () => {
  let s = table([["vidar", "2,4"], ["thor", "1,4"], ["ares", "2,6", { health: 1, attack: 1 }], ["zeus", "0,7"]], { seat: 1 });
  s = go(s, "range:ares:2,4");
  assert.equal(s.gods.ares.fallen, true);
  assert.equal(s.gods.thor.health, 7);
  assert.equal(s.ground["2,6"].attack, 1);
});

test("Vidar: an attacker he fells still finishes a trident", () => {
  let s = table([["vidar", "2,5"], ["thor", "2,3"], ["poseidon", "2,4", { health: 1 }], ["zeus", "0,7"]], { seat: 1 });
  s = go(s, "ability:poseidon:2,3+2,5");
  assert.deepEqual([s.gods.vidar.health, s.gods.thor.health], [5, 5]);
  assert.equal(s.gods.poseidon.fallen, true);
});

test("Vidar: his own side's Freyr is struck too, and finishes his split", () => {
  let s = table([["vidar", "2,5"], ["freyr", "2,4", { health: 1 }], ["zeus", "2,3"]]);
  s = go(s, ids(s, "split").find((id) => id.includes("2,5=1")));
  assert.equal(s.gods.freyr.fallen, true);
  assert.equal(s.gods.zeus.health, 9);
});

test("Vidar: strikes even as he falls or while disabled, not when armor saves him or at a power", () => {
  let s = table([["vidar", "2,4", { health: 1, disabled: 1 }], ["athena", "2,5"]], { seat: 1 });
  s = go(s, "melee:athena:2,4");
  assert.deepEqual([s.gods.vidar.fallen, s.gods.athena.health], [true, 7]);
  s = table([["vidar", "2,4", { armor: 2 }], ["zeus", "2,5"]], { seat: 1, hand: ["thunderbolt"] });
  s = go(s, "melee:zeus:2,4", "power:thunderbolt:2,3");
  assert.deepEqual([s.gods.vidar.health, s.gods.zeus.health], [6, 10]);
});

// --- a power of 0 -----------------------------------------------------------

test("attack bonuses and Berserk also raise a power of 0", () => {
  let s = table([["loki", "2,2"], ["hodr", "1,2", { attack: 1 }], ["zeus", "2,5"], ["baldr", "0,0"]], { hand: ["berserk"], points: 5 });
  assert.deepEqual(ids(s, "range:loki"), []);
  s = go(s, "range:hodr:2,5", "power:berserk:", "ability:loki:range", "range:loki:2,5");
  assert.equal(s.gods.zeus.health, 7);
  assert.deepEqual(ids(s, "range:baldr"), [], "a range of 0 is no ranged attack, whatever the bonus");
  s = table([["artemis", "2,4", { attack: 1 }], ["thor", "2,5"]], { seat: 1 });
  assert.equal(go(s, "melee:artemis:2,5").gods.thor.health, 7);
});

// --- chips run out ---------------------------------------------------------

test("a bonus or a heal needs all of its chips", () => {
  let s = table([["thor", "2,4", { attack: 1 }], ["tyr", "2,6"]], { hand: ["doubleAxe"] });
  takeChips(s, "attack", 6);
  assert.deepEqual(ids(s, "power"), ["power:doubleAxe:2,4"], "Tyr would need two");
  s = table([["idunn", "2,4", { health: 7 }], ["thor", "2,5", { health: 2 }]]);
  takeChips(s, "health", s.chips.health - 2);
  assert.deepEqual(ids(s, "ability:idunn"), ["ability:idunn:2,4"]);
});

test("Kronos eats for the bonus chip, so there has to be one", () => {
  const s = table([["kronos", "2,4"], ["thor", "2,5", FALLEN]], { seat: 1 });
  takeChips(s, "attack", 8);
  assert.deepEqual(ids(s, "ability"), []);
  const full = table([["kronos", "2,4", { attack: 2 }], ["thor", "2,5", FALLEN]], { seat: 1 });
  assert.equal(ids(full, "ability").length, 1, "he may still eat");
});

test("Skadi's Snare needs a poison chip for a god that stands there", () => {
  const s = table([["thor", "2,4"]], { hand: ["snare"] });
  takeChips(s, "poison", 6);
  assert.ok(!ids(s).includes("power:snare:2,4"));
  assert.ok(ids(s).includes("power:snare:2,5"));
});

test("Ensorcel gives its own 2 poison before a snare takes the last chips", () => {
  let s = table([["thor", "2,4"], ["tyr", "0,0", { poison: 4 }]], { seat: 1, hand: ["ensorcel"] });
  snare(s, "2,5");
  s = go(s, "power:ensorcel:2,4>2,5");
  assert.equal(s.gods.thor.poison, 2);
  assert.equal(s.gods.thor.disabled, 1);
});

test("nothing can be disabled when the black chips are gone, but it can be prolonged", () => {
  const s = table([["ares", "2,4"], ["zeus", "2,6", { disabled: 0 }]], { hand: ["disable"] });
  takeChips(s, "black", 5);
  assert.deepEqual(ids(s, "power"), ["power:disable:2,6"]);
});

// --- moving, pushing and trading places ------------------------------------

test("Apparate: a first god that enters elsewhere may walk on", () => {
  let s = table([], { seat: 1, hand: ["apparate", "ares"] });
  s.seats[1].entered = 0;
  s = go(s, "power:apparate:", "invoke:ares:2,4");
  assert.ok(ids(s, "move:ares").includes("move:ares:2,3"));
});

test("Apparate without a god only costs an action, and ends with the turn", () => {
  let s = table([["thor", "2,2"]], { seat: 1, hand: ["apparate"] });
  s = go(s, "power:apparate:");
  assert.equal(s.phase, "discard", "nothing else to do");
  s = go(s, "draw");
  assert.equal(s.turn.anywhere, 0);
});

test("Hades and Artemis cannot aim at their own hex", () => {
  const s = table([["hades", "2,4"], ["artemis", "2,3"]], { seat: 1 });
  assert.deepEqual(ids(s, "ability:hades:2,4>"), []);
  assert.ok(ids(s, "ability:hades:2,3>").length);
  assert.ok(!ids(s).includes("ability:artemis:2,3"));
});

test("Heracles does not stop a push or a pull, a trap does", () => {
  const s = table([["heracles", "2,4"], ["hades", "0,7"], ["thor", "2,3"], ["tyr", "3,3"]], { seat: 1, hand: ["pipes"] });
  lay(s, "3,3", "trap", 1);
  assert.ok(ids(s, "ability:hades:2,3>").length);
  assert.deepEqual(ids(s, "ability:hades:3,3>"), []);
  assert.deepEqual(ids(s, "power:pipes"), ["power:pipes:2,3"]);
  assert.equal(go(s, "power:pipes:2,3").gods.thor.hex, "2,2", "Asgard stops him");
});

test("Pipes of Pan: a snare on the way keeps the god", () => {
  let s = table([["thor", "2,6"]], { seat: 1, hand: ["pipes"] });
  snare(s, "2,5");
  s = go(s, "power:pipes:2,6");
  assert.deepEqual([s.gods.thor.hex, s.gods.thor.poison], ["2,5", 1]);
});

test("Gifts of Hermes: a trapped god stays, a pushed one may smite", () => {
  let s = table([["zeus", "2,6"], ["ares", "2,4"], ["thor", "2,5", FALLEN]], { seat: 1, hand: ["gifts"] });
  lay(s, "2,4", "trap", 1);
  assert.deepEqual(ids(s, "power:gifts:ares"), []);
  s = go(s, "power:gifts:zeus>2,5:thor");
  assert.equal(s.gods.thor, undefined);
});

test("Zeus: may trade places while disabled", () => {
  let s = table([["zeus", "2,6", { disabled: 0 }], ["ares", "2,4"]], { seat: 1 });
  s = go(s, "ability:zeus:2,4");
  assert.equal(s.gods.zeus.hex, "2,4");
  assert.deepEqual(ids(s, "move:zeus"), []);
});

// --- hands and secrets -----------------------------------------------------

test("Hel cannot fill a hand past 5 cards", () => {
  let s = table([["hel", "2,4"]], { hand: ["thor", "tyr", "disable", "snare", "armored"] });
  const { draw, discard } = s.seats[0];
  discard.push(...draw.splice(draw.indexOf("baldr"), 1));
  assert.deepEqual(ids(s, "ability:hel"), []);
  s = go(s, "power:armored:2,4", "ability:hel:");
  assert.equal(s.seats[0].hand.length, 5);
});

test("Odin's Eye: a hand of one card loses it, and an empty hand cannot be looked at", () => {
  let s = table([["thor", "2,4"]], { hand: ["odinsEye", "ares"] });
  s = go(s, "power:odinsEye:");
  assert.deepEqual(ids(s), ["pick:odinsEye:ares"]);
  assert.deepEqual(go(s, "pick:odinsEye:ares").seats[1].hand, []);
  assert.deepEqual(ids(table([["thor", "2,4"]], { hand: ["odinsEye"] }), "power"), []);
});

test("what Odin's Eye saw stays with the one who looked, and cannot be undone", () => {
  let session = startSession(table([["thor", "2,4"]], { hand: ["odinsEye", "ares", "zeus"] }));
  session = play(session, 0, "power:odinsEye:");
  assert.throws(() => undo(session, 0));
  assert.deepEqual(viewFor(session.game, 0).decision.task.cards.toSorted(), ["ares", "zeus"]);
  for (const seat of [1, null]) assert.equal(viewFor(session.game, seat).decision.task, undefined);
  session = play(session, 0, "pick:odinsEye:ares");
  assert.ok(!JSON.stringify(viewFor(session.game, 0)).includes("zeus"));
});

test("a drawn card cannot be undone", () => {
  let session = startSession(table([["thor", "2,4"]]));
  session = play(session, 0, "end");
  assert.equal(undo(session, 0).game.phase, "actions");
  session = play(session, 0, "draw");
  assert.throws(() => undo(session, 0));
  assert.throws(() => undo(session, 1));
});

// --- the end ---------------------------------------------------------------

test("the game can end in the middle of a card", () => {
  let s = table([["zeus", "2,6"], ["ares", "0,3"], ["thor", "2,5", FALLEN]], { seat: 1, hand: ["gifts"] });
  emptyDeck(s, 0);
  s = go(s, "power:gifts:zeus>2,5:thor");
  assert.deepEqual(s.result, { winner: 1, by: "pantheon" });
  assert.equal(actorOf(s), null);
  for (const seat of [0, 1]) assert.deepEqual(decision(s, seat).choices, []);
});

test("both sides can be gone at once, and nobody wins", () => {
  let s = table([["thor", "2,5", FALLEN], ["zeus", "2,6"]], { seat: 1 });
  emptyDeck(s, 0);
  emptyDeck(s, 1);
  s.seats[1].base = 0;
  s = go(s, "move:zeus:2,5:thor");
  assert.deepEqual(s.result, { winner: null, by: "pantheon" });
});

test("an earthquake can break its own player's base", () => {
  let s = table([["thor", "2,2"], ["zeus", "2,6"]], { hand: ["norseEarthquake"] });
  s.seats[0].base = 3;
  s = go(s, "power:norseEarthquake:2,2");
  assert.deepEqual(s.result, { winner: 1, by: "base" });
});

test("Sickle can take a pantheon's last god out of its hand", () => {
  let s = table([["zeus", "2,6"]], { seat: 1, hand: ["sickle", "thor"] });
  emptyDeck(s, 0);
  s = go(s, "power:sickle:");
  assert.deepEqual(s.result, { winner: 1, by: "pantheon" });
});
