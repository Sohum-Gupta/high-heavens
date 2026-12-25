// Turns the list of legal choices into things to click: first a god or a card,
// then one hex or more.

/** The god or card a choice belongs to. */
export const ownerOf = (choice) => choice.god ?? choice.card ?? null;

/** The hexes to click for a choice, and whether their order matters. */
export function pathOf(choice, view) {
  if (choice.split) return { hexes: choice.hits.map((h) => h.target.hex), ordered: false };
  if (choice.hex) return { hexes: [choice.hex], ordered: true };
  const hexes = choice.key?.match(/\d,\d/g) ?? [];
  // Gifts of Hermes name the god that flies, so its hex comes first.
  const flier = view.gods[choice.key?.split(">")[0]];
  if (flier) hexes.unshift(flier.hex);
  return { hexes, ordered: !choice.key?.includes("+") || Boolean(flier) };
}

/** Whether a choice still fits the hexes clicked so far. */
function fits({ hexes, ordered }, picks) {
  return ordered
    ? picks.every((hex, i) => hexes[i] === hex)
    : picks.every((hex) => hexes.includes(hex));
}

const KIND = { melee: "hit", range: "hit", move: "go", invoke: "go", acquire: "take" };
/** Where several things can be done on a hex, the last of these colours it. */
const RANK = ["own", "use", "go", "take", "hit"];

/** Whether an attack only hits the attacker's own side, which is allowed but rarely meant. */
const ownSide = ({ hits }, view) =>
  Boolean(hits?.length) && hits.every(({ target }) => (view.gods[target.god]?.seat ?? target.seat) === view.turn.seat);

/**
 * What can be done with `chosen` after clicking `picks`: `ready` are choices
 * that need nothing more, `next` maps the hexes that lead on to a kind.
 */
export function offers(view, chosen, picks) {
  const step = view.decision.kind === "step";
  const ready = [];
  const next = new Map();
  if (!["act", "step"].includes(view.decision.kind)) return { ready, next };
  for (const choice of view.decision.choices) {
    if (choice.type === "done" || choice.type === "end") continue;
    if (!step && ownerOf(choice) !== chosen) continue;
    const path = pathOf(choice, view);
    if (!fits(path, picks)) continue;
    if (path.hexes.length === picks.length) ready.push(choice);
    const more = path.ordered
      ? path.hexes.slice(picks.length, picks.length + 1)
      : path.hexes.filter((hex) => !picks.includes(hex));
    const kind = ownSide(choice, view) ? "own" : (KIND[choice.type] ?? "use");
    for (const hex of more) {
      if (RANK.indexOf(kind) >= RANK.indexOf(next.get(hex))) next.set(hex, kind);
    }
  }
  return { ready, next };
}
