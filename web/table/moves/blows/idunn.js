import { easeIn, easeOut, vec } from "../../effects.js";
import { carry, home, limb, reach, trail } from "../bodies.js";

/** Idunn gathers her basket to her side and swings it with both arms. Golden apples burst from it. */
export default async function (t, god, { hex, dir, aim, land }) {
  const { color } = god.style;
  t.face(god, dir, 0.2, 0.94);
  limb(t, god, "wind", 0.32);
  await t.pose(god, { x: -dir.x * 0.14, z: -dir.z * 0.14, bx: -dir.x * 0.06, bz: -dir.z * 0.06, squash: 0.04 }, 0.32);
  await t.wait(0.05);
  const pose = { bx: dir.x * 0.14, bz: dir.z * 0.14 };
  const goal = reach(t, god, { hex, dir, aim, pose, high: 1.1, deep: 0.04 });
  t.sound("swing");
  const cut = trail(t, god, { wide: 0.2, long: 12, glow: 0.6 });
  t.pose(god, { ...pose, squash: 0 }, 0.18);
  limb(t, god, goal.turns, 0.19, { how: easeIn });
  await carry(t, god, goal, 0.19, { high: 0.14, ease: easeIn });
  const landed = land({ at: goal.at, held: 0.1, flare: 0.5 });
  limb(t, god, "follow", 0.18, { keep: true, how: easeOut });
  // Apples fly up out of the basket, and fall in golden light.
  const side = vec(-dir.z, 0, dir.x);
  for (let i = 0; i < 5; i++) {
    const apple = t.propOf("apple");
    const gone = t.show(apple);
    const way = dir.clone().multiplyScalar(0.35 + (i % 3) * 0.3).addScaledVector(side, (i - 2) * 0.6);
    const up = 2.6 + (i % 2) * 0.7;
    t.run(0.75, (n) => {
      apple.position.copy(goal.at).addScaledVector(way, n * 1.3);
      apple.position.y += up * n - 3.6 * n * n;
      apple.rotation.set(n * 7 + i, n * 5, i);
      apple.scale.setScalar(0.5 * Math.min(1, (1 - n) * 4));
    }).then(() => {
      t.spark(apple.position, vec(0, 0.7, 0), { color, life: 0.6, big: 0.14 });
      gone();
    });
  }
  await landed;
  await t.wait(0.16);
  cut();
  home(t, god, 0.42, 0.1);
}
