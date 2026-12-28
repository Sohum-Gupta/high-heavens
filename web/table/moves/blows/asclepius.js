import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, lift, limb, reach, touchOf, trail } from "../bodies.js";

/** He only holds out the staff. The serpent on it does the rest. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.34);
  await t.pose(god, { x: -dir.x * 0.12, z: -dir.z * 0.12, bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.03 }, 0.34);
  await t.wait(0.07);
  const pose = { bx: dir.x * 0.1, bz: dir.z * 0.1 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.3, deep: 0.05 });
  t.sound("swing");
  const cut = trail(t, god, { wide: 0.1, long: 12, glow: 1 });
  t.pose(god, { ...pose, squash: 0 }, 0.16);
  limb(t, god, goal.turns, 0.17, { how: easeIn });
  await carry(t, god, goal, 0.17, { high: 0.05, ease: easeIn });
  // Two teeth.
  for (const i of [-1, 1]) t.slash(goal.at.clone().addScaledVector(dir, -0.2), dir, vec(0, i, 0), { color: 0xffffff, rim: god.style.color, big: 0.5, sweep: 2, inner: 0.7, seconds: 0.26 });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.45 });
  limb(t, god, "follow", 0.14, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.18);
  cut();
  home(t, god, 0.5, 0.05);
}

/** The flame leaps from his palm. */
export async function shoot(t, god, { hex, dir, aim, shot, special, arrive, land, ready }) {
  const { limbs, style } = god;
  const color = shot.color ?? style.color;
  const palm = () => t.pointOf(god, limbs.where(limbs.rig.middle, "weapon"));
  const mine = (god.planted = {});
  t.face(god, dir, 0.2, 0.94);
  t.pose(god, { bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.03 }, 0.3);
  await Promise.all([limb(t, god, "draw", 0.32), ready(palm)]);
  t.pose(god, { bx: dir.x * 0.1, bz: dir.z * 0.1, squash: 0 }, 0.13);
  await limb(t, god, "loose", 0.14, { how: easeIn });
  const from = palm();
  const thing = t.weaponOf(god);
  limbs.arm(false);
  t.sound("shoot", { key: "spear", at: from });
  t.flare(from, color, 0.7, 0.2);
  const { touch } = touchOf(t, { hex, aim, from });
  // It burns down on the way, until only light is left.
  await t.missile(from, touch, { color, thing, arc: 0.5, wide: special ? 0.2 : 0.14, big: 0.15, trail: 5, spin: (one, n) => one.scale.setScalar(1 - n * 0.55) });
  thing.traverse((part) => part.isMesh && part.material.dispose());
  arrive(touch);
  const landed = land({ at: touch });
  (async () => {
    t.pose(god, { bx: 0, bz: 0 }, 0.4);
    limb(t, god, "call", 0.3);
    await t.wait(0.3);
    // A new one is kindled.
    if (!god.fallen) t.gather(palm(), { count: 30, color, seconds: 0.26, big: 0.08 });
    await t.wait(0.26);
    limbs.arm(true);
    if (!god.fallen) {
      t.flare(palm(), color, 0.6, 0.25);
      limb(t, god, "rest", 0.5);
    }
    lift(t, god, mine);
  })();
  return landed;
}
