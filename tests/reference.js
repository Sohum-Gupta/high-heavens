// The whole game a second time, written from the rulebook, the printed cards and
// docs/rulings.md, to be played beside the engine (see reference.test.js). It
// must not import anything from game/: a mistake would then be made twice.
//
// It is written to be easy to check, not to be quick. Where chance decides, it
// takes over what the engine drew, after checking that it could be drawn.

// name: health, movement, melee, range, range power
const PRINTED = {
  odin: [14, 2, 2, 2, 2], loki: [8, 4, 2, 2, 0], thor: [8, 4, 3, 3, 3],
  baldr: [8, 6, 2, 0, 0], freyr: [8, 3, 2, 1, 0], tyr: [8, 3, 2, 3, 3],
  hel: [10, 2, 1, 2, 1], heimdallr: [10, 2, 4, 0, 0], hodr: [6, 2, 1, 5, 0],
  idunn: [8, 4, 1, 2, 1], vidar: [8, 5, 3, 0, 0], magni: [8, 4, 3, 3, 2],
  ares: [8, 3, 2, 3, 4], asclepius: [8, 3, 1, 1, 1], athena: [8, 3, 3, 3, 2],
  kronos: [14, 4, 3, 1, 0], hades: [9, 3, 3, 2, 1], apollo: [10, 2, 2, 3, 2],
  hephaestus: [10, 2, 4, 1, 0], heracles: [11, 3, 3, 1, 0], hermes: [6, 7, 3, 1, 0],
  artemis: [8, 3, 0, 6, 2], poseidon: [10, 4, 3, 1, 0], zeus: [10, 3, 2, 2, 3],
};
export const printed = PRINTED;
export const DECKS = [
  "odin loki thor baldr freyr tyr hel heimdallr hodr idunn vidar magni valkyrie doubleAxe battleAxe armored ringOfFire snare disable morph odinsEye berserk berserk norseEarthquake",
  "ares asclepius athena kronos hades apollo hephaestus heracles hermes artemis poseidon zeus apparate greekEarthquake pipes gifts blessing ensorcel columns columns aresArmor kopis thunderbolt sickle",
].map((names) => names.split(" "));
const SUPPLY = { health: 60, poison: 6, armor: 8, attack: 8, black: 6, arch: 12 };

// --- the board, as drawn: "." an empty hex, "i" an invoking hex, "B" a base --
const DRAWN = [
  "  . . . . . . . .",
  " i . . . . . . . i",
  "i B . . . . . . B i",
  " i . . . . . . . i",
  "  . . . . . . . .",
];
const spots = {};
DRAWN.forEach((line, r) => {
  let c = 0;
  [...line].forEach((mark, at) => {
    if (mark !== " ") spots[`${r},${c++}`] = { r, at, mark };
  });
});
const all = Object.keys(spots);
const side = (hex) => (spots[hex].at < 9 ? 0 : 1);
const invoking = (hex) => spots[hex].mark === "i";
const homeOf = (seat) => all.find((h) => spots[h].mark === "B" && side(h) === seat);
const find = (r, at) => all.find((h) => spots[h].r === r && spots[h].at === at);
const beside = {};
for (const hex of all) {
  const { r, at } = spots[hex];
  beside[hex] = [[r, at - 2], [r, at + 2], [r - 1, at - 1], [r - 1, at + 1], [r + 1, at - 1], [r + 1, at + 1]]
    .map(([y, x]) => find(y, x)).filter(Boolean);
}
const near = (a, b) => beside[a].includes(b);
/** Steps between two hexes with nothing in the way. */
const apart = {};
for (const from of all) {
  apart[from] = { [from]: 0 };
  for (let ring = [from], n = 1; ring.length; n++) {
    ring = [...new Set(ring.flatMap((h) => beside[h]))].filter((h) => !(h in apart[from]));
    for (const h of ring) apart[from][h] = n;
  }
}

// --- the table ---------------------------------------------------------------
// gods: [{ id, seat, hex, health, poison, armor, attack, disabledBy, down }]
// on a hex: { trap, snare, arch, armor, attack }

export function fromEngine(s) {
  const t = {
    seat: s.turn.seat, points: s.turn.points, number: s.turn.number, phase: s.phase,
    used: new Set(s.turn.used), spent: new Set(s.spent), fury: s.turn.fury,
    trick: s.turn.boost.loki ?? null, anywhere: s.turn.anywhere,
    sides: s.seats.map((p) => ({ base: p.base, entered: p.entered, hand: [...p.hand], draw: [...p.draw], discard: [...p.discard] })),
    gods: Object.values(s.gods).map((g) => ({
      id: g.id, seat: g.seat, hex: g.hex, health: g.health, poison: g.poison,
      armor: g.armor, attack: g.attack, disabledBy: g.disabled, down: g.fallen,
    })),
    lying: {}, half: s.task && structuredClone(s.task), result: s.result,
  };
  for (const [hex, g] of Object.entries(s.ground)) t.lying[hex] = { ...g, snare: s.snares.includes(hex) };
  return t;
}
/** A table in one fixed form, so that two of them can be compared. */
export function summary(t) {
  const sorted = (list) => [...list].sort();
  return {
    seat: t.seat, points: t.points, number: t.number, phase: t.phase,
    used: sorted(t.used), spent: sorted(t.spent), fury: t.fury, trick: t.trick, anywhere: t.anywhere,
    sides: t.sides.map((p) => ({ ...p, hand: sorted(p.hand), discard: sorted(p.discard) })),
    gods: [...t.gods].sort((a, b) => (a.id < b.id ? -1 : 1)),
    lying: Object.fromEntries(all.filter((h) => t.lying[h]).map((h) => {
      const { armor, attack, trap, arch, snare } = t.lying[h];
      return [h, { armor, attack, trap, arch, snare }];
    })),
    half: t.half && { card: t.half.card, step: t.half.step, cards: t.half.cards, moved: t.half.moved },
    left: Object.fromEntries(Object.keys(SUPPLY).map((k) => [k, left(t, k)])),
    result: t.result,
  };
}
/** Chips still in the box: all of them, less what is on the board. */
function left(t, kind) {
  let n = SUPPLY[kind];
  for (const g of t.gods) n -= kind === "black" ? (g.disabledBy === null ? 0 : 1) : (g[kind] ?? 0);
  for (const pile of Object.values(t.lying)) n -= kind === "black" ? pile.trap : (pile[kind] ?? 0);
  return n;
}
const pile = (t, hex) => (t.lying[hex] ??= { armor: 0, attack: 0, trap: 0, arch: 0, snare: false });
function sweep(t) {
  for (const [hex, p] of Object.entries(t.lying)) {
    if (!p.trap) p.snare = false;
    if (!p.armor && !p.attack && !p.trap && !p.arch) delete t.lying[hex];
  }
}
const has = (t, hex, kind) => t.lying[hex]?.[kind] ?? 0;
const up = (t, hex) => t.gods.find((g) => g.hex === hex && !g.down);
const down = (t, hex) => t.gods.find((g) => g.hex === hex && g.down);
const god = (t, id) => t.gods.find((g) => g.id === id);
const occupied = (t, hex) =>
  spots[hex].mark === "B" || Boolean(up(t, hex)) || ["armor", "attack", "trap", "arch"].some((k) => has(t, hex, k));
const trapped = (t, g) => has(t, g.hex, "trap") > 0;
const free = (t, g) => !g.down && g.disabledBy === null && !trapped(t, g);
const number = (t, g, i) => PRINTED[g.id][i] + (g.id === "loki" && t.trick === ["", "movement", "melee", "range", "rangePower"][i] ? 1 : 0);
const loose = (t, hex) => has(t, hex, "armor") + has(t, hex, "attack");

// --- walking -----------------------------------------------------------------

/** All ends of all walks of up to `steps`: "hex" or "hex:smitten+gods". */
function ways(t, g, steps, allowed) {
  const ends = new Set();
  const been = new Set();
  (function go(at, smitten, togo) {
    const name = [...smitten].sort().join("+");
    const key = `${at}|${name}|${togo}`;
    if (been.has(key)) return;
    been.add(key);
    if (at !== g.hex || name) ends.add(name ? `${at}:${name}` : at);
    if (!togo || (at !== g.hex && has(t, at, "trap"))) return;
    for (const to of beside[at]) {
      if (!allowed(at, to)) continue;
      const fallen = down(t, to);
      go(to, fallen ? new Set([...smitten, fallen.id]) : smitten, togo - 1);
    }
  })(g.hex, new Set(), steps);
  return [...ends];
}
const walk = (t, g, steps) => {
  const hug = t.gods.find((h) => h.id === "heracles" && !h.down && h.seat !== g.seat);
  return ways(t, g, steps, (from, to) => {
    if (to !== g.hex && occupied(t, to)) return false;
    if (t.sides[g.seat].entered < 2 && invoking(from) && side(from) === g.seat && !(invoking(to) && side(to) === g.seat)) return false;
    return !(hug && near(from, hug.hex) && !near(to, hug.hex));
  });
};
/** Where a push may end: free, or a trap with nobody in it. */
const open = (t, hex) => spots[hex].mark !== "B" && !up(t, hex) && !loose(t, hex) && !has(t, hex, "arch");
function abductions(t, g, seat) {
  if (trapped(t, g)) return [];
  const goal = apart[homeOf(seat)];
  const list = ways(t, g, 4, (from, to) => goal[to] <= goal[from] && open(t, to));
  const best = Math.min(goal[g.hex] - 1, ...list.map((w) => goal[w.split(":")[0]]));
  return list.filter((w) => goal[w.split(":")[0]] === best);
}
const back = (hex, seat) => find(spots[hex].r, spots[hex].at + (seat ? 2 : -2));

// --- what can be aimed at ----------------------------------------------------

function inRange(t, from, far) {
  const reached = new Set();
  let ring = [from];
  for (let n = 0; n < far; n++) {
    const next = [];
    for (const h of ring) if (h === from || !occupied(t, h)) next.push(...beside[h]);
    ring = [...new Set(next)].filter((h) => h !== from && !reached.has(h));
    ring.forEach((h) => reached.add(h));
  }
  return [...reached];
}
/** Names: a hex for a god or base, "trap@hex", "arch@hex". */
const things = (t, hex) => [
  ...(spots[hex].mark === "B" || up(t, hex) ? [hex] : []),
  ...(has(t, hex, "trap") ? [`trap@${hex}`] : []),
  ...(has(t, hex, "arch") ? [`arch@${hex}`] : []),
];
const subsets = (list) => list.reduce((sets, x) => [...sets, ...sets.map((s) => [...s, x])], [[]]);

function shots(t, g) {
  const range = number(t, g, 3);
  if (range < 2) return [];
  const aims = (far) => inRange(t, g.hex, far).flatMap((h) => things(t, h)).filter((x) => x !== homeOf(g.seat));
  const more = g.attack + t.fury;
  const list = number(t, g, 4) + more ? aims(range).map((x) => `range:${g.id}:${x}`) : [];
  const ready = !t.used.has(g.id);
  const special = (far) => aims(far).map((x) => `shot:${g.id}:${x}`);
  if (ready && ["thor", "hodr"].includes(g.id)) list.push(...special(range));
  if (ready && g.id === "magni" && t.gods.some((x) => x.id === "thor" && !x.down)) list.push(...special(range));
  if (ready && g.id === "odin")
    // Only where the usual throw does not reach; else it would be the same.
    list.push(...special(7).filter((x) => !list.includes(x.replace("shot", "range"))));
  return list;
}
function blows(t, g) {
  const power = number(t, g, 2) + g.attack + t.fury;
  if (!power) return [];
  const aims = beside[g.hex].flatMap((h) => things(t, h)).filter((x) => x !== homeOf(g.seat));
  const list = aims.map((x) => `melee:${g.id}:${x}`);
  if (g.id === "freyr")
    for (const a of aims)
      for (const b of aims)
        if (a.slice(-3) < b.slice(-3))
          for (let n = 1; n < power; n++) list.push(`split:freyr:${a}=${n}+${b}=${power - n}`);
  return list;
}

// --- what gods and powers can do ---------------------------------------------

const patients = (t, me, fallen) =>
  t.gods.filter((g) => (g === me || near(g.hex, me.hex)) && (fallen || !g.down))
    .filter((g) => g.health < PRINTED[g.id][0] && left(t, "health") >= Math.min(3, PRINTED[g.id][0] - g.health))
    .map((g) => g.hex);
const neighbours = (t, me) => t.gods.filter((g) => !g.down && near(g.hex, me.hex));
const buildable = (hex) => spots[hex].mark === ".";
const trapSites = (t) => all.filter((h) => buildable(h) && !has(t, h, "arch"));

/** [cost, keys] of a god's own ability, where it has one to choose. */
function special(t, me) {
  const p = t.sides[me.seat];
  switch (me.id) {
    case "loki": return [0, t.used.has("loki") || !t.points ? [] : ["movement", "melee", "range", "rangePower"]];
    case "hel": return [1, p.discard.includes("baldr") && p.hand.length < 5 ? [""] : []];
    case "heimdallr": return [0, !t.spent.has("heimdallr") && p.base < 10 && near(me.hex, homeOf(0)) ? [""] : []];
    case "idunn": return [1, patients(t, me, true)];
    case "asclepius": return [1, patients(t, me, false)];
    case "kronos": return [1, me.attack === 2 || left(t, "attack") ? beside[me.hex].filter((h) => down(t, h)) : []];
    case "hades": return [1, t.gods.filter((g) => g !== me && !g.down).flatMap((g) => abductions(t, g, me.seat).map((w) => `${g.hex}>${w}`))];
    case "apollo": return [1, inRange(t, me.hex, 3).filter((h) => up(t, h)?.attack || has(t, h, "attack"))];
    case "hephaestus": return [1, left(t, "armor") ? neighbours(t, me).filter((g) => g.armor < 2).map((g) => g.hex) : []];
    case "hermes": return [1, neighbours(t, me).flatMap((g) => ["armor", "attack"].flatMap((k) => [
      ...(g[k] > 0 && me[k] < 2 ? [`steal ${k} ${g.hex}`] : []),
      ...(me[k] > 0 && g[k] < 2 ? [`give ${k} ${g.hex}`] : []),
    ]))];
    case "artemis": return [1, left(t, "black") ? trapSites(t).filter((h) => h !== me.hex) : []];
    case "poseidon": return [1, t.used.has("poseidon") ? [] : subsets(neighbours(t, me).map((g) => g.hex)).filter((s) => s.length && s.length < 4).map((s) => s.sort().join("+"))];
    case "zeus": return [0, t.used.has("zeus") || trapped(t, me) ? [] : t.gods.filter((g) => g !== me && g.seat === me.seat && !g.down && !trapped(t, g)).map((g) => g.hex)];
  }
  return [0, []];
}
const canDisable = (t, g) => g.disabledBy !== null || left(t, "black") > 0;
const give = (t, kind, n) =>
  t.gods.filter((g) => !g.down && g[kind] < 2 && left(t, kind) >= Math.min(n, 2 - g[kind])).map((g) => g.hex);
const pushable = (t, g) => !trapped(t, g) && back(g.hex, g.seat) && open(t, back(g.hex, g.seat));
const pipeable = (t, seat, moved) => t.gods.filter((g) => !g.down && g.seat !== seat && !moved.includes(g.id) && pushable(t, g)).map((g) => g.hex);
const fliers = (t, seat, moved) =>
  t.gods.filter((g) => g.seat === seat && free(t, g) && !moved.includes(g.id)).flatMap((g) => walk(t, g, 3).map((w) => `${g.id}>${w}`));
const lots = (t) => all.filter((h) => buildable(h) && !occupied(t, h) && !down(t, h));

function keysOf(t, card) {
  const me = t.sides[t.seat];
  const foe = t.sides[1 - t.seat];
  const standing = t.gods.filter((g) => !g.down);
  switch (card) {
    case "valkyrie": return standing.length ? [""] : [];
    case "doubleAxe": return give(t, "attack", 2);
    case "battleAxe": case "kopis": return give(t, "attack", 1);
    case "armored": return give(t, "armor", 1);
    case "aresArmor": return give(t, "armor", 2);
    case "ringOfFire": return standing.filter((g) => canDisable(t, g)).map((g) => g.hex);
    case "disable": return standing.filter((g) => g.seat !== t.seat && canDisable(t, g)).map((g) => g.hex);
    case "snare": return left(t, "black") >= 4 ? trapSites(t).filter((h) => !up(t, h) || left(t, "poison")) : [];
    case "morph": return standing.filter((g) => g.seat === t.seat && g.id !== "loki" && left(t, "health") + g.health + (god(t, "loki")?.health ?? 0) >= 8).map((g) => g.hex);
    case "odinsEye": case "sickle": return foe.hand.length ? [""] : [];
    case "berserk": case "apparate": return [""];
    case "norseEarthquake": case "greekEarthquake": case "thunderbolt": return all;
    case "pipes": return pipeable(t, t.seat, []);
    case "gifts": return fliers(t, t.seat, []);
    case "blessing": return me.base < 30 ? [""] : [];
    case "ensorcel": return left(t, "poison") < 2 ? [] : standing.filter((g) => canDisable(t, g)).flatMap((g) => {
      const to = trapped(t, g) ? [] : beside[g.hex].filter((h) => open(t, h));
      return (to.length ? to : [g.hex]).map((h) => `${g.hex}>${h}`);
    });
    case "columns": return left(t, "arch") >= 6 ? lots(t) : [];
  }
  throw new Error(`No rules for ${card}`);
}

/** The ids of everything the player to move may do. */
export function choices(t) {
  if (t.result) return [];
  if (t.half) return halfway(t);
  const p = t.sides[t.seat];
  if (t.phase === "discard") return [...new Set(p.hand.map((c) => `discard:${c}`)), "draw"];
  const list = ["end"];
  for (const g of t.gods.filter((x) => x.seat === t.seat && !x.down)) {
    const [cost, keys] = special(t, g);
    if (!cost || (t.points && free(t, g))) list.push(...keys.map((k) => `ability:${g.id}:${k}`));
    if (!t.points || !free(t, g)) continue;
    list.push(...walk(t, g, number(t, g, 1)).map((w) => `move:${g.id}:${w}`), ...blows(t, g), ...shots(t, g));
    for (const hex of beside[g.hex])
      for (let a = 0; a <= Math.min(2 - g.armor, has(t, hex, "armor")); a++)
        for (let b = 0; b <= Math.min(2 - g.attack, has(t, hex, "attack")); b++)
          if (a + b) list.push(`acquire:${g.id}:${hex}:${a}+${b}`);
  }
  if (!t.points) return list;
  for (const card of new Set(p.hand)) {
    if (!PRINTED[card]) list.push(...keysOf(t, card).map((k) => `power:${card}:${k}`));
    else if (left(t, "health") >= PRINTED[card][0] && (card !== "athena" || left(t, "armor") >= 2))
      for (const hex of all)
        if (!occupied(t, hex) && (t.anywhere || (invoking(hex) && side(hex) === t.seat))) list.push(`invoke:${card}:${hex}`);
  }
  return list;
}
function halfway(t) {
  const { card, moved = [], cards } = t.half;
  const pick = (keys) => keys.map((k) => `pick:${card}:${k}`);
  if (card === "columns") return pick(lots(t));
  if (card === "odinsEye") return pick([...new Set(cards)]);
  return ["done", ...pick(card === "pipes" ? pipeable(t, t.seat, moved) : fliers(t, t.seat, moved))];
}

// --- what happens ------------------------------------------------------------

function perish(t, g) {
  t.gods.splice(t.gods.indexOf(g), 1);
  t.sides[g.seat].discard.push(g.id);
}
function hurt(t, g, n) {
  g.health -= Math.min(n, g.health);
  if (g.health) return;
  const p = pile(t, g.hex);
  p.armor += g.armor;
  p.attack += g.attack;
  Object.assign(g, { armor: 0, attack: 0, poison: 0, disabledBy: null, down: true });
}
const envenom = (t, g, n) => void (g.poison += Math.min(n, left(t, "poison")));
function enter(t, g, hex) {
  const under = down(t, hex);
  if (under && under !== g) perish(t, under);
  g.hex = hex;
  if (t.lying[hex]?.snare) envenom(t, g, 1);
}
/** One hit on one thing. `from` is the attacking god, if there is one. */
function hit(t, name, n, { from = null, melee = false, pierce = false } = {}) {
  const [what, at] = name.includes("@") ? name.split("@") : [null, name];
  if (what) return void (pile(t, at)[what] -= Math.min(n, pile(t, at)[what]));
  if (spots[at].mark === "B") {
    const p = t.sides[side(at)];
    return void (p.base = Math.max(0, p.base - n));
  }
  const g = up(t, at);
  if (!g || (g.id === "baldr" && melee)) return;
  const through = pierce ? n : n - g.armor;
  if (through <= 0) return;
  hurt(t, g, through);
  if (g.id === "vidar" && from && !from.down && from !== g && !t.used.has("vidar")) {
    t.used.add("vidar");
    hit(t, from.hex, 1, { from: g });
  }
}
function blast(t, hexes, n, how) {
  for (const name of hexes.flatMap((h) => things(t, h))) hit(t, name, n, how);
}
function stroll(t, g, way) {
  const [hex, smitten] = way.split(":");
  for (const id of smitten?.split("+") ?? []) if (god(t, id)) perish(t, god(t, id));
  enter(t, g, hex);
}
const heal = (t, g) => {
  g.health = Math.min(PRINTED[g.id][0], g.health + 3);
  if (!g.down) return;
  g.down = false;
  const p = pile(t, g.hex);
  Object.assign(g, { armor: p.armor, attack: p.attack });
  p.armor = p.attack = 0;
  if (p.snare) envenom(t, g, 1);
};
const atMostTwo = (g, kind, n) => (g[kind] = Math.min(2, g[kind] + n));
const lose = (list, card) => list.splice(list.indexOf(card), 1);
function retreat(t, hex) {
  const g = up(t, hex);
  for (let i = 0; i < 2; i++) if (pushable(t, g)) enter(t, g, back(g.hex, g.seat));
  return g;
}

function ability(t, g, key) {
  const at = () => t.gods.find((x) => x.hex === key);
  switch (g.id) {
    case "loki": t.used.add("loki"); t.trick = key; break;
    case "hel": lose(t.sides[0].discard, "baldr"); t.sides[0].hand.push("baldr"); break;
    case "heimdallr": t.spent.add("heimdallr"); t.sides[0].base += 5; break;
    case "idunn": case "asclepius": heal(t, at()); break;
    case "kronos": perish(t, at()); atMostTwo(g, "attack", 1); break;
    case "hades": { const [from, way] = key.split(">"); stroll(t, up(t, from), way); break; }
    case "apollo": if (up(t, key)?.attack) up(t, key).attack--; else pile(t, key).attack--; break;
    case "hephaestus": at().armor++; break;
    case "hermes": {
      const [how, kind, hex] = key.split(" ");
      const [to, from] = how === "steal" ? [g, up(t, hex)] : [up(t, hex), g];
      to[kind]++; from[kind]--; break;
    }
    case "artemis": pile(t, key).trap++; break;
    case "poseidon": {
      t.used.add("poseidon");
      const n = 3 + g.attack + t.fury;
      for (const hex of key.split("+")) hit(t, hex, n, { from: g });
      break;
    }
    case "zeus": { t.used.add("zeus"); const other = at(); [g.hex, other.hex] = [other.hex, g.hex]; break; }
  }
}

function power(t, card, key, after) {
  const p = t.sides[t.seat];
  const foe = t.sides[1 - t.seat];
  lose(p.hand, card);
  p.discard.push(card);
  const g = up(t, key.split(">")[0]);
  const disable = () => (g.disabledBy = t.seat);
  switch (card) {
    case "valkyrie": for (const x of t.gods.filter((y) => !y.down)) hit(t, x.hex, x.seat === t.seat ? 1 : 4); break;
    case "doubleAxe": atMostTwo(g, "attack", 2); break;
    case "battleAxe": case "kopis": atMostTwo(g, "attack", 1); break;
    case "armored": atMostTwo(g, "armor", 1); break;
    case "aresArmor": atMostTwo(g, "armor", 2); break;
    case "ringOfFire": disable(); blast(t, beside[key], 2); break;
    case "disable": disable(); break;
    case "snare": pile(t, key).trap += 4; pile(t, key).snare = true; if (g) envenom(t, g, 1); break;
    case "morph": {
      let loki = god(t, "loki");
      for (const where of ["hand", "draw", "discard"]) {
        if (!p[where].includes("loki")) continue;
        lose(p[where], "loki");
        p.entered++;
        if (where === "draw") p.draw = drawn(p.draw, after.seats[t.seat].draw);
      }
      perish(t, g);
      if (!loki) t.gods.push((loki = { id: "loki", seat: t.seat, hex: null, poison: 0, armor: 0, attack: 0, disabledBy: null }));
      Object.assign(loki, { health: 8, down: false, disabledBy: g.disabledBy ?? loki.disabledBy });
      atMostTwo(loki, "armor", g.armor);
      atMostTwo(loki, "attack", g.attack);
      enter(t, loki, key);
      break;
    }
    case "odinsEye": {
      const { cards } = after.task;
      if (cards.length !== Math.min(2, foe.hand.length)) throw new Error("Odin's Eye saw another number of cards");
      const rest = [...foe.hand];
      for (const c of cards) if (rest.includes(c)) lose(rest, c); else throw new Error(`Odin's Eye saw ${c}`);
      t.half = { card, step: "discard", cards: [...cards] };
      break;
    }
    case "sickle": {
      const gone = after.seats[1 - t.seat].discard.slice(foe.discard.length);
      if (gone.length !== Math.min(2, foe.hand.length)) throw new Error("the Sickle took another number of cards");
      for (const c of gone) if (foe.hand.includes(c)) foe.discard.push(...lose(foe.hand, c)); else throw new Error(`the Sickle took ${c}`);
      break;
    }
    case "berserk": t.fury += 2; break;
    case "apparate": t.anywhere++; break;
    case "norseEarthquake": case "greekEarthquake": blast(t, [key], 3); blast(t, beside[key], 3); break;
    case "thunderbolt": blast(t, [key], 4, { pierce: true }); blast(t, beside[key], 2, { pierce: true }); break;
    case "pipes": t.half = { card, step: "retreat", moved: [retreat(t, key).id] }; break;
    case "gifts": { const [id, way] = key.split(">"); stroll(t, god(t, id), way); t.half = { card, step: "fly", moved: [id] }; break; }
    case "blessing": p.base = Math.min(30, p.base + 5); break;
    case "ensorcel": disable(); envenom(t, g, 2); if (key.split(">")[1] !== g.hex) enter(t, g, key.split(">")[1]); break;
    case "columns": pile(t, key).arch = 3; t.half = { card, step: "second" }; break;
  }
}
/** Takes over an order that chance gave, if it holds the same cards. */
function drawn(list, order) {
  if ([...list].sort().join() !== [...order].sort().join()) throw new Error("the shuffled pile has other cards");
  return [...order];
}

/** Does choice `id`. `after` is the engine's table after it, asked only for luck. */
export function play(t, id, after) {
  const [type, who, ...rest] = id.split(":");
  const key = rest.join(":");
  const p = t.sides[t.seat];
  const g = god(t, who);
  if (["move", "melee", "split", "range", "shot", "invoke", "acquire", "power"].includes(type)) t.points--;
  if (type === "ability") t.points -= special(t, g)[0];
  switch (type) {
    case "invoke": {
      lose(p.hand, who);
      const [health] = PRINTED[who];
      const fresh = { id: who, seat: t.seat, hex: null, health, poison: 0, armor: who === "athena" ? 2 : 0, attack: 0, disabledBy: null, down: false };
      t.gods.push(fresh);
      if (!(invoking(key) && side(key) === t.seat)) t.anywhere--;
      enter(t, fresh, key);
      p.entered++;
      break;
    }
    case "move": stroll(t, g, key); break;
    case "melee": hit(t, key, number(t, g, 2) + g.attack + t.fury, { from: g, melee: true }); break;
    case "split": for (const part of key.split("+")) { const [name, n] = part.split("="); hit(t, name, Number(n), { from: g, melee: true }); } break;
    case "range": case "shot": {
      let n = number(t, g, 4) + g.attack + t.fury;
      if (type === "shot") {
        t.used.add(who);
        n += { odin: 0, thor: 1, magni: 1, hodr: 4 }[who];
      }
      hit(t, key, n, { from: g });
      if (who === "ares" || who === "tyr") blast(t, beside[key.slice(-3)], 1, { from: g });
      break;
    }
    case "acquire": {
      const [a, b] = rest[1].split("+").map(Number);
      const lying = pile(t, rest[0]);
      g.armor += a; g.attack += b; lying.armor -= a; lying.attack -= b;
      break;
    }
    case "ability": ability(t, g, key); break;
    case "power": power(t, who, key, after); break;
    case "pick": {
      const { moved = [] } = t.half;
      if (who === "columns") { pile(t, key).arch = 3; t.half = null; }
      if (who === "odinsEye") { const foe = t.sides[1 - t.seat]; foe.discard.push(...lose(foe.hand, key)); t.half = null; }
      if (who === "pipes") moved.push(retreat(t, key).id);
      if (who === "gifts") { const [name, way] = key.split(">"); stroll(t, god(t, name), way); moved.push(name); }
      break;
    }
    case "done": t.half = null; break;
    case "end": cleanUp(t); break;
    case "discard": p.discard.push(...lose(p.hand, who)); break;
    case "draw": nextTurn(t); break;
  }
  sweep(t);
  // Three gods at most, and no question that has no answer but "done".
  if (t.half?.moved && (t.half.moved.length > 2 || halfway(t).length === 1)) t.half = null;
  if (t.half?.card === "columns" && !lots(t).length) t.half = null;
  if (type !== "draw") over(t);
  if (!t.result && !t.half && t.phase === "actions" && type !== "draw" && choices(t).length === 1) {
    cleanUp(t);
    over(t);
  }
}
function cleanUp(t) {
  for (const g of t.gods.filter((x) => x.down && x.seat === t.seat)) perish(t, g);
  t.phase = "discard";
}
function nextTurn(t) {
  const p = t.sides[t.seat];
  while (p.hand.length < 5 && p.draw.length) p.hand.push(p.draw.shift());
  Object.assign(t, { seat: 1 - t.seat, number: t.number + 1, points: 3, phase: "actions", used: new Set(), fury: 0, trick: null, anywhere: 0 });
  for (const g of t.gods) if (g.disabledBy === t.seat) g.disabledBy = null;
  for (const g of t.gods) if (g.seat === t.seat && !g.down && g.poison) hurt(t, g, g.poison);
}
function over(t) {
  const lost = [0, 1].map((seat) => {
    const p = t.sides[seat];
    if (!p.base) return "base";
    return t.gods.some((g) => g.seat === seat) || [...p.hand, ...p.draw].some((c) => PRINTED[c]) ? null : "pantheon";
  });
  if (lost[0] && lost[1]) t.result = { winner: null, by: lost[0] };
  else if (lost[0] || lost[1]) t.result = { winner: lost[0] ? 1 : 0, by: lost[0] ?? lost[1] };
}

/** The same choice always under one name, whatever order its parts are in. */
export function plainName(id) {
  const [type, who, ...rest] = id.split(":");
  const key = rest.join(":");
  if (type === "split" || (type === "ability" && who === "poseidon"))
    return `${type}:${who}:${key.split("+").sort((a, b) => (a.split("=")[0].slice(-3) < b.split("=")[0].slice(-3) ? -1 : 1)).join("+")}`;
  return id;
}
