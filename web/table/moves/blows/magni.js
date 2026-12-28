import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Magni, the strongest of all: he swings from far behind, and the ground feels it. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.34);
  await t.pose(god, { x: -dir.x * 0.24, z: -dir.z * 0.24, bx: -dir.x * 0.16, bz: -dir.z * 0.16, squash: 0.09 }, 0.34);
  await t.wait(0.07);
  const pose = { bx: dir.x * 0.18, bz: dir.z * 0.18 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.15 });
  t.sound("swing", { key: "smash" });
  const cut = trail(t, god, { wide: 0.26, long: 18, glow: 0.6 });
  t.pose(god, { ...pose, squash: 0 }, 0.2);
  limb(t, god, goal.turns, 0.2, { how: easeIn });
  await carry(t, god, goal, 0.2, { high: 0.2, ease: (n) => n ** 1.4 });
  const base = aim.clone().setY(0);
  const landed = land({ stone: true, at: goal.at, held: 0.12, flare: 0.5 });
  t.crack(base, { color: god.style.edge, big: 1.9 });
  t.wave(base, god.style.edge, 1.7);
  t.jolt(base, 0.22, 2.4);
  // The weight of the hammer goes on a little.
  limb(t, god, "follow", 0.22, { keep: true, how: easeOut });
  t.pose(god, { bx: dir.x * 0.3, bz: dir.z * 0.3 }, 0.18);
  await landed;
  cut();
  await t.wait(0.2);
  home(t, god, 0.45, 0.22);
}
