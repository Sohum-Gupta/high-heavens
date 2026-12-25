// The two armies behind the start page.
const WIDE = [
  ["odin", 0, "1,2"], ["thor", 0, "3,2"], ["tyr", 0, "2,2"], ["loki", 0, "4,1"], ["heimdallr", 0, "0,1"],
  ["zeus", 1, "1,6"], ["athena", 1, "3,6"], ["ares", 1, "2,7"], ["heracles", 1, "4,6"], ["poseidon", 1, "0,6"],
];
const TALL = [
  ["thor", 0, "3,3"], ["odin", 0, "1,3"], ["zeus", 1, "3,5"], ["athena", 1, "1,5"],
];
/** What a table shows while nobody plays: gods without rings, eye to eye. */
export function showcase(tall) {
  const gods = {};
  for (const [id, seat, hex] of tall ? TALL : WIDE)
    gods[id] = { id, seat, hex, health: 0, poison: 0, armor: 0, attack: 0, disabled: null, fallen: false };
  return { gods, ground: {}, seats: [{ base: 30 }, { base: 30 }], log: [] };
}
