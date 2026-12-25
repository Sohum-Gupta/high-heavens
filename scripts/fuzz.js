// Plays random turns on crowded, scarce tables and leans towards whatever has
// been played least, so that rare cards and rare meetings come up often. After
// every choice it checks the state, that the choice left the old state alone,
// that no hidden card changes what a player sees, and that undo gives nothing
// away. Usage: node scripts/fuzz.js [seconds] [first seed]
import assert from "node:assert/strict";
import { HEXES, INVOKING } from "../game/board.js";
import { CARDS, isGod } from "../game/cards.js";
import { actorOf, createGame, decision } from "../game/engine.js";
import { play, startSession, undo } from "../game/history.js";
import { check } from "../game/invariants.js";
import { isOccupied, layTrap, takeChips } from "../game/state.js";
import { viewFor } from "../game/view.js";

const seconds = Number(process.argv[2] ?? 30);
const first = Number(process.argv[3] ?? 1);
const until = Date.now() + seconds * 1000;
const played = {};
const count = { tables: 0, choices: 0, over: 0 };

function crowdedTable(seed, pick) {
  const s = createGame({ seed });
  for (const [seat, me] of s.seats.entries()) {
    me.base = 1 + pick(30);
    for (const id of me.draw.filter(isGod).slice(0, 2 + pick(5))) {
      const free = HEXES.map((h) => h.id).filter((h) => !isOccupied(s, h));
      const god = {
        id, seat, hex: free[pick(free.length)], health: 1 + pick(CARDS[id].health),
        poison: 0, armor: pick(3), attack: pick(3), disabled: null, fallen: false,
      };
      if (["health", "armor", "attack"].some((kind) => s.chips[kind] < god[kind])) continue;
      for (const kind of ["health", "armor", "attack"]) takeChips(s, kind, god[kind]);
      s.gods[id] = god;
      me.entered += 1;
      me.draw.splice(me.draw.indexOf(id), 1);
      if (!pick(6) && s.chips.black && !INVOKING.flat().includes(god.hex)) layTrap(s, god.hex, 1);
    }
    // Some of the deck is gone already, so games end and Hel has work.
    me.discard.push(...me.draw.splice(0, pick(me.draw.length + 1)));
  }
  return s;
}

/** The same table, with everything `seat` cannot know dealt differently. */
function redealt(s, seat) {
  const t = structuredClone(s);
  const other = t.seats[1 - seat];
  const hidden = [...other.draw, ...other.hand].reverse();
  other.hand = hidden.splice(0, other.hand.length);
  other.draw = hidden;
  t.seats[seat].draw.reverse();
  t.rng ^= 12345;
  return t;
}

const kindOf = (c) => {
  const id = c.card ?? c.god;
  return `${c.type}${c.shot ? "+shot" : ""}${c.split ? "+split" : ""} ${id && c.type !== "discard" ? id : ""}`.trim();
};

for (let seed = first; Date.now() < until; seed++) {
  let r = (seed * 7919) % 2147483647 || 1;
  const pick = (n) => (r = (r * 48271) % 2147483647) % n;
  let session = startSession(crowdedTable(seed, pick));
  assert.deepEqual(check(session.game), []);
  count.tables += 1;
  for (let n = 0; n < 120 && !session.game.result; n++) {
    const s = session.game;
    const seat = actorOf(s);
    const { choices } = decision(s, seat);
    assert.equal(new Set(choices.map((c) => c.id)).size, choices.length);
    // First a kind of choice, so a god with many moves does not drown the rest.
    const kinds = [...new Set(choices.map(kindOf))].sort(
      (a, b) => (played[a] ?? 0) - (played[b] ?? 0),
    );
    const kind = kinds[pick(3) ? pick(Math.min(4, kinds.length)) : pick(kinds.length)];
    const options = choices.filter((c) => kindOf(c) === kind);
    const choice = options[pick(options.length)];
    const where = `seed ${seed}, step ${n}, ${choice.id}`;
    const old = JSON.stringify(s);
    session = play(session, seat, choice.id);
    const { game } = session;
    assert.equal(JSON.stringify(s), old, `${where}: changed the old state`);
    assert.deepEqual(check(game), [], where);
    played[kind] = (played[kind] ?? 0) + 1;
    count.choices += 1;

    for (const viewer of [0, 1, null]) {
      if (game.task?.cards && viewer === game.turn.seat) continue;
      assert.deepEqual(viewFor(redealt(game, viewer ?? 0), viewer), viewFor(game, viewer), where);
    }
    for (const past of session.undo) {
      assert.equal(past.rng, game.rng, `${where}: undo past chance`);
      assert.equal(actorOf(past), actorOf(game), `${where}: undo past a turn`);
    }
    if (session.undo.length && !pick(5)) {
      session = undo(session, seat);
      assert.equal(JSON.stringify(session.game), old, where);
    }
  }
  if (session.game.result) count.over += 1;
}
const rare = Object.entries(played).sort((a, b) => a[1] - b[1]).slice(0, 6);
console.log(count, "played least:", Object.fromEntries(rare));
const missing = Object.values(CARDS)
  .flatMap((c) => [c.kind === "power" && "power", c.ability && "ability", c.shot && "range+shot"].filter(Boolean).map((how) => `${how} ${c.id}`))
  .filter((kind) => !played[kind]);
if (missing.length) console.log("never played:", missing);
