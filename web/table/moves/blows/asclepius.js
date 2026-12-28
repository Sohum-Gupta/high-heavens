import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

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
