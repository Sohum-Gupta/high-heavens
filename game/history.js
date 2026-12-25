// Undo and redo around the engine. A session is plain JSON. A player can take
// back their own choices until something cannot be taken back: a card is drawn,
// chance decides something, or the other player gets to choose.
import { RuleError, actorOf, play as step } from "./engine.js";

export const startSession = (game) => ({
  game,
  revision: 0,
  undo: [],
  redo: [],
});

export function play(session, seat, id) {
  const before = session.game;
  const game = step(before, seat, id);
  const final =
    game.result || game.rng !== before.rng || actorOf(game) !== seat;
  return {
    game,
    revision: session.revision + 1,
    undo: final ? [] : [...session.undo, before],
    redo: [],
  };
}

function travel(session, seat, from, to) {
  if (actorOf(session.game) !== seat || !session[from].length)
    throw new RuleError(`There is nothing to ${from}`);
  return {
    ...session,
    game: session[from].at(-1),
    revision: session.revision + 1,
    [from]: session[from].slice(0, -1),
    [to]: [...session[to], session.game],
  };
}
export const undo = (session, seat) => travel(session, seat, "undo", "redo");
export const redo = (session, seat) => travel(session, seat, "redo", "undo");
