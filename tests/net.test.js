// Two browsers, as far as web/net.js can tell, playing over real HTTP.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  connectTo,
  createLocal,
  hasLocal,
  invitationIn,
  localGames,
  timeLeft,
} from "../web/net.js";
import { namesCard, noSecretNames, openServer, pick } from "./online.js";

const storage = () => {
  const kept = new Map();
  return {
    getItem: (k) => kept.get(k) ?? null,
    setItem: (k, v) => kept.set(k, v),
  };
};
let server;
const tables = [];
const realFetch = globalThis.fetch;
/** What the network does to a request: (send, path, options) -> response. */
let network = (send) => send();
/** Every answer of the server: { key, body }. */
const heard = [];

before(async () => {
  server = await openServer({ awayAfter: 50 });
  globalThis.fetch = (url, options) =>
    network(async () => {
      const answer = await realFetch(url, options);
      const text = await answer.clone().text();
      heard.push({ key: options.headers?.authorization, text });
      return answer;
    }, new URL(url).pathname);
});
after(async () => {
  for (const table of tables) table.leave();
  globalThis.fetch = realFetch;
  await server.end();
});

const keep = (table) => (tables.push(table), table);
/** Resolves with the first state that is `good`. */
const when = (table, good) =>
  new Promise((done, fail) => {
    const slow = setTimeout(
      () => fail(new Error("This never happened.")),
      30_000,
    );
    const stop = table.subscribe((state) => {
      if (!good(state)) return;
      clearTimeout(slow);
      queueMicrotask(() => stop());
      done(state);
    });
  });
async function twoPlayers(options = {}) {
  const stores = [storage(), storage()];
  const [ana, ben] = stores.map((x) =>
    connectTo({ server: server.base, storage: x }),
  );
  const host = keep(
    await ana.create({ name: "Ana", side: "norse", ...options }),
  );
  const guest = keep(await ben.join(host.state.link, { name: "Ben" }));
  await when(host, (s) => s.status === "playing");
  return { ana, ben, host, guest, stores };
}

test(
  "two browsers play a whole game, and nobody hears a secret",
  { timeout: 120_000 },
  async () => {
    heard.length = 0;
    const { host, guest } = await twoPlayers();
    let steps = 0;
    const playAs = async (table) => {
      for (;;) {
        const s = await when(
          table,
          (x) =>
            x.view &&
            !x.busy &&
            (x.view.result || x.view.decision.choices.length),
        );
        if (s.view.result) return s;
        if (++steps > 900) await table.resign();
        else assert.equal(await table.choose(pick(s.view.decision)), true);
      }
    };
    const [one, two] = await Promise.all([playAs(host), playAs(guest)]);
    assert.deepEqual(one.view.result, two.view.result);
    assert.deepEqual(one.view.log, two.view.log);

    const seats = new Map(); // whose key is whose
    for (const { key, text } of heard) {
      const answer = JSON.parse(text);
      const room = answer.room ?? answer;
      if (!room.view) continue;
      if (key) seats.set(key, room.me);
      if (key) assert.equal(seats.get(key), room.me);
      noSecretNames(room, assert);
      const { view, ...rest } = room;
      assert.ok(!namesCard(JSON.stringify(rest)));
      assert.equal(view.seats[1 - room.me].hand, null);
      if (view.turn.seat !== room.me)
        assert.deepEqual(view.decision, { kind: "wait", choices: [] });
    }
    assert.equal(seats.size, 2);
    assert.ok(heard.length > steps);

    host.rematch({ swap: true });
    await when(guest, (s) => s.rematch?.by === "Ana" && s.rematch.swap);
    await guest.rematch({ swap: true });
    const next = await when(host, (s) => s.status === "playing");
    assert.equal(next.me, 1);
  },
);

test("a choice counts once, also when its answer is lost or it is clicked twice", async () => {
  const { host, guest } = await twoPlayers({ first: "host" });
  const { move, view } = host.state;
  const before = view.log.length;
  let lost = 0;
  network = async (send, path) => {
    const answer = await send();
    // The server got it, but the browser never hears so.
    if (path.endsWith("/move") && lost++ < 2) throw new TypeError("Lost");
    return answer;
  };
  const [first] = view.decision.choices;
  const clicks = [
    host.choose(first.id),
    host.choose(first.id),
    host.choose(first.id),
  ];
  assert.ok(host.state.busy);
  assert.deepEqual(await Promise.all(clicks), [true, false, false]);
  network = (send) => send();
  assert.equal(lost, 3);
  assert.equal(host.state.move, move + 1);
  assert.ok(!host.state.busy);
  const seen = await when(guest, (s) => s.move === move + 1);
  assert.ok(seen.view.log.length > before);

  // A choice for a state that is gone changes nothing, and says so.
  host.state = { ...host.state, move, stamp: 1 };
  assert.equal(await host.choose("end"), false);
  await when(host, (s) => s.move === move + 1);
  await assert.rejects(host.choose("nonsense"), /not one of the choices/);
  await assert.rejects(host.say(""), /up to 500/);
});

test(
  "a browser that drops out catches up by itself",
  { timeout: 60_000 },
  async () => {
    const { host, guest } = await twoPlayers({ first: "host" });
    const port = Number(new URL(server.base).port);
    await server.stop();
    const down = await when(guest, (s) => !s.line.up);
    assert.ok(down.line.since > 0);
    assert.equal(down.status, "playing", "the table stays as it was");
    // A choice made meanwhile gets through once the server is back.
    const [first] = host.state.view.decision.choices;
    const { move } = host.state;
    const chosen = host.choose(first.id);
    await new Promise((done) => setTimeout(done, 700));
    await server.start({}, port);
    assert.equal(await chosen, true);
    const back = await when(guest, (s) => s.line.up && s.move === move + 1);
    assert.equal(back.me, 1);

    // Only one of them loses the line.
    guest.leave();
    await when(host, (s) => !s.players[1].here);
    await host.say("Still there?");
  },
);

test("a browser that was closed finds its table again, and leaves it for good", async () => {
  const { ben, guest, host } = await twoPlayers();
  guest.leave();
  const [{ id, name }] = ben.myTables();
  assert.equal(name, "Ben");
  const again = keep(ben.open(id));
  assert.equal(again.state.status, "connecting");
  assert.equal((await when(again, (s) => s.view)).me, 1);
  // The link does not make a second seat for somebody who has one.
  const same = keep(await ben.join(host.state.link, { name: "Benny" }));
  assert.equal((await when(same, (s) => s.view)).me, 1);
  ben.forget(id);
  assert.deepEqual(ben.myTables(), []);
  assert.throws(() => ben.open(id), /no seat/);
});

test("somebody with only the link can watch, or say that a seat is theirs", async () => {
  const { host, guest } = await twoPlayers();
  const { link } = host.state;
  const cy = connectTo({ server: server.base, storage: storage() });
  assert.deepEqual(invitationIn(link), invitationIn(link.split("#")[1]));
  assert.equal(invitationIn("https://example.com/web/"), null);
  await assert.rejects(cy.door("nothing"), /not complete/);
  await assert.rejects(cy.join(link, { name: "Cy" }), /full/);
  const watching = keep(cy.watch(link));
  const seen = await when(watching, (s) => s.view);
  assert.deepEqual(
    [seen.me, ...seen.view.seats.map((x) => x.hand)],
    [null, null, null],
  );

  // Ben comes back in another browser, once his old one is closed.
  await when(host, (s) => s.players[1].here);
  guest.leave();
  const door = await when(host, (s) => !s.players[1].here).then(() =>
    cy.door(link),
  );
  assert.deepEqual(door, {
    open: false,
    status: "playing",
    players: [
      { name: "Ana", here: true },
      { name: "Ben", here: false },
    ],
  });
  const asked = cy.reclaim(link, { seat: 1, name: "Ben" });
  // On the computer of the server, as here, that needs nobody's yes.
  const ben = keep(await asked);
  const back = await when(ben, (s) => s.view);
  assert.equal(back.me, 1);
  assert.ok(back.view.seats[1].hand);
  assert.match(back.chat.at(-1).text, /Ben is back/);
  assert.equal(cy.myTables().length, 1);

  // The browser that had the seat is told.
  const old = keep(
    connectTo({ server: server.base, storage: storage() }).watch(
      link.replace(/.$/, "_"),
    ),
  );
  const gone = await when(old, (s) => s.status === "gone");
  assert.match(gone.problem, /no seat/);
});

test("the clock counts on between two answers", () => {
  const state = {
    clock: { left: [5000, 9000], running: 0 },
    line: { up: true },
    heard: performance.now() - 1000,
  };
  const [mine, theirs] = timeLeft(state);
  assert.ok(mine <= 4000 && mine > 3500);
  assert.equal(theirs, 9000);
  assert.equal(timeLeft({ ...state, clock: null }), null);
});

test("one device plays by the same interface, and goes on later", async () => {
  const kept = storage();
  assert.equal(hasLocal(kept), false);
  const table = createLocal({
    names: ["Ana", "Ben"],
    first: "greek",
    storage: kept,
  });
  assert.equal(table.state.me, 1);
  const online = (await twoPlayers()).host.state;
  for (const name of Object.keys(table.state)) assert.ok(name in online, name);
  let told = 0;
  const stop = table.subscribe(() => told++);
  for (let i = 0; i < 40 && !table.state.view.result; i++) {
    const { me, view } = table.state;
    assert.equal(view.turn.seat, me);
    assert.ok(view.seats[me].hand && !view.seats[1 - me].hand);
    await table.choose(pick(view.decision));
    if (table.state.canUndo) {
      const { view } = table.state;
      await table.undo();
      assert.ok(table.state.canRedo);
      await table.redo();
      assert.deepEqual(table.state.view, view);
    }
  }
  assert.ok(told > 40);
  stop();
  const later = createLocal({ resume: true, storage: kept });
  assert.deepEqual(later.state.view, table.state.view);
  assert.equal(later.state.players[0].name, "Ana");
  const { me } = later.state;
  await later.resign();
  assert.deepEqual(
    [later.state.status, later.state.view.result.winner],
    ["over", 1 - me],
  );
  await later.rematch({ swap: true });
  assert.deepEqual(
    [later.state.status, later.state.players[0].name],
    ["playing", "Ben"],
  );
});

test("the computer plays one seat of a table on this device", async () => {
  const kept = storage();
  const options = { first: "norse", storage: kept };
  const computer = { seat: 1, level: "easy", pause: 5 };
  const table = keep(
    createLocal({ names: ["Ana", "Computer"], computer, ...options }),
  );
  const states = [];
  table.subscribe((state) => states.push(state));
  const myTurn = (s) => s.view.result || s.view.turn.seat === s.me;
  for (let i = 0; i < 60 && !table.state.view.result; i++) {
    const { view } = await when(table, myTurn);
    if (view.result) break;
    await table.choose(pick(view.decision));
    if (!table.state.canUndo) continue;
    await table.undo();
    assert.deepEqual(table.state.view, view);
    await table.redo();
  }
  let itsChoices = 0;
  for (const { me, view, players, canUndo } of states) {
    assert.equal(me, 0);
    assert.equal(view.seats[1].hand, null);
    assert.deepEqual(
      players.map((p) => p.computer),
      [null, "easy"],
    );
    if (view.result || view.turn.seat === 0) continue;
    itsChoices += 1;
    assert.equal(view.decision.kind, "wait");
    assert.equal(canUndo, false);
  }
  assert.ok(itsChoices > 5);

  // The same opponent after a reload, and on the other side after a swap.
  await when(table, myTurn);
  table.leave();
  const later = keep(createLocal({ ...options, resume: true }));
  assert.equal(later.state.me, 0);
  assert.equal(later.state.players[1].computer, "easy");
  await later.resign();
  assert.equal(later.state.view.result.winner, 1);
  await later.rematch({ swap: true });
  assert.equal(later.state.me, 1);
  assert.equal(later.state.players[0].computer, "easy");
  // Norse begins, so the computer does.
  assert.equal(await later.choose("end"), false);
  await when(later, myTurn);
});

test("the computer waits before each choice, and stops when we leave", async () => {
  const computer = { seat: 0, level: "easy", pause: 60 };
  const table = createLocal({ first: "norse", computer, storage: storage() });
  const start = performance.now();
  await when(table, (s) => s.move === 2);
  assert.ok(performance.now() - start > 110);
  table.leave();
  const { state } = table;
  await new Promise((done) => setTimeout(done, 200));
  assert.equal(table.state, state);
});

test("it does not pause before what shows nothing, and the page can end a pause", async () => {
  const pauses = [];
  const beat = async (ms) => void pauses.push(ms);
  const computer = { seat: 0, level: "easy", pause: 5000 };
  const table = createLocal({ first: "norse", computer, storage: storage(), beat });
  await when(table, (s) => s.view.result || s.view.turn.seat === 1);
  table.leave();
  assert.ok(pauses.some((ms) => ms > 3000), "before a move");
  assert.ok(pauses.at(-1) <= 120, "before it draws");
});

test("a game against the computer and one for two are kept side by side", async () => {
  const kept = storage();
  assert.deepEqual(localGames(kept), []);
  const computer = { seat: 1, level: "easy", pause: 5 };
  const one = createLocal({ names: ["Ana", "Computer"], first: "norse", computer, storage: kept });
  one.leave();
  await new Promise((done) => setTimeout(done, 5));
  const two = createLocal({ names: ["Ana", "Ben"], storage: kept });
  assert.deepEqual(localGames(kept).map((g) => [g.kind, g.names[1], g.turn]), [["together", "Ben", 1], ["computer", "Computer", 1]]);
  assert.deepEqual(createLocal({ resume: "computer", storage: kept }).state.view, one.state.view);
  await two.resign();
  assert.deepEqual(localGames(kept).map((g) => g.kind), ["computer"]);
  // Before, both kinds were kept in one place.
  const old = storage();
  old.setItem("high-heavens-local", kept.getItem("high-heavens-together"));
  assert.equal(createLocal({ resume: "together", storage: old }).state.players[1].name, "Ben");
});

test("the list of tables tells who the friend is, and whether the game is over", async () => {
  const kept = storage();
  const host = connectTo({ server: server.base, storage: kept });
  const table = keep(await host.create({ name: "Ana", side: "norse", first: "host", minutes: 0 }));
  assert.equal(host.myTables()[0].friend, null);
  await when(table, (s) => s.link);
  const guest = connectTo({ server: server.base, storage: storage() });
  keep(await guest.join(table.state.link, { name: "Ben" }));
  await when(table, (s) => s.view);
  assert.deepEqual([host.myTables()[0].friend, host.myTables()[0].over], ["Ben", false]);
  await table.resign();
  assert.equal(host.myTables()[0].over, true);
});
