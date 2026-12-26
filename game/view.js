// What one seat may see, and the only thing a client should ever be sent. The
// raw state holds both hands, both draw piles and the random seed.
import { decision } from "./engine.js";
import { shortages } from "./shortage.js";

export const viewFor = (s, seat = null) =>
  structuredClone({
    version: s.version,
    seat,
    phase: s.phase,
    turn: s.turn,
    seats: s.seats.map((p, i) => ({
      pantheon: p.pantheon,
      base: p.base,
      entered: p.entered,
      hand: i === seat ? p.hand : null,
      handCount: p.hand.length,
      drawCount: p.draw.length,
      discard: p.discard,
    })),
    gods: s.gods,
    ground: s.ground,
    snares: s.snares,
    spent: s.spent,
    chips: s.chips,
    short: seat === null || s.result ? {} : shortages(s, seat),
    decision: decision(s, seat),
    result: s.result,
    log: s.log,
  });
