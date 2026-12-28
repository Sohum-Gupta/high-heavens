import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, limb, reach } from "../bodies.js";

const UP = vec(0, 1, 0);

/** Heracles needs no weapon: his fist goes back as far as it can, and comes with all of him behind it. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.3);
  await t.pose(god, { x: -dir.x * 0.2, z: -dir.z * 0.2, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.06 }, 0.3);
  await t.wait(0.07);
  const pose = { bx: dir.x * 0.16, bz: dir.z * 0.16 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.25, deep: 0.05 });
  t.sound("swing", { key: "punch" });
  const fist = () => t.pointOf(god, god.limbs.where(god.limbs.rig.tip));
  const cut = t.ribbon(fist, { color: god.style.edge, wide: 0.24, long: 9, glow: 0.45 });
  t.pose(god, { ...pose, squash: 0 }, 0.15);
  // First the step, then the fist.
  t.wait(0.03).then(() => limb(t, god, goal.turns, 0.13, { how: easeIn }));
  await carry(t, god, goal, 0.16, { high: 0.12, ease: easeIn });
  t.sound("swing", { key: "smash" });
  const landed = land({ stone: true, at: goal.at, held: 0.12, flare: 0.5 });
  t.slash(goal.at.clone().addScaledVector(dir, -0.05), vec(-dir.z, 0, dir.x), UP, { color: god.style.edge, big: 1.1, sweep: 6.28, inner: 0.85, start: 0, seconds: 0.25 });
  t.jolt(god.node.position.clone().add(vec(goal.x, 0, goal.z)).setY(0), 0.08, 1.2);
  limb(t, god, "follow", 0.16, { keep: true, how: easeOut });
  carry(t, god, { x: goal.x + dir.x * 0.08, z: goal.z + dir.z * 0.08 }, 0.16, { ease: easeOut });
  await landed;
  cut();
  await t.wait(0.18);
  home(t, god, 0.44, 0.1);
}
