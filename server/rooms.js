// Online tables for two: who sits where, and what each may do and see.
//
// Every change goes through `change`, which works on a copy, saves it, and only
// then shows it to the players. A failed change leaves the table as it was.
//
// Seat 0 is the Norse, seat 1 the Greeks. A browser proves its seat with a
// secret key that only it knows. The invitation in the link lets somebody take
// the free seat, or watch without seeing either hand.
import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { RuleError, actorOf, createGame } from "../game/engine.js";
import { redo, startSession, undo } from "../game/history.js";
import { lessonGame, play, viewFor } from "../game/lesson.js";
import { count, newClock } from "./clock.js";

const LONGEST_POLL = 10_000; // short, so that a dead line is soon noticed
const ASK_LASTS = 10_000; // somebody at the door asks again every few seconds
const MOST_ASKING = 5;
const CHAT_KEPT = 200;

export class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const token = (bytes) => randomBytes(bytes).toString("base64url");
const hash = (text) =>
  createHash("sha256")
    .update(String(text ?? ""))
    .digest("hex");
const same = (a, b) => timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Browsers make their own keys, so that asking twice gives one seat. */
function cleanKey(key) {
  if (typeof key === "string" && /^[\w-]{32}$/.test(key)) return key;
  throw new Refusal(400, "That is not a key.");
}
function cleanName(name, seats = []) {
  const text =
    typeof name === "string"
      ? name.replace(/\p{C}/gu, "").trim().replace(/\s+/g, " ")
      : "";
  if (!text || text.length > 20)
    throw new Refusal(400, "Enter a name of up to 20 letters.");
  if (seats.some((x) => x?.name.toLowerCase() === text.toLowerCase()))
    throw new Refusal(409, "The other player already has that name.");
  return text;
}
function oneOf(list, value, what) {
  if (list.includes(value)) return value;
  throw new Refusal(400, `That is not a choice for ${what}.`);
}

export function openRooms(
  store,
  {
    address = () => null, // where friends reach this server
    opening = () => false, // whether that address is still on its way
    pass, // a password that links to this server need, if it has one
    awayAfter = 5000, // without a line for this long, somebody counts as away
  } = {},
) {
  // What follows is only true while the server runs, so none of it is saved.
  const waiting = new Map(); // table id -> Set of functions to call on a change
  const present = new Map(); // table id -> Map of key hash to { lines, timer }
  const doors = new Map(); // table id -> Map of key hash to who asks for a seat
  const answered = new Map(); // requests that were done, in case they come again
  const clocks = new Set(); // ids of tables with a clock to count
  const stamps = new Map(); // table id -> its last change
  // Stamps only ever grow, also over a restart, so a browser can tell which of
  // two answers is the newer one.
  let latest = Date.now();
  const born = latest;
  const stamp = (id) => stamps.get(id) ?? born;

  // ---------------------------------------------------------------- Reading

  function load(id) {
    const room = store.load(id);
    if (!room)
      throw new Refusal(404, "This table does not exist on this server.");
    if (room.clock && room.status === "playing") clocks.add(id);
    return room;
  }
  const seatOf = (room, keyHash) =>
    room.seats.findIndex((x) => x && same(x.key, keyHash));
  /** The table and the seat of this key, or null for somebody who watches. */
  function enter(id, key) {
    const room = load(id);
    const p = seatOf(room, hash(key));
    if (p >= 0) return { room, p };
    if (same(room.invite, hash(key))) return { room, p: null };
    throw new Refusal(
      403,
      "This browser has no seat at that table. The seat may be open in another browser.",
    );
  }
  function invited(id, invite) {
    const room = load(id);
    if (!same(room.invite, hash(invite)))
      throw new Refusal(403, "This invitation link is not complete.");
    return room;
  }
  const isHere = (room, p) =>
    !!room.seats[p] && !!present.get(room.id)?.has(room.seats[p].key);
  /** Whose clock runs now, or null. */
  const ticking = (room) =>
    room.status === "playing" && isHere(room, 0) && isHere(room, 1)
      ? actorOf(room.session.game)
      : null;

  /**
   * Who may let somebody into a seat: the player who holds it, or the other one
   * once they are gone. Nobody else can give away a seat of the computer that
   * runs the server, as it needs nobody's help to come back (see `ask`). So the
   * friend can never open the host's hand in a second browser.
   */
  const mayAdmit = (room, p, seat) =>
    p === seat || (!room.seats[seat].home && !isHere(room, seat));

  /** Everything seat `p` is sent, or somebody who watches if `p` is null. */
  function look(room, p) {
    const { session, clock } = room;
    const mine =
      p !== null && !!session && actorOf(session.game) === p ? session : null;
    return {
      id: room.id,
      stamp: stamp(room.id),
      status: room.status,
      me: p,
      players: room.seats.map(
        (x, q) => x && { name: x.name, host: x.host, here: isHere(room, q) },
      ),
      first: room.first,
      clock: clock && {
        minutes: clock.minutes,
        left: clock.left,
        running: ticking(room),
      },
      chat: room.chat,
      asks:
        p === null
          ? []
          : [...(doors.get(room.id)?.values() ?? [])]
              .filter((x) => !x.refused && mayAdmit(room, p, x.seat))
              .map(({ id, seat }) => ({ id, seat })),
      rematch: room.rematch,
      move: session?.revision ?? 0,
      canUndo: !!mine?.undo.length,
      canRedo: !!mine?.redo.length,
      view: session ? viewFor(session.game, p) : null,
      address: address(),
      opening: opening(),
      ...(pass && { pass }),
    };
  }

  /** Wakes everybody who is waiting for this table to change. */
  function tell({ id }) {
    stamps.set(id, ++latest);
    for (const wake of [...(waiting.get(id) ?? [])]) wake();
  }
  /** Counts a browser as here while it waits, and a little after. */
  function arrive(id, keyHash) {
    if (!present.has(id)) present.set(id, new Map());
    const list = present.get(id);
    const known = list.get(keyHash);
    const entry = known ?? { lines: 0, timer: null };
    clearTimeout(entry.timer);
    entry.lines++;
    list.set(keyHash, entry);
    if (!known) tell({ id });
    return function depart() {
      if (--entry.lines) return;
      entry.timer = setTimeout(() => {
        list.delete(keyHash);
        tell({ id });
      }, awayAfter).unref();
    };
  }

  // ---------------------------------------------------------------- Changing

  function change(room, work) {
    const next = {
      ...structuredClone({ ...room, session: null }),
      session: room.session, // never changed in place
    };
    if (next.clock) count(next.clock, ticking(next));
    work(next);
    if (next.session?.game.result) next.status = "over";
    store.save(next);
    if (next.clock && next.status === "playing") clocks.add(next.id);
    else clocks.delete(next.id);
    tell(next);
    return next;
  }
  /** Adds to the chat. A line without a name is news from the server. */
  function say(room, name, text) {
    const id = (room.chat.at(-1)?.id ?? 0) + 1;
    const line = { id, name, text, at: Date.now() };
    room.chat = [...room.chat, line].slice(-CHAT_KEPT);
  }
  function deal(room) {
    const host = room.seats.findIndex((x) => x.host);
    const first = { random: null, host, guest: 1 - host }[room.first];
    const seed = randomBytes(4).readInt32LE();
    const { lesson } = room;
    room.lesson = false; // the next game is a real one
    room.session = {
      ...startSession(lesson ? lessonGame() : createGame({ seed, first })),
      // Goes on from the last game, so that an old choice never fits a new one.
      revision: (room.session?.revision ?? 0) + 1,
    };
    room.status = "playing";
    room.rematch = null;
    room.clock = lesson ? null : newClock(room.minutes);
  }
  /** Ends the game for a reason that is not in the rules of the game. */
  function finish(room, winner, by) {
    const { game, revision } = room.session;
    const result = { winner, by };
    room.session = {
      ...startSession({
        ...game,
        result,
        log: [...game.log, { type: "over", ...result }],
      }),
      revision: revision + 1,
    };
  }
  /** Counts the running clocks. They are saved with the next choice. */
  const everySecond = setInterval(() => {
    for (const id of clocks)
      try {
        const room = store.load(id);
        const seat = ticking(room);
        count(room.clock, seat);
        if (seat !== null && !room.clock.left[seat])
          change(room, (r) => finish(r, 1 - seat, "time"));
      } catch (error) {
        clocks.delete(id);
        console.error("A clock could not be counted.", error);
      }
  }, 1000).unref();

  // ---------------------------------------------------------------- Actions

  const mustPlay = (room) => {
    if (room.status !== "playing")
      throw new Refusal(409, "There is no game going on.");
  };
  const step = (how) => (room, p, input) => {
    mustPlay(room);
    if (input.move !== room.session.revision)
      throw new Refusal(409, "The table changed just now. Look again.");
    return change(room, (r) => {
      r.session = how(r.session, p, input.choice);
    });
  };
  /** What a player may do. Each gets the table, their seat and the request. */
  const ACTIONS = {
    move: step(play),
    undo: step(undo),
    redo: step(redo),

    resign(room, p) {
      mustPlay(room);
      return change(room, (r) => finish(r, 1 - p, "resign"));
    },
    /** One player offers another game, and it starts once the other agrees. */
    rematch(room, p, { swap }) {
      // A lesson can be skipped at any time, if both want to.
      if (room.status !== "over" && !room.session?.game.lesson)
        throw new Refusal(409, "The game is not over yet.");
      const offer = { by: room.seats[p].name, swap: swap === true };
      const agreed =
        room.rematch &&
        room.rematch.by !== offer.by &&
        room.rematch.swap === offer.swap;
      return change(room, (r) => {
        if (!agreed) return void (r.rematch = offer);
        if (offer.swap) {
          r.seats.reverse();
          doors.delete(r.id); // they asked for a seat by its number
        }
        deal(r);
      });
    },
    chat(room, p, { text }) {
      const words = typeof text === "string" ? text.trim() : "";
      if (!words || words.length > 500)
        throw new Refusal(400, "Write a message of up to 500 letters.");
      return change(room, (r) => say(r, r.seats[p].name, words));
    },
    /** Answers somebody at the door. A yes ends the seat's old key. */
    admit(room, p, { ask, yes }) {
      const [keyHash, who] =
        [...(doors.get(room.id) ?? [])].find(
          ([, x]) => x.id === ask && !x.refused && mayAdmit(room, p, x.seat),
        ) ?? [];
      if (!who) throw new Refusal(409, "They are not asking any more.");
      if (yes === true) return seatAgain(room, who.seat, keyHash, who.home);
      who.refused = true;
      tell(room);
      return room;
    },
  };
  function seatAgain(room, seat, keyHash, home) {
    doors.get(room.id)?.delete(keyHash);
    return change(room, (r) => {
      Object.assign(r.seats[seat], { key: keyHash, home });
      say(r, null, `${r.seats[seat].name} is back, in another browser.`);
    });
  }

  /** Remembers that a request was done. A server that restarts forgets. */
  function remember(request, answer) {
    answered.set(request, answer);
    if (answered.size > 500) answered.delete(answered.keys().next().value);
  }

  // `home` says that a request comes from the computer the server runs on.
  return {
    create({ name, side = "random", first = "random", minutes, lesson, key }, home) {
      const keyHash = hash(cleanKey(key));
      const known = answered.get(keyHash);
      if (known) return { ...known, room: look(load(known.id), known.seat) };
      const seats = [null, null];
      const seat = { norse: 0, greek: 1, random: randomInt(2) }[
        oneOf(["norse", "greek", "random"], side, "your side")
      ];
      seats[seat] = { name: cleanName(name), host: true, key: keyHash, home };
      const invite = token(12);
      const room = {
        id: randomBytes(4).toString("hex"),
        invite: hash(invite),
        status: "lobby",
        seats,
        first: oneOf(["random", "host", "guest"], first, "who goes first"),
        minutes: newClock(minutes)?.minutes ?? 0,
        lesson: lesson === true, // whether the guided first game comes first
        clock: null,
        chat: [],
        rematch: null, // { by, swap } while one player offers another game
        session: null,
      };
      store.save(room);
      remember(keyHash, { id: room.id, seat, invite });
      return { id: room.id, invite, room: look(room, seat) };
    },
    /** Takes the free seat, which starts the game. */
    join(id, { name, invite, key }, home) {
      const room = invited(id, invite);
      const keyHash = hash(cleanKey(key));
      const mine = seatOf(room, keyHash);
      if (mine >= 0) return look(room, mine);
      const seat = room.seats.indexOf(null);
      if (seat < 0)
        throw new Refusal(409, "This table is full. You can only watch.");
      const player = {
        name: cleanName(name, room.seats),
        host: false,
        key: keyHash,
        home,
      };
      const next = change(room, (r) => {
        r.seats[seat] = player;
        deal(r);
      });
      return look(next, seat);
    },
    /** What somebody with the invitation may know before they sit. */
    door(id, { invite }) {
      const room = invited(id, invite);
      return {
        open: room.seats.includes(null),
        ...(room.lesson && { lesson: true }),
        status: room.status,
        players: room.seats.map(
          (x, p) => x && { name: x.name, here: isHere(room, p) },
        ),
      };
    },
    /**
     * Asks to be let back into a seat ("That is me"). The browser repeats this
     * until it hears "in" or "no". On the computer that runs the server,
     * whoever sat there before is let in at once.
     */
    ask(id, { invite, seat, name, key }, home) {
      const room = invited(id, invite);
      const keyHash = hash(cleanKey(key));
      if (seatOf(room, keyHash) >= 0) return { answer: "in" };
      const there = Number.isInteger(seat) ? room.seats[seat] : null;
      if (!there || there.name !== name)
        throw new Refusal(409, "The seats have changed. Look again.");
      if (home && there.home) {
        seatAgain(room, seat, keyHash, home);
        return { answer: "in" };
      }
      if (!doors.has(id)) doors.set(id, new Map());
      const door = doors.get(id);
      const known = door.get(keyHash);
      if (!known && door.size >= MOST_ASKING)
        throw new Refusal(429, "Too many people are asking. Wait a minute.");
      const who = known ?? { id: token(6), seat, home, refused: false };
      clearTimeout(who.timer);
      who.timer = setTimeout(() => {
        if (door.delete(keyHash)) tell({ id });
      }, ASK_LASTS).unref();
      door.set(keyHash, who);
      if (!known) tell({ id });
      return { answer: who.refused ? "no" : "wait" };
    },
    act(id, key, action, input) {
      const { room, p } = enter(id, key);
      if (!Object.hasOwn(ACTIONS, action))
        throw new Refusal(404, "There is no such action.");
      if (p === null)
        throw new Refusal(403, "You are watching. Only players can do that.");
      // A browser that got no answer sends the same request again.
      const mark =
        typeof input.once === "string" ? `${hash(key)}.${input.once}` : null;
      if (mark && answered.has(mark)) return look(room, p);
      const next = ACTIONS[action](room, p, input);
      if (mark) remember(mark, true);
      const seat = seatOf(next, hash(key));
      // Somebody who let another browser take their own seat has none now.
      return look(next, seat < 0 ? null : seat);
    },
    /**
     * Answers with one seat's view as soon as the table differs from `since`,
     * or with null when nothing happened for a while. `signal` ends the wait.
     */
    async wait(id, key, since, signal) {
      const { p } = enter(id, key);
      const depart = p === null ? null : arrive(id, hash(key));
      try {
        if (Number(since) === stamp(id)) {
          let wake;
          const changed = new Promise((done) => (wake = done));
          const timer = setTimeout(wake, LONGEST_POLL);
          if (!waiting.has(id)) waiting.set(id, new Set());
          waiting.get(id).add(wake);
          signal.addEventListener("abort", wake);
          await changed;
          clearTimeout(timer);
          waiting.get(id).delete(wake);
        }
        if (signal.aborted || Number(since) === stamp(id)) return null;
        const now = enter(id, key);
        return look(now.room, now.p);
      } finally {
        depart?.();
      }
    },
    /** Shows everybody the table again, for when the address changed. */
    refresh() {
      for (const id of [...waiting.keys()]) tell({ id });
    },
    close() {
      clearInterval(everySecond);
      for (const list of [...present.values(), ...doors.values()])
        for (const { timer } of list.values()) clearTimeout(timer);
      for (const id of clocks) store.save(store.load(id)); // the time so far
    },
  };
}
export { RuleError };
