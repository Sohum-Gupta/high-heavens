// Every card in the game, gathered from its pantheon. One entry holds a card's
// numbers, our own wording of what it does, and the code that does it, so a
// card is right or wrong in one place.
//
// Hooks a god may have:
//   onInvoke(s, god)              as it enters
//   needs                         extra chips it must find to enter
//   immune(s, god, how)           damage it shrugs off
//   onDamaged(s, god, by)         after damage got through its armor
//   onRange(s, god, target)       after its ranged attack
//   holds                         enemies next to it may not walk away
//   splits                        its melee damage may be shared by two targets
//   shot { range, plus, power, when }  a ranged attack it may make once a turn
//   ability { cost, once, options, use }  what its owner may choose to do
//     once: "turn" or "game"
// Powers have a cost and the same options and use as an ability.
//
// `options` lists keys; `use` gets the chosen one. A `use` that needs another
// choice returns a task, { step, ... }: the engine then offers the options of
// `steps[step]`, and "done" as well where the step is `optional`.
import { GREEK } from "./pantheons/greek.js";
import { NORSE } from "./pantheons/norse.js";

/** What a seat plays. Another pantheon is one more file and one more line. */
export const PANTHEONS = {
  norse: { name: "Norse", home: "Asgard", cards: NORSE },
  greek: { name: "Greek", home: "Mount Olympus", cards: GREEK },
};

export const CARDS = {};
for (const [pantheon, { cards }] of Object.entries(PANTHEONS))
  for (const [id, card] of Object.entries(cards))
    CARDS[id] = Object.assign(card, { id, pantheon });

export const isGod = (id) => CARDS[id].kind === "god";
export const deckOf = (pantheon) =>
  Object.values(PANTHEONS[pantheon].cards).flatMap((c) =>
    Array(c.copies ?? 1).fill(c.id),
  );
