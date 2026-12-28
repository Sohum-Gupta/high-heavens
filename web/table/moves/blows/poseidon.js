import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Poseidon levels the trident at his hip, and drives it in on the back of a wave. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.32);
  await t.pose(god, { x: -dir.x * 0.18, z: -dir.z * 0.18, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.04 }, 0.32);
  await t.wait(0.06);
  const pose = { bx: dir.x * 0.12, bz: dir.z * 0.12 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.05, deep: 0.08 });
  t.sound("wave");
  const cut = trail(t, god, { wide: 0.09, long: 10, glow: 0.9 });
  t.pose(god, { ...pose, squash: 0 }, 0.16);
  limb(t, god, goal.turns, 0.16, { how: easeIn });
  await carry(t, god, goal, 0.17, { high: 0.08, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.4 });
  t.wave(aim.clone().setY(0), god.style.color, 1.2);
  // The water goes on where the prongs stop.
  t.burst(goal.at, { count: 40, color: 0xbfefff, dir: dir.clone().add(vec(0, 0.35, 0)), force: 4.4, up: 1.4, fall: 8, big: 0.07, life: 0.7 });
  carry(t, god, { x: goal.x + dir.x * 0.1, z: goal.z + dir.z * 0.1 }, 0.14, { ease: easeOut });
  limb(t, god, "follow", 0.16, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.15);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.2, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.34, z: goal.z - dir.z * 0.34 }, 0.18, { ease: easeOut });
  home(t, god, 0.42, 0.06);
}
