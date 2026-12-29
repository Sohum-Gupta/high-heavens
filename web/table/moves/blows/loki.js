import { easeIn, easeOut, smooth, vec } from "../../effects.js";
import { carry, lift, limb, reach, trail } from "../bodies.js";

/** Loki goes up in green flame, steps out of it behind the enemy, and stabs with a blade of light. */
export default async function (t, god, { hex, dir, aim, land }) {
  const { limbs, style } = god;
  const { color, edge, rim } = style;
  const mine = god.planted;
  const here = god.node.position.clone();
  const flame = (at) => t.veil(at, { color, rim, wide: [0.4, 0.55], tall: [0.7, 2], seconds: 0.5, flow: 2.2, soft: 0.8 });
  t.face(god, dir, 0.16, 0.94);
  t.pose(god, { squash: 0.08, bx: dir.x * 0.08, bz: dir.z * 0.08 }, 0.2);
  await t.wait(0.14);
  // Out of the flame on the other side, with his arm already raised.
  t.sound("step", { key: "flame" });
  flame(here);
  await t.dissolve(god, 1, 0.13, color);
  const back = dir.clone().negate();
  const { yaw } = god.pose;
  Object.assign(god.pose, { yaw: yaw + Math.PI, bx: 0, bz: 0, squash: 0 });
  await limb(t, god, "wind", 0.02);
  const pose = { bx: back.x * 0.12, bz: back.z * 0.12 };
  const goal = reach(t, god, { hex, dir: back, aim, pose, high: 1.15, deep: 0.1 });
  const start = { x: goal.x + dir.x * 0.42, z: goal.z + dir.z * 0.42 };
  Object.assign(god.pose, { ...start, y: 0.08 });
  // The blade is light: it is there as long as he needs it.
  const blade = t.propOf("sword");
  blade.traverse((part) => {
    if (!part.isMesh) return;
    part.material = part.material.clone();
    part.material.color.set(color);
    part.material.emissive?.set(color).multiplyScalar(0.9);
  });
  const gone = t.show(blade);
  let held = true;
  let big = 0;
  const [hand, tip] = [limbs.rig.middle, limbs.rig.tip];
  t.run(3, () => {
    if (!held) return;
    blade.position.copy(t.pointOf(god, limbs.where(hand)));
    const point = t.pointOf(god, limbs.where(tip));
    const long = point.distanceTo(blade.position);
    blade.lookAt(point);
    blade.position.lerp(point, 0.12);
    blade.scale.setScalar(Math.max(0.001, (big * long) / 0.72));
  });
  t.run(0.14, (n) => (big = n), easeOut);
  flame(here.clone().add(vec(start.x, 0, start.z)));
  await t.dissolve(god, 0, 0.13, color);
  await t.wait(0.06);
  t.sound("swing", { key: "slash" });
  const cut = trail(t, god, { wide: 0.14, long: 14, glow: 1.2 });
  t.pose(god, { ...pose, squash: 0 }, 0.14);
  limb(t, god, goal.turns, 0.15, { how: easeIn });
  await carry(t, god, goal, 0.15, { ease: easeIn });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.5, dir: back });
  carry(t, god, { x: goal.x + back.x * 0.06, z: goal.z + back.z * 0.06 }, 0.12, { ease: easeOut });
  await landed;
  await t.wait(0.16);
  cut();
  // Gone again, and back where he was, as if nothing had been.
  const end = () => {
    held = false;
    gone();
    blade.traverse((part) => part.isMesh && part.material.dispose());
  };
  t.run(0.1, (n) => (big = 1 - n));
  if (god.fallen) return end();
  const there = here.clone().add(vec(god.pose.x, 0, god.pose.z));
  flame(there);
  await t.dissolve(god, 1, 0.12, color);
  end();
  if (god.fallen) return;
  Object.assign(god.pose, { x: 0, z: 0, y: 0, bx: 0, bz: 0, yaw, squash: 0.06 });
  flame(here);
  limb(t, god, "rest", 0.02);
  await t.dissolve(god, 0, 0.14, color);
  t.pose(god, { squash: 0 }, 0.25, smooth);
  lift(t, god, mine);
}
