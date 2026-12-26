// Which cards and gods want more chips than the supply has left, and how many.
// Nothing here knows a card: it asks the card for its choices again, as if the
// supply were full, so a new card needs no line of its own.
import { CARDS, isGod } from "./cards.js";
import { CHIPS, godsOf } from "./state.js";

/**
 * The kinds of chips that keep `count(state)`, the number of choices, down.
 * `needs` is the smallest number that would open up another choice.
 */
function missing(s, count) {
  const now = count(s);
  const having = (chips) => count({ ...s, chips: { ...CHIPS, ...chips } });
  if (having({}) <= now) return null;
  const short = [];
  for (const [kind, left] of Object.entries(s.chips)) {
    const few = having({ [kind]: left });
    if (few >= having({})) continue;
    let needs = left + 1;
    while (having({ [kind]: needs }) <= few) needs++;
    short.push({ kind, needs, left });
  }
  return { short, some: now > 0 };
}

/**
 * For the cards in a seat's hand and the abilities of its gods:
 * { [card]: { short: [{ kind, needs, left }], some } }. With `some`, other
 * targets are still possible.
 */
export function shortages(s, seat) {
  const found = {};
  const note = (id, count) => {
    const lack = missing(s, count);
    if (lack) found[id] = lack;
  };
  for (const id of new Set(s.seats[seat].hand)) {
    const card = CARDS[id];
    if (!isGod(id)) note(id, (t) => card.options(t, seat).length);
    else {
      const needs = Object.entries({ health: card.health, ...card.needs });
      note(id, (t) => Number(needs.every(([kind, n]) => t.chips[kind] >= n)));
    }
  }
  for (const god of godsOf(s, seat)) {
    const { ability } = CARDS[god.id];
    if (ability && !god.fallen) note(god.id, (t) => ability.options(t, god).length);
  }
  return found;
}
