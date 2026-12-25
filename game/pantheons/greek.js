import { BASES, NEIGHBOURS, homeward } from "../board.js";
import {
  BASE_HEALTH,
  BONUS_LIMIT,
  addBonus,
  addPoison,
  available,
  canAct,
  canBuild,
  changeGround,
  damage,
  disable,
  fallenAt,
  godsOf,
  groundAt,
  isOccupied,
  isTrapped,
  layTrap,
  log,
  perish,
  place,
  random,
  reach,
  returnChips,
  standingAt,
  standingGods,
  stat,
  strength,
  takeChips,
} from "../state.js";
import {
  canPushTo,
  pathKey,
  pulls,
  readPath,
  travel,
  walks,
} from "../travel.js";
import {
  anyHex,
  bestow,
  canDisable,
  destroyBonus,
  hasBonus,
  healing,
  quake,
  splash,
  targetOf,
} from "./shared.js";

const godsNextTo = (s, god) =>
  NEIGHBOURS[god.hex].map((hex) => standingAt(s, hex)).filter(Boolean);

/** Every way to pick one, two or three of a list. */
function upToThree(list) {
  const found = [];
  const extend = (picked, from) => {
    if (picked.length) found.push(picked);
    if (picked.length === 3) return;
    for (let i = from; i < list.length; i++)
      extend([...picked, list[i]], i + 1);
  };
  extend([], 0);
  return found;
}

export const GREEK = {
  ares: {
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
    onRange: splash,
  },
  asclepius: {
    kind: "god",
    name: "Asclepius",
    title: "God of Medicine",
    health: 8,
    movement: 3,
    melee: 1,
    range: 1,
    rangePower: 1,
    power: "Rod of Asclepius",
    text: "Heal Asclepius, or a standing god next to him, by 3.",
    ability: healing({ fallen: false }),
  },
  athena: {
    kind: "god",
    name: "Athena",
    title: "Goddess of Wisdom",
    health: 8,
    movement: 3,
    melee: 3,
    range: 3,
    rangePower: 2,
    power: "Athena's Helm",
    text: "Athena enters with 2 armor.",
    needs: { armor: 2 },
    onInvoke: (s, god) => addBonus(s, god, "armor", 2),
  },
  kronos: {
    kind: "god",
    name: "Kronos",
    title: "Lord of the Titans",
    health: 14,
    movement: 4,
    melee: 3,
    range: 1,
    rangePower: 0,
    power: "Consumption",
    text: "Consume a fallen god next to him and gain 1 attack bonus.",
    ability: {
      cost: 1,
      options: (s, god) =>
        god.attack === BONUS_LIMIT || available(s, "attack", 1)
          ? NEIGHBOURS[god.hex].filter((hex) => fallenAt(s, hex).length)
          : [],
      use(s, god, hex) {
        const [meal] = fallenAt(s, hex);
        log(s, "consume", { god: meal.id, by: god.id, hex });
        perish(s, meal);
        addBonus(s, god, "attack", 1);
      },
    },
  },
  hades: {
    kind: "god",
    name: "Hades",
    title: "God of the Underworld",
    health: 9,
    movement: 3,
    melee: 3,
    range: 2,
    rangePower: 1,
    power: "Abduct",
    text: "Pull any other god 4 hexes towards Olympus.",
    ability: {
      cost: 1,
      options: (s, me) =>
        standingGods(s)
          .filter((god) => god !== me)
          .flatMap((god) =>
            pulls(s, god, 4, BASES[me.seat]).map(
              (path) => `${god.hex}>${pathKey(path)}`,
            ),
          ),
      use(s, me, key) {
        const [from, path] = key.split(">");
        travel(s, standingAt(s, from), readPath(path));
      },
    },
  },
  apollo: {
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
    ability: {
      cost: 1,
      options: (s, god) =>
        [...reach(s, god.hex, stat(s, god, "range")).keys()].filter((hex) =>
          hasBonus(s, hex, "attack"),
        ),
      use(s, god, hex) {
        destroyBonus(s, hex, "attack");
        log(s, "destroy", { what: "attack", hex, by: god.id });
      },
    },
  },
  hephaestus: {
    kind: "god",
    name: "Hephaestus",
    title: "God of Fire",
    health: 10,
    movement: 2,
    melee: 4,
    range: 1,
    rangePower: 0,
    power: "Forge",
    text: "Give 1 armor to a god next to him.",
    ability: {
      cost: 1,
      options: (s, me) =>
        available(s, "armor", 1)
          ? godsNextTo(s, me)
              .filter((g) => g.armor < BONUS_LIMIT)
              .map((g) => g.hex)
          : [],
      use: (s, me, hex) => void addBonus(s, standingAt(s, hex), "armor", 1),
    },
  },
  heracles: {
    kind: "god",
    name: "Heracles",
    title: "Divine Hero",
    health: 11,
    movement: 3,
    melee: 3,
    range: 1,
    rangePower: 0,
    power: "Nemean Hug",
    text: "Enemy gods next to Heracles may not move away from him.",
    holds: true,
  },
  hermes: {
    kind: "god",
    name: "Hermes",
    title: "God of Heraldry",
    health: 6,
    movement: 7,
    melee: 3,
    range: 1,
    rangePower: 0,
    power: "Hermes' Heist",
    text: "Steal 1 armor or attack bonus from a god next to him, or give it 1 of his.",
    ability: {
      cost: 1,
      options: (s, me) =>
        godsNextTo(s, me).flatMap((g) =>
          ["armor", "attack"].flatMap((kind) => [
            ...(g[kind] && me[kind] < BONUS_LIMIT
              ? [`steal ${kind} ${g.hex}`]
              : []),
            ...(me[kind] && g[kind] < BONUS_LIMIT
              ? [`give ${kind} ${g.hex}`]
              : []),
          ]),
        ),
      use(s, me, key) {
        const [how, kind, hex] = key.split(" ");
        const other = standingAt(s, hex);
        const n = how === "steal" ? 1 : -1;
        me[kind] += n;
        other[kind] -= n;
        log(s, how, { god: other.id, by: me.id, what: kind, hex });
      },
    },
  },
  artemis: {
    kind: "god",
    name: "Artemis",
    title: "Goddess of the Hunt",
    health: 8,
    movement: 3,
    melee: 0,
    range: 6,
    rangePower: 2,
    power: "Hunting Traps",
    text: "Lay a trap of 1 on any hex but her own. A god on it is trapped.",
    ability: {
      cost: 1,
      options: (s, me) =>
        available(s, "black", 1)
          ? anyHex()
              .filter((hex) => canBuild(hex) && !groundAt(s, hex).arch)
              .filter((hex) => hex !== me.hex)
          : [],
      use: (s, god, hex) => layTrap(s, hex, 1),
    },
  },
  poseidon: {
    kind: "god",
    name: "Poseidon",
    title: "God of the Sea",
    health: 10,
    movement: 4,
    melee: 3,
    range: 1,
    rangePower: 0,
    power: "Trident of Poseidon",
    text: "Once a turn, hit up to three gods next to him with his melee power.",
    ability: {
      cost: 1,
      once: "turn",
      options: (s, me) =>
        upToThree(godsNextTo(s, me)).map((gods) =>
          gods.map((g) => g.hex).join("+"),
        ),
      use(s, me, key) {
        const power = strength(s, me, stat(s, me, "melee"));
        const targets = key.split("+").map((hex) => standingAt(s, hex));
        for (const god of targets)
          damage(s, targetOf(god), power, { by: me.id });
      },
    },
  },
  zeus: {
    kind: "god",
    name: "Zeus",
    title: "King of the Gods",
    health: 10,
    movement: 3,
    melee: 2,
    range: 2,
    rangePower: 3,
    power: "King of the Gods",
    text: "Once a turn, Zeus may trade hexes with another of your gods.",
    ability: {
      cost: 0,
      once: "turn",
      options: (s, me) =>
        isTrapped(s, me)
          ? []
          : godsOf(s, me.seat)
              .filter((g) => g !== me && !g.fallen && !isTrapped(s, g))
              .map((g) => g.hex),
      use(s, me, hex) {
        const other = standingAt(s, hex);
        [me.hex, other.hex] = [other.hex, me.hex];
        log(s, "swap", { god: me.id, with: other.id });
      },
    },
  },

  apparate: {
    kind: "power",
    name: "Apparate",
    cost: 1,
    text: "One god you invoke this turn may enter on any empty hex.",
    options: () => [""],
    use(s) {
      s.turn.anywhere += 1;
    },
  },
  greekEarthquake: {
    kind: "power",
    name: "Earthquake",
    cost: 1,
    text: "Deal 3 damage to a hex and 3 to every hex next to it.",
    ...quake(3, 3),
  },
  pipes: {
    kind: "power",
    name: "Pipes of Pan",
    cost: 1,
    text: "Up to three enemy gods retreat 2 hexes in a straight line towards their own side.",
    options: (s, seat) => retreats(s, seat, []),
    use: (s, seat, hex) => retreat(s, { seat, moved: [] }, hex),
    steps: {
      retreat: {
        optional: true,
        options: (s, { seat, moved }) => retreats(s, seat, moved),
        use: (s, task, hex) => retreat(s, task, hex),
      },
    },
  },
  gifts: {
    kind: "power",
    name: "Gifts of Hermes",
    cost: 1,
    text: "Move up to three of your gods up to 3 hexes each.",
    options: (s, seat) => flights(s, seat, []),
    use: (s, seat, key) => fly(s, { seat, moved: [] }, key),
    steps: {
      fly: {
        optional: true,
        options: (s, { seat, moved }) => flights(s, seat, moved),
        use: (s, task, key) => fly(s, task, key),
      },
    },
  },
  blessing: {
    kind: "power",
    name: "Hestia's Blessing",
    cost: 1,
    text: "Olympus gains 5 health, up to its starting health.",
    options: (s, seat) => (s.seats[seat].base < BASE_HEALTH ? [""] : []),
    use(s, seat) {
      const me = s.seats[seat];
      const n = Math.min(5, BASE_HEALTH - me.base);
      me.base += n;
      log(s, "mend", { seat, n });
    },
  },
  ensorcel: {
    kind: "power",
    name: "Ensorcel",
    cost: 1,
    text: "Disable one god for a round, move it 1 hex, and give it 2 poison.",
    options: (s) =>
      available(s, "poison", 2)
        ? standingGods(s)
            .filter(canDisable(s))
            .flatMap((g) => {
              const free = isTrapped(s, g)
                ? []
                : NEIGHBOURS[g.hex].filter((h) => canPushTo(s, h));
              return (free.length ? free : [g.hex]).map(
                (to) => `${g.hex}>${to}`,
              );
            })
        : [],
    use(s, seat, key) {
      const [from, to] = key.split(">");
      const god = standingAt(s, from);
      disable(s, god, seat);
      addPoison(s, god, 2);
      if (to !== from) place(s, god, to);
    },
  },
  columns: {
    kind: "power",
    name: "Hestia's Columns",
    copies: 2,
    cost: 1,
    text: "Build a column of 3 on each of two empty hexes.",
    options: (s) => (available(s, "arch", 6) ? sites(s) : []),
    use(s, seat, hex) {
      build(s, hex);
      return { step: "second" };
    },
    steps: {
      second: { options: (s) => sites(s), use: (s, task, hex) => build(s, hex) },
    },
  },
  aresArmor: {
    kind: "power",
    name: "Armor of Ares",
    cost: 1,
    text: "Give one god 2 armor.",
    ...bestow("armor", 2),
  },
  kopis: {
    kind: "power",
    name: "Massive Kopis",
    cost: 1,
    text: "Give one god 1 attack bonus.",
    ...bestow("attack", 1),
  },
  thunderbolt: {
    kind: "power",
    name: "Thunderbolt",
    cost: 1,
    text: "Deal 4 damage to a hex and 2 to every hex next to it. Armor does not help.",
    ...quake(4, 2, { pierce: true }),
  },
  sickle: {
    kind: "power",
    name: "Sickle of Kronos",
    cost: 1,
    text: "Your opponent loses two cards from their hand, picked at random.",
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

const sites = (s) =>
  anyHex().filter(
    (hex) => canBuild(hex) && !isOccupied(s, hex) && !fallenAt(s, hex).length,
  );
function build(s, hex) {
  takeChips(s, "arch", 3);
  changeGround(s, hex, "arch", 3);
  log(s, "build", { hex, n: 3 });
}

function retreats(s, seat, moved) {
  return standingGods(s)
    .filter((g) => g.seat !== seat && !moved.includes(g.id))
    .filter((g) => !isTrapped(s, g))
    .filter((g) => {
      const next = homeward(g.hex, g.seat);
      return next && canPushTo(s, next);
    })
    .map((g) => g.hex);
}
function retreat(s, { seat, moved }, hex) {
  const god = standingAt(s, hex);
  for (let i = 0; i < 2 && !isTrapped(s, god); i++) {
    const next = homeward(god.hex, god.seat);
    if (!next || !canPushTo(s, next)) break;
    place(s, god, next);
  }
  return again("retreat", seat, moved, god);
}

const flights = (s, seat, moved) =>
  godsOf(s, seat)
    .filter((g) => canAct(s, g) && !moved.includes(g.id))
    .flatMap((g) => walks(s, g, 3).map((path) => `${g.id}>${pathKey(path)}`));
function fly(s, { seat, moved }, key) {
  const [id, path] = key.split(">");
  travel(s, s.gods[id], readPath(path));
  return again("fly", seat, moved, s.gods[id]);
}

/** The same step once more, until three gods have had their turn. */
const again = (step, seat, moved, god) =>
  moved.length < 2 ? { step, moved: [...moved, god.id] } : null;
