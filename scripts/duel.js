// Lets the computer's levels play each other, and prints who wins how often.
//
//   node scripts/duel.js hard medium 40        40 games, from seed 1
//   node scripts/duel.js hard medium 40 101    40 more, from seed 101
//
// A level is easy, medium, hard or random. Each deal is played four times over:
// with both sides and both first turns, so take a multiple of 4 games.
import { BOT_LEVELS, choose } from "../game/bot.js";
import { actorOf, createGame, play } from "../game/engine.js";
import { viewFor } from "../game/view.js";

const [one = "hard", two = "medium", games = 20, from = 1] =
  process.argv.slice(2);
for (const level of [one, two])
  if (level !== "random" && !BOT_LEVELS.includes(level))
    throw new Error(`There is no level "${level}".`);

/** The same games every time, as long as no choice runs into its limit. */
const dice = (seed) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
const time = {};
function pick(level, view, random) {
  const { choices } = view.decision;
  if (level === "random") return choices[Math.floor(random() * choices.length)].id;
  const start = performance.now();
  const id = choose(view, { level, random });
  const took = performance.now() - start;
  const t = (time[level] ??= { choices: 0, sum: 0, most: 0 });
  t.choices += 1;
  t.sum += took;
  t.most = Math.max(t.most, took);
  return id;
}

const MOST_TURNS = 300;
const count = { one: 0, two: 0, norse: 0, greek: 0, first: 0, second: 0 };
const by = {};
let turns = 0;
for (let i = 0; i < Number(games); i++) {
  const seed = Number(from) + Math.floor(i / 4);
  const levels = i % 2 ? [two, one] : [one, two];
  const first = i % 4 < 2 ? 0 : 1;
  const random = dice(seed * 4 + (i % 4) + 1);
  let s = createGame({ seed, first });
  while (!s.result && s.turn.number <= MOST_TURNS) {
    const seat = actorOf(s);
    s = play(s, seat, pick(levels[seat], viewFor(s, seat), random));
  }
  turns += s.turn.number;
  const winner = s.result?.winner ?? null;
  const how = s.result?.by ?? "not finished";
  by[how] = (by[how] ?? 0) + 1;
  if (winner === null) continue;
  count[winner === i % 2 ? "one" : "two"] += 1;
  count[winner === 0 ? "norse" : "greek"] += 1;
  count[winner === first ? "first" : "second"] += 1;
}

const share = (n) => `${n} (${((100 * n) / games).toFixed(0)}%)`;
console.log(`${games} games from seed ${from}, ${(turns / games).toFixed(1)} turns each, ended by`, by);
console.log(`${one} ${share(count.one)}, ${two} ${share(count.two)}`);
console.log(`Norse ${share(count.norse)}, Greek ${share(count.greek)}`);
console.log(`first player ${share(count.first)}, second player ${share(count.second)}`);
for (const [level, { choices, sum, most }] of Object.entries(time))
  console.log(`${level}: ${(sum / choices).toFixed(0)} ms per choice, at most ${most.toFixed(0)} ms, ${choices} choices`);
