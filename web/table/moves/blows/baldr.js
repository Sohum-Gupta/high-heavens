import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Baldr comes behind his shield, and the spear comes down over its rim in a ray of light. */
export default async function (t, god, { hex, dir, aim, land }) {
  const { color, edge } = god.style;
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.32);
  const tip = () => t.pointOf(god, god.limbs.where(god.limbs.rig.tip));
  await t.pose(god, { x: -dir.x * 0.14, z: -dir.z * 0.14, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.04 }, 0.32);
  t.gather(tip(), { count: 16, color, seconds: 0.14, big: 0.07 });
  await t.wait(0.09);
  const pose = { bx: dir.x * 0.14, bz: dir.z * 0.14 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.3, deep: 0.07 });
  t.sound("thrust");
  const cut = trail(t, god, { wide: 0.1, long: 12, glow: 1.2 });
  t.pose(god, { ...pose, squash: 0 }, 0.16);
  limb(t, god, goal.turns, 0.17, { how: easeIn });
  await carry(t, god, goal, 0.17, { high: 0.12, ease: easeIn });
  for (let i = 0; i < 10; i++) t.spark(goal.at, vec(Math.cos(i * 0.63) * 1.4, 0.5 + (i % 3) * 0.4, Math.sin(i * 0.63) * 1.4), { color: edge, life: 0.5, big: 0.08 });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.45 });
  t.pose(god, { bx: dir.x * 0.2, bz: dir.z * 0.2 }, 0.14, easeOut);
  await landed;
  await t.wait(0.16);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.2, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.3, z: goal.z - dir.z * 0.3 }, 0.18, { ease: easeOut });
  home(t, god, 0.42, 0.06);
}
