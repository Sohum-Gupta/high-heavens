import { BASES, adjacent } from "../board.js";
import {
  HAND,
  addBonus,
  available,
  canBuild,
  damage,
  disable,
  enable,
  godsOf,
  groundAt,
  layTrap,
  log,
  place,
  random,
  returnChips,
  shuffle,
  standingAt,
  standingGods,
  takeChips,
  catchInSnare,
  fullHealth,
} from "../state.js";
import {
  anyHex,
  around,
  bestow,
  canDisable,
  disableGod,
  healing,
  hitHexes,
  quake,
  splash,
  targetOf,
} from "./shared.js";

const LOKI_HEALTH = 8;

export const NORSE = {
  odin: {
    kind: "god",
    name: "Odin",
    title: "Allfather",
    health: 14,
    movement: 2,
    melee: 2,
    range: 2,
    rangePower: 2,
    power: "Gungnir",
    text: "Once a turn, one of Odin's ranged attacks reaches 7 hexes.",
    shot: { range: 7 },
  },
  loki: {
    kind: "god",
    name: "Loki",
    title: "God of Fire",
    health: LOKI_HEALTH,
    movement: 4,
    melee: 2,
    range: 2,
    rangePower: 0,
    power: "Trickster",
    text: "Once a turn, raise Loki's movement, melee, range or range power by 1 until the turn ends.",
    ability: {
      cost: 0,
      once: "turn",
      // More health would do nothing: a god never has more than it came with.
      // Without an action left there is nothing to use it on.
      options: (s) =>
        s.turn.points ? ["movement", "melee", "range", "rangePower"] : [],
      use(s, god, name) {
        s.turn.boost[god.id] = name;
      },
    },
  },
  thor: {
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
    shot: { plus: 1 },
  },
  baldr: {
    kind: "god",
    name: "Baldr",
    title: "God of Light",
    health: 8,
    movement: 6,
    melee: 2,
    range: 0,
    rangePower: 0,
    power: "Frigg's Failing",
    text: "Melee attacks do not damage Baldr.",
    immune: (s, god, { melee }) => Boolean(melee),
  },
  freyr: {
    kind: "god",
    name: "Freyr",
    title: "God of Fertility",
    health: 8,
    movement: 3,
    melee: 2,
    range: 1,
    rangePower: 0,
    power: "Dancing Sword",
    text: "Freyr may split a melee attack's damage between two hexes.",
    splits: true,
  },
  tyr: {
    kind: "god",
    name: "Tyr",
    title: "God of Battle",
    health: 8,
    movement: 3,
    melee: 2,
    range: 3,
    rangePower: 3,
    power: "Spear of Tyr",
    text: "His ranged attacks also deal 1 damage to every hex next to the target.",
    onRange: splash,
  },
  hel: {
    kind: "god",
    name: "Hel",
    title: "Goddess of Helheim",
    health: 10,
    movement: 2,
    melee: 1,
    range: 2,
    rangePower: 1,
    power: "Sympathy",
    text: "Return Baldr from your discard pile to your hand.",
    ability: {
      cost: 1,
      options: (s, god) =>
        s.seats[god.seat].discard.includes("baldr") &&
        s.seats[god.seat].hand.length < HAND
          ? [""]
          : [],
      use(s, god) {
        const { discard, hand } = s.seats[god.seat];
        hand.push(...discard.splice(discard.indexOf("baldr"), 1));
        log(s, "return", { card: "baldr", seat: god.seat });
      },
    },
  },
  heimdallr: {
    kind: "god",
    name: "Heimdallr",
    title: "God of the Bifrost",
    health: 10,
    movement: 2,
    melee: 4,
    range: 0,
    rangePower: 0,
    power: "Sound the Gjallerhorn",
    text: "Once a game, when Asgard is below 10 and next to him, it gains 5 health.",
    ability: {
      cost: 0,
      once: "game",
      options: (s, god) =>
        s.seats[god.seat].base < 10 && adjacent(god.hex, BASES[god.seat])
          ? [""]
          : [],
      use(s, god) {
        s.seats[god.seat].base += 5;
        log(s, "mend", { seat: god.seat, n: 5 });
      },
    },
  },
  hodr: {
    kind: "god",
    name: "Hodr",
    title: "God of the Night",
    health: 6,
    movement: 2,
    melee: 1,
    range: 5,
    rangePower: 0,
    power: "Blind Shot",
    text: "Once a turn, Hodr makes a ranged attack with a power of 4.",
    shot: { power: 4 },
  },
  idunn: {
    kind: "god",
    name: "Idunn",
    title: "Goddess of Immortality",
    health: 8,
    movement: 4,
    melee: 1,
    range: 2,
    rangePower: 1,
    power: "Golden Apples",
    text: "Heal Idunn, or a god next to her, by 3. A fallen god stands up again.",
    ability: healing({ fallen: true }),
  },
  vidar: {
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
    onDamaged(s, god, by) {
      const foe = s.gods[by];
      if (!foe || foe === god || foe.fallen) return;
      if (s.turn.used.includes(god.id)) return;
      s.turn.used.push(god.id);
      damage(s, targetOf(foe), 1, { by: god.id });
    },
  },
  magni: {
    kind: "god",
    name: "Magni",
    title: "God of Might",
    health: 8,
    movement: 4,
    melee: 3,
    range: 3,
    rangePower: 2,
    power: "Thor's Hammer",
    text: "Once a turn, while Thor stands on the board, one of Magni's ranged attacks hits for 1 more.",
    shot: { plus: 1, when: (s) => s.gods.thor?.fallen === false },
  },

  valkyrie: {
    kind: "power",
    name: "Flight of the Valkyrie",
    cost: 1,
    text: "Deal 4 damage to every enemy god and 1 to each of your own.",
    options: (s) => (standingGods(s).length ? [""] : []),
    use(s, seat) {
      for (const god of standingGods(s))
        damage(s, targetOf(god), god.seat === seat ? 1 : 4);
    },
  },
  doubleAxe: {
    kind: "power",
    name: "Double Bladed Axe",
    cost: 1,
    text: "Give one god 2 attack bonuses.",
    ...bestow("attack", 2),
  },
  battleAxe: {
    kind: "power",
    name: "Battle Axe",
    cost: 1,
    text: "Give one god 1 attack bonus.",
    ...bestow("attack", 1),
  },
  armored: {
    kind: "power",
    name: "Armored",
    cost: 1,
    text: "Give one god 1 armor.",
    ...bestow("armor", 1),
  },
  ringOfFire: {
    kind: "power",
    name: "Brynhildr's Ring of Fire",
    cost: 1,
    text: "Disable any god for a round. Every hex next to it takes 2 damage.",
    options: (s) =>
      standingGods(s)
        .filter(canDisable(s))
        .map((g) => g.hex),
    use(s, seat, hex) {
      disableGod(s, hex, seat);
      hitHexes(s, around(hex), 2);
    },
  },
  snare: {
    kind: "power",
    name: "Skadi's Snare",
    cost: 1,
    text: "Lay a trap of 4 on a hex. A god caught in it is trapped and gets 1 poison.",
    options: (s) =>
      available(s, "black", 4)
        ? anyHex()
            .filter((hex) => canBuild(hex) && !groundAt(s, hex).arch)
            .filter((hex) => !standingAt(s, hex) || available(s, "poison", 1))
        : [],
    use(s, seat, hex) {
      layTrap(s, hex, 4);
      s.snares.push(hex);
      const god = standingAt(s, hex);
      if (god) catchInSnare(s, god);
    },
  },
  disable: {
    kind: "power",
    name: "Disable",
    cost: 1,
    text: "Disable one enemy god for a round.",
    options: (s, seat) =>
      standingGods(s)
        .filter((g) => g.seat !== seat)
        .filter(canDisable(s))
        .map((g) => g.hex),
    use: (s, seat, hex) => disableGod(s, hex, seat),
  },
  morph: {
    kind: "power",
    name: "Loki's Morph",
    cost: 1,
    text: "Loki, at full health, takes the place and the bonuses of one of your standing gods. He may come from your hand, draw pile, discard pile or the board.",
    options: (s, seat) =>
      godsOf(s, seat)
        .filter((g) => !g.fallen && g.id !== "loki")
        .filter(
          (g) =>
            s.chips.health + g.health + (s.gods.loki?.health ?? 0) >=
            LOKI_HEALTH,
        )
        .map((g) => g.hex),
    use(s, seat, hex) {
      const old = standingAt(s, hex);
      const me = s.seats[seat];
      for (const pile of [me.hand, me.draw, me.discard]) {
        const at = pile.indexOf("loki");
        if (at < 0) continue;
        pile.splice(at, 1);
        if (pile === me.draw) shuffle(s, pile);
        me.entered += 1;
      }
      const loki = (s.gods.loki ??= {
        id: "loki",
        seat,
        hex,
        health: 0,
        poison: 0,
        armor: 0,
        attack: 0,
        disabled: null,
        fallen: false,
      });
      // The replaced god leaves with its health and poison, not its bonuses.
      returnChips(s, "health", old.health);
      returnChips(s, "poison", old.poison);
      delete s.gods[old.id];
      me.discard.push(old.id);
      log(s, "morph", { god: "loki", for: old.id, hex });
      takeChips(s, "health", fullHealth(loki) - loki.health);
      loki.health = fullHealth(loki);
      loki.fallen = false;
      for (const kind of ["armor", "attack"]) {
        returnChips(s, kind, old[kind]);
        addBonus(s, loki, kind, old[kind]);
      }
      if (old.disabled !== null) {
        const by = old.disabled;
        enable(s, old);
        disable(s, loki, by);
      }
      if (loki.hex !== hex) place(s, loki, hex);
      else catchInSnare(s, loki);
    },
  },
  odinsEye: {
    kind: "power",
    name: "Odin's Eye",
    cost: 1,
    text: "Look at two random cards from your opponent's hand. Discard one and give the other back.",
    options: (s, seat) => (s.seats[1 - seat].hand.length ? [""] : []),
    use(s, seat) {
      const rest = [...s.seats[1 - seat].hand];
      const cards = [];
      while (cards.length < 2 && rest.length)
        cards.push(...rest.splice(Math.floor(random(s) * rest.length), 1));
      return { step: "discard", cards };
    },
    steps: {
      discard: {
        options: (s, { cards }) => [...new Set(cards)],
        use(s, { seat }, card) {
          const { hand, discard } = s.seats[1 - seat];
          discard.push(...hand.splice(hand.indexOf(card), 1));
          log(s, "discard", { seat: 1 - seat, card });
        },
      },
    },
  },
  berserk: {
    kind: "power",
    name: "Berserk",
    copies: 2,
    cost: 1,
    text: "Every attack your gods make this turn hits for 2 more.",
    options: () => [""],
    use(s) {
      s.turn.fury += 2;
    },
  },
  norseEarthquake: {
    kind: "power",
    name: "Earthquake",
    cost: 1,
    text: "Deal 3 damage to a hex and 3 to every hex next to it.",
    ...quake(3, 3),
  },
};
