// Games for the table to show: online against somebody else, or on one device.
// Both kinds have the same interface, so the table need not care which it has.
//
//   import { connectTo, createLocal } from "./net.js";
//
//   const client = connectTo();                 // the server this page is from
//   await client.create({ name, side, first, minutes })    -> table
//        side:    "norse" | "greek" | "random"
//        first:   "random" | "host" | "guest"   who takes the first turn
//        minutes: 5 to 180 each for the whole game, or 0 for no clock
//        lesson:  true to begin with the guided first game (game/lesson.js)
//   await client.door(link)                     -> { open, lesson, status, players }
//   await client.join(link, { name })           -> table, and the game starts
//   client.watch(link)                          -> table, without either hand
//   await client.reclaim(link, { seat, name }, signal)  -> table, or null for no
//   client.open(id)                             -> table, with a seat we have
//   client.myTables()                           -> [{ id, name, friend, over, at }], newest
//                                                first; friend and over as last seen
//   client.forget(id)
//   localGames()                                -> [{ kind, names, turn }] that can go on
//        kind: "computer" or "together"; one of each is kept, and savedGames()
//        also tells of those that are over
//   createLocal({ names, first, resume, computer })  -> table on this device
//        resume: a kind, or true for the one played last
//        computer: { seat, level, pause } lets the computer play that seat;
//                  level: "easy" | "medium" | "hard"
//                  pause: ms before each of its choices, 900 unless given,
//                  and hardly any before those that show nothing
//        settled() is waited for as well, such as the end of an animation
//        beat(ms) makes that pause, for a page that can hurry it
//
// `link` is a whole invitation link or just its last part, as in location.hash
// (`invitationIn(text)` tells whether there is one).
//
// A table:
//   table.state                 the latest state, never changed in place
//   table.subscribe(fn)         calls fn(state) now and after every change;
//                               answers with a function that stops it
//   await table.choose(id)      plays a choice from state.view.decision.choices
//   await table.undo()  .redo()
//        These three answer true, or false if the table had already moved on or
//        another choice was still on its way. Then just show the new state.
//        Against the computer they answer false while it is its turn.
//   await table.resign()
//   await table.rematch({ swap })   online, the other player has to agree
//   await table.say(text)
//   await table.admit(askId, yes)   answers somebody in state.asks
//   table.leave()               stops listening; the seat stays ours
// What fails throws an Error whose message can be shown to the player.
//
// The state:
//   online    whether this is an online table
//   id
//   status    "connecting" | "lobby" | "playing" | "over" | "gone"
//   problem   why the table is gone, or null
//   me        our seat (0 Norse, 1 Greek), or null for somebody who watches. On
//             one device it is whoever has to choose, so it changes by itself.
//             Against the computer it stays the seat of the person.
//   view      viewFor(game, me), or null before the game
//   players   [norse, greek], each { name, host, here } or null while free.
//             On one device also { computer }: its level, or null for a person
//   busy      a choice is on its way
//   canUndo, canRedo
//   clock     null, or { minutes, left: [ms, ms], running: seat or null }; see
//             timeLeft(state) for the time now
//   chat      [{ id, name, text, at }]; news from the server has name null
//   asks      [{ id, seat }], somebody who says a seat is theirs ("That is me")
//   rematch   null, or { by: name, swap } while one player offers another game
//   link      to send to the friend, or null while its address is on its way
//   reach     where the link works: "anywhere" | "nearby" | "here"
//   line      { up, since }: whether we hear from the server, and since when not
//
// Names and chat are what people typed: show them as text, never as HTML.
import { actorOf, createGame } from "../game/engine.js";
import { play, redo, startSession, undo } from "../game/history.js";
import { viewFor } from "../game/view.js";

const SEATS = "high-heavens-seats";
/** The unfinished games on this device. The first also held the other kind once. */
const LOCAL = { computer: "high-heavens-local", together: "high-heavens-together" };
const PATIENCE = 14_000; // the server answers within 10 seconds
const TRIES = [600, 1500, 3000, 5000]; // pauses between them

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
/** A new key for a seat, or a mark for a request. */
const newKey = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))))
    .replaceAll("+", "-")
    .replaceAll("/", "_");

/** The table and secret in an invitation link, or null. */
export function invitationIn(text) {
  const [, id, invite] =
    String(text).match(/(?:^|#)([0-9a-f]{8})\.([\w-]{16})$/) ?? [];
  return id ? { id, invite } : null;
}
function mustInvite(link) {
  const found = invitationIn(link);
  if (!found) throw new Error("This invitation link is not complete.");
  return found;
}

/** The time both players have left now, in milliseconds, or null. */
export function timeLeft({ clock, line, heard }) {
  if (!clock) return null;
  const passed = line.up ? performance.now() - heard : 0;
  return clock.left.map((ms, seat) =>
    seat === clock.running ? Math.max(0, ms - passed) : ms,
  );
}

/** What every table has: a state, and those who want to hear of it. */
export function newTable(state) {
  const ears = new Set();
  return {
    state: { busy: false, ...state },
    subscribe(ear) {
      ears.add(ear);
      ear(this.state);
      return () => ears.delete(ear);
    },
    update(news) {
      this.state = { ...this.state, ...news };
      for (const ear of [...ears]) ear(this.state);
    },
  };
}

// ------------------------------------------------------------------- Online

/** `server` and `storage` are only given by tests. */
export function connectTo({
  server = globalThis.location?.origin,
  storage = globalThis.localStorage,
} = {}) {
  /** One request. An error has the server's status, or 0 if it never answered. */
  async function once(path, { key, body, signal, wait = 10_000 }) {
    const mine = new AbortController();
    const end = () => mine.abort();
    const timer = setTimeout(end, wait);
    signal?.addEventListener("abort", end);
    let response;
    let data = null;
    try {
      response = await fetch(new URL(`/api/${path}`, server), {
        method: body ? "POST" : "GET",
        headers: {
          ...(body && { "content-type": "application/json" }),
          ...(key && { authorization: `Bearer ${key}` }),
        },
        body: body && JSON.stringify(body),
        signal: mine.signal,
        priority: "high", // before models and pictures
      });
      data = await response.json();
    } catch {
      // No answer, or not one from our server. Handled below.
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", end);
    }
    if (response?.ok && data) return data;
    throw Object.assign(
      new Error(data?.error ?? "The game did not answer. Check your internet connection and try again."),
      { status: data?.error ? response.status : 0 },
    );
  }
  /**
   * Sends something until it gets through or `TRIES` runs out. The mark tells
   * the server that it is the same request again, so that it acts only once.
   */
  async function send(path, body, key) {
    const marked = { once: newKey(), ...body };
    for (let i = 0; ; i++) {
      try {
        return await once(path, { key, body: marked });
      } catch (error) {
        if (error.status || i === TRIES.length) throw error;
        await pause(TRIES[i]);
      }
    }
  }

  // The seats this browser holds: { [table]: { key, invite, name, at } }
  let seats = {};
  function readSeats() {
    try {
      seats = JSON.parse(storage.getItem(SEATS)) ?? {};
    } catch {
      // No storage, as in some private windows. This page still knows them.
    }
    return seats;
  }
  function keepSeat(id, seat) {
    readSeats();
    if (seat) seats[id] = { ...seat, at: Date.now() };
    else delete seats[id];
    writeSeats();
  }
  /** Remembers who else sits there and whether the game is over, for the list. */
  function noteSeat(id, { me, players, status }) {
    const seat = seats[id];
    const news = { friend: players[1 - me]?.name ?? null, over: status === "over" };
    if (!seat || (seat.friend === news.friend && seat.over === news.over)) return;
    readSeats();
    if (!seats[id]) return;
    Object.assign(seats[id], news);
    writeSeats();
  }
  function writeSeats() {
    try {
      storage.setItem(SEATS, JSON.stringify(seats));
    } catch {
      // As above.
    }
  }

  /** Follows a table. `room` is its first state, if we have one already. */
  function follow(id, { key, invite, watching = false }, room) {
    const table = newTable({
      online: true,
      id,
      status: "connecting",
      problem: null,
      me: null,
      view: null,
      players: [null, null],
      clock: null,
      chat: [],
      asks: [],
      rematch: null,
      canUndo: false,
      canRedo: false,
      link: null,
      reach: null,
      line: { up: true, since: Date.now() },
      stamp: 0,
    });

    /** Takes the server's answer, unless we already know something newer. */
    function take({ address, opening, pass, ...next }) {
      if (next.stamp <= table.state.stamp) return;
      const base = address ?? server;
      const { protocol, hostname } = new URL(base);
      const here = ["localhost", "127.0.0.1"].includes(hostname);
      table.update({
        ...next,
        link: opening ? null : `${base}/web/${pass ? `?pass=${encodeURIComponent(pass)}` : ""}#${id}.${invite}`,
        reach: here ? "here" : protocol === "https:" ? "anywhere" : "nearby",
        heard: performance.now(),
      });
      if (next.me !== null) noteSeat(id, next);
    }
    function setLine(up) {
      if (up !== table.state.line.up)
        table.update({ line: { up, since: Date.now() } });
    }

    let active = true;
    let attempt = 0;
    let asked = 0;
    let abort = null;
    let retry = 0;
    // The server holds each request until the table changes. That passes through
    // every kind of proxy and tunnel, which lasting connections do not.
    async function listen() {
      clearTimeout(retry);
      const mine = (abort = new AbortController());
      while (active && mine === abort) {
        asked = Date.now();
        try {
          // After a failure, ask for an answer at once.
          const fresh = attempt || !table.state.line.up;
          const next = await once(
            `rooms/${id}/wait?since=${fresh ? "" : table.state.stamp}`,
            { key, signal: mine.signal, wait: fresh ? 10_000 : PATIENCE },
          );
          if (!active || mine !== abort) return;
          attempt = 0;
          setLine(true);
          if (!next.same) take(next);
        } catch (error) {
          if (!active || mine !== abort) return;
          if ([403, 404].includes(error.status)) {
            stop();
            if (!watching) keepSeat(id, null);
            return table.update({ status: "gone", problem: error.message });
          }
          // One lost answer is common. Only a failed retry is news.
          if (attempt || globalThis.navigator?.onLine === false) setLine(false);
          const wait = Math.min(5000, 400 * 2 ** attempt++);
          retry = setTimeout(listen, wait * (0.8 + Math.random() * 0.4));
          return;
        }
      }
    }
    /** Drops whatever is under way, which may be dead, and asks afresh. */
    function again() {
      attempt = 1;
      abort?.abort();
      listen();
    }
    // Timers stand still while a computer sleeps, so a gap shows that it did.
    let beat = Date.now();
    const pulse = setInterval(() => {
      const now = Date.now();
      if (now - beat > 12_000 && now - asked > 12_000) again();
      beat = now;
    }, 3000);
    const ears = [
      ["online", again],
      ["offline", () => setLine(false)],
      ["pageshow", ({ persisted }) => persisted && again()],
    ];
    if (globalThis.document)
      for (const [event, what] of ears) window.addEventListener(event, what);
    function stop() {
      active = false;
      abort?.abort();
      clearTimeout(retry);
      clearInterval(pulse);
      if (globalThis.document)
        for (const [event, what] of ears)
          window.removeEventListener(event, what);
    }

    const act = async (action, body) =>
      take(await send(`rooms/${id}/${action}`, body, key));
    /** A step in the game: one at a time, and only from the state we show. */
    async function step(action, choice) {
      if (table.state.busy) return false;
      table.update({ busy: true });
      try {
        await act(action, { move: table.state.move, choice });
        return true;
      } catch (error) {
        if (error.status !== 409) throw error;
        again();
        return false;
      } finally {
        table.update({ busy: false });
      }
    }
    if (room) take(room);
    listen();
    return Object.assign(table, {
      choose: (choice) => step("move", choice),
      undo: () => step("undo"),
      redo: () => step("redo"),
      resign: () => act("resign", {}),
      rematch: ({ swap = false } = {}) => act("rematch", { swap }),
      say: (text) => act("chat", { text }),
      admit: (ask, yes) => act("admit", { ask, yes }),
      leave: stop,
    });
  }

  const joining = new Map(); // table id -> the key we ask with, on every try

  const client = {
    /** Whether the page comes from a server that has online tables. */
    async hosted() {
      // A slow computer can miss the first answer while it builds the table.
      for (const rest of [...TRIES, 0]) {
        const answer = await once("health", {}).catch(() => null);
        if (answer) return answer.game === "high-heavens";
        if (rest) await pause(rest);
      }
      return false;
    },
    async create({ name, side, first, minutes, lesson = false }) {
      const key = newKey();
      const body = { name, side, first, minutes, lesson, key };
      const { id, invite, room } = await send("rooms", body);
      keepSeat(id, { key, invite, name });
      return follow(id, { key, invite }, room);
    },
    async door(link) {
      const { id, invite } = mustInvite(link);
      return send(`rooms/${id}/door`, { invite });
    },
    async join(link, { name }) {
      const { id, invite } = mustInvite(link);
      if (readSeats()[id]) return client.open(id);
      if (!joining.has(id)) joining.set(id, newKey());
      const key = joining.get(id);
      const room = await send(`rooms/${id}/join`, { name, invite, key });
      keepSeat(id, { key, invite, name });
      return follow(id, { key, invite }, room);
    },
    /** Asks until somebody at the table answers, or `signal` ends it. */
    async reclaim(link, { seat, name }, signal) {
      const { id, invite } = mustInvite(link);
      const key = newKey();
      const body = { invite, seat, name, key };
      while (!signal?.aborted) {
        const { answer } = await send(`rooms/${id}/ask`, body);
        if (answer === "no") return null;
        if (answer === "in") {
          keepSeat(id, { key, invite, name });
          return follow(id, { key, invite });
        }
        await pause(2000);
      }
      return null;
    },
    watch(link) {
      const { id, invite } = mustInvite(link);
      return follow(id, { key: invite, invite, watching: true });
    },
    open(id) {
      const seat = readSeats()[id];
      if (!seat) throw new Error("This browser has no seat at that table.");
      return follow(id, seat);
    },
    myTables: () =>
      Object.entries(readSeats())
        .map(([id, { name, friend = null, over = false, at }]) => ({ id, name, friend, over, at }))
        .sort((a, b) => b.at - a.at),
    forget: (id) => keepSeat(id, null),
  };
  return client;
}

// ------------------------------------------------------------ On one device

/** The games saved on this device, also finished ones, the one played last first. */
export const savedGames = (storage = globalThis.localStorage) =>
  Object.keys(LOCAL)
    .map((kind) => ({ kind, saved: readLocal(storage, kind) }))
    .filter(({ saved }) => saved)
    .sort((a, b) => (b.saved.at ?? 0) - (a.saved.at ?? 0))
    .map(({ kind, saved: { names, session } }) => ({
      kind,
      names,
      turn: session.game.turn.number,
      over: Boolean(session.game.result),
    }));
/** Those that can go on. */
export const localGames = (storage) => savedGames(storage).filter(({ over }) => !over);
/** Whether a game on this device can go on with `createLocal({ resume: true })`. */
export const hasLocal = (storage) => localGames(storage).length > 0;
const kindOf = (computer) => (computer ? "computer" : "together");
function readLocal(storage, kind) {
  // Both kinds were once kept in the first place.
  for (const place of new Set([LOCAL[kind], LOCAL.computer])) {
    try {
      const saved = JSON.parse(storage.getItem(place));
      viewFor(saved.session.game, 0); // fails for a game of another version
      if (kindOf(saved.computer) === kind) return saved;
    } catch {
      // Nothing there that can go on.
    }
  }
  return null;
}

/** The computer's thoughts, in a worker where there is one. */
function newThinker() {
  let worker = null;
  let broken = !globalThis.Worker;
  return {
    think: (view, level) =>
      new Promise((done) => {
        const here = () =>
          import("../game/bot.js").then(({ choose }) =>
            done(choose(view, { level })),
          );
        if (broken) return here();
        worker ??= new Worker(
          new URL("../game/bot-worker.js", import.meta.url),
          { type: "module" },
        );
        worker.onerror = () => {
          broken = true;
          here();
        };
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = ({ data }) => {
          port1.close();
          done(data);
        };
        worker.postMessage({ view, level }, [port2]);
      }),
    stop() {
      worker?.terminate();
      worker = null;
    },
  };
}

/**
 * `first` is "random", "norse" or "greek". A resumed game keeps the names and
 * the computer that it was saved with.
 */
export function createLocal({
  names = ["Norse", "Greek"],
  first = "random",
  resume = false,
  computer = null,
  storage = globalThis.localStorage,
  settled = async () => {},
  beat = pause,
} = {}) {
  const deal = () =>
    startSession(
      createGame({
        seed: crypto.getRandomValues(new Int32Array(1))[0],
        first: { norse: 0, greek: 1 }[first] ?? null,
      }),
    );
  const last = resume === true ? savedGames(storage)[0]?.kind : resume;
  const saved = last ? readLocal(storage, last) : null;
  let players = saved?.names ?? names;
  let session = saved?.session ?? deal();
  let rival = saved ? saved.computer : computer;

  function look(me) {
    const seat = actorOf(session.game);
    const ours = rival ? 1 - rival.seat : (seat ?? me);
    return {
      status: session.game.result ? "over" : "playing",
      me: ours,
      view: viewFor(session.game, ours),
      players: players.map((name, i) => ({
        name,
        host: true,
        here: true,
        computer: rival?.seat === i ? rival.level : null,
      })),
      canUndo: seat === ours && session.undo.length > 0,
      canRedo: seat === ours && session.redo.length > 0,
      move: session.revision,
    };
  }
  const table = newTable({
    online: false,
    id: null,
    problem: null,
    clock: null,
    chat: [],
    asks: [],
    rematch: null,
    link: null,
    reach: null,
    line: { up: true, since: Date.now() },
    ...look(0),
  });
  function show(next) {
    session = next;
    try {
      storage.setItem(
        LOCAL[kindOf(rival)],
        JSON.stringify({ names: players, session, computer: rival, at: Date.now() }),
      );
    } catch {
      // Then it lasts as long as the page.
    }
    table.update(look(table.state.me));
    letComputerPlay();
  }

  const thinker = newThinker();
  let left = false;
  /** One choice of the computer, if it is its turn. `show` asks for the next. */
  async function letComputerPlay() {
    const before = session;
    if (left || !rival || actorOf(before.game) !== rival.seat) return;
    const { seat, level, pause: ms = 900 } = rival;
    const from = performance.now();
    const id = await thinker.think(viewFor(before.game, seat), level);
    // Nobody has to wait to see that it ends its turn or throws a card away.
    const quiet = /^(end|draw|discard:.*)$/.test(id);
    const rest = (quiet ? Math.min(ms, 120) : ms) - (performance.now() - from);
    if (rest > 0) await beat(rest);
    await settled(); // the last move has been shown
    // Meanwhile somebody may have left, resigned or dealt again.
    if (!left && session === before) show(play(session, seat, id));
  }
  show(session);

  /** Does one step in the game for the person whose turn it is. */
  async function step(how, ...more) {
    if (rival && actorOf(session.game) === rival.seat) return false;
    show(how(session, table.state.me, ...more));
    return true;
  }
  const nothing = async () => {};
  return Object.assign(table, {
    choose: (id) => step(play, id),
    undo: () => step(undo),
    redo: () => step(redo),
    async resign() {
      const { game } = session;
      if (game.result) return;
      const result = { winner: 1 - table.state.me, by: "resign" };
      const log = [...game.log, { type: "over", ...result }];
      show(startSession({ ...game, result, log }));
    },
    async rematch({ swap = false } = {}) {
      if (swap) players = [...players].reverse();
      if (swap && rival) rival = { ...rival, seat: 1 - rival.seat };
      show(deal());
    },
    say: nothing,
    admit: nothing,
    leave() {
      left = true;
      thinker.stop();
    },
  });
}
