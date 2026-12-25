// Crowded tables with scarce chips, where rare cards and rare meetings come up
// often. Used by scripts/fuzz.js and reference.test.js.
import { HEXES, INVOKING } from "../game/board.js";
import { CARDS, isGod } from "../game/cards.js";
import { createGame } from "../game/engine.js";
import { isOccupied, layTrap, takeChips } from "../game/state.js";

/** A repeatable die: `pick(n)` is 0 to n - 1. */
export function dice(seed) {
  let r = (seed * 7919) % 2147483647 || 1;
  return (n) => (r = (r * 48271) % 2147483647) % n;
}

export function crowdedTable(seed, pick) {
  const s = createGame({ seed });
  for (const [seat, me] of s.seats.entries()) {
    me.base = 1 + pick(30);
    for (const id of me.draw.filter(isGod).slice(0, 2 + pick(5))) {
      const free = HEXES.map((h) => h.id).filter((h) => !isOccupied(s, h));
      const god = {
        id, seat, hex: free[pick(free.length)], health: 1 + pick(CARDS[id].health),
        poison: 0, armor: pick(3), attack: pick(3), disabled: null, fallen: false,
      };
      if (["health", "armor", "attack"].some((kind) => s.chips[kind] < god[kind])) continue;
      for (const kind of ["health", "armor", "attack"]) takeChips(s, kind, god[kind]);
      s.gods[id] = god;
      me.entered += 1;
      me.draw.splice(me.draw.indexOf(id), 1);
      if (!pick(6) && s.chips.black && !INVOKING.flat().includes(god.hex)) layTrap(s, god.hex, 1);
    }
    // Some of the deck is gone already, so games end and Hel has work.
    me.discard.push(...me.draw.splice(0, pick(me.draw.length + 1)));
  }
  return s;
}

/** What sort of choice this is, such as "shot thor" or "power snare". */
export const kindOf = (c) => {
  const id = c.card ?? c.god;
  return `${c.type}${c.shot ? "+shot" : ""}${c.split ? "+split" : ""} ${id && c.type !== "discard" ? id : ""}`.trim();
};

/** Picks a choice, leaning towards the kinds that `played` counts least. */
export function pickRare(choices, played, pick) {
  const kinds = [...new Set(choices.map(kindOf))].sort((a, b) => (played[a] ?? 0) - (played[b] ?? 0));
  const kind = kinds[pick(3) ? pick(Math.min(4, kinds.length)) : pick(kinds.length)];
  const options = choices.filter((c) => kindOf(c) === kind);
  played[kind] = (played[kind] ?? 0) + 1;
  return options[pick(options.length)];
}
