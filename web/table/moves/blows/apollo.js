import { easeIn, easeOut, spread, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";
import { another, shootBow } from "./bow.js";

/** Apollo swings the burning arrow like a blade, and fire hangs in the air where it went. */
export default async function (t, god, { hex, dir, aim, land }) {
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.3);
  await t.pose(god, { x: -dir.x * 0.18, z: -dir.z * 0.18, bx: -dir.x * 0.1, bz: -dir.z * 0.1, squash: 0.04 }, 0.3);
  await t.wait(0.05);
  const pose = { bx: dir.x * 0.13, bz: dir.z * 0.13 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.05 });
  t.sound("swing", { key: "slash" });
  const cut = trail(t, god, { wide: 0.2, long: 16, glow: 1 });
  let burning = true;
  const drip = () => {
    if (!burning) return;
    const at = t.pointOf(god, god.limbs.where(god.limbs.rig.tip));
    for (let i = 0; i < 3; i++) t.spark(at, vec(spread() * 0.4, 0.5 + Math.random() * 0.6, spread() * 0.4), { color: i ? 0xffb03a : 0xff5a1a, life: 0.65, big: 0.12 });
    t.wait(0.016).then(drip);
  };
  drip();
  t.pose(god, { ...pose, squash: 0 }, 0.18);
  limb(t, god, goal.turns, 0.19, { how: easeIn });
  await carry(t, god, goal, 0.19, { high: 0.14, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.06, flare: 0.5 });
  t.burst(goal.at, { count: 34, color: 0xff8a2a, dir, force: 2.6, up: 1.6, fall: 5, big: 0.07, life: 0.9 });
  // The cut goes on to his other side.
  limb(t, god, "follow", 0.2, { keep: true, how: easeOut });
  await landed;
  await t.wait(0.14);
  burning = false;
  cut();
  home(t, god, 0.42, 0.24);
}

/** The bow comes up from his side; the string is of light and only there while he shoots. */
export const shoot = (t, god, how) =>
  shootBow(t, god, how, {
    async rest() {
      t.pose(god, { bx: 0, bz: 0, yaw: 0 }, 0.5);
      god.limbs.cord.shown = false;
      limb(t, god, "rest", 0.5);
      await t.wait(0.16);
      await another(t, god, { count: 34, big: 0.09 });
    },
  });
