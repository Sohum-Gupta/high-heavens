// Every card in the game. One entry holds a card's numbers, our own wording of
// what it does, and the code that does it, so a card is right or wrong in one
// place. `source` says where its numbers were read from.
//
// Hooks a god may have:
//   onInvoke(s, god)              as it enters
//   needs                         extra chips it must find to enter
//   onDamaged(s, god, by)         after damage got through its armor
//   onRange(s, god, target)       after its ranged attack
//   spike                         a once-a-turn bonus to a ranged attack
//   ability { cost, options, use }  what its owner may choose to do
// Powers have the same options and use as an ability.
import { NEIGHBOURS } from "./board.js";
import {
  addBonus,
  addPoison,
  available,
  changeGround,
  damage,
  disable,
  groundAt,
  isOccupied,
  log,
  random,
  reach,
  returnChips,
  standingAt,
  targetsAt,
} from "./state.js";

const NORSE = 0;
const GREEK = 1;
const standing = (s) => Object.values(s.gods).filter((g) => !g.fallen);
const targetOf = (god) => ({ kind: "god", hex: god.hex, god: god.id });

export const CARDS = {
  thor: {
    seat: NORSE,
    kind: "god",
    name: "Thor",
    title: "God of Thunder",
    health: 8,
    movement: 4,
    melee: 3,
    range: 3,
    rangePower: 3,
    power: "Mjolnir",
    text: "Once a turn, one of Thor's ranged attacks hits for 1 more.",
    source: "rulebook",
    spike: 1,
  },
  vidar: {
    seat: NORSE,
    kind: "god",
    name: "Vidar",
    title: "God of Vengeance",
    health: 8,
    movement: 5,
    melee: 3,
    range: 0,
    rangePower: 0,
    power: "Vidar's Vengeance",
    text: "Once a turn, a god that damages Vidar takes 1 damage.",
    source: "photo",
    onDamaged(s, god, by) {
      const foe = s.gods[by];
      if (!foe || foe === god || foe.fallen) return;
      if (s.turn.used.includes("vidar")) return;
      s.turn.used.push("vidar");
      damage(s, targetOf(foe), 1, { by: "vidar" });
    },
  },
  athena: {
    seat: GREEK,
    kind: "god",
    name: "Athena",
    title: "God of Wisdom",
    health: 8,
    movement: 3,
    melee: 3,
    range: 3,
    rangePower: 2,
    power: "Athena's Helm",
    text: "Athena enters with 2 armor.",
    source: "photo",
    needs: { armor: 2 },
    onInvoke: (s, god) => addBonus(s, god, "armor", 2),
  },
  apollo: {
    seat: GREEK,
    kind: "god",
    name: "Apollo",
    title: "God of Light",
    health: 10,
    movement: 2,
    melee: 2,
    range: 3,
    rangePower: 2,
    power: "Bow of Apollo",
    text: "Destroy 1 attack bonus within range.",
    source: "photo",
    ability: {
      cost: 1,
      options: (s, god) =>
        [...reach(s, god.hex, 3).keys()].filter(
          (hex) => standingAt(s, hex)?.attack || groundAt(s, hex).attack,
        ),
      use(s, god, hex) {
        const foe = standingAt(s, hex);
        if (foe?.attack) foe.attack -= 1;
        else changeGround(s, hex, "attack", -1);
        returnChips(s, "attack", 1);
        log(s, "destroy", { what: "attack", hex, by: "apollo" });
      },
    },
  },
  ares: {
    seat: GREEK,
    kind: "god",
    name: "Ares",
    title: "God of War",
    health: 8,
    movement: 3,
    melee: 2,
    range: 3,
    rangePower: 4,
    power: "Anger of Ares",
    text: "His ranged attacks also deal 1 damage to every hex next to the target.",
    source: "photo",
    onRange(s, god, target) {
      const hit = NEIGHBOURS[target.hex].flatMap((hex) => targetsAt(s, hex));
      for (const t of hit) damage(s, t, 1, { by: "ares" });
    },
  },

  valkyrie: {
    seat: NORSE,
    kind: "power",
    name: "Flight of the Valkyrie",
    cost: 1,
    text: "Deal 4 damage to every enemy god and 1 to each of your own.",
    source: "rulebook",
    options: (s) => (standing(s).length ? [""] : []),
    use(s, seat) {
      for (const god of standing(s))
        damage(s, targetOf(god), god.seat === seat ? 1 : 4);
    },
  },
  battleAxe: {
    seat: NORSE,
    kind: "power",
    name: "Battle Axe",
    cost: 1,
    text: "Give one god 1 attack bonus.",
    source: "photo",
    options: (s) =>
      available(s, "attack", 1)
        ? standing(s)
            .filter((g) => g.attack < 2)
            .map((g) => g.hex)
        : [],
    use(s, seat, hex) {
      addBonus(s, standingAt(s, hex), "attack", 1);
    },
  },
  ensorcel: {
    seat: GREEK,
    kind: "power",
    name: "Ensorcel",
    cost: 1,
    text: "Disable one god for a round, move it 1 hex, and give it 2 poison.",
    source: "photo",
    options: (s) =>
      available(s, "poison", 2)
        ? standing(s)
            .filter((g) => g.disabled !== null || available(s, "black", 1))
            .flatMap((g) => {
              const free = NEIGHBOURS[g.hex].filter((h) => !isOccupied(s, h));
              return (free.length ? free : [g.hex]).map(
                (to) => `${g.hex}>${to}`,
              );
            })
        : [],
    use(s, seat, key, { place }) {
      const [from, to] = key.split(">");
      const god = standingAt(s, from);
      disable(s, god, seat);
      if (to !== from) place(s, god, to);
      addPoison(s, god, 2);
    },
  },
  sickle: {
    seat: GREEK,
    kind: "power",
    name: "Sickle of Kronos",
    cost: 1,
    text: "Your opponent loses two cards from their hand, picked at random.",
    source: "photo",
    options: (s, seat) => (s.seats[1 - seat].hand.length ? [""] : []),
    use(s, seat) {
      const { hand, discard } = s.seats[1 - seat];
      for (let i = 0; i < 2 && hand.length; i++) {
        const [card] = hand.splice(Math.floor(random(s) * hand.length), 1);
        discard.push(card);
        log(s, "discard", { seat: 1 - seat, card });
      }
    },
  },
};

for (const [id, card] of Object.entries(CARDS)) card.id = id;

export const isGod = (id) => CARDS[id].kind === "god";
export const deckOf = (seat) =>
  Object.values(CARDS)
    .filter((c) => c.seat === seat)
    .map((c) => c.id);
