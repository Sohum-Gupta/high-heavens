import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Zeus lifts the bolt, the sky answers it, and he drives it in with his own hand. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  const tip = () => t.pointOf(god, god.limbs.where(god.limbs.rig.tip));
  limb(t, god, "wind", 0.32);
  await t.pose(god, { x: -dir.x * 0.14, z: -dir.z * 0.14, bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.05 }, 0.32);
  t.bolt(tip(), { wide: 0.03, seconds: 0.3 });
  await t.wait(0.12);
  const pose = { bx: dir.x * 0.1, bz: dir.z * 0.1 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.1 });
  t.sound("swing", { key: "smash" });
  const cut = trail(t, god, { wide: 0.12, long: 13, glow: 1.4 });
  t.pose(god, { ...pose, squash: 0 }, 0.2);
  limb(t, god, goal.turns, 0.21, { how: (n) => n ** 2 });
  await carry(t, god, goal, 0.21, { high: 0.16, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.12, flare: 0.55 });
  t.sound("bolt");
  t.bolt(goal.at, { wide: 0.045, seconds: 0.35 });
  limb(t, god, "follow", 0.16, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.14);
  cut();
  if (god.fallen) return home(t, god, 0.2, 0);
  limb(t, god, "wind", 0.22, { how: easeOut });
  await carry(t, god, { x: goal.x - dir.x * 0.3, z: goal.z - dir.z * 0.3 }, 0.18, { ease: easeOut });
  home(t, god, 0.42, 0.06);
}
