// Plays random games and checks the state after every choice.
import { actorOf, createGame, decision, play } from "../game/engine.js";
import { check } from "../game/invariants.js";

const games = Number(process.argv[2] ?? 200);
const ends = {};
let steps = 0;
for (let seed = 1; seed <= games; seed++) {
  let s = createGame({ seed });
  let r = seed;
  const pick = (n) => (r = (r * 48271) % 2147483647) % n;
  let n = 0;
  while (!s.result && n++ < 3000) {
    const seat = actorOf(s);
    const { choices } = decision(s, seat);
    if (new Set(choices.map((c) => c.id)).size !== choices.length)
      throw new Error(`seed ${seed}: the same choice twice`);
    // Random players rarely hurt anybody, so lean towards attacks.
    const hits = choices.filter((c) => /melee|range|invoke|power/.test(c.type));
    const from = hits.length && pick(2) ? hits : choices;
    s = play(s, seat, from[pick(from.length)].id);
    const wrong = check(s);
    if (wrong.length) throw new Error(`seed ${seed}, step ${n}: ${wrong}`);
  }
  steps += n;
  const end = s.result ? `${["Norse", "Greek"][s.result.winner] ?? "nobody"} by ${s.result.by}` : "unfinished";
  ends[end] = (ends[end] ?? 0) + 1;
}
console.log(`${games} games, ${steps} choices, no broken states`, ends);
