// The strategic view shows how far a god reaches. That has to be what the rules allow.
import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createGame, decision } from "../game/engine.js";
import { viewFor } from "../game/view.js";
import { dangers, reachOf } from "../web/map/reach.js";

/** Views from the middle of random games. */
function* moments(games, each) {
  for (let seed = 1; seed <= games; seed++) {
    let r = seed * 7919;
    const random = (n) => (r = (r * 48271) % 2147483647) % n;
    const s = createGame({ seed });
    for (let i = 0; i < 160 && !s.result; i++) {
      const { choices } = decision(s, s.turn.seat);
      const lively = choices.filter((c) => c.type !== "end");
      const list = lively.length ? lively : choices;
      act(s, list[random(list.length)]);
      if (i % each === 0 && !s.result) yield viewFor(s, s.turn.seat);
    }
  }
}

test("the walks and blows it shows are those the rules offer", () => {
  let seen = 0;
  for (const view of moments(12, 3)) {
    if (view.decision.kind !== "act" || !view.turn.points) continue;
    for (const god of Object.values(view.gods)) {
      if (god.seat !== view.turn.seat || god.fallen) continue;
      const mine = view.decision.choices.filter((c) => c.god === god.id);
      const { go, hit } = reachOf(view, god.id);
      const walks = new Set(mine.filter((c) => c.type === "move" && c.hex !== god.hex).map((c) => c.hex));
      assert.deepEqual([...go].sort(), [...walks].sort());
      for (const c of mine) if (c.type === "melee" || c.type === "range") for (const h of c.hits) assert.ok(hit.has(h.target.hex), `${god.id} hits ${h.target.hex}`);
      const aims = new Set(mine.flatMap((c) => c.hits?.map((h) => h.target.hex) ?? []));
      for (const other of Object.values(view.gods))
        if (!other.fallen && other !== god && hit.has(other.hex)) assert.ok(aims.has(other.hex), `${god.id} should reach ${other.id}`);
      seen++;
    }
  }
  assert.ok(seen > 100);
});

test("danger counts enemies that can act, and changes nothing", () => {
  let some = 0;
  for (const view of moments(6, 7)) {
    const before = JSON.stringify(view);
    const enemies = Object.values(view.gods).filter((g) => g.seat === 1 && !g.fallen).length;
    for (const n of dangers(view, 0).values()) {
      assert.ok(n >= 1 && n <= enemies);
      some++;
    }
    assert.equal(JSON.stringify(view), before);
  }
  assert.ok(some > 50);
});
