// Attacks of the gods whose bodies can move (rigs.js). They wind up, step in and
// strike, and the weapon stops at the skin of whoever stands there: the place to
// stand is worked out from the stance of the blow and the shape of the enemy.
import { arcOf, easeIn, easeOut, smooth, spread, vec } from "../effects.js";
import { BLOWS } from "./blows.js";

const UP = vec(0, 1, 0);
export const hasBody = (god) => Boolean(god.limbs && god.figure.userData.statue && BLOWS[god.id].default);
/** Brings the body into a stance. */
export const limb = (t, god, stance, seconds, how) => god.limbs.to(t.run, stance, seconds, how);

/** What stands on a hex and can be touched: a god, a home, or nothing. */
function solidOn(t, hex) {
  const god = t.standing(hex);
  if (god) return god;
  const home = [0, 1].map((seat) => t.homeOf(seat)).find(({ at }) => at.distanceTo(t.placeOf(hex)) < 0.1);
  return home?.node ?? null;
}

/**
 * The nearest skin on the way along `dir` that passes through `at`, or null.
 * `wide` is how thick the thing is that comes that way.
 */
function skinAlong(corners, at, dir, wide) {
  const side = vec(-dir.z, 0, dir.x);
  const to = vec();
  for (let grow = 1; grow < 6; grow *= 1.5) {
    let near = Infinity;
    for (const corner of corners) {
      to.copy(corner).sub(at);
      if (Math.abs(to.y) < wide * grow && Math.abs(to.dot(side)) < wide * grow) near = Math.min(near, to.dot(dir));
    }
    if (near < Infinity) return near;
  }
  return null;
}

/**
 * How to reach the enemy with a stance: the turns of the bones, and where the
 * body has to be. `pose` is how the body leans at that moment, `high` how high
 * on the enemy the blow goes, `deep` how far it goes in.
 */
export function reach(t, god, { hex, dir, aim, pose, stance = "strike", high = 1.15, deep = 0.03 }) {
  const { limbs } = god;
  const { rig } = limbs;
  const { tip, wide } = rig;
  const there = t.placeOf(hex);
  const enemy = solidOn(t, hex);
  const want = enemy?.limbs !== undefined ? enemy.node.position.y + enemy.lift + high : Math.max(aim.y, 0.3);
  const still = { x: 0, y: 0, z: 0, twist: 0, squash: 0, ...pose };
  const tipAt = (turns) => t.pointOf(god, limbs.where(tip, rig.hits, turns), still);
  // Lifts or lowers the blow until it is at that height.
  let [low, up] = [-(rig.bends ?? 0.75), rig.bends ?? 0.75];
  let turns;
  let at;
  for (let i = 0; i < 9; i++) {
    const angle = (low + up) / 2;
    turns = limbs.lifted(stance, angle);
    at = tipAt(turns);
    if (at.y < want) low = angle;
    else up = angle;
  }
  const line = there.clone().sub(at).setY(0);
  const side = vec(-dir.z, 0, dir.x);
  const across = side.clone().multiplyScalar(line.dot(side)); // to be right in front
  const way = enemy ? skinAlong(t.skinOf(enemy), at.clone().add(across), dir, wide * 0.56) : null;
  const go = across.addScaledVector(dir, (way ?? line.dot(dir) - 0.15) + deep);
  return { turns, x: go.x, z: go.z, at: at.add(go) };
}

/** The light that the tip of the weapon draws through the air. */
export const trail = (t, god, more) => t.ribbon(() => t.pointOf(god, god.limbs.where(god.limbs.rig.tip)), { color: god.style.edge, ...more });

/** Runs the body to a place, with a jump on the way. */
export function carry(t, god, to, seconds, { high = 0, ease = smooth } = {}) {
  const from = { x: god.pose.x, y: god.pose.y, z: god.pose.z };
  const mark = {};
  for (const key of ["x", "y", "z"]) god.last[key] = mark;
  return t.run(seconds, (n) => {
    if (god.last.x !== mark) return;
    god.pose.x = from.x + (to.x - from.x) * n;
    god.pose.z = from.z + (to.z - from.z) * n;
    god.pose.y = from.y * (1 - n) + Math.sin(n * Math.PI) * high;
  }, ease);
}

/** It moves with its foot again, unless the next blow has begun. */
export function lift(t, god, mine) {
  if (god.planted !== mine) return;
  god.planted = null;
  if (!god.fallen) t.pose(god, { yaw: 0 }, 0.4);
}

/** Back to its own place, the weapon at rest again. */
export async function home(t, god, seconds, high) {
  const mine = god.planted;
  t.pose(god, { bx: 0, bz: 0, twist: 0, squash: 0 }, seconds);
  limb(t, god, "rest", seconds * 1.35);
  await carry(t, god, { x: 0, z: 0 }, seconds, { high });
  lift(t, god, mine);
}

export async function strike(t, god, how) {
  god.planted = {};
  t.lean(god.node.position.clone().lerp(how.aim, 0.6), { near: 0.3, pull: 3.4 });
  await BLOWS[god.id].default(t, god, how);
}

/** Where a shot meets the enemy, `deep` in it, and the level way there. */
export function touchOf(t, { hex, aim, from, deep = 0 }) {
  const enemy = solidOn(t, hex);
  const touch = aim.clone();
  if (enemy?.limbs !== undefined) touch.y = enemy.node.position.y + enemy.lift + 1.1;
  const flat = touch.clone().sub(from).setY(0).normalize();
  const skin = enemy ? skinAlong(t.skinOf(enemy), touch, flat, 0.07) : null;
  return { touch: touch.addScaledVector(flat, (skin ?? 0) + deep), flat };
}

/**
 * Draws and lets go of a shot that is not the weapon itself: an arrow, a bolt.
 * Answers where it starts, where it meets the enemy, and how to come to rest.
 */
export async function cast(t, god, { hex, dir, aim, ready }) {
  const { limbs } = god;
  const [point, name] = limbs.rig.muzzle ?? [limbs.rig.tip, limbs.rig.hits];
  const start = () => t.pointOf(god, limbs.where(point, name));
  const mine = (god.planted = {});
  t.face(god, dir, 0.2, 0.94);
  t.pose(god, { bx: -dir.x * 0.08, bz: -dir.z * 0.08, squash: 0.03 }, 0.28);
  await Promise.all([limb(t, god, "draw", 0.3), ready(start)]);
  t.pose(god, { bx: dir.x * 0.1, bz: dir.z * 0.1, squash: 0 }, 0.1);
  await limb(t, god, "loose", 0.1, { how: easeIn });
  const from = start();
  return {
    from, ...touchOf(t, { hex, aim, from }),
    rest() {
      t.pose(god, { bx: 0, bz: 0 }, 0.4);
      limb(t, god, "rest", 0.5);
      t.wait(0.1).then(() => lift(t, god, mine));
    },
  };
}

/** Which way something points at the end of its flight (see `missile`). */
export function landing(from, to, arc) {
  const way = arcOf(from, to, arc * Math.min(1, from.distanceTo(to) / 4));
  return to.clone().sub(way(0.96, vec())).normalize();
}

/**
 * Throws the weapon that is in the hand. `ready` is what gathers while it is
 * drawn back, `arrive` what happens where it lands.
 */
export async function hurl(t, god, { hex, dir, aim, shot, special, ready, arrive, land }) {
  const { limbs, style } = god;
  const { tip, middle } = limbs.rig;
  const where = (turns) => limbs.where(middle, "weapon", turns);
  const long = vec(...tip).distanceTo(vec(...middle)) * god.size;
  const mine = (god.planted = {});
  t.face(god, dir, 0.2, 0.94);
  t.pose(god, { x: -dir.x * 0.1, z: -dir.z * 0.1, bx: -dir.x * 0.12, bz: -dir.z * 0.12, squash: 0.04 }, 0.28);
  const drawn = limb(t, god, "draw", 0.3);
  await Promise.all([drawn, ready(() => t.pointOf(god, where()))]);
  t.pose(god, { x: dir.x * 0.14, z: dir.z * 0.14, bx: dir.x * 0.2, bz: dir.z * 0.2, squash: 0 }, 0.14);
  await limb(t, god, "loose", 0.13, { how: easeIn });
  const from = t.pointOf(god, where());
  const thing = t.weaponOf(god);
  const color = shot.color ?? style.color;
  limbs.arm(false);
  t.sound("shoot", { key: shot.tumble ? "throw" : "spear", at: from });
  // It stops where its point meets the enemy, as steep as it comes down.
  const arc = shot.arc ?? 0.5;
  const { touch, flat } = touchOf(t, { hex, aim, from, deep: shot.tumble ? 0 : 0.05 });
  const end = touch.clone();
  for (let i = 0; i < 4; i++) end.copy(touch).addScaledVector(shot.tumble ? flat : landing(from, end, arc), shot.tumble ? -0.12 : -long);
  let turned = 0;
  const flight = {
    color, thing, arc, wide: (shot.wide ?? 0.1) * (special ? 1.4 : 1), big: 0.12,
    spin(one) {
      turned += 0.016 * (shot.tumble ?? shot.roll ?? 0);
      if (shot.tumble) one.rotateX(turned * 1.6);
      else one.rotateZ(turned);
    },
  };
  t.wait(0.1).then(() => t.pose(god, { x: 0, z: 0, bx: 0, bz: 0 }, 0.35));
  await t.missile(from, end, flight);
  arrive(touch);
  const gone = t.show(thing); // it stays there for a moment
  const landed = land({ at: touch });
  const spent = (one) => one.traverse((part) => part.isMesh && part.material.dispose());
  if (shot.back) {
    // The hammer always comes home, into the open hand.
    (async () => {
      limb(t, god, "call", 0.3);
      await t.wait(0.16);
      gone();
      const hand = () => t.pointOf(god, where(limbs.stances.call), { x: 0, z: 0, bx: 0, bz: 0 });
      await t.missile(thing.position.clone(), hand(), { ...flight, arc: 1.2, trail: 1, fast: 1.1 });
      spent(thing);
      limbs.arm(true);
      if (god.fallen) return lift(t, god, mine);
      t.sound("ring");
      t.flare(hand(), color, 0.8, 0.18);
      t.pose(god, { squash: 0.05 }, 0.06).then(() => t.pose(god, { squash: 0 }, 0.2));
      await limb(t, god, "call", 0.08, { how: easeOut });
      limb(t, god, "rest", 0.45);
      lift(t, god, mine);
    })();
  } else {
    (async () => {
      limb(t, god, "call", 0.4);
      await t.wait(0.34);
      // The spear goes up in light, and is in the hand again.
      const spots = Array.from({ length: 16 }, (_, i) => vec(0, 0, (i / 15 - 0.5) * 2 * long).applyQuaternion(thing.quaternion).add(thing.position));
      for (const spot of spots) t.spark(spot, vec(spread() * 0.4, 0.7, spread() * 0.4), { color, life: 0.7, big: 0.1 });
      gone();
      spent(thing);
      if (!god.fallen) t.gather(t.pointOf(god, where()), { count: 30, color, seconds: 0.26, big: 0.08 });
      await t.wait(0.26);
      limbs.arm(true);
      if (god.fallen) return lift(t, god, mine);
      t.glow(god, color, 0.3, 0.3);
      limb(t, god, "rest", 0.5);
      lift(t, god, mine);
    })();
  }
  return landed;
}
