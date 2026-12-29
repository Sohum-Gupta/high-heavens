import { easeIn, easeOut, spread, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Hades glides in without a step, lays his hand on the enemy, and pulls. */
export default async function (t, god, { hex, dir, aim, land }) {
  const { style } = god;
  const hand = () => t.pointOf(god, god.limbs.where(god.limbs.rig.tip));
  const dark = (at, big = 0.6) => t.puff(at.add(vec(spread() * 0.2, spread() * 0.25, spread() * 0.2)), vec(0, 0.4, 0), { color: 0x241038, life: 0.8, big, thick: 0.5 });
  t.face(god, dir, 0.24, 0.94);
  limb(t, god, "wind", 0.4);
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.05, bz: -dir.z * 0.05 }, 0.4);
  for (let i = 0; i < 3; i++) dark(hand(), 0.4);
  const pose = { bx: dir.x * 0.06, bz: dir.z * 0.06 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.25, deep: 0.05 });
  t.sound("swing", { key: "claw" });
  const cut = trail(t, god, { wide: 0.09, long: 12, glow: 1.2 });
  t.pose(god, pose, 0.24);
  limb(t, god, goal.turns, 0.25, { how: easeIn });
  await carry(t, god, goal, 0.26, { high: 0.12, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.12, flare: 0.45 });
  for (let i = 0; i < 6; i++) dark(goal.at.clone());
  await landed;
  cut();
  // The hand closes and tears something out.
  t.burst(goal.at, { count: 26, color: style.color, dir: dir.clone().multiplyScalar(-1).add(vec(0, 0.5, 0)), force: 2.6, up: 0.8, fall: 1, big: 0.07, life: 0.8 });
  limb(t, god, "follow", 0.24, { keep: true, how: easeOut });
  await t.wait(0.12);
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.3, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.35, z: goal.z - dir.z * 0.35 }, 0.24, { high: 0.05, ease: easeOut });
  home(t, god, 0.5, 0.08);
}
