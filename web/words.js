// Everything the table says about choices and events.
import { CARDS } from "../game/cards.js";

export const SIDES = ["Norse", "Greek"];
export const HOMES = ["Asgard", "Mount Olympus"];
const name = (id) => CARDS[id]?.name ?? "";
const chips = (n, what) => `${n} ${what}`;

function aim(target) {
  if (target.kind === "god") return name(target.god);
  if (target.kind === "base") return HOMES[target.seat];
  return target.kind === "trap" ? "the trap" : "the column";
}

/** The label of one choice, for a button. */
export function label(choice) {
  switch (choice.type) {
    case "move":
      return choice.smite.length
        ? `Move here, smiting ${choice.smite.map(name).join(" and ")}`
        : "Move here";
    case "melee":
      return `Strike ${aim(choice.target)} up close for ${choice.power}`;
    case "range":
      return `Attack ${aim(choice.target)} from range for ${choice.power}${choice.spike ? ` (${CARDS[choice.god].power})` : ""}`;
    case "acquire":
      return `Take ${[
        choice.armor && chips(choice.armor, "armor"),
        choice.attack && chips(choice.attack, "attack"),
      ]
        .filter(Boolean)
        .join(" and ")}`;
    case "ability":
      return CARDS[choice.god].power;
    case "power":
      return `Play ${name(choice.card)}`;
    case "invoke":
      return `Invoke ${name(choice.card)} here`;
    default:
      return choice.id;
  }
}

/** One line of the record, or null for an event nobody needs to read. */
export function line(e) {
  switch (e.type) {
    case "turn":
      return `${SIDES[e.seat]} turn`;
    case "invoke":
      return `${name(e.god)} enters the Heavens.`;
    case "step":
      return `${name(e.god)} moves.`;
    case "damage":
      return e.n
        ? `${name(e.god)} takes ${e.n} damage${e.by ? ` from ${name(e.by)}` : ""}.`
        : `${name(e.god)}'s armor holds.`;
    case "base":
      return `${HOMES[e.seat]} takes ${e.n} damage.`;
    case "break":
      return `${e.n} chip${e.n === 1 ? "" : "s"} of ${e.what === "trap" ? "a trap" : "a column"} destroyed.`;
    case "fall":
      return `${name(e.god)} falls.`;
    case "smite":
      return `${name(e.by)} smites ${name(e.god)}.`;
    case "perish":
      return `${name(e.god)} perishes.`;
    case "poison":
      return `${name(e.god)} takes ${e.n} poison.`;
    case "poisoned":
      return `Poison costs ${name(e.god)} ${e.n} health.`;
    case "disable":
      return `${name(e.god)} is disabled.`;
    case "destroy":
      return `${name(e.by)} destroys an attack bonus.`;
    case "acquire":
      return `${name(e.god)} picks up dropped bonuses.`;
    case "power":
      return `${SIDES[e.seat]} play ${name(e.card)}.`;
    case "discard":
      return `${SIDES[e.seat]} discard ${name(e.card)}.`;
    case "draw":
      return e.n ? `${SIDES[e.seat]} draw ${e.n}.` : null;
    case "redraw":
      return `${SIDES[e.seat]} had no god in hand and drew again.`;
    default:
      return null;
  }
}
