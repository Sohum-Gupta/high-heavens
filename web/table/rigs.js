// The gods whose bodies can move. Their models know which bone holds every
// corner (tools/figures/rig); here are the joints and the stances. A god
// that is not here is one solid piece, and moves as before.
//
// Everything is in the model's own measure: 3 high, the feet at 0, x to the
// god's left, y up, z to the front. The order of the bones is that of the model.
//
//   joint   what the bone turns around
//   way     which way an arm, a leg or a weapon points when it is at rest
//   face    which way its face looks at rest, for a hammer or a bow
//
// A stance names bones. An arm, a leg or a weapon gets the direction it points
// in, as the chest (or the hips) sees it; the others get angles in degrees:
// around x (positive nods forward), y (positive turns to the god's left), z.
// Six numbers say where it points and where its face looks.
//
// Beyond `bones` and the stances (wind, strike, follow, draw, loose, hurt, call; those
// left out are the rest) a rig says:
//   tip     the point that touches the enemy, on the bone `hits` (or else on "weapon")
//   wide    how thick it is there
//   middle  what the weapon turns around in the air
//   throws  the weapon itself is what it shoots; `middle` is needed then
//   muzzle  [point, bone] where a shot starts that is something else; or else at the tip
//   sheathed the bone that is seen while the weapon is not drawn (limbs.arm(true) draws it)
//   more    { name: stance }, stances that only this god has
//   both    its blow also strikes a second hex (`also`)
//   painted it has a painting of its own, figures/moving/ID.webp
//   swing   how much a piece of cloth swings, if not as usual (below 0 for one that flies up)
//   feet    [point, bone] of the sole of each foot, for those who stand on the ground
//   raise   the line around which the chest lifts the blow, for one who strikes sideways
//   bends   how far a blow may be lifted or lowered (0.75 as a rule)
//   slip    how far the weapon slips through the hand along its way when it is swung
//   string  of a bow, see createString in limbs.js
// A stance may have `slide`: how far a spear slides through the hand, towards its point.
// Bones named cape1, cape2, cloth1, hair1 and so on (more may follow the number, as in
// cape1L) swing after the figure by themselves: those with 1 a little, the others more.
import thor from "./rigs/thor.js";
import odin from "./rigs/odin.js";
import loki from "./rigs/loki.js";
import baldr from "./rigs/baldr.js";
import freyr from "./rigs/freyr.js";
import tyr from "./rigs/tyr.js";
import hel from "./rigs/hel.js";
import heimdallr from "./rigs/heimdallr.js";
import hodr from "./rigs/hodr.js";
import idunn from "./rigs/idunn.js";
import vidar from "./rigs/vidar.js";
import magni from "./rigs/magni.js";
import ares from "./rigs/ares.js";
import asclepius from "./rigs/asclepius.js";
import athena from "./rigs/athena.js";
import kronos from "./rigs/kronos.js";
import hades from "./rigs/hades.js";
import apollo from "./rigs/apollo.js";
import hephaestus from "./rigs/hephaestus.js";
import heracles from "./rigs/heracles.js";
import hermes from "./rigs/hermes.js";
import artemis from "./rigs/artemis.js";
import poseidon from "./rigs/poseidon.js";
import zeus from "./rigs/zeus.js";

const ALL = { thor, odin, loki, baldr, freyr, tyr, hel, heimdallr, hodr, idunn, vidar, magni, ares, asclepius, athena, kronos, hades, apollo, hephaestus, heracles, hermes, artemis, poseidon, zeus };
/** Only those that have bones. */
export const RIGS = Object.fromEntries(Object.entries(ALL).filter(([, rig]) => rig));
