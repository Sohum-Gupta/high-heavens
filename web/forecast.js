// What a choice would do. The rules themselves play it on a copy of what this
// seat can see, so armor, splashes and special powers are all counted.
import { act } from "../game/engine.js";

/** Stands for a draw pile nobody may look into. */
const UNKNOWN = ["thor"];

/** The events a choice would cause. Chance and hidden cards are left out. */
export function forecast(view, choice) {
  const { gods, ground, snares, spent, chips, turn, seats, decision } = view;
  const s = structuredClone({ gods, ground, snares, spent, chips, turn, seats, task: decision.task ?? null });
  for (const seat of s.seats) Object.assign(seat, { hand: seat.hand ?? [], draw: [...UNKNOWN] });
  Object.assign(s, { phase: "actions", rng: 0, result: null, log: [] });
  act(s, choice);
  return s.log;
}
