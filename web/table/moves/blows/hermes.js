import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Hermes is here, there, and back: two quick knocks with the staff from the sides, and a third that counts. */
export default async function (t, god, { hex, dir, aim, land }) {
  const side = vec(-dir.z, 0, dir.x);
  t.face(god, dir, 0.14, 0.94);
  limb(t, god, "wind", 0.2);
  await t.pose(god, { x: -dir.x * 0.18, z: -dir.z * 0.18, bx: -dir.x * 0.14, bz: -dir.z * 0.14, squash: 0.05 }, 0.2);
  const pose = { bx: dir.x * 0.16, bz: dir.z * 0.16 };
  const cut = trail(t, god, { wide: 0.045, long: 10, glow: 0.8 });
  t.sound("dash");
  t.pose(god, { ...pose, squash: 0 }, 0.1);
  for (const [stance, off, high] of [["strike", 0.22, 1.45], ["back", -0.22, 1.05]]) {
    // He stops short of the skin: this one only turns their head.
    const goal = reach(t, god, { hex, dir, aim, pose, stance, high, deep: -0.04 });
    goal.x += side.x * off;
    goal.z += side.z * off;
    limb(t, god, goal.turns, 0.1, { how: easeIn });
    await carry(t, god, goal, 0.1, { high: 0.1 });
    const at = goal.at.clone().addScaledVector(side, off);
    t.sound("swing", { key: "slash" });
    t.flare(at, god.style.edge, 0.4, 0.12);
    t.burst(at, { count: 8, color: god.style.edge, dir, force: 2.4, big: 0.05, life: 0.35 });
  }
  limb(t, god, "wind", 0.11, { how: easeOut });
  await carry(t, god, { x: god.pose.x - dir.x * 0.35, z: god.pose.z - dir.z * 0.35 }, 0.11, { high: 0.12, ease: easeOut });
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.04 });
  t.sound("thrust");
  limb(t, god, goal.turns, 0.11, { how: easeIn });
  await carry(t, god, goal, 0.11, { high: 0.06, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.07, flare: 0.5 });
  limb(t, god, "follow", 0.14, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.12);
  cut();
  home(t, god, 0.32, 0.4);
}
