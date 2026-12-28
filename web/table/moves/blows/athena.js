import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Athena waits behind her shield, swings it aside, and thrusts through the gap. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.32);
  await t.pose(god, { x: -dir.x * 0.14, z: -dir.z * 0.14, bx: -dir.x * 0.07, bz: -dir.z * 0.07, squash: 0.05 }, 0.32);
  // The light runs over the shield before she strikes.
  t.flare(t.pointOf(god, god.limbs.where([0.55, 0.75, 0.45], "handL")), god.style.edge, 0.5, 0.2);
  await t.wait(0.1);
  const pose = { bx: dir.x * 0.1, bz: dir.z * 0.1 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.1, deep: 0.07 });
  t.sound("thrust");
  const cut = trail(t, god, { wide: 0.07, long: 9, glow: 1 });
  t.pose(god, { ...pose, squash: 0 }, 0.14);
  limb(t, god, goal.turns, 0.14, { how: easeIn });
  await carry(t, god, goal, 0.15, { high: 0.05, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.45 });
  carry(t, god, { x: goal.x + dir.x * 0.08, z: goal.z + dir.z * 0.08 }, 0.14, { ease: easeOut });
  limb(t, god, "follow", 0.14, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.14);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.2, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.3, z: goal.z - dir.z * 0.3 }, 0.17, { ease: easeOut });
  home(t, god, 0.42, 0.05);
}
