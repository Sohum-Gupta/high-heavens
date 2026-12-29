import { easeIn, easeOut, smooth, vec } from "../../effects.js";
import { lift, limb, touchOf } from "../bodies.js";

const UP = vec(0, 1, 0);

/** Freyr's sword fights by itself: he calls it, sends it, and it comes back to his side. */
export default async function (t, god, { hex, also, second, dir, aim, land }) {
  const { limbs, style } = god;
  const { middle, tip } = limbs.rig;
  const long = vec(...tip).distanceTo(vec(...middle)) * god.size;
  const mine = god.planted;
  const beside = () => t.pointOf(god, limbs.where(middle));
  t.face(god, dir, 0.2, 0.94);
  t.pose(god, { bx: -dir.x * 0.08, bz: -dir.z * 0.08 }, 0.26);
  await limb(t, god, "wind", 0.26);
  // The sword that floats beside him leaves its place.
  const sword = t.weaponOf(god);
  sword.position.copy(beside());
  sword.quaternion.setFromUnitVectors(vec(0, 0, 1), t.pointOf(god, limbs.where(tip)).sub(sword.position).normalize());
  const gone = t.show(sword);
  limbs.arm(false);
  t.sound("swing", { key: "thrust" });
  const point = () => vec(0, 0, long).applyQuaternion(sword.quaternion).add(sword.position);
  const cut = t.ribbon(point, { color: style.edge, wide: 0.07, long: 14, glow: 0.8 });
  /** Turns it to point somewhere, `n` of the way from how it was. */
  const aimed = sword.clone();
  const turn = (from, way, n) => {
    aimed.position.set(0, 0, 0);
    aimed.lookAt(way);
    sword.quaternion.slerpQuaternions(from, aimed.quaternion, n);
  };
  // Up, once around over his head, and level with the enemy.
  const head = god.node.position.clone().setY(god.node.position.y + god.lift + 2.35);
  const start = sword.position.clone();
  const first = Math.atan2(start.x - head.x, start.z - head.z);
  const from = sword.quaternion.clone();
  await t.run(0.3, (n) => {
    const round = first + n * Math.PI * 2;
    const wide = 0.62;
    sword.position.set(head.x + Math.sin(round) * wide, start.y + (head.y - start.y) * Math.min(1, n * 1.6), head.z + Math.cos(round) * wide);
    turn(from, vec(Math.cos(round), 0.12, -Math.sin(round)), Math.min(1, n * 3));
  }, smooth);
  // He throws out his arm, and it goes for them one after the other.
  t.pose(god, { bx: dir.x * 0.14, bz: dir.z * 0.14 }, 0.12);
  limb(t, god, "strike", 0.13, easeIn);
  const goals = [{ hex, aim }, ...(also ? [{ hex: second, aim: also }] : [])];
  let landed;
  for (const [i, goal] of goals.entries()) {
    const at = sword.position.clone();
    const { touch } = touchOf(t, { ...goal, from: at, deep: 0.06 });
    const way = touch.clone().sub(at).normalize();
    const end = touch.clone().addScaledVector(way, -long);
    const was = sword.quaternion.clone();
    await t.run(i ? 0.09 : 0.06, (n) => turn(was, way, n));
    t.sound("swing", { key: "slash" });
    await t.run(0.13, (n) => sword.position.lerpVectors(at, end, n), easeIn);
    for (let k = 0; k < 8; k++) t.spark(touch, vec(Math.sin(k * 0.8) * 1.3, 0.7, Math.cos(k * 0.8) * 1.3), { color: style.color, life: 0.55, big: 0.09 });
    landed = land({ at: touch, held: 0.06, flare: 0.5 }, i);
    await t.wait(0.12);
    // It pulls itself out.
    const flat = way.clone().setY(0).normalize();
    await t.run(0.12, (n) => sword.position.copy(end).addScaledVector(flat, -0.4 * n).addScaledVector(UP, 0.25 * n), easeOut);
  }
  // Home to his side.
  const back = async () => {
    const at = sword.position.clone();
    const was = sword.quaternion.clone();
    t.pose(god, { bx: 0, bz: 0 }, 0.4);
    limb(t, god, "call", 0.2);
    await t.run(0.36, (n) => {
      const goal = beside();
      sword.position.lerpVectors(at, goal, n).setY(at.y + (goal.y - at.y) * n + Math.sin(n * Math.PI) * 0.6);
      turn(was, t.pointOf(god, limbs.where(tip)).sub(goal), n);
    }, smooth);
    cut();
    gone();
    sword.traverse((part) => part.isMesh && part.material.dispose());
    limbs.arm(true);
    if (god.fallen) return lift(t, god, mine);
    t.glow(god, style.color, 0.25, 0.3);
    limb(t, god, "rest", 0.4);
    lift(t, god, mine);
  };
  back();
  await landed;
}
