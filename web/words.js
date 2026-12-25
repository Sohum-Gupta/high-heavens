// Everything the table says about cards, choices and events.
import { CARDS, PANTHEONS } from "../game/cards.js";

const PLAYED = ["norse", "greek"];
export const SIDES = PLAYED.map((p) => PANTHEONS[p].name);
export const HOMES = ["Asgard", "Olympus"];
export const name = (id) => CARDS[id]?.name ?? "";
const list = (words) => words.join(" and ");

function aim(target) {
  if (target.kind === "god") return name(target.god);
  if (target.kind === "base") return HOMES[target.seat];
  return target.kind === "trap" ? "the trap" : "the column";
}

/** What an attack will do, as far as the table can tell. */
function outcome({ target, power }, view, ranged) {
  if (target.kind === "base") {
    const left = view.seats[target.seat].base - power;
    return left > 0 ? `leaves ${left}` : "destroys it";
  }
  if (target.kind !== "god") return "";
  const god = view.gods[target.god];
  if (CARDS[god.id].immune && !ranged) return "does nothing";
  const left = god.health - Math.max(0, power - god.armor);
  if (left === god.health) return "armor stops it";
  return left > 0 ? `leaves ${left}` : "a killing blow";
}

/** The two parts of a choice's button: what it does, and what comes of it. */
export function label(choice, view) {
  const { type, key } = choice;
  switch (type) {
    case "move":
      return ["Move", choice.smite.length ? `finishes ${list(choice.smite.map(name))}` : ""];
    case "melee":
    case "range": {
      const ranged = type === "range";
      if (choice.split)
        return [`Split ${choice.hits.map((h) => h.power).join(" + ")}`, choice.hits.map((h) => `${h.power} to ${aim(h.target)}`).join(", ")];
      const [hit] = choice.hits;
      const verb = choice.shot ? CARDS[choice.god].power : ranged ? "Throw" : "Strike";
      return [`${verb} for ${hit.power}`, [aim(hit.target), outcome(hit, view, ranged)].filter(Boolean).join(", ")];
    }
    case "acquire":
      return [`Take ${list([choice.armor && `${choice.armor} armor`, choice.attack && `${choice.attack} attack`].filter(Boolean))}`, ""];
    case "ability":
      return abilityLabel(choice, view);
    case "power":
      return [`Play ${name(choice.card)}`, smites(key)];
    case "pick":
      return [name(choice.card), smites(key)];
    case "invoke":
      return ["Bring in", name(choice.card)];
    default:
      return [type, ""];
  }
}
function smites(key) {
  const fallen = key.split(":")[1];
  return fallen ? `finishes ${list(fallen.split("+").map(name))}` : "";
}
const RAISES = { movement: "Movement", melee: "Melee", range: "Range", rangePower: "Ranged power" };
function abilityLabel({ god, key }, view) {
  if (RAISES[key]) return [`${RAISES[key]} +1`, ""];
  const [how, kind] = key.split(" ");
  if (how === "steal") return [`Steal 1 ${kind}`, ""];
  if (how === "give") return [`Give 1 ${kind}`, ""];
  const many = key.split("+").length;
  if (god === "poseidon") return ["Trident", `hits ${many} god${many > 1 ? "s" : ""}`];
  return [CARDS[god].power, smites(key)];
}

/** One line of the record, or null for an event nobody needs to read. */
export function line(e) {
  const { god, by, n, seat, card } = e;
  switch (e.type) {
    case "turn":
      return `${SIDES[seat]} turn`;
    case "invoke":
      return `${name(god)} enters the Heavens.`;
    case "step":
      return `${name(god)} moves.`;
    case "swap":
      return `${name(god)} trades places with ${name(e.with)}.`;
    case "damage":
      return n ? `${name(god)} takes ${n} damage${by ? ` from ${name(by)}` : ""}.` : `${name(god)} is unhurt.`;
    case "base":
      return `${HOMES[seat]} takes ${n} damage${by ? ` from ${name(by)}` : ""}.`;
    case "mend":
      return `${HOMES[seat]} gains ${n} health.`;
    case "heal":
      return `${name(god)} is healed by ${n}.`;
    case "break":
      return `${n} of ${e.what === "trap" ? "a trap" : "a column"} is destroyed.`;
    case "trap":
      return `A trap of ${n} is laid.`;
    case "build":
      return "A column rises.";
    case "fall":
      return `${name(god)} falls.`;
    case "smite":
      return `${name(by)} finishes ${name(god)}.`;
    case "consume":
      return `${name(by)} devours ${name(god)}.`;
    case "perish":
      return `${name(god)} is gone.`;
    case "poison":
      return `${name(god)} gets ${n} poison.`;
    case "poisoned":
      return `Poison costs ${name(god)} ${n} health.`;
    case "gain":
      return `${name(god)} gains ${n} ${e.what === "armor" ? "armor" : "attack"}.`;
    case "free":
      return `${name(god)} can act again.`;
    case "disable":
      return `${name(god)} is disabled.`;
    case "destroy":
      return `${name(by)} destroys an attack bonus.`;
    case "steal":
      return `${name(by)} steals 1 ${e.what} from ${name(god)}.`;
    case "give":
      return `${name(by)} gives 1 ${e.what} to ${name(god)}.`;
    case "acquire":
      return `${name(god)} picks up ${list([e.armor && `${e.armor} armor`, e.attack && `${e.attack} attack`].filter(Boolean))}.`;
    case "ability":
      return `${name(god)} uses ${CARDS[god].power}.`;
    case "morph":
      return `Loki takes the place of ${name(e.for)}.`;
    case "return":
      return `${name(card)} returns to the ${SIDES[seat]} hand.`;
    case "power":
      return `${SIDES[seat]} play ${name(card)}.`;
    case "discard":
      return `${SIDES[seat]} discard ${name(card)}.`;
    case "draw":
      return n ? `${SIDES[seat]} draw ${n}.` : null;
    case "redraw":
      return `${SIDES[seat]} had no god in hand and drew again.`;
    default:
      return null;
  }
}

/** Why a game ended. */
export function ending({ winner, by }) {
  if (winner === null) return ["Both sides fall", "Nobody is left to rule the Heavens."];
  const loser = 1 - winner;
  const why = {
    base: `${HOMES[loser]} lies in ruins.`,
    pantheon: `The last ${SIDES[loser]} god is gone.`,
    resign: `The ${SIDES[loser]} side gave up.`,
    time: `The ${SIDES[loser]} side ran out of time.`,
  };
  return [`${SIDES[winner]} victory`, why[by]];
}

/** What a finished game is remembered for: its turns, and the fiercest god of each side. */
export function deeds(log) {
  const dealt = {};
  let turns = 0;
  for (const e of log) {
    if (e.type === "turn") turns = e.number;
    if ((e.type === "damage" || e.type === "base") && CARDS[e.by]?.kind === "god") dealt[e.by] = (dealt[e.by] ?? 0) + e.n;
  }
  const best = ["norse", "greek"].map((side) =>
    Object.entries(dealt).filter(([id]) => CARDS[id].pantheon === side).sort((a, b) => b[1] - a[1])[0]);
  return { turns, best: best.filter(Boolean).map(([id, damage]) => ({ id, damage })) };
}
