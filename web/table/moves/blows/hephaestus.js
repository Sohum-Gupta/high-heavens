import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Hephaestus strikes them as he strikes iron: the arm goes up, and the hammer falls. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.32);
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.12, bz: -dir.z * 0.12, squash: 0.04 }, 0.32);
  await t.wait(0.06);
  const pose = { bx: dir.x * 0.18, bz: dir.z * 0.18 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.25 });
  t.sound("swing", { key: "smash" });
  const cut = trail(t, god, { wide: 0.16, long: 14, glow: 0.7 });
  t.pose(god, { ...pose, squash: 0 }, 0.2);
  limb(t, god, goal.turns, 0.2, { how: easeIn });
  await carry(t, god, goal, 0.2, { high: 0.3, ease: (n) => n ** 1.4 });
  const base = aim.clone().setY(0);
  t.crack(base, { color: god.style.edge, big: 1.3 });
  t.jolt(base, 0.14, 1.8);
  const landed = land({ stone: true, at: goal.at, held: 0.1, flare: 0.45 });
  // Sparks as from the anvil.
  t.burst(goal.at, { count: 60, color: 0xff8a2a, force: 3.4, up: 2.6, fall: 7, big: 0.06, life: 1.1 });
  limb(t, god, "follow", 0.18, { keep: true, how: easeOut });
  await landed;
  cut();
  await t.wait(0.16);
  home(t, god, 0.44, 0.2);
}
