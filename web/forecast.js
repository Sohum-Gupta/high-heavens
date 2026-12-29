// What a choice would do. The rules themselves play it on a copy of what this
// seat can see, so armor, splashes and special powers are all counted.
import { act } from "../game/engine.js";

/** Stands for a draw pile nobody may look into. */
const UNKNOWN = ["thor"];

/** What everybody would lose or win back by a choice: `gods` maps ids to it, `homes` counts what each loses. */
export function tally(view, choice) {
  const gods = new Map();
  const homes = [0, 0];
  const of = (id) => gods.get(id) ?? gods.set(id, { n: 0, falls: false }).get(id);
  for (const e of forecast(view, choice)) {
    if (e.type === "damage" && e.n) of(e.god).n -= e.n;
    else if (e.type === "heal") of(e.god).n += e.n;
    else if (e.type === "fall") of(e.god).falls = true;
    else if (e.type === "base") homes[e.seat] += e.n;
    else if (e.type === "mend") homes[e.seat] -= e.n;
  }
  return { gods, homes };
}

/** The events a choice would cause. Chance and hidden cards are left out. */
export function forecast(view, choice) {
  const { gods, ground, snares, spent, chips, turn, seats, decision } = view;
  const s = structuredClone({ gods, ground, snares, spent, chips, turn, seats, task: decision.task ?? null });
  for (const seat of s.seats) Object.assign(seat, { hand: seat.hand ?? [], draw: [...UNKNOWN] });
  Object.assign(s, { phase: "actions", rng: 0, result: null, log: [] });
  act(s, choice);
  return s.log;
}
