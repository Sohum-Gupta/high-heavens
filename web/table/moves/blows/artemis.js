import { easeIn, easeOut } from "../../effects.js";
import { carry, home, limb, reach } from "../bodies.js";
import { aimed, another, pull, shootBow } from "./bow.js";

/** The string goes back to the hand, and the hand to her cheek, with a new arrow. */
async function draw(t, god, seconds = 0.4) {
  limb(t, god, "rest", seconds);
  pull(t, god, 1, seconds * 0.8);
  await another(t, god);
}

/** Artemis does not put the bow away: she lunges until the point touches, and only then lets go. */
export default async function (t, god, { hex, dir, aim, land }) {
  const yaw = aimed(t, god, dir, "strike");
  t.sound("draw");
  limb(t, god, "wind", 0.28);
  await t.pose(god, { yaw, x: -dir.x * 0.2, z: -dir.z * 0.2, bx: -dir.x * 0.06, bz: -dir.z * 0.06, squash: 0.05 }, 0.28);
  await t.wait(0.05);
  const pose = { yaw, bx: dir.x * 0.08, bz: dir.z * 0.08 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.2, deep: 0.06 });
  t.sound("dash");
  t.pose(god, { ...pose, squash: 0 }, 0.16);
  limb(t, god, goal.turns, 0.16, { how: easeOut });
  await carry(t, god, goal, 0.17, { high: 0.1, ease: easeIn });
  t.sound("shoot", { key: "arrow", at: goal.at });
  pull(t, god, 0, 0.04);
  god.limbs.arm(false);
  // The arrow goes right through, and out into the air behind.
  const out = goal.at.clone().addScaledVector(dir, 1.5);
  const thing = t.weaponOf(god);
  t.missile(goal.at.clone(), out, { color: god.style.edge, thing, arc: 0, wide: 0.1, big: 0.1, fast: 1.5 }).then(() => thing.traverse((part) => part.isMesh && part.material.dispose()));
  const landed = land({ at: goal.at, held: 0.07, flare: 0.5 });
  t.pose(god, { bx: -dir.x * 0.05, bz: -dir.z * 0.05 }, 0.16);
  carry(t, god, { x: goal.x - dir.x * 0.12, z: goal.z - dir.z * 0.12 }, 0.16, { ease: easeOut });
  await landed;
  await t.wait(0.18);
  draw(t, god, 0.5);
  home(t, god, 0.42, 0.22);
}

export const shoot = (t, god, how) =>
  shootBow(t, god, how, {
    async rest() {
      t.pose(god, { bx: 0, bz: 0, yaw: 0 }, 0.45);
      await draw(t, god);
    },
  });
