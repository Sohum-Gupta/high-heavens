import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Vidar draws back his fist, steps in with his heavy boot, and punches. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.3);
  await t.pose(god, { x: -dir.x * 0.18, z: -dir.z * 0.18, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.06 }, 0.3);
  await t.wait(0.06);
  const pose = { bx: dir.x * 0.16, bz: dir.z * 0.16 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.05 });
  t.sound("swing", { key: "punch" });
  const cut = trail(t, god, { wide: 0.16, long: 10, glow: 0.8 });
  t.pose(god, { ...pose, squash: 0 }, 0.16);
  limb(t, god, goal.turns, 0.17, { how: easeIn });
  await carry(t, god, goal, 0.17, { high: 0.12, ease: (n) => n ** 1.4 });
  t.jolt(aim.clone().setY(0), 0.12, 1.6);
  const landed = land({ at: goal.at, held: 0.1, flare: 0.5 });
  limb(t, god, "follow", 0.18, { keep: true, how: easeOut });
  carry(t, god, { x: goal.x + dir.x * 0.08, z: goal.z + dir.z * 0.08 }, 0.16, { ease: easeOut });
  await landed;
  cut();
  await t.wait(0.16);
  home(t, god, 0.4, 0.2);
}
