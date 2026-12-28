import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Kronos turns his back into it, and the scythe comes round in one great arc. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.22, 0.94);
  limb(t, god, "wind", 0.38);
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.06 }, 0.38);
  await t.wait(0.06);
  const pose = { bx: dir.x * 0.1, bz: dir.z * 0.1 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.06 });
  t.sound("swing", { key: "reap" });
  const cut = trail(t, god, { wide: 0.13, long: 18, glow: 0.8 });
  t.pose(god, { ...pose, squash: 0 }, 0.24);
  // He is there first; the blade follows, and is fastest at the end.
  limb(t, god, goal.turns, 0.25, { how: (n) => n ** 1.8 });
  await carry(t, god, goal, 0.25, { high: 0.12, ease: easeOut });
  const landed = land({ at: goal.at, held: 0.11, flare: 0.45 });
  await landed;
  // On through, to the other side.
  limb(t, god, "follow", 0.2, { keep: true, how: easeOut });
  carry(t, god, { x: goal.x - dir.x * 0.2, z: goal.z - dir.z * 0.2 }, 0.2, { ease: easeIn });
  await t.wait(0.24);
  cut();
  home(t, god, 0.5, 0.1);
}
