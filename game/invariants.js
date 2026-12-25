// Things that must be true after every single choice.
import { CARDS, deckOf } from "./cards.js";
import { CHIPS, isOccupied, standingAt } from "./state.js";

export function check(s) {
  const problems = [];
  const gods = Object.values(s.gods);
  const ground = Object.values(s.ground);
  const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const count = {
    health: sum(gods, (g) => g.health),
    poison: sum(gods, (g) => g.poison),
    armor: sum([...gods, ...ground], (x) => x.armor),
    attack: sum([...gods, ...ground], (x) => x.attack),
    black: sum(gods, (g) => (g.disabled === null ? 0 : 1)) + sum(ground, (x) => x.trap),
    arch: sum(ground, (x) => x.arch),
  };
  for (const [kind, total] of Object.entries(CHIPS)) {
    if (count[kind] + s.chips[kind] !== total) problems.push(`${kind} chips do not add up`);
    if (s.chips[kind] < 0) problems.push(`${kind} chips below zero`);
  }
  for (const g of gods) {
    if (g.fallen !== (g.health === 0)) problems.push(`${g.id} fallen wrongly`);
    if (g.health > CARDS[g.id].health) problems.push(`${g.id} too healthy`);
    if (g.armor > 2 || g.attack > 2) problems.push(`${g.id} has too many bonuses`);
    if (!g.fallen && (standingAt(s, g.hex) !== g || !isOccupied(s, g.hex)))
      problems.push(`two gods on ${g.hex}`);
  }
  s.seats.forEach((p, seat) => {
    const all = [...p.hand, ...p.draw, ...p.discard, ...gods.filter((g) => g.seat === seat).map((g) => g.id)];
    if (all.sort().join() !== deckOf(seat).sort().join()) problems.push(`seat ${seat} lost a card`);
    if (p.hand.length > 5) problems.push(`seat ${seat} holds too many cards`);
  });
  return problems;
}
