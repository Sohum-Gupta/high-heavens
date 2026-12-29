// What Apollo and Artemis share: how they aim, let go of the string, and take the next arrow.
import { easeIn, spread, vec } from "../../effects.js";
import { landing, lift, limb, touchOf } from "../bodies.js";

/** How far the figure has to turn, so that in a stance the arrow points along `dir`. */
export function aimed(t, god, dir, stance) {
  const { limbs } = god;
  const { way } = limbs.rig.bones.find(({ name }) => name === "weapon");
  const { middle } = limbs.rig;
  const turns = limbs.stances[stance];
  const flat = { x: 0, y: 0, z: 0, bx: 0, bz: 0, twist: 0, squash: 0, yaw: 0 };
  const [a, b] = [0, 0.3].map((far) => t.pointOf(god, limbs.where(middle.map((n, i) => n + way[i] * far), "weapon", turns), flat));
  const by = Math.atan2(dir.x, dir.z) - Math.atan2(b.x - a.x, b.z - a.z);
  return Math.atan2(Math.sin(by), Math.cos(by));
}

/** The string jumps out of the fingers, or is drawn again. */
export const pull = (t, god, to, seconds) => {
  const { cord } = god.limbs;
  const from = cord.held;
  return t.run(seconds, (n) => (cord.held = from + (to - from) * n));
};

/** A new arrow gathers out of light in the hand, and lies on the string again. */
export async function another(t, god, { count = 26, big = 0.07 } = {}) {
  const { limbs, style } = god;
  if (!god.fallen) t.gather(t.pointOf(god, limbs.where(limbs.rig.middle, "weapon")), { count, color: style.color, seconds: 0.24, big });
  await t.wait(0.24);
  limbs.arm(true);
  if (!god.fallen) t.glow(god, style.color, 0.3, 0.3);
}

/** Aims, lets go, and hits. `rest` brings the god back to its own stance. */
export async function shootBow(t, god, { hex, dir, aim, shot, special, arrive, land, ready }, { rest }) {
  const { limbs, style } = god;
  const { cord, rig } = limbs;
  const color = shot.color ?? style.color;
  const middle = () => t.pointOf(god, limbs.where(rig.middle, "weapon"));
  const mine = (god.planted = {});
  t.pose(god, { yaw: aimed(t, god, dir, "draw"), bx: -dir.x * 0.07, bz: -dir.z * 0.07, squash: 0.02 }, 0.3);
  cord.shown = true;
  await Promise.all([limb(t, god, "draw", 0.32), pull(t, god, 1, 0.3), ready(middle)]);
  await t.wait(0.07); // a breath, and the arrow is gone
  const from = middle();
  const thing = t.weaponOf(god);
  if (special) thing.scale.multiplyScalar(1.15);
  limbs.arm(false);
  t.sound("shoot", { key: "arrow", at: from });
  pull(t, god, 0, 0.045);
  limb(t, god, "loose", 0.1, { how: easeIn });
  t.pose(god, { bx: dir.x * 0.05, bz: dir.z * 0.05, squash: 0 }, 0.1);
  t.flare(from, color, 0.5, 0.14);
  // It stops where its point meets the enemy, as steep as it comes down.
  const long = vec(...rig.tip).distanceTo(vec(...rig.middle)) * god.size;
  const arc = shot.arc ?? 0.5;
  const { touch } = touchOf(t, { hex, aim, from, deep: 0.08 });
  const end = touch.clone();
  for (let i = 0; i < 4; i++) end.copy(touch).addScaledVector(landing(from, end, arc), -long);
  const each = shot.burn ? (at) => t.spark(at, vec(spread() * 0.3, 0.6, spread() * 0.3), { color, life: 0.7, big: 0.15 }) : null;
  await t.missile(from, end, { color, thing, arc, wide: (shot.wide ?? 0.1) * (special ? 1.4 : 1), big: 0.12, each });
  arrive(touch);
  const gone = t.show(thing); // it stays there for a moment
  const landed = land({ at: touch });
  (async () => {
    await t.wait(0.3);
    for (let i = 0; i < 12; i++) t.spark(thing.position, vec(spread() * 0.5, 0.7, spread() * 0.5), { color, life: 0.6, big: 0.09 });
    gone();
    thing.traverse((part) => part.isMesh && part.material.dispose());
    await rest(mine);
    lift(t, god, mine);
  })();
  return landed;
}
