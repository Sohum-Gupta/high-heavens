import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Thor swings the hammer over his shoulder, leaps, and brings it down. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.3);
  await t.pose(god, { x: -dir.x * 0.2, z: -dir.z * 0.2, bx: -dir.x * 0.12, bz: -dir.z * 0.12, squash: 0.07 }, 0.3);
  await t.wait(0.05);
  const pose = { bx: dir.x * 0.16, bz: dir.z * 0.16 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2 });
  t.sound("swing", { key: "smash" });
  const cut = trail(t, god, { wide: 0.2, long: 16, glow: 0.7 });
  t.pose(god, { ...pose, squash: 0 }, 0.23);
  limb(t, god, goal.turns, 0.23, { how: easeIn });
  await carry(t, god, goal, 0.23, { high: 0.42, ease: (n) => n ** 1.4 });
  const base = aim.clone().setY(0);
  t.crack(base, { color: god.style.edge, big: 1.5 });
  t.jolt(base, 0.17, 2);
  // First the hammer, so that it is seen where it strikes; then the sky answers.
  const landed = land({ stone: true, at: goal.at, held: 0.1, flare: 0.45 });
  t.wait(0.05).then(() => t.bolt(goal.at, { wide: 0.035, seconds: 0.3 }));
  // The weight of the hammer goes on a little.
  limb(t, god, "follow", 0.2, { keep: true, how: easeOut });
  t.pose(god, { bx: dir.x * 0.26, bz: dir.z * 0.26 }, 0.16);
  await landed;
  cut();
  await t.wait(0.16);
  home(t, god, 0.42, 0.34);
}
