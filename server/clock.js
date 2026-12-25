// The optional clock: each player has so many minutes for the whole game, and
// whoever uses them up loses. It runs only while both players are connected, so
// a lost line, a restart or a sleeping computer costs nobody the game.
import { RuleError } from "../game/engine.js";

/** The server counts every second. A longer gap means the computer slept. */
const LONGEST_STEP = 2000;

/** `minutes` for each player, or 0 for no clock. */
export function newClock(minutes = 0) {
  if (minutes === 0) return null;
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 180)
    throw new RuleError("A clock can be 5 to 180 minutes for each player.");
  const all = minutes * 60_000;
  return { minutes, left: [all, all], at: Date.now() };
}

/** Takes the time since the last count from `seat`, or from nobody if null. */
export function count(clock, seat, now = Date.now()) {
  const passed = Math.min(Math.max(0, now - clock.at), LONGEST_STEP);
  clock.at = now;
  if (seat !== null) clock.left[seat] = Math.max(0, clock.left[seat] - passed);
}
