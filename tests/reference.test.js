// Plays the engine beside a second version of the rules that shares no code
// with it, and compares every list of choices and the whole table after every
// choice. TABLES=2000 node --test tests/reference.test.js looks longer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CARDS, deckOf } from "../game/cards.js";
import { actorOf, createGame, decision, play } from "../game/engine.js";
import { crowdedTable, dice, pickRare } from "./crowd.js";
import * as reference from "./reference.js";

const TABLES = Number(process.env.TABLES ?? 60);
const FROM = Number(process.env.FROM ?? 1);

test("the second version of the rules stands on its own", () => {
  const code = readFileSync(new URL("reference.js", import.meta.url), "utf8");
  assert.doesNotMatch(code, /^import /m);
});

test("the numbers and the decks are the printed ones", () => {
  for (const [id, numbers] of Object.entries(reference.printed)) {
    const { health, movement, melee, range, rangePower } = CARDS[id];
    assert.deepEqual([health, movement, melee, range, rangePower], numbers, id);
  }
  ["norse", "greek"].forEach((pantheon, seat) =>
    assert.deepEqual(deckOf(pantheon).sort(), [...reference.DECKS[seat]].sort()));
});

function compare(start, pick, played, most, where) {
  let s = start;
  const other = reference.fromEngine(s);
  for (let n = 0; n < most && !s.result; n++) {
    const { choices } = decision(s, actorOf(s));
    const names = (list) => list.map(reference.plainName).sort();
    const at = `${where}, step ${n}`;
    assert.deepEqual(names(choices.map((c) => c.id)), names(reference.choices(other)), at);
    const { id } = pickRare(choices, played, pick);
    s = play(s, actorOf(s), id);
    reference.play(other, id, s);
    assert.deepEqual(reference.summary(reference.fromEngine(s)), reference.summary(other), `${at}, ${id}`);
  }
}

test("crowded tables go the same way in both", () => {
  const played = {};
  for (let seed = FROM; seed < FROM + TABLES; seed++) {
    const pick = dice(seed);
    compare(crowdedTable(seed, pick), pick, played, 100, `table ${seed}`);
  }
  if (TABLES > 500) console.log(Object.entries(played).sort((a, b) => a[1] - b[1]).slice(0, 12));
});

test("whole games go the same way in both", () => {
  for (let seed = FROM; seed < FROM + TABLES / 10; seed++)
    compare(createGame({ seed }), dice(seed), {}, 2000, `game ${seed}`);
});
