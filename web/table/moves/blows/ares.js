import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Ares leaps, and brings the sword down with his whole weight. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.18, 0.94);
  limb(t, god, "wind", 0.28);
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.08 }, 0.28);
  await t.wait(0.05);
  const pose = { bx: dir.x * 0.12, bz: dir.z * 0.12 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.25, deep: 0.08 });
  t.sound("swing", { key: "slash" });
  const cut = trail(t, god, { wide: 0.12, long: 14, glow: 0.8 });
  t.pose(god, { ...pose, squash: -0.03 }, 0.2);
  // The arm waits until he is in the air.
  limb(t, god, goal.turns, 0.24, { how: (n) => n ** 2.4 });
  await carry(t, god, goal, 0.24, { high: 0.32, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.12, flare: 0.5 });
  limb(t, god, "follow", 0.13, { keep: true, how: easeOut });
  t.pose(god, { ...pose, squash: 0.08 }, 0.1);
  await landed;
  await t.wait(0.14);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.24, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.3, z: goal.z - dir.z * 0.3 }, 0.18, { ease: easeOut });
  home(t, god, 0.42, 0.12);
}
