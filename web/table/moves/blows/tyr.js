import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Tyr takes his spear level, charges from behind his shoulder, and runs it home. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.3);
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.03 }, 0.3);
  await t.wait(0.06);
  const pose = { bx: dir.x * 0.12, bz: dir.z * 0.12 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.05, deep: 0.07 });
  t.sound("thrust");
  const cut = trail(t, god, { wide: 0.08, long: 9, glow: 1 });
  t.pose(god, { ...pose, squash: 0 }, 0.13);
  limb(t, god, goal.turns, 0.14, { how: easeIn });
  await carry(t, god, goal, 0.14, { high: 0.05, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.45 });
  // On through with the shoulder, and out again.
  carry(t, god, { x: goal.x + dir.x * 0.1, z: goal.z + dir.z * 0.1 }, 0.14, { ease: easeOut });
  await landed;
  await t.wait(0.14);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.18, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.34, z: goal.z - dir.z * 0.34 }, 0.16, { ease: easeOut });
  home(t, god, 0.4, 0.06);
}
