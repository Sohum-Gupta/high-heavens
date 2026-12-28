import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

const BIFROST = [0xff5a4a, 0xffd34d, 0x6dff7a, 0x4fb0ff, 0xa06bff];

/** His hand goes to the belt, and takes the sword or puts it back. */
async function belt(t, god, yes, seconds) {
  await limb(t, god, "grasp", seconds, { how: easeOut });
  god.limbs.arm(yes);
}

/** Heimdallr takes the horn from his lips, draws his sword, and cuts down across the enemy. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  t.pose(god, { squash: 0.03 }, 0.2);
  await belt(t, god, true, 0.22);
  t.sound("draw");
  limb(t, god, "wind", 0.26, { how: easeOut });
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.04 }, 0.26);
  await t.wait(0.05);
  const pose = { bx: dir.x * 0.12, bz: dir.z * 0.12 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.08 });
  t.sound("slash");
  const ends = BIFROST.map((color, i) => t.ribbon(() => t.pointOf(god, god.limbs.where(god.limbs.rig.tip.map((v, k) => v + (god.limbs.rig.middle[k] - v) * (i * 0.36)))), { color, wide: 0.05, long: 12, glow: 0.5 }));
  t.pose(god, { ...pose, squash: 0 }, 0.18);
  limb(t, god, goal.turns, 0.18, { how: easeIn });
  await carry(t, god, goal, 0.18, { high: 0.1, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.08, flare: 0.45 });
  // The cut goes on through.
  t.pose(god, { bx: dir.x * 0.18, bz: dir.z * 0.18 }, 0.18);
  limb(t, god, "follow", 0.2, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.14);
  for (const end of ends) end();
  const mine = god.planted;
  t.pose(god, { bx: 0, bz: 0, twist: 0, squash: 0 }, 0.4);
  const back = carry(t, god, { x: 0, z: 0 }, 0.4, { high: 0.08 });
  await belt(t, god, false, 0.36);
  await back;
  if (god.planted === mine) home(t, god, 0.3, 0);
}
