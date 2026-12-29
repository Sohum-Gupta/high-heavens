import { easeIn, easeOut, spread, vec } from "../../effects.js";
import { carry, home, limb, reach } from "../bodies.js";

/** Hel lifts her shroud and glides in; it falls on the enemy, and the claws of the dead come out of it. */
export default async function (t, god, { hex, dir, aim, land }) {
  const { color, edge, rim } = god.style;
  const mist = (at, count, wide) => {
    for (let i = 0; i < count; i++) t.puff(at.clone().add(vec(spread() * wide, spread() * wide, spread() * wide)), vec(0, 0.4, 0), { color: 0x241038, life: 0.8, big: 0.5, thick: 0.45 });
  };
  const hand = () => t.pointOf(god, god.limbs.where(god.limbs.rig.middle));
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.36);
  await t.pose(god, { x: -dir.x * 0.14, z: -dir.z * 0.14, y: 0.1, bx: -dir.x * 0.08, bz: -dir.z * 0.08 }, 0.36);
  t.gather(hand(), { count: 20, color, seconds: 0.14, big: 0.09 });
  await t.wait(0.08);
  const pose = { bx: dir.x * 0.14, bz: dir.z * 0.14 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.35, deep: 0.02 });
  t.sound("swing", { key: "claw" });
  mist(god.node.position.clone().setY(god.node.position.y + god.lift + 0.2), 5, 0.3);
  const cut = t.ribbon(hand, { color: edge, wide: 0.3, long: 14, glow: 0.5 });
  t.pose(god, pose, 0.2);
  limb(t, god, goal.turns, 0.21, { how: easeIn });
  await carry(t, god, goal, 0.21, { high: 0.12, ease: easeIn });
  const side = vec(-dir.z, 0, dir.x);
  for (const i of [-1, 0, 1])
    t.slash(goal.at.clone().addScaledVector(dir, 0.12).addScaledVector(side, i * 0.2).add(vec(0, i * 0.13, 0)), dir, side.clone().multiplyScalar(0.4).setY(-1), { color: edge, rim: rim ?? 0x4a1a8a, big: 0.8, sweep: 2.6, inner: 0.82, seconds: 0.34 });
  mist(goal.at, 6, 0.3);
  const landed = land({ at: goal.at, held: 0.1, flare: 0.4 });
  carry(t, god, { x: goal.x + dir.x * 0.07, z: goal.z + dir.z * 0.07 }, 0.14, { ease: easeOut });
  await landed;
  await t.wait(0.18);
  cut();
  home(t, god, 0.55, 0.1);
}
