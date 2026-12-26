// The guided first game: a short battle that is set up and played by the real
// rules, where each side is told what to do and why. One person plays it with
// the other side moving by itself, or two learn together online, one on each.
//
// A step is one of these:
//   id      the one choice that is offered. `say` is for the side that makes it,
//           `todo` lists its clicks, and `watch` tells the other side
//   free    the side may do what it likes until its turn is over; `id` is what
//           happens there when nobody is at that seat
//   goal    a riddle: the side has to win before its turn is over
//   pause   something to read. It goes on when everybody at the table has read it
// `scene` sets up the table for a step. With `only`, a step is just for the side
// that has it: whoever learns alone does not watch the other side's riddle.
//
// Where a lesson stands is kept in the game itself (`game.lesson`), so that undo,
// saving and the server need to know nothing about it. Every other game goes
// through `play` and `viewFor` here untouched.
import { CARDS } from "./cards.js";
import * as history from "./history.js";
import { RuleError, addBonus, log, newState, takeChips } from "./state.js";
import { viewFor as plainView } from "./view.js";

export const NEXT = "lesson:next";
export const AGAIN = "lesson:again";

// ------------------------------------------------------------- Positions

/**
 * A table where `seat` begins its turn. `hands` and `draws` name the cards each
 * side holds and draws next; `gods` are [id, hex, what is special about them].
 */
function position({ seat, number, points = 3, hands, draws = [[], []], gods = [], homes = [30, 30], discards = [[], []] }) {
  const s = newState({ first: seat });
  Object.assign(s.turn, { number, points });
  s.seats.forEach((me, i) => {
    const take = (id) => {
      const at = me.draw.indexOf(id);
      if (at < 0) throw new Error(`${id} is used twice in the lesson`);
      return me.draw.splice(at, 1)[0];
    };
    me.hand = hands[i].map(take);
    me.discard = discards[i].map(take);
    me.base = homes[i];
    const top = draws[i].map(take);
    for (const [id, hex, { armor = 0, attack = 0, ...more } = {}] of gods) {
      if (CARDS[id].pantheon !== me.pantheon) continue;
      take(id);
      const god = { id, seat: i, hex, health: CARDS[id].health, poison: 0, armor: 0, attack: 0, disabled: null, fallen: false, ...more };
      takeChips(s, "health", god.health);
      s.gods[id] = god;
      addBonus(s, god, "armor", armor);
      addBonus(s, god, "attack", attack);
      me.entered += 1;
    }
    me.draw.unshift(...top);
  });
  s.log = [];
  log(s, "turn", { seat, number });
  return s;
}

const opening = () =>
  position({
    seat: 0,
    number: 1,
    points: 2,
    hands: [["thor", "doubleAxe", "odin", "disable", "berserk"], ["columns", "athena", "kopis", "zeus", "pipes"]],
    draws: [["idunn", "armored", "valkyrie", "heimdallr"], ["ares", "apollo", "poseidon", "gifts"]],
  });
const lastBlow = [
  () =>
    position({
      seat: 0,
      number: 11,
      hands: [["armored", "berserk", "valkyrie", "heimdallr"], ["columns", "kopis", "hermes", "pipes", "apollo"]],
      discards: [["idunn", "disable", "doubleAxe"], ["athena", "gifts"]],
      gods: [["thor", "2,5", { health: 4, armor: 1 }], ["odin", "1,3", { health: 9 }], ["zeus", "1,7", { health: 7 }], ["ares", "3,7", { health: 5 }]],
      homes: [17, 11],
    }),
  () =>
    position({
      seat: 1,
      number: 12,
      hands: [["armored", "snare", "valkyrie", "baldr", "hodr"], ["columns", "kopis", "hermes", "pipes"]],
      discards: [["idunn", "disable", "thor", "doubleAxe"], ["athena", "gifts"]],
      gods: [["zeus", "2,3", { health: 6 }], ["ares", "2,7", { health: 8 }], ["odin", "3,1", { health: 7 }], ["heimdallr", "1,4", { health: 8 }]],
      homes: [12, 14],
    }),
];

// ----------------------------------------------------------------- Steps

const N = 0;
const G = 1;
export const STEPS = [
  {
    pause: true,
    scene: opening,
    title: "Two homes, one war",
    say: [
      "Asgard is your home, and the arrow shows theirs, Olympus. Each has 30 health. Bring theirs to 0 and you win.",
      "Olympus is your home, and the arrow shows theirs, Asgard. Each has 30 health. Bring theirs to 0 and you win.",
    ],
    point: ["2,8", "2,1"],
    button: "Begin",
  },
  // The Norse, turn 1
  {
    seat: N,
    id: "invoke:thor:3,0",
    title: "Bring in a god",
    say: "The lightning at the top counts your actions: 3 in a turn, but only 2 in the very first. A god costs one.",
    todo: ["Click Thor's card.", "Click the lit hex behind Asgard."],
    watch: "The Norse begin. In the very first turn of a game there are only 2 actions, later always 3. Bringing in a god costs one.",
  },
  {
    seat: N,
    id: "invoke:odin:2,0",
    title: "Never alone",
    say: "Gods may not leave the hexes behind their home until two of them have come. So bring in Odin as well.",
    todo: ["Click Odin's card.", "Click the lit hex."],
    watch: "A second god follows. Until two have come, none may leave the hexes behind its home.",
  },
  {
    seat: N,
    id: "discard:disable",
    title: "Throw away what does not help",
    say: "No actions are left. Before you pass, you may throw away cards to make room for new ones. Disable is no use yet: there is no enemy god to aim at.",
    todo: ["Click Disable to throw it away."],
    watch: "At the end of a turn you may throw away cards you do not need, to make room for new ones. They do not come back.",
  },
  {
    seat: N,
    id: "draw",
    title: "Pass the turn",
    say: "You draw back up to 5 cards. Your pile is never shuffled again, so every card comes only once.",
    todo: ["Click Pass the turn."],
    watch: "Then they draw back up to 5 cards. No pile is ever shuffled again, so every card comes only once.",
  },
  // The Greeks, turn 2
  {
    seat: G,
    id: "invoke:athena:3,8",
    title: "Bring in a god",
    say: "The lightning at the top counts your 3 actions. A god costs one, and Athena even brings 2 armor.",
    todo: ["Click Athena's card.", "Click the lit hex behind Olympus."],
    watch: "Athena enters with 2 armor. That is the shield on her name.",
  },
  {
    seat: G,
    id: "invoke:zeus:2,9",
    title: "Never alone",
    say: "Gods may not leave the hexes behind their home until two of them have come. So bring in Zeus as well.",
    todo: ["Click Zeus's card.", "Click the lit hex."],
    watch: "Zeus comes too. Now the Greeks may walk out as well.",
  },
  {
    seat: G,
    id: "move:athena:2,6",
    title: "Walk",
    say: "The two feet on Athena's card say how far she walks: 3 hexes. Standing gods and homes are in the way.",
    todo: ["Click Athena.", "Click the lit hex."],
    watch: "Athena walks 3 hexes towards you. The two feet on a card say how far a god can go.",
  },
  {
    seat: G,
    id: "end",
    title: "End your turn",
    say: "All 3 actions are used. You could still use a power that costs none, but you do not need one now.",
    todo: ["Click End turn."],
    watch: "Their 3 actions are used up.",
  },
  {
    seat: G,
    id: "draw",
    title: "Draw and pass",
    say: "Here you may throw away cards you do not want. Keep yours this time, and draw back up to 5. Your pile is never shuffled again.",
    todo: ["Click Pass the turn."],
    watch: "They draw back up to 5 cards. Then it is your turn.",
  },
  // The Norse, turn 3
  {
    seat: N,
    id: "move:thor:2,3",
    title: "Walk",
    say: "Now you have 3 actions. The two feet on Thor's card say how far he walks: up to 4 hexes. Get him near Athena.",
    todo: ["Click Thor.", "Click the lit hex."],
    watch: "Thor comes closer. One action.",
  },
  {
    seat: N,
    id: "power:doubleAxe:2,3",
    title: "Play a power",
    say: "Cards without a god on them are powers. Most cost one action, work once and are gone. This one adds 2 to every hit of one god.",
    todo: ["Click the Double Bladed Axe.", "Click Thor."],
    watch: "A power card. It costs one action and is gone after that, but Thor now hits for 2 more.",
  },
  {
    seat: N,
    id: "shot:thor:2,6",
    title: "Throw the hammer",
    say: "Thor strikes up to 3 hexes away. His hammer hits for 4, the axe adds 2, and Athena's armor takes 2 off: 4 damage.",
    todo: ["Click Thor.", "Click Athena."],
    watch: "Thor throws his hammer: 4, and 2 for the axe. Her armor takes 2 off every hit, so 4 get through.",
  },
  {
    seat: N,
    id: "draw",
    title: "Pass the turn",
    say: "Athena is down to 4 health. Your actions are used up, so draw and pass. Then she strikes back.",
    todo: ["Click Pass the turn."],
    watch: "Now it is your turn. Strike back!",
  },
  // The Greeks, turn 4
  {
    seat: G,
    id: "move:athena:2,4",
    title: "Get close",
    say: "Athena is hurt, but Thor has no armor. The sword on her card is her melee hit: 3. For that she has to stand next to him.",
    todo: ["Click Athena.", "Click the lit hex beside Thor."],
    watch: "Athena steps next to Thor.",
  },
  {
    seat: G,
    id: "melee:athena:2,3",
    title: "Strike",
    say: "He has nothing to stop her. All 3 damage go through.",
    todo: ["Click Athena.", "Click Thor."],
    watch: "She hits him for 3. Thor has no armor to stop it.",
  },
  {
    seat: G,
    id: "melee:athena:2,3",
    title: "And again",
    say: "You may spend your actions on the same thing as often as you like. Strike once more.",
    todo: ["Click Thor again."],
    watch: "And again. The same action may be used more than once.",
  },
  {
    seat: G,
    id: "end",
    title: "End your turn",
    say: "Thor has 2 health left. One more hit would have felled him.",
    todo: ["Click End turn."],
    watch: "Thor has only 2 health left.",
  },
  {
    seat: G,
    id: "draw",
    title: "Pass the turn",
    say: "Draw back up to 5. Then see what Thor makes of it.",
    todo: ["Click Pass the turn."],
    watch: "Your turn comes just in time.",
  },
  // The Norse, turn 5
  {
    seat: N,
    id: "shot:thor:2,4",
    title: "Fell her",
    say: "Thor has 2 health left. Athena has 4, and that is just what the hammer does through her armor. It works on a god next to him too, but only once a turn.",
    todo: ["Click Thor.", "Click Athena."],
    watch: "The hammer once more, for just the 4 health she had left.",
  },
  {
    seat: N,
    id: "acquire:thor:2,4:2+0",
    title: "Take what she dropped",
    say: "A god without health falls, and drops its armor and attack rings. Whoever stands beside them may pick them up.",
    todo: ["Click Thor.", "Click the lit hex with her armor."],
    watch: "Athena falls. Her armor lies there, and Thor puts it on: 2 less from every hit.",
  },
  {
    seat: N,
    free: true,
    id: "invoke:idunn:3,0",
    title: "One action for you",
    say: "Do what you like with it. Click a god or a card and see what lights up. Undo takes it back.",
    hint: "Idunn would be a good choice: she heals the gods next to her.",
    watch: "One action is left, and the Norse choose for themselves.",
  },
  {
    pause: true,
    title: "That is how a turn goes",
    say: [
      "Bring in gods, move, strike, play powers. Now skip ahead: some turns later, both homes are badly hurt.",
      "Bring in gods, move, strike, play powers. Now skip ahead: some turns later, both homes are badly hurt.",
    ],
    button: "Some turns later",
  },
  // The last blow, once for each side
  {
    seat: N,
    goal: true,
    only: true,
    scene: lastBlow[N],
    title: "Bring down Olympus",
    say: "It has 11 health left, and you have 3 actions. It can fall this very turn. Find out how.",
    hints: [
      "Thor's hammer hits for 4 and his other throws for 3. That is 10, one short. Is there a card that makes every hit harder?",
      "Play Berserk first: every attack hits for 2 more. Then Thor throws his hammer at Olympus for 6, and strikes it once more for 5.",
    ],
    way: ["power:berserk:", "shot:thor:2,8", "range:thor:2,8"],
    failed: "Olympus still stands, with # health left. Try it another way.",
    watch: "A riddle for the Norse: they have to bring Olympus down in this one turn. Yours comes next.",
  },
  {
    pause: true,
    only: true,
    together: true,
    title: "Olympus falls",
    say: [
      "Well done. Now the Greeks get their chance: in their battle, Asgard is nearly down.",
      "That was the Norse riddle. Now it is your turn: in your battle, Asgard is nearly down.",
    ],
    button: "Go on",
  },
  {
    seat: G,
    goal: true,
    only: true,
    scene: lastBlow[G],
    title: "Bring down Asgard",
    say: "It has 12 health left, and you have 3 actions. It can fall this very turn. Find out how.",
    hints: [
      "Zeus stands in front, but Ares hits harder: 4 from 3 hexes away. Read what Zeus can do. It costs no action.",
      "Let Zeus trade places with Ares, which is free. Then Ares strikes Asgard three times, for 4 each.",
    ],
    way: ["ability:zeus:2,7", "range:ares:2,1", "range:ares:2,1", "range:ares:2,1"],
    failed: "Asgard still stands, with # health left. Try it another way.",
    watch: "Now a riddle for the Greeks: they have to bring Asgard down in this one turn.",
  },
];

/** The steps for whoever learns alone on `seat`, or for two when it is null. */
export const stepsFor = (alone) =>
  alone === null ? STEPS : STEPS.filter((step) => !step.only || (!step.together && step.seat === alone));

// ---------------------------------------------------------------- Playing

const stepOf = (game) => stepsFor(game.lesson.alone)[game.lesson.at] ?? null;

/** A lesson from its beginning. `alone` is the only seat with a person, or null. */
export function lessonGame(alone = null) {
  return Object.assign(STEPS[0].scene(), { lesson: { at: 0, alone, ready: [], tries: 0, missed: false } });
}

/** Goes on to the next step, on the same table unless that step has its own. */
function forward(game) {
  const lesson = { ...game.lesson, at: game.lesson.at + 1, ready: [], tries: 0, missed: false };
  const next = stepsFor(lesson.alone)[lesson.at];
  if (next?.scene) return Object.assign(next.scene(), { lesson });
  // A riddle that is solved in the middle does not end the lesson.
  return { ...game, lesson, result: next ? null : game.result };
}

/** What a choice of the rules does to the lesson. */
function onward(game, step) {
  if (step.goal && !game.result) return game.phase === "actions" ? game : { ...game, lesson: { ...game.lesson, missed: true } };
  if (step.free && game.phase === "actions") return game;
  return forward(game);
}

/** Like the `play` of history.js, for a lesson as well as for any other game. */
export function play(session, seat, id) {
  const { game } = session;
  if (!game.lesson) return history.play(session, seat, id);
  const step = stepOf(game);
  const fresh = (next) => ({ ...history.startSession(next), revision: session.revision + 1 });
  if (step?.pause && id === NEXT) {
    const { alone, ready } = game.lesson;
    const all = [...new Set([...ready, seat])];
    if (alone === null && all.length < 2) return fresh({ ...game, lesson: { ...game.lesson, ready: all } });
    return fresh(forward(game));
  }
  if (step?.goal && id === AGAIN && seat === step.seat)
    return fresh(Object.assign(step.scene(), { lesson: { ...game.lesson, missed: false, tries: game.lesson.tries + 1 } }));
  if (!allowed(step, game.lesson, seat, id)) throw new RuleError("The lesson has something else in mind now.");
  const next = history.play(session, seat, id);
  const after = onward(next.game, step);
  return { ...next, game: after, undo: after.lesson.at !== game.lesson.at && step.goal ? [] : next.undo };
}

function allowed(step, lesson, seat, id) {
  if (!step || step.pause || seat !== step.seat || lesson.missed) return false;
  return step.goal || step.free || id === step.id;
}

/** Like the `viewFor` of view.js. A lesson only shows the choices it is about. */
export function viewFor(game, seat = null) {
  const view = plainView(game, seat);
  if (!game.lesson) return view;
  const step = stepOf(game);
  view.lesson = structuredClone(game.lesson);
  view.decision.choices = view.decision.choices.filter(({ id }) => allowed(step, game.lesson, seat, id));
  if (!view.decision.choices.length) view.decision = { kind: "wait", choices: [] };
  return view;
}

/** The choice that a lesson makes by itself where nobody sits, or null. */
export function moveFor(game, seat) {
  const step = stepOf(game);
  if (!step || step.seat !== seat || step.goal) return null;
  const { choices } = viewFor(game, seat).decision;
  return (choices.find((c) => c.id === step.id) ?? choices.find((c) => c.type === "end"))?.id ?? null;
}
