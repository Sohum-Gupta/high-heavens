// How fast the moves are shown, and how to get past them.
import { keep, recall } from "./keep.js";

const KEY = "high-heavens-speed";
/** `times` is how fast, `pause` how much is left of the computer's pauses. */
const SPEEDS = {
  normal: { words: "normal", times: 1, pause: 1 },
  quick: { words: "quick", times: 2, pause: 0.35 },
  once: { words: "not shown", times: 1, pause: 0.25 },
};
const ORDER = Object.keys(SPEEDS);
const FLASH = 1000; // so fast that a move is over at once

/** `flat()` tells whether the map is open in place of the table. */
export function createTempo({ stage, scene, map, flat }) {
  let speed = recall(KEY);
  if (!SPEEDS[speed]) speed = "normal";
  let again = false; // a turn is shown once more, so it has to be seen
  const breaks = new Set(); // ends the pauses that somebody waits for

  function apply() {
    const { times } = SPEEDS[speed];
    // Under the map the table catches up unseen.
    stage.effects.setSpeed(flat() ? FLASH : times);
    map.setSpeed(times);
  }
  const breath = () => new Promise((done) => setTimeout(done));
  const tempo = {
    /** Whether the player wants to get past what the other side does. */
    skipping: false,
    apply,
    get words() {
      return SPEEDS[speed].words;
    },
    /** Whether a new move is to be shown as done, without acting it out. */
    get instant() {
      return tempo.skipping || (speed === "once" && !again);
    },
    next() {
      speed = ORDER[(ORDER.indexOf(speed) + 1) % ORDER.length];
      keep(KEY, speed);
      apply();
    },
    showAgain: (yes) => (again = yes),
    /** Ends the move that is being shown now, and every pause. */
    async finish() {
      for (const end of [...breaks]) end();
      stage.effects.setSpeed(FLASH);
      map.setSpeed(FLASH);
      while (stage.isBusy() || map.isBusy()) {
        scene.step(performance.now());
        await breath();
      }
      apply();
    },
    /** A pause of the computer before it goes on. */
    beat: (ms) =>
      new Promise((done) => {
        const end = () => {
          clearTimeout(timer);
          breaks.delete(end);
          done();
        };
        const timer = setTimeout(end, tempo.skipping ? 0 : ms * SPEEDS[speed].pause);
        breaks.add(end);
      }),
  };
  apply();
  return tempo;
}
