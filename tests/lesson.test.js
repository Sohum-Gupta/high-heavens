// The guided first game: every step can be played, and what it says is true.
import assert from "node:assert/strict";
import test from "node:test";
import { CARDS } from "../game/cards.js";
import { actorOf, createGame, decision, play as act } from "../game/engine.js";
import { redo, startSession, undo } from "../game/history.js";
import { check } from "../game/invariants.js";
import { AGAIN, NEXT, STEPS, lessonGame, moveFor, play, stepsFor, viewFor } from "../game/lesson.js";
import * as history from "../game/history.js";
import { viewFor as plainView } from "../game/view.js";
import { openServer } from "./online.js";

/** Goes through a lesson as it is meant, and calls `see` before every choice. */
function walk(alone, see = () => {}) {
  let session = startSession(lessonGame(alone));
  const steps = stepsFor(alone);
  const go = (seat, id) => {
    see(session.game, steps[session.game.lesson.at], id);
    session = play(session, seat, id);
    assert.deepEqual(check(session.game), []);
  };
  for (let n = 0; session.game.lesson.at < steps.length; n++) {
    assert.ok(n < 80, "the lesson does not end");
    const step = steps[session.game.lesson.at];
    if (step.pause) for (const seat of alone === null ? [0, 1] : [alone]) go(seat, NEXT);
    else if (step.goal) for (const id of step.way) go(step.seat, id);
    else go(step.seat, moveFor(session.game, step.seat));
  }
  return session.game;
}

for (const [who, alone, winner] of [["the Norse", 0, 0], ["the Greeks", 1, 1], ["two", null, 1]])
  test(`the lesson for ${who} can be played to its end`, () => {
    const { result } = walk(alone);
    assert.deepEqual(result, { winner, by: "base" });
  });

test("a step offers only what it asks for, and only to the side it asks", () => {
  walk(null, (game, step, id) => {
    const seen = [0, 1, null].map((seat) => viewFor(game, seat).decision.choices.map((c) => c.id));
    assert.deepEqual(seen[2], []);
    if (step.pause) return assert.deepEqual(seen, [[], [], []]);
    assert.deepEqual(seen[1 - step.seat], []);
    if (step.goal || step.free) assert.ok(seen[step.seat].length > 3 || id === "end");
    else assert.deepEqual(seen[step.seat], [step.id]);
  });
  const session = startSession(lessonGame(0));
  assert.throws(() => play(session, 0, "end"), /something else/);
  assert.throws(() => play(session, 0, AGAIN), /something else/);
});

test("nobody sees the other hand in a lesson", () => {
  walk(null, (game) => {
    for (const seat of [0, 1, null]) {
      const view = viewFor(game, seat);
      for (const other of [0, 1]) if (other !== seat) assert.equal(view.seats[other].hand, null);
    }
  });
});

test("the numbers in the words are the numbers of the rules", () => {
  const facts = {
    "invoke:athena:3,8": (g) => assert.equal(g.gods.athena.armor, 2),
    "move:athena:2,6": () => assert.equal(CARDS.athena.movement, 3),
    "move:thor:2,3": (g) => assert.deepEqual([CARDS.thor.movement, g.turn.points], [4, 2]),
    "power:doubleAxe:2,3": (g) => assert.equal(g.gods.thor.attack, 2),
    "shot:thor:2,6": (g) => assert.deepEqual([CARDS.thor.range, g.gods.athena.health], [3, 4]),
    "shot:thor:2,4": (g) => assert.equal(g.gods.athena.fallen, true),
    "acquire:thor:2,4:2+0": (g) => assert.deepEqual([g.gods.thor.armor, g.turn.points], [2, 1]),
  };
  let hits = 0;
  walk(null, (game, step, id) => {
    const after = step.pause ? game : act(game, step.seat, id);
    facts[id]?.(after);
    if (id !== "melee:athena:2,3") return;
    hits += 1;
    assert.equal(after.gods.thor.health, 8 - 3 * hits);
  });
  assert.equal(hits, 2);
});

test("the turns end by themselves just where the lesson says so", () => {
  walk(null, (game, step, id) => {
    if (id === "draw" || id.startsWith("discard")) assert.equal(game.phase, "discard");
    if (id === "end") assert.equal(game.turn.points, 0);
  });
});

/** Every choice that wins from here, and how close the others come. */
function search(game, seat, home) {
  const wins = [];
  let least = Infinity;
  const seen = new Set();
  const look = (s, way) => {
    const key = JSON.stringify([s.gods, s.ground, s.seats, s.turn, s.task]);
    if (seen.has(key)) return;
    seen.add(key);
    for (const c of decision(s, seat).choices) {
      if (c.type === "end" || c.type === "invoke" || ["columns", "pipes"].includes(c.card)) continue; // none of them hurts a home
      // The last action only matters when it strikes that home.
      if (s.turn.points === 1 && c.cost !== 0 && !c.hits?.some(({ target }) => target.kind === "base")) continue;
      const next = act(s, seat, c.id);
      if (next.result?.winner === seat) wins.push([...way, c.id]);
      else {
        least = Math.min(least, next.seats[home].base);
        if (next.phase === "actions" && next.turn.seat === seat) look(next, [...way, c.id]);
      }
    }
  };
  look(game, []);
  return { wins, least };
}
for (const step of STEPS.filter((s) => s.goal))
  test(`the riddle "${step.title}" needs its card or power`, () => {
    const game = step.scene();
    const foe = 1 - step.seat;
    assert.match(step.say, new RegExp(`has ${game.seats[foe].base} health left, and you have ${game.turn.points} actions`));
    const { wins, least } = search(game, step.seat, foe);
    assert.ok(wins.length > 0);
    // There is no way around the idea that it teaches.
    const idea = step.way[0];
    for (const way of wins) assert.ok(way.includes(idea), way.join(" "));
    assert.ok(least > 0);
  });

test("a riddle that was missed can be tried again, or taken back", () => {
  let session = startSession(lessonGame(0));
  const steps = stepsFor(0);
  const at = steps.findIndex((s) => s.goal);
  while (session.game.lesson.at < at) {
    const step = steps[session.game.lesson.at];
    session = play(session, step.seat ?? 0, step.pause ? NEXT : moveFor(session.game, step.seat));
  }
  const start = session;
  session = play(session, 0, "end");
  assert.equal(session.game.lesson.missed, true);
  assert.deepEqual(viewFor(session.game, 0).decision.choices, []);
  assert.throws(() => play(session, 0, "draw"), /something else/);
  assert.equal(undo(session, 0).game.lesson.missed, false);
  const again = play(session, 0, AGAIN);
  assert.equal(again.game.lesson.tries, 1);
  assert.deepEqual({ ...again.game, lesson: 0 }, { ...start.game, lesson: 0 });
  assert.ok(again.revision > session.revision);
});

test("undo and redo keep the words and the table together", () => {
  let session = play(startSession(lessonGame(0)), 0, NEXT);
  session = play(session, 0, "invoke:thor:3,0");
  assert.equal(session.game.lesson.at, 2);
  const back = undo(session, 0);
  assert.equal(back.game.lesson.at, 1);
  assert.equal(redo(back, 0).game.lesson.at, 2);
});

test("together, a pause waits until both have read it", () => {
  let session = play(startSession(lessonGame()), 1, NEXT);
  assert.deepEqual([session.game.lesson.at, session.game.lesson.ready], [0, [1]]);
  session = play(session, 1, NEXT);
  assert.equal(session.game.lesson.at, 0);
  assert.equal(play(session, 0, NEXT).game.lesson.at, 1);
});

test("a real game passes through unchanged", () => {
  let one = startSession(createGame({ seed: 9 }));
  let two = one;
  for (let i = 0; i < 40; i++) {
    const seat = actorOf(one.game);
    const { choices } = decision(one.game, seat);
    const { id } = choices[(i * 7) % choices.length];
    one = play(one, seat, id);
    two = history.play(two, seat, id);
    assert.deepEqual(one, two);
    assert.deepEqual(viewFor(one.game, 0), plainView(two.game, 0));
  }
});

test("two learn together on the server, and then play for real", async () => {
  const server = await openServer();
  const [ann, ben] = ["a", "b"].map((x) => x.repeat(32));
  const made = await server.call("rooms", { body: { name: "Ann", side: "norse", first: "host", minutes: 30, lesson: true, key: ann } });
  const at = (path, key, body) => server.call(`rooms/${made.id}/${path}`, { key, body });
  assert.equal((await at("door", null, { invite: made.invite })).lesson, true);
  let table = await at("join", null, { name: "Ben", invite: made.invite, key: ben });
  assert.equal(table.clock, null);
  assert.equal(table.view.lesson.at, 0);
  const keys = [ann, ben];
  const move = async (seat, choice) => {
    table = await at("move", keys[seat], { move: table.move, choice });
    assert.equal(table.code, 200, table.error);
  };
  while (table.view.lesson.at < STEPS.length) {
    assert.equal(table.status, "playing");
    const step = STEPS[table.view.lesson.at];
    if (step.pause) for (const seat of [1, 0]) await move(seat, NEXT);
    else if (step.goal) for (const id of step.way) await move(step.seat, id);
    else await move(step.seat, step.id);
    // The free action may leave the turn open.
    if (step.free && table.view.lesson.at === STEPS.indexOf(step)) await move(step.seat, "end");
  }
  assert.equal(table.status, "over");
  await at("rematch", ann, { swap: false });
  table = await at("rematch", ben, { swap: false });
  assert.deepEqual([table.status, table.view.lesson, table.view.turn.number, table.clock.minutes], ["playing", undefined, 1, 30]);
  await server.end();
});

test("a lesson can be skipped when both want to, a real game cannot", async () => {
  const server = await openServer();
  const [ann, ben] = ["a", "b"].map((x) => x.repeat(32));
  const made = await server.call("rooms", { body: { name: "Ann", side: "norse", minutes: 0, lesson: true, key: ann } });
  const at = (path, key, body) => server.call(`rooms/${made.id}/${path}`, { key, body });
  await at("join", null, { name: "Ben", invite: made.invite, key: ben });
  assert.equal((await at("rematch", ann, { swap: false })).view.lesson.at, 0);
  const real = await at("rematch", ben, { swap: false });
  assert.equal(real.view.lesson, undefined);
  assert.equal(real.view.decision.kind === "act" || real.view.turn.seat === 0, true);
  assert.equal((await at("rematch", ann, { swap: false })).code, 409);
  await server.end();
});
