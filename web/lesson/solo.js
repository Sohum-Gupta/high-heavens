// The guided first game for one person: the other side moves by itself. It has
// the interface of the tables in net.js, and is not kept: it takes minutes, and
// must not replace a game that is waiting to go on.
import { actorOf } from "../../game/engine.js";
import { redo, startSession, undo } from "../../game/history.js";
import { lessonGame, moveFor, play, stepsFor, viewFor } from "../../game/lesson.js";
import { newTable } from "../net.js";

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
/** How long somebody takes to read this, in milliseconds. */
const reading = (text) => 900 + text.split(" ").length * 270;

/** `me` is the seat to learn on. `settled` is waited for before the other side moves. */
export function createLesson({ me = 0, name = "", settled = async () => {} } = {}) {
  let session = startSession(lessonGame(me));
  let left = false;
  let hurry = () => {};
  const steps = stepsFor(me);
  const players = [0, 1].map((seat) => ({
    name: (seat === me && name) || null, // then the table calls it by its side
    host: true,
    here: true,
    computer: seat === me ? null : "lesson",
  }));
  const look = () => {
    const { game } = session;
    const mine = actorOf(game) === me;
    return {
      status: game.result ? "over" : "playing",
      view: viewFor(game, me),
      canUndo: mine && session.undo.length > 0,
      canRedo: mine && session.redo.length > 0,
      move: session.revision,
    };
  };
  const table = newTable({
    online: false, id: null, problem: null, clock: null, chat: [], asks: [], rematch: null, link: null, reach: null,
    line: { up: true, since: Date.now() },
    me,
    players,
    ...look(),
  });
  function show(next) {
    session = next;
    table.update(look());
    otherSide();
  }
  /** The other side makes its move once there was time to read about it. */
  async function otherSide() {
    const before = session;
    const id = moveFor(before.game, 1 - me);
    if (!id) return;
    await settled();
    await Promise.race([pause(reading(steps[before.game.lesson.at].watch)), new Promise((done) => (hurry = done))]);
    if (!left && session === before) show(play(before, 1 - me, id));
  }
  const step = (how) => async (...more) => {
    show(how(session, me, ...more));
    return true;
  };
  const nothing = async () => {};
  return Object.assign(table, {
    choose: step(play),
    undo: step(undo),
    redo: step(redo),
    /** Lets the other side move at once, for somebody who reads fast. */
    hurry: () => hurry(),
    resign: nothing,
    rematch: nothing,
    say: nothing,
    admit: nothing,
    leave() {
      left = true;
    },
  });
}
