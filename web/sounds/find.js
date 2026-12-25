// Which recording belongs to a moment: the most particular one there is. "hit"
// by Thor looks for hit-thor, then hit-norse, then hit. A name without a
// recording is silent.
import { CARDS } from "../../game/cards.js";
import { SOUNDS } from "./list.js";

/** Those who sound like another. */
const LIKE = {
  "hit-thor": "hit-hammer", "hit-magni": "hit-hammer", "hit-hephaestus": "hit-hammer", "hit-zeus": "hit-bolt",
  "hit-heracles": "hit-fist", "hit-vidar": "hit-fist", "hit-hel": "hit-claw", "hit-hades": "hit-claw",
  "hit-asclepius": "hit-staff", "hit-idunn": "hit-staff", "hit-poseidon": "hit-water", "hit-kronos": "hit-scythe",
  "strike-thor": "strike-hammer", "strike-magni": "strike-hammer", "strike-hephaestus": "strike-hammer",
  "strike-zeus": "strike-bolt", "strike-hel": "strike-soul", "strike-hades": "strike-soul",
  "strike-loki": "strike-fire", "strike-ares": "strike-fire", "strike-apollo": "strike-fire",
  "strike-artemis": "strike-arrow", "strike-hodr": "strike-arrow", "strike-idunn": "strike-staff",
  "draw-artemis": "draw-bow", "draw-hodr": "draw-bow", "draw-apollo": "draw-bow",
  "hurt-athena": "hurt-her", "hurt-artemis": "hurt-her", "hurt-hel": "hurt-her", "hurt-idunn": "hurt-her",
  "fall-athena": "fall-her", "fall-artemis": "fall-her", "fall-hel": "fall-her", "fall-idunn": "fall-her",
  "bolt-thunderbolt": "thunderbolt",
};
/** The name of the recording for a moment, or null. */
export function find(name, { by, key } = {}) {
  const people = CARDS[by]?.pantheon;
  for (const kind of [key && `${name}-${key}`, key, name])
    for (const whose of [by, people, null]) {
      if (!kind) continue;
      const full = whose ? `${kind}-${whose}` : kind;
      const found = LIKE[full] ?? full;
      if (SOUNDS[found]) return found;
    }
  return null;
}
