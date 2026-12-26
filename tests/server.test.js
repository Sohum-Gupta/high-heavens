// Online tables over real HTTP: what each may do, and what nobody is told.
import assert from "node:assert/strict";
import { readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { after, before, test } from "node:test";
import { brotliDecompressSync } from "node:zlib";
import { actorOf, createGame } from "../game/engine.js";
import { play, startSession } from "../game/history.js";
import { CARDS } from "../game/cards.js";
import { viewFor } from "../game/view.js";
import { namesCard, noSecretNames, openServer, pick } from "./online.js";

let server;
let call;
before(async () => {
  server = await openServer({ awayAfter: 30 });
  ({ call } = server);
});
after(() => server.end());

const keyOf = (letter) => letter.repeat(32);
const FAR = { "cf-connecting-ip": "203.0.113.7" }; // through the tunnel
/** A table with Ana (Norse, host) and Ben (Greek, far away), playing. */
async function table(more = {}) {
  const [ana, ben] = [keyOf("a"), keyOf("b")].map((x) =>
    (Math.random().toString(36).slice(2, 10) + x).slice(0, 32).padEnd(32, "x"),
  );
  const body = { name: "Ana", side: "norse", key: ana, ...more };
  const made = await call("rooms", { body });
  assert.equal(made.code, 200, made.error);
  const { id, invite } = made;
  const keys = [ana, ben];
  const t = {
    id,
    invite,
    keys,
    join: () =>
      call(`rooms/${id}/join`, {
        body: { name: "Ben", invite, key: ben },
        headers: FAR,
      }),
    look: (p) => call(`rooms/${id}/wait?since=`, { key: keys[p] ?? invite }),
    act: (p, action, body = {}) =>
      call(`rooms/${id}/${action}`, { key: keys[p] ?? invite, body }),
    door: (path, body) =>
      call(`rooms/${id}/${path}`, { body: { invite, ...body }, headers: FAR }),
    async move() {
      const p = actorOf(server.saved(id).session.game);
      const { view, move } = await t.look(p);
      const choice = pick(view.decision);
      return { p, move, choice, now: await t.act(p, "move", { move, choice }) };
    },
  };
  if (!more.alone) assert.equal((await t.join()).code, 200);
  return t;
}
const until = async (good) => {
  for (let i = 0; i < 300; i++) {
    const x = await good();
    if (x) return x;
    await new Promise((done) => setTimeout(done, 10));
  }
  assert.fail("This never happened.");
};

test("the host picks a side and who begins, and one friend sits down", async () => {
  for (const [side, first, begins] of [
    ["norse", "host", 0],
    ["norse", "guest", 1],
    ["greek", "host", 1],
    ["greek", "guest", 0],
  ]) {
    const t = await table({ side, first, alone: true });
    const lobby = await t.look(0);
    assert.equal(lobby.status, "lobby");
    assert.equal(lobby.me, side === "norse" ? 0 : 1);
    assert.equal(lobby.view, null);
    assert.equal(lobby.players[1 - lobby.me], null);
    const joined = await t.join();
    assert.equal(joined.status, "playing");
    assert.equal(joined.me, 1 - lobby.me);
    assert.equal(joined.view.turn.seat, begins);
    for (const { hand } of server.saved(t.id).session.game.seats)
      assert.ok(hand.filter((card) => CARDS[card].kind === "god").length >= 2);
    assert.equal((await t.join()).me, joined.me, "joining twice is one seat");
    const third = await t.door("join", { name: "Cy", key: keyOf("c") });
    assert.deepEqual([third.code, third.me], [409, undefined]);
  }
  const sides = new Set();
  for (let i = 0; i < 40; i++)
    sides.add(
      (await table({ side: "random", alone: true }).then((t) => t.look(0))).me,
    );
  assert.equal(sides.size, 2);
});

/** The same game with everything hidden from `seat` dealt again. */
function dealtAgain(game, seat) {
  const other = structuredClone(game);
  other.rng = 12345;
  const mix = (list) => list.sort(() => Math.random() - 0.5);
  other.seats.forEach((x, p) => {
    if (p !== seat) {
      // Odin's Eye shows two cards to whoever plays it.
      const shown =
        game.turn.seat === seat ? [...(game.task?.cards ?? [])] : [];
      const all = [...x.hand, ...x.draw];
      for (const card of shown) all.splice(all.indexOf(card), 1);
      mix(all);
      const n = x.hand.length;
      x.hand = [...shown, ...all.splice(0, n - shown.length)];
      x.draw = all;
    } else mix(x.draw);
  });
  return other;
}

test("in a whole game nobody is told a hand, the draw order or the seed", async () => {
  const t = await table({ minutes: 60 });
  let bodies = 0;
  /** Checks one answer against what is really going on. */
  function inspect(answer, seat) {
    assert.equal(answer.code, 200, answer.error);
    assert.equal(answer.me, seat);
    const { view, code, ...rest } = answer;
    assert.ok(!namesCard(JSON.stringify(rest)), "a card outside the view");
    noSecretNames(answer, assert);
    view.seats.forEach((x, p) => assert.equal(x.hand !== null, p === seat));
    assert.equal(
      view.decision.choices.length > 0,
      view.turn.seat === seat && !view.result,
    );
    const { game } = server.saved(t.id).session;
    // The answer would be the same, whatever the hidden cards are.
    assert.deepEqual(
      view,
      JSON.parse(JSON.stringify(viewFor(dealtAgain(game, seat), seat))),
    );
    bodies++;
  }
  let undone = 0;
  let restarted = false;
  for (let n = 0; ; n++) {
    inspect(await t.look(0), 0);
    inspect(await t.look(1), 1);
    inspect(await t.look(null), null);
    const { p, move, choice, now } = await t.move();
    inspect(now, p);
    if (now.view.result) break;
    if (n > 700) {
      inspect(await t.act(p, "resign"), p);
      break;
    }
    if (n % 10 === 0) {
      // Not theirs to choose, too late, and not a choice at all.
      const actor = now.view.turn.seat;
      const other = { move: now.move, choice: "end" };
      assert.equal((await t.act(1 - actor, "move", other)).code, 400);
      assert.equal((await t.act(p, "move", { move, choice })).code, 409);
      const odd = { move: now.move, choice: { id: "end" } };
      assert.equal((await t.act(actor, "move", odd)).code, 400);
    }
    if (n % 3 === 0 && now.canUndo) {
      const back = await t.act(p, "undo", { move: now.move });
      inspect(back, p);
      const again = await t.act(p, "redo", { move: back.move });
      inspect(again, p);
      assert.deepEqual(again.view, now.view);
      undone++;
    }
    if (n === 40) {
      await server.restart();
      restarted = true;
    }
  }
  assert.ok(undone > 3 && restarted && bodies > 100);
  assert.equal((await t.look(1)).status, "over");
  assert.equal(
    (await t.act(0, "undo", { move: (await t.look(0)).move })).code,
    409,
  );
});

test("undo never takes back anything that showed a player something new", () => {
  for (let seed = 1; seed <= 40; seed++) {
    let s = startSession(createGame({ seed }));
    for (let n = 0; n < 200 && !s.game.result; n++) {
      const seat = actorOf(s.game);
      const before = s.game;
      s = play(s, seat, pick(viewFor(before, seat).decision));
      if (!s.undo.length) continue;
      // What was hidden before is still hidden: no card came from a draw pile
      // into sight, and no new card of the rival was shown.
      const known = (g) => [
        ...g.seats[seat].hand,
        ...g.seats[seat].discard,
        ...Object.keys(g.gods),
      ];
      const drawn =
        s.game.seats[seat].draw.length < before.seats[seat].draw.length;
      if (drawn) assert.ok(s.game.gods.loki, "only Loki's Morph searches");
      else assert.ok(known(s.game).length <= known(before).length + 1);
      const cards = s.game.task?.cards ?? [];
      assert.deepEqual(
        cards.length ? (before.task?.cards ?? null) : cards,
        cards,
      );
    }
  }
});

test("a request that comes twice acts once", async () => {
  const key = keyOf("k");
  const make = () => call("rooms", { body: { name: "Ana", key } });
  const made = await make();
  assert.equal((await make()).id, made.id);

  const t = await table();
  const p = (await t.look(0)).view.turn.seat;
  const { view, move } = await t.look(p);
  const body = { move, choice: view.decision.choices[0].id, once: "x" };
  const both = await Promise.all([1, 2].map(() => t.act(p, "move", body)));
  assert.deepEqual(
    both.map((x) => [x.code, x.move]),
    [
      [200, move + 1],
      [200, move + 1],
    ],
  );
  // Without the mark it is a second choice, made for a state that is gone.
  const { once, ...plain } = body;
  assert.equal((await t.act(p, "move", plain)).code, 409);
  await t.act(0, "chat", { text: "Hi", once: "y" });
  assert.equal(
    (await t.act(0, "chat", { text: "Hi", once: "y" })).chat.length,
    1,
  );
});

test("waiting answers as soon as something changes, also after a restart", async () => {
  const t = await table();
  const wait = (p, since) =>
    call(`rooms/${t.id}/wait?since=${since}`, { key: t.keys[p] });
  await t.look(0);
  const first = await t.look(1);
  assert.deepEqual(
    first.players.map((x) => x.here),
    [true, true],
  );
  const news = wait(1, first.stamp);
  await t.act(0, "chat", { text: " <b>hello</b> " });
  const heard = await news;
  assert.ok(heard.stamp > first.stamp);
  assert.deepEqual(
    [heard.chat[0].name, heard.chat[0].text],
    ["Ana", "<b>hello</b>"],
  );
  // Somebody who stops listening is soon shown as away.
  await until(async () => !(await t.look(1)).players[0].here);
  await server.restart();
  assert.ok((await wait(1, heard.stamp)).stamp > heard.stamp);
});

test("resigning ends the game, and another one starts when both agree", async () => {
  const t = await table({ first: "host" });
  assert.equal((await t.act(0, "rematch")).code, 409);
  const over = await t.act(1, "resign");
  assert.deepEqual(over.view.result, { winner: 0, by: "resign" });
  assert.equal(over.status, "over");
  assert.equal((await t.act(0, "resign")).code, 409);

  const offer = await t.act(0, "rematch", { swap: true });
  assert.deepEqual(offer.rematch, { by: "Ana", swap: true });
  assert.equal((await t.act(0, "rematch", { swap: true })).status, "over");
  // Another offer is an answer, not a yes.
  assert.equal((await t.act(1, "rematch", { swap: false })).status, "over");
  const next = await t.act(0, "rematch", { swap: false });
  assert.deepEqual([next.status, next.me, next.rematch], ["playing", 0, null]);
  assert.ok(next.move > over.move, "an old choice cannot fit the new game");

  await t.act(0, "resign");
  await t.act(0, "rematch", { swap: true });
  const swapped = await t.act(1, "rematch", { swap: true });
  assert.deepEqual([swapped.status, swapped.me], ["playing", 0]);
  assert.equal((await t.look(0)).me, 1);
  assert.equal(swapped.view.turn.seat, 1, "the host still begins");
});

test("a clock runs only while both are here, and whoever uses it up loses", async () => {
  for (const minutes of [1, 181, 7.5, "10", null])
    assert.equal(
      (await call("rooms", { body: { name: "Ana", key: keyOf("m"), minutes } }))
        .code,
      400,
    );
  const t = await table({ minutes: 5 });
  const alone = await t.look(0);
  assert.deepEqual(alone.clock, {
    minutes: 5,
    left: [300_000, 300_000],
    running: null,
  });
  const p = alone.view.turn.seat;
  const stop = new AbortController();
  for (const key of t.keys)
    fetch(`${server.base}/api/rooms/${t.id}/wait?since=`, {
      headers: { authorization: `Bearer ${key}` },
      signal: stop.signal,
    }).then((x) => x.text());
  // Keep both here, and see only one clock go down.
  const running = await until(async () => {
    const [x] = await Promise.all([t.look(0), t.look(1)]);
    return x.clock.left[p] < 299_500 && x;
  });
  assert.equal(running.clock.left[1 - p], 300_000);
  // As if nearly all of the time was used.
  await server.stop();
  const room = server.saved(t.id);
  room.clock.left[p] = 50;
  writeFileSync(`${server.dir}/games/${t.id}.json`, JSON.stringify(room));
  await server.start();
  assert.equal(
    (await t.look(0)).clock.left[p],
    50,
    "not while the server was off",
  );
  const over = await until(async () => {
    const [x] = await Promise.all([t.look(0), t.look(1)]);
    return x.view.result && x;
  });
  assert.deepEqual(over.view.result, { winner: 1 - p, by: "time" });
});

test("somebody without a seat can only watch, and sees neither hand", async () => {
  const t = await table();
  const seen = await t.look(null);
  assert.equal(seen.me, null);
  assert.deepEqual(
    seen.view.seats.map((x) => x.hand),
    [null, null],
  );
  assert.deepEqual(seen.view.decision, { kind: "wait", choices: [] });
  assert.deepEqual(
    (await t.look(0)).players.map((x) => x.name),
    ["Ana", "Ben"],
  );
  for (const action of [
    "move",
    "undo",
    "redo",
    "resign",
    "rematch",
    "chat",
    "admit",
  ])
    assert.equal((await t.act(null, action, { text: "x" })).code, 403);
});

test("a lost seat comes back with the yes of the one who may give it", async () => {
  const t = await table();
  const key = keyOf("n");
  const ask = () => t.door("ask", { seat: 1, name: "Ben", key });
  assert.equal((await ask()).answer, "wait");
  assert.equal((await call(`rooms/${t.id}/wait`, { key })).code, 403);
  assert.equal((await t.look(null)).asks.length, 0);
  const [{ id, seat }] = (await t.look(0)).asks;
  assert.equal(seat, 1);
  assert.equal((await t.act(0, "admit", { ask: id, yes: true })).code, 200);
  assert.equal((await ask()).answer, "in");
  assert.equal((await call(`rooms/${t.id}/wait`, { key })).me, 1);
  assert.equal((await t.look(1)).code, 403, "the old browser is out");
  assert.match((await t.look(0)).chat.at(-1).text, /Ben is back/);

  const no = { seat: 1, name: "Ben", key: keyOf("o") };
  await until(async () => !(await t.look(0)).players[1].here);
  await t.door("ask", no);
  const [who] = (await t.look(0)).asks;
  await t.act(0, "admit", { ask: who.id, yes: false });
  assert.equal((await t.door("ask", no)).answer, "no");
  assert.equal((await t.act(0, "admit", { ask: who.id, yes: true })).code, 409);
});

test("nobody can take a seat that is not theirs", async () => {
  const t = await table();
  const spy = keyOf("s");
  // Ben asks for Ana's seat in a second browser, and tries to say yes himself.
  await t.door("ask", { seat: 0, name: "Ana", key: spy });
  assert.deepEqual((await t.look(1)).asks, []);
  const mine = await t.look(0);
  assert.equal(mine.asks.length, 1, "Ana is told");
  const yes = { ask: mine.asks[0].id, yes: true };
  assert.equal((await t.act(1, "admit", yes)).code, 409);
  // Nor when she is away.
  await until(async () => !(await t.look(1)).players[0].here);
  assert.deepEqual((await t.look(1)).asks, []);
  assert.equal((await t.act(1, "admit", yes)).code, 409);
  assert.equal(
    (await t.door("ask", { seat: 0, name: "Ana", key: spy })).answer,
    "wait",
  );

  // While Ben is here, Ana cannot take his seat either.
  const line = new AbortController();
  fetch(
    `${server.base}/api/rooms/${t.id}/wait?since=${(await t.look(1)).stamp}`,
    {
      headers: { authorization: `Bearer ${t.keys[1]}` },
      signal: line.signal,
    },
  ).catch(() => {});
  await t.door("ask", { seat: 1, name: "Ben", key: keyOf("t") });
  assert.ok((await t.look(0)).asks.every((x) => x.seat === 0));
  line.abort();

  // The computer that runs the server gets its own seat back without asking,
  // but not Ben's.
  const local = (seat, name, headers) =>
    call(`rooms/${t.id}/ask`, {
      body: {
        invite: t.invite,
        seat,
        name,
        key: keyOf(headers ? "f" : `${seat}`),
      },
      headers,
    });
  assert.equal((await local(1, "Ben")).answer, "wait");
  assert.equal((await local(0, "Ana", FAR)).answer, "wait");
  assert.equal((await local(0, "Ana")).answer, "in");
  assert.equal((await t.look(0)).code, 403);

  // Odd seats, keys and invitations.
  for (const seat of ["0", 2, -1, null, "length", "__proto__", [0]])
    assert.equal(
      (await t.door("ask", { seat, name: "Ana", key: spy })).code,
      409,
    );
  for (const key of [
    undefined,
    "",
    "short",
    7,
    {},
    "é".repeat(32),
    keyOf("a") + "a",
  ])
    assert.equal(
      (await t.door("ask", { seat: 1, name: "Ben", key })).code,
      400,
    );
  for (const invite of [undefined, "", "wrong", {}, null])
    for (const path of ["join", "door", "ask"])
      assert.equal(
        (await t.door(path, { invite, seat: 0, name: "Ana", key: spy })).code,
        403,
      );
  for (const key of [
    undefined,
    "undefined",
    "null",
    "",
    server.saved(t.id).invite,
  ])
    assert.equal((await call(`rooms/${t.id}/wait`, { key })).code, 403);
});

test("only a few can ask at once", async () => {
  const t = await table();
  const codes = [];
  for (const x of "pqrstuv")
    codes.push(
      (await t.door("ask", { seat: 1, name: "Ben", key: keyOf(x) })).code,
    );
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429]);
});

/** A request as `fetch` would never send it. */
const raw = (path, { method = "GET", headers, body } = {}) =>
  new Promise((done, fail) => {
    const { port } = new URL(server.base);
    const sent = request({ port, path, method, headers }, (response) => {
      const parts = [];
      response.on("data", (x) => parts.push(x));
      response.on("end", () =>
        done({
          code: response.statusCode,
          headers: response.headers,
          body: Buffer.concat(parts),
        }),
      );
    });
    sent.on("error", fail);
    sent.end(body);
  });

test("hostile requests are refused and stop nothing", async () => {
  const t = await table();
  const post = (body, headers) =>
    raw("/api/rooms", { method: "POST", body, headers }).then((x) => x.code);
  const fine = JSON.stringify({ name: "Ana", key: keyOf("z") });
  assert.equal(await post(fine, { origin: "https://elsewhere.example" }), 403);
  assert.equal(await post(fine, { origin: "null" }), 403);
  for (const body of ["{", "[]", "null", "7", '"x"', "\0"])
    assert.equal(await post(body), 400);
  assert.equal(await post("x".repeat(1e6), { "content-length": 1e6 }), 413);
  for (const name of ["", " ", "x".repeat(21), 7, null, {}, "\u202e\u0000"])
    assert.equal(
      (await call("rooms", { body: { name, key: keyOf("y") } })).code,
      400,
    );
  for (const odd of [{ side: "egypt" }, { side: "constructor" }, { first: 1 }])
    assert.equal(
      (await call("rooms", { body: { name: "A", key: keyOf("y"), ...odd } }))
        .code,
      400,
    );
  for (const action of ["constructor", "__proto__", "toString", "", "move/x"])
    assert.equal((await t.act(0, action)).code, 404, action);
  for (const id of [
    "..%2f..%2fpackage",
    "../../package",
    "nothing",
    "0".repeat(5000),
    "%00",
  ])
    assert.equal((await call(`rooms/${id}/wait`, { key: "x" })).code, 404);
  for (const text of ["", "x".repeat(501), 7, null])
    assert.equal((await t.act(0, "chat", { text })).code, 400);
  const { move } = await t.look(0);
  for (const bad of [undefined, `${move}`, null, move + 1])
    assert.equal(
      (await t.act(0, "move", { move: bad, choice: "end" })).code,
      409,
    );

  // A website that points its own name at this computer is not ours.
  assert.equal(
    (await raw("/api/health", { headers: { host: "evil.example" } })).code,
    421,
  );
  assert.equal(
    (await raw("/api/health", { headers: { host: "[::1]:1" } })).code,
    200,
  );
  await server.restart({ address: () => "https://abc-def.trycloudflare.com" });
  assert.equal(
    (
      await raw("/api/health", {
        headers: { host: "abc-def.trycloudflare.com" },
      })
    ).code,
    200,
  );
  assert.equal((await t.look(0)).address, "https://abc-def.trycloudflare.com");
  await server.restart();
});

test("one address cannot flood the server", async () => {
  await server.restart({ limits: { create: 2, all: 5 } });
  const make = (i, headers) =>
    call("rooms", { body: { name: "Ana", key: keyOf(`${i}`) }, headers }).then(
      (x) => x.code,
    );
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push(await make(i));
  assert.deepEqual(codes, [200, 200, 429, 429, 429, 429]);
  assert.equal(await make(7, FAR), 200, "others are not held up");
  await server.restart();
});

test("only the table's own files are served", async () => {
  for (const path of [
    "/package.json",
    "/server/app.js",
    "/var/port",
    "/.git/HEAD",
    "/web/../package.json",
    "/web/%2e%2e/package.json",
    "/web/..%2fpackage.json",
    "/web/%2e%2e%2f%2e%2e%2f%2e%2e%2fetc/passwd",
    "//etc/passwd",
    "/web/.hidden",
    "/web/%00",
    "/web/%",
    "/web/nothing",
    `/web/${"a".repeat(3000)}`,
    "/web/fonts",
    "/game",
  ])
    assert.equal((await raw(path)).code, 404, path);
  for (const path of ["/", "/web"]) {
    const { code, headers } = await raw(path);
    assert.deepEqual([code, headers.location], [302, "/web/"]);
  }
  assert.equal((await raw("/web/", { method: "DELETE" })).code, 405);
});

test("files are sent small, and only when they changed", async () => {
  const name = "test-model.glb";
  const file = new URL(`../web/${name}`, import.meta.url);
  const data = Buffer.from("three little words ".repeat(5000));
  writeFileSync(file, data);
  try {
    const get = (headers) => raw(`/web/${name}`, { headers });
    const plain = await get();
    assert.equal(plain.headers["content-type"], "model/gltf-binary");
    assert.ok(plain.body.equals(data));
    const small = await get({ "accept-encoding": "gzip, br" });
    assert.equal(small.headers["content-encoding"], "br");
    assert.ok(small.body.length < 500);
    assert.ok(brotliDecompressSync(small.body).equals(data));
    assert.equal(
      (await get({ "accept-encoding": "gzip" })).headers["content-encoding"],
      "gzip",
    );
    const { etag } = plain.headers;
    // Cloudflare may add or drop the mark for a weak tag.
    for (const tag of [etag, etag.slice(2), `"other", ${etag}`]) {
      const same = await get({ "if-none-match": tag });
      assert.deepEqual([same.code, same.body.length], [304, 0]);
    }
    writeFileSync(file, "changed");
    assert.equal(
      (await get({ "if-none-match": etag })).body.toString(),
      "changed",
    );
    const part = await get({ range: "bytes=1-3" });
    assert.deepEqual(
      [part.code, part.body.toString(), part.headers["content-range"]],
      [206, "han", "bytes 1-3/7"],
    );
    assert.equal((await get({ range: "bytes=9-" })).code, 200);
  } finally {
    rmSync(file);
  }
  const font = readdirSync(new URL("../web/fonts/", import.meta.url)).find(
    (x) => x.endsWith(".woff2"),
  );
  const { headers } = await raw(`/web/fonts/${font}`, {
    headers: { "accept-encoding": "br" },
  });
  assert.deepEqual(
    [headers["content-type"], headers["content-encoding"]],
    ["font/woff2", undefined],
  );
});

test("saved games hold no key, and only this user can read them", async () => {
  const t = await table();
  const text = JSON.stringify(server.saved(t.id));
  for (const secret of [...t.keys, t.invite]) assert.ok(!text.includes(secret));
  assert.equal(statSync(`${server.dir}/games/${t.id}.json`).mode & 0o077, 0);
});
