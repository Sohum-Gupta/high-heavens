// One test or more for every card, from the words on the card.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, deckOf } from "../game/cards.js";
import { decision } from "../game/engine.js";
import { takeChips } from "../game/state.js";
import { viewFor } from "../game/view.js";
import { go, ids, lay, table } from "./table.js";

const FALLEN = { health: 0, fallen: true };
const nextTurn = (s) => go(s, "end", "draw");

test("each deck has 24 cards, 12 of them gods", () => {
  for (const pantheon of ["norse", "greek"]) {
    const deck = deckOf(pantheon);
    assert.equal(deck.length, 24);
    assert.equal(deck.filter((id) => CARDS[id].kind === "god").length, 12);
  }
});

// --- Norse gods ------------------------------------------------------------

test("Odin: Gungnir flies 7 hexes, once a turn", () => {
  let s = table([["odin", "2,2"], ["thor", "0,0"], ["ares", "2,7"], ["athena", "2,4"]]);
  assert.ok(ids(s).includes("range:odin:2,4"));
  assert.ok(!ids(s).includes("shot:odin:2,4"));
  s = go(s, "shot:odin:2,7");
  assert.equal(s.gods.ares.health, 6);
  assert.deepEqual(ids(s, "shot:odin"), []);
  assert.ok(ids(s).includes("range:odin:2,4"));
});

test("Loki: Trickster raises one number for one turn, for free", () => {
  let s = table([["loki", "2,4"], ["athena", "2,5"]]);
  assert.deepEqual(ids(s, "range:loki"), []);
  s = go(s, "ability:loki:rangePower");
  assert.equal(s.turn.points, 3);
  assert.deepEqual(ids(s, "ability:loki"), []);
  s = go(s, "range:loki:2,5");
  assert.equal(s.gods.athena.health, 7);
  s = nextTurn(nextTurn(s));
  assert.equal(ids(s, "range:loki").length, 0);
  s = go(s, "ability:loki:melee", "melee:loki:2,5");
  assert.equal(s.gods.athena.health, 4);
});

test("Loki: Trickster works while he is disabled, but he still cannot act", () => {
  let s = table([["loki", "2,4", { disabled: 1 }], ["athena", "2,5"]]);
  s = go(s, "ability:loki:melee");
  assert.deepEqual(ids(s, "melee:loki"), []);
});

test("Baldr: melee attacks do not damage him, all else does", () => {
  let s = table([["baldr", "2,4"], ["athena", "2,5"], ["ares", "2,6"]], {
    seat: 1, hand: ["greekEarthquake"], points: 4,
  });
  s = go(s, "melee:athena:2,4");
  assert.equal(s.gods.baldr.health, 8);
  s = go(s, "range:athena:2,4", "range:ares:2,5");
  assert.equal(s.gods.baldr.health, 5, "2 from Athena and 1 from Ares' splash");
  s = go(s, "power:greekEarthquake:2,4");
  assert.equal(s.gods.baldr.health, 2, "a power is no melee attack");
});

test("Freyr: Dancing Sword splits one attack between two hexes", () => {
  let s = table([["freyr", "2,4", { attack: 1 }], ["athena", "2,5"], ["ares", "1,4"]]);
  const splits = ids(s, "split");
  assert.equal(splits.length, 2);
  s = go(s, splits.find((id) => id.includes("2,5=2")));
  assert.equal(s.gods.athena.health, 6);
  assert.equal(s.gods.ares.health, 7);
  assert.equal(s.turn.points, 2);
});

test("Tyr: his spear splashes, his sword does not", () => {
  let s = table([["tyr", "2,3"], ["ares", "2,4"], ["athena", "2,5"]]);
  s = go(s, "melee:tyr:2,4");
  assert.equal(s.gods.athena.health, 8);
  s = go(s, "range:tyr:2,4");
  assert.equal(s.gods.ares.health, 3);
  assert.equal(s.gods.athena.health, 7);
  assert.equal(s.gods.tyr.health, 7);
});

test("Hel: brings Baldr back from the discard pile only", () => {
  let s = table([["hel", "2,4"]]);
  assert.deepEqual(ids(s, "ability:hel"), []);
  const me = s.seats[0];
  me.discard.push(...me.draw.splice(me.draw.indexOf("baldr"), 1));
  s = go(s, "ability:hel:");
  assert.deepEqual(s.seats[0].hand, ["baldr"]);
  assert.ok(ids(s, "invoke:baldr").length);
});

test("Heimdallr: one horn a game, below 10, next to Asgard", () => {
  let s = table([["heimdallr", "2,2"]]);
  s.seats[0].base = 10;
  assert.deepEqual(ids(s, "ability"), []);
  s.seats[0].base = 9;
  s = go(s, "ability:heimdallr:");
  assert.equal(s.seats[0].base, 14);
  assert.equal(s.turn.points, 3);
  s = nextTurn(nextTurn(s));
  s.seats[0].base = 3;
  assert.deepEqual(ids(s, "ability"), []);
  const away = table([["heimdallr", "2,4"]]);
  away.seats[0].base = 3;
  assert.deepEqual(ids(away, "ability"), []);
});

test("Hodr: only Blind Shot reaches, once a turn, for 4", () => {
  let s = table([["hodr", "2,2"], ["ares", "2,7"]]);
  assert.deepEqual(ids(s, "range:hodr"), []);
  s = go(s, "shot:hodr:2,7");
  assert.equal(s.gods.ares.health, 4);
  assert.deepEqual(ids(s, "shot:hodr"), []);
});

test("Idunn: heals herself or a neighbour, and raises the fallen", () => {
  let s = table([["idunn", "2,4", { health: 6 }], ["thor", "2,5", FALLEN], ["tyr", "2,7", { health: 1 }]]);
  assert.deepEqual(ids(s, "ability:idunn").sort(), ["ability:idunn:2,4", "ability:idunn:2,5"]);
  s = go(s, "ability:idunn:2,5", "ability:idunn:2,4");
  assert.equal(s.gods.thor.fallen, false);
  assert.equal(s.gods.thor.health, 3);
  assert.equal(s.gods.idunn.health, 8, "never above full health");
});

test("Idunn and Asclepius may heal an enemy: their cards name no side", () => {
  const near = table([["idunn", "2,4"], ["zeus", "2,5", { health: 2 }], ["ares", "1,3", FALLEN]]);
  assert.deepEqual(ids(near, "ability:idunn").sort(), ["ability:idunn:1,3", "ability:idunn:2,5"]);
  const other = table([["asclepius", "2,4"], ["thor", "2,5", { health: 2 }], ["loki", "1,3", FALLEN]], { seat: 1 });
  assert.deepEqual(ids(other, "ability:asclepius"), ["ability:asclepius:2,5"]);
});

test("Magni: borrows the hammer only while Thor stands", () => {
  let s = table([["magni", "2,2"], ["thor", "0,0"], ["ares", "2,4"]]);
  s = go(s, "shot:magni:2,4");
  assert.equal(s.gods.ares.health, 5);
  const down = table([["magni", "2,2"], ["thor", "0,0", FALLEN], ["ares", "2,4"]]);
  assert.deepEqual(ids(down, "shot:magni"), []);
  const alone = table([["magni", "2,2"], ["ares", "2,4"]]);
  assert.deepEqual(ids(alone, "shot:magni"), []);
});

// --- Norse powers ----------------------------------------------------------

test("bonus powers stop at 2 of a kind", () => {
  let s = table([["thor", "2,4", { attack: 1 }], ["tyr", "2,6"]], {
    hand: ["doubleAxe", "battleAxe", "armored"],
  });
  s = go(s, "power:doubleAxe:2,4");
  assert.equal(s.gods.thor.attack, 2);
  assert.deepEqual(ids(s, "power:battleAxe"), ["power:battleAxe:2,6"]);
  s = go(s, "power:battleAxe:2,6", "power:armored:2,4");
  assert.equal(s.gods.tyr.attack, 1);
  assert.equal(s.gods.thor.armor, 1);
});

test("Ring of Fire: the god itself is disabled, its neighbours burn", () => {
  let s = table([["thor", "2,6"], ["ares", "2,5"], ["athena", "2,4", { armor: 1 }]], { hand: ["ringOfFire"] });
  s = go(s, "power:ringOfFire:2,5");
  assert.equal(s.gods.ares.health, 8);
  assert.equal(s.gods.ares.disabled, 0);
  assert.equal(s.gods.thor.health, 6);
  assert.equal(s.gods.athena.health, 7);
});

test("Skadi's Snare: poisons, traps, and lets go only when it is broken", () => {
  let s = table([["thor", "2,6"], ["ares", "2,5"], ["athena", "2,4"]], { hand: ["snare"] });
  assert.ok(!ids(s).includes("power:snare:2,0"), "never on an invoking hex");
  s = go(s, "power:snare:2,5");
  assert.equal(s.gods.ares.poison, 1);
  s = nextTurn(s);
  assert.equal(s.gods.ares.health, 7);
  assert.deepEqual(ids(s).filter((id) => id.includes(":ares:")), []);
  s = go(s, "melee:athena:trap@2,5", "melee:athena:trap@2,5");
  assert.deepEqual(s.snares, []);
  assert.ok(ids(s, "move:ares").length);
  assert.equal(s.gods.ares.poison, 1, "the poison stays");
});

test("a god pushed onto an empty snare is caught by it", () => {
  let s = table([["thor", "2,4"], ["hades", "0,7"]], { hand: ["snare"] });
  s = go(s, "power:snare:2,5");
  assert.ok(!ids(s).includes("move:thor:2,5"));
  s = nextTurn(s);
  const pulls = ids(s, "ability:hades:2,4>");
  assert.ok(!pulls.includes("ability:hades:2,4>2,5"), "he goes as far as he can");
  s.gods.thor.hex = "2,4";
  lay(s, "1,4", "arch", 1);
  lay(s, "3,4", "arch", 1);
  s = go(s, "ability:hades:2,4>2,5");
  assert.equal(s.gods.thor.poison, 1);
});

test("Disable: enemies only", () => {
  let s = table([["thor", "2,6"], ["ares", "2,5"]], { hand: ["disable"] });
  assert.deepEqual(ids(s, "power"), ["power:disable:2,5"]);
  s = nextTurn(go(s, "power:disable:2,5"));
  assert.deepEqual(ids(s).filter((id) => id.includes("ares")), []);
});

test("Loki's Morph: a fresh Loki takes the place and the bonuses", () => {
  let s = table([["thor", "2,4", { health: 2, armor: 1, attack: 2, poison: 1, disabled: 1 }]], { hand: ["morph"] });
  s = go(s, "power:morph:2,4");
  const { loki } = s.gods;
  assert.equal(s.gods.thor, undefined);
  assert.ok(s.seats[0].discard.includes("thor"));
  assert.ok(!s.seats[0].draw.includes("loki"));
  assert.deepEqual(
    [loki.health, loki.armor, loki.attack, loki.poison, loki.disabled, loki.hex],
    [8, 1, 2, 0, 1, "2,4"],
  );
});

test("Loki's Morph: a Loki on the board moves there, healed", () => {
  let s = table([["thor", "2,4", { attack: 2 }], ["loki", "0,0", { health: 1, attack: 1 }]], { hand: ["morph"] });
  assert.deepEqual(ids(s, "power"), ["power:morph:2,4"]);
  s = go(s, "power:morph:2,4");
  assert.equal(Object.keys(s.gods).length, 1);
  assert.equal(s.gods.loki.hex, "2,4");
  assert.equal(s.gods.loki.health, 8);
  assert.equal(s.gods.loki.attack, 2);
});

test("Odin's Eye: two cards are seen, one is discarded, by its owner alone", () => {
  let s = table([["thor", "2,4"]], { hand: ["odinsEye", "ares", "zeus", "pipes"] });
  s = go(s, "power:odinsEye:");
  const { choices, task } = decision(s, 0);
  assert.equal(choices.length, 2);
  assert.equal(task.cards.length, 2);
  assert.ok(!JSON.stringify(viewFor(s, 1)).includes(task.cards[0] + '"]'));
  assert.equal(viewFor(s, 1).decision.task, undefined);
  s = go(s, choices[0].id);
  assert.deepEqual(s.seats[1].discard, [task.cards[0]]);
  assert.equal(s.seats[1].hand.length, 2);
  assert.equal(decision(s, 0).kind, "act");
});

test("Berserk: 2 more on every attack this turn, and twice for both cards", () => {
  let s = table([["thor", "2,4"], ["baldr", "3,4"], ["zeus", "2,5"]], { hand: ["berserk", "berserk"], points: 5 });
  s = go(s, "power:berserk:", "melee:baldr:2,5");
  assert.equal(s.gods.zeus.health, 6);
  s = go(s, "power:berserk:");
  assert.equal(s.turn.fury, 4);
  s = nextTurn(s);
  assert.equal(s.turn.fury, 0);
});

test("Earthquake: hits the hex and its ring, bases and friends too", () => {
  let s = table([["thor", "2,7"], ["ares", "1,7"], ["athena", "2,5"]], { hand: ["norseEarthquake"] });
  s = go(s, "power:norseEarthquake:2,7");
  assert.equal(s.gods.thor.health, 5);
  assert.equal(s.gods.ares.health, 5);
  assert.equal(s.gods.athena.health, 8);
  assert.equal(s.seats[1].base, 27);
});

// --- Greek gods ------------------------------------------------------------

test("Asclepius: heals the standing, not the fallen", () => {
  let s = table([["asclepius", "2,4"], ["ares", "2,5", { health: 7 }], ["zeus", "2,3", FALLEN]], { seat: 1 });
  assert.deepEqual(ids(s, "ability"), ["ability:asclepius:2,5"]);
  s = go(s, "ability:asclepius:2,5");
  assert.equal(s.gods.ares.health, 8);
});

test("Kronos: eats a fallen god, friend or foe, for an attack bonus", () => {
  let s = table([["kronos", "2,4"], ["thor", "2,5", FALLEN], ["zeus", "2,3", FALLEN]], { seat: 1 });
  s = go(s, "ability:kronos:2,5", "ability:kronos:2,3");
  assert.equal(s.gods.kronos.attack, 2);
  assert.deepEqual(Object.keys(s.gods), ["kronos"]);
});

test("Hades: pulls a god up to 4 hexes towards Olympus, around what is in the way", () => {
  let s = table([["hades", "4,7"], ["thor", "2,2"], ["athena", "2,4"]], { seat: 1 });
  s = go(s, ids(s, "ability:hades:2,2>").find((id) => id.endsWith(">2,5")) ?? "none");
  assert.equal(s.gods.thor.hex, "2,5");
  assert.ok(ids(s, "ability:hades:2,5>").includes("ability:hades:2,5>2,7"), "Olympus stops him");
});

test("Hephaestus: forges armor for a neighbour, not for himself", () => {
  let s = table([["hephaestus", "2,4"], ["ares", "2,5"], ["zeus", "2,3", { armor: 2 }]], { seat: 1 });
  assert.deepEqual(ids(s, "ability:heph"), ["ability:hephaestus:2,5"]);
  s = go(s, "ability:hephaestus:2,5");
  assert.equal(s.gods.ares.armor, 1);
});

test("Heracles: enemies next to him can only circle him", () => {
  const s = table([["heracles", "2,4"], ["thor", "2,5"], ["tyr", "0,0"]]);
  const around = new Set(["1,3", "1,4", "2,3", "3,3", "3,4"]);
  assert.ok(ids(s, "move:thor").length);
  for (const id of ids(s, "move:thor")) assert.ok(around.has(id.slice(10)), id);
  // And a god that walks up to him goes no further.
  const past = table([["heracles", "2,4"], ["baldr", "2,6"]]);
  assert.ok(ids(past).includes("move:baldr:1,4"));
  const own = table([["heracles", "2,4"], ["ares", "2,5"]], { seat: 1 });
  assert.ok(ids(own).includes("move:ares:2,7"));
});

test("Hermes: steals a bonus, or gives one", () => {
  let s = table([["hermes", "2,4"], ["thor", "2,5", { armor: 1, attack: 2 }], ["ares", "2,3"]], { seat: 1 });
  s = go(s, "ability:hermes:steal attack 2,5", "ability:hermes:give attack 2,3");
  assert.equal(s.gods.thor.attack, 1);
  assert.equal(s.gods.hermes.attack, 0);
  assert.equal(s.gods.ares.attack, 1);
});

test("Artemis: a trap of 1 holds a god until it is broken", () => {
  let s = table([["artemis", "2,7"], ["thor", "2,4"], ["tyr", "2,3"]], { seat: 1 });
  s = nextTurn(go(s, "ability:artemis:2,4"));
  assert.deepEqual(ids(s).filter((id) => id.includes(":thor:")), []);
  assert.equal(s.gods.thor.poison, 0);
  s = go(s, "melee:tyr:trap@2,4");
  assert.ok(ids(s, "move:thor").length);
});

test("Poseidon: up to three gods, once a turn", () => {
  let s = table([["poseidon", "2,4", { attack: 1 }], ["thor", "2,5"], ["tyr", "2,3"], ["odin", "1,4"], ["hel", "3,4"]], { seat: 1 });
  assert.equal(ids(s, "ability").length, 4 + 6 + 4);
  s = go(s, ids(s, "ability").find((id) => id.split("+").length === 3 && !id.includes("3,4")));
  assert.deepEqual([s.gods.thor.health, s.gods.tyr.health, s.gods.odin.health, s.gods.hel.health], [4, 4, 10, 10]);
  assert.deepEqual(ids(s, "ability"), []);
});

test("Zeus: trades hexes for free, but not out of a trap", () => {
  let s = table([["zeus", "2,7"], ["ares", "2,4"], ["athena", "0,0"]], { seat: 1 });
  lay(s, "0,0", "trap", 1);
  assert.deepEqual(ids(s, "ability"), ["ability:zeus:2,4"]);
  s = go(s, "ability:zeus:2,4");
  assert.equal(s.gods.zeus.hex, "2,4");
  assert.equal(s.gods.ares.hex, "2,7");
  assert.equal(s.turn.points, 3);
  assert.deepEqual(ids(s, "ability"), []);
});

// --- Greek powers ----------------------------------------------------------

test("Apparate: one god enters anywhere empty", () => {
  let s = table([["thor", "2,4"]], { seat: 1, hand: ["apparate", "ares", "zeus"] });
  s = go(s, "power:apparate:");
  assert.ok(!ids(s).includes("invoke:ares:2,4"));
  assert.ok(!ids(s).includes("invoke:ares:2,1"));
  s = go(s, "invoke:ares:2,3");
  assert.equal(ids(s, "invoke:zeus").length, 3);
});

test("Pipes of Pan: three enemies fall back 2 hexes, one at a time", () => {
  let s = table([["thor", "2,6"], ["tyr", "2,5"], ["odin", "0,1"], ["baldr", "4,4"], ["zeus", "1,3"]], { seat: 1, hand: ["pipes"] });
  s = go(s, "power:pipes:2,5", "pick:pipes:2,6");
  assert.equal(s.gods.tyr.hex, "2,3");
  assert.equal(s.gods.thor.hex, "2,4");
  assert.ok(!ids(s).includes("pick:pipes:2,4"), "each god once");
  s = go(s, "pick:pipes:0,1");
  assert.equal(s.gods.odin.hex, "0,0", "the edge of the board stops him");
  assert.equal(decision(s, 1).kind, "act");
  assert.equal(s.turn.points, 2);
});

test("Gifts of Hermes: up to three gods, up to 3 hexes each, one action", () => {
  let s = table([["zeus", "2,6"], ["ares", "2,7", { disabled: 0 }], ["athena", "0,7"]], { seat: 1, hand: ["gifts"] });
  s = go(s, "power:gifts:zeus>2,3");
  assert.deepEqual(ids(s, "pick:gifts:ares"), []);
  assert.deepEqual(ids(s, "pick:gifts:zeus"), []);
  s = go(s, "done");
  assert.equal(s.turn.points, 2);
  assert.equal(s.gods.zeus.hex, "2,3");
});

test("Hestia's Blessing: 5 health, up to the start", () => {
  let s = table([["zeus", "2,6"]], { seat: 1, hand: ["blessing"] });
  assert.deepEqual(ids(s, "power"), []);
  s.seats[1].base = 27;
  s = go(s, "power:blessing:");
  assert.equal(s.seats[1].base, 30);
});

test("Hestia's Columns: two columns of 3 that block and can be broken", () => {
  let s = table([["zeus", "2,6"], ["thor", "2,3"]], { seat: 1, hand: ["columns", "columns"] });
  s = go(s, "power:columns:2,4", "pick:columns:1,3");
  assert.equal(s.chips.arch, 6);
  assert.equal(ids(s, "power:columns").length > 0, true);
  s = nextTurn(s);
  assert.ok(!ids(s).includes("move:thor:2,4"));
  s = go(s, "melee:thor:arch@2,4");
  assert.ok(ids(s).includes("move:thor:2,4"));
});

test("Armor of Ares and Massive Kopis", () => {
  let s = table([["zeus", "2,6"]], { seat: 1, hand: ["aresArmor", "kopis"] });
  s = go(s, "power:aresArmor:2,6", "power:kopis:2,6");
  assert.equal(s.gods.zeus.armor, 2);
  assert.equal(s.gods.zeus.attack, 1);
});

test("Thunderbolt: 4 and 2, and armor does not help", () => {
  let s = table([["thor", "2,4", { armor: 2 }], ["tyr", "2,3", { armor: 2 }], ["zeus", "2,6"]], { seat: 1, hand: ["thunderbolt"] });
  s = go(s, "power:thunderbolt:2,4");
  assert.equal(s.gods.thor.health, 4);
  assert.equal(s.gods.tyr.health, 6);
});
