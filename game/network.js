// A small neural network that says how likely a position is to be won. It
// learned that from practice games: docs/computer.md.
//
//   479 numbers of features.js, 64 cells, 16 cells, one answer
import { SIZE, emitCards, features } from "./features.js";
import { WEIGHTS } from "./weights.js";

function unpack({ step, data }) {
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const list = new Float32Array(bytes.length / 2);
  for (let i = 0; i < list.length; i++)
    list[i] = view.getInt16(2 * i, true) * step;
  return list;
}
const list = Object.fromEntries(
  Object.entries(WEIGHTS).map(([name, packed]) => [name, unpack(packed)]),
);
const { seen, seenBias, mixed, mixedBias, told, toldBias, straight } = list;
const FIRST = seenBias.length;
const SECOND = mixedBias.length;
if (straight.length !== SIZE) throw new Error("These weights do not fit.");

const cells = new Float32Array(FIRST);
let sum = 0;
function emit(i, x) {
  sum += straight[i] * x;
  for (let k = 0, at = i * FIRST; k < FIRST; k++) cells[k] += seen[at + k] * x;
}

/** What a set of cards adds is the same every time, so it is kept. */
const known = {};
function cards(at, seat, set) {
  const group = (known[2 * at + seat] ??= new Map());
  let adds = group.get(set);
  if (!adds) {
    if (group.size > 20000) group.clear();
    adds = new Float32Array(FIRST + 1);
    emitCards(at, seat, set, (i, x) => {
      adds[FIRST] += straight[i] * x;
      for (let k = 0; k < FIRST; k++) adds[k] += seen[i * FIRST + k] * x;
    });
    group.set(set, adds);
  }
  for (let k = 0; k < FIRST; k++) cells[k] += adds[k];
  sum += adds[FIRST];
}

/**
 * How good a position is for `seat`, who moves or just moved: 0 is even, and
 * 1 / (1 + e^-x) is the chance to win.
 */
export function outlook(s, seat) {
  cells.set(seenBias);
  sum = toldBias[0];
  features(s, seat, emit, cards);
  for (let j = 0; j < SECOND; j++) {
    let cell = mixedBias[j];
    for (let k = 0; k < FIRST; k++)
      if (cells[k] > 0) cell += cells[k] * mixed[k * SECOND + j];
    if (cell > 0) sum += cell * told[j];
  }
  return seat ? -sum : sum; // it was trained to answer for Norse
}
