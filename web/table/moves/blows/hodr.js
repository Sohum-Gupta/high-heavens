import { arcOf, easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, lift, limb, reach, touchOf, trail } from "../bodies.js";

/** Hodr lets the string go slack, takes the mistletoe like a dagger and stabs with it out of the dark. */
export default async function (t, god, { hex, dir, aim, land }) {
  const { color } = god.style;
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.32);
  const tip = () => t.pointOf(god, god.limbs.where(god.limbs.rig.tip));
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.04 }, 0.32);
  t.gather(tip(), { count: 14, color, seconds: 0.12, big: 0.07 });
  await t.wait(0.07);
  const pose = { bx: dir.x * 0.13, bz: dir.z * 0.13 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.35, deep: 0.1 });
  t.sound("thrust");
  const cut = trail(t, god, { wide: 0.12, long: 12, glow: 0.8 });
  t.pose(god, { ...pose, squash: 0 }, 0.16);
  limb(t, god, goal.turns, 0.17, { how: easeIn });
  await carry(t, god, goal, 0.17, { high: 0.1, ease: easeIn });
  // Leaves come off where the branch goes in.
  for (let i = 0; i < 9; i++) t.spark(goal.at, vec(Math.cos(i * 0.7) * 1.2, 0.4 + (i % 3) * 0.5, Math.sin(i * 0.7) * 1.2), { color: 0x7fd060, life: 0.6, big: 0.09 });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.4 });
  carry(t, god, { x: goal.x + dir.x * 0.08, z: goal.z + dir.z * 0.08 }, 0.14, { ease: easeOut });
  await landed;
  await t.wait(0.16);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.2, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.34, z: goal.z - dir.z * 0.34 }, 0.18, { ease: easeOut });
  home(t, god, 0.46, 0.06);
}

/** He leans into the bow and lets go: the string snaps straight, the arrow is gone, and he lays on the next. */
export async function shoot(t, god, { hex, dir, aim, shot, special, ready, arrive, land }) {
  const { limbs, style } = god;
  const { tip, middle } = limbs.rig;
  const color = shot.color ?? style.color;
  const mine = (god.planted = {});
  const at = (point) => t.pointOf(god, limbs.where(point, "weapon"));
  t.face(god, dir, 0.2, 0.94);
  t.pose(god, { bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.03 }, 0.28);
  await Promise.all([limb(t, god, "draw", 0.3), ready(() => at(tip))]);
  const from = at(middle);
  const thing = t.weaponOf(god);
  limbs.arm(false);
  limb(t, god, "loose", 0.07, { how: easeOut });
  t.pose(god, { bx: dir.x * 0.05, bz: dir.z * 0.05, squash: 0 }, 0.08);
  t.sound("shoot", { key: "arrow", at: from });
  t.flare(from, color, 0.7, 0.16);
  // It stops with its leaves at the skin, as steep as it comes down.
  const long = vec(...tip).distanceTo(vec(...middle)) * god.size;
  const arc = (shot.arc ?? 0.5) * 0.8;
  const { touch } = touchOf(t, { hex, aim, from, deep: 0.1 });
  const end = touch.clone();
  for (let i = 0; i < 4; i++) {
    const way = arcOf(from, end, arc * Math.min(1, from.distanceTo(end) / 4));
    end.copy(touch).addScaledVector(end.clone().sub(way(0.96, vec())).normalize(), -long);
  }
  t.wait(0.22).then(() => t.pose(god, { bx: 0, bz: 0 }, 0.4));
  await t.missile(from, end, { color, thing, arc, wide: (shot.wide ?? 0.1) * (special ? 1.6 : 1), big: special ? 0.18 : 0.12 });
  arrive(touch);
  const gone = t.show(thing); // it stays there for a moment
  const landed = land({ at: touch });
  (async () => {
    // The hand goes to the string, a new branch grows in it, and he draws.
    await limb(t, god, "call", 0.34);
    gone();
    thing.traverse((part) => part.isMesh && part.material.dispose());
    limbs.arm(true);
    if (god.fallen) return lift(t, god, mine);
    t.gather(at(middle), { count: 18, color: 0x7fd060, seconds: 0.16, big: 0.07 });
    await t.wait(0.12);
    await limb(t, god, "rest", 0.5);
    lift(t, god, mine);
  })();
  return landed;
}
