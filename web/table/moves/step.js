// How the gods get from one hex to another, each in a way of its own. The way
// itself, and how a statue walks along it, is in road.js.
import { easeIn, easeOut, spread, vec } from "../effects.js";
import { blossom, shade } from "./arrivals.js";
import { findWay, glide, lasting, roadOf, walk } from "./road.js";

const flat = (from, to) => to.clone().sub(from).setY(0);
const chest = (god, up = 0.8) => god.node.position.clone().setY(god.node.position.y + god.lift + up);
const beside = (dir) => vec(-dir.z, 0, dir.x);
/** Even speed, but for a soft start and a soft end. */
const soft = (n) => n + (n * n * (3 - 2 * n) - n) * 0.65;

/** What it looks like when a god comes down on a hex. */
export function land(t, god, at, heavy = false) {
  const deep = heavy ? 0.17 : 0.1;
  t.pose(god, { squash: deep, bx: 0, bz: 0, y: 0, rx: 0, rz: 0 }, 0.05)
    .then(() => t.pose(god, { squash: -deep * 0.3 }, 0.11))
    .then(() => t.pose(god, { squash: 0 }, 0.16));
  t.sound("land", heavy ? { key: "stomp" } : {});
  t.dust(at, { count: heavy ? 20 : 10, force: heavy ? 2.1 : 1.3, color: 0x77728c, big: heavy ? 0.55 : 0.4, life: 0.8 });
  t.jolt(at, heavy ? 0.13 : 0.05, heavy ? 2 : 1);
  if (heavy) {
    t.shake(0.22);
    t.rubble(at, { count: 6, force: 1.6, up: 2, big: 0.055, from: 0.7 });
  }
}
/** It gathers itself: down, and back from where it wants to go. */
const gather = (t, god, dir, deep = 0.11, seconds = 0.13) =>
  t.pose(god, { squash: deep, bx: -dir.x * deep * 1.5, bz: -dir.z * deep * 1.5 }, seconds);
/** Comes to rest without coming down. */
const ease = (t, god, seconds = 0.3) => t.pose(god, { x: 0, y: 0, z: 0, bx: 0, bz: 0, rx: 0, rz: 0, twist: 0, squash: 0 }, seconds);
/** A footfall on the way. */
function foot(t, at, { heavy = false, count = 4 } = {}) {
  t.sound(heavy ? "land" : "step");
  t.dust(at, { count: heavy ? count * 2 : count, force: 0.9, color: 0x77728c, big: heavy ? 0.42 : 0.28, life: 0.6 });
  t.jolt(at, heavy ? 0.07 : 0.025, 0.6);
}

const STEPS = {
  /** From stone to stone, a bound for each. */
  async leap(t, god, road, dir) {
    t.sound("step");
    await gather(t, god, dir);
    await walk(t, god, road, { each: 0.34, high: 0.5, pitch: 0.12, lean: 0.2, touch: (at) => foot(t, at) });
    land(t, god, road.end);
  },
  /** Slow and weighty; the stones feel it. */
  async heavy(t, god, road, dir) {
    t.sound("step");
    await gather(t, god, dir, 0.15, 0.17);
    await walk(t, god, road, { each: 0.4, high: 0.6, pitch: 0.14, lean: 0.2, ground: 0.26, deep: 0.13, touch: (at) => foot(t, at, { heavy: true }) });
    land(t, god, road.end, true);
  },
  /** Vidar says nothing and does not hurry. One heavy boot, then the other. */
  async stride(t, god, road, dir) {
    await t.pose(god, { squash: 0.05, bx: dir.x * 0.1, bz: dir.z * 0.1 }, 0.14);
    await walk(t, god, road, {
      per: 2, each: 0.25, high: 0.12, rock: 0.23, lean: 0.12, ground: 0.24, deep: 0.05,
      touch(at) {
        foot(t, at, { heavy: true, count: 3 });
        t.crack(at, { color: 0xb0704a, big: 0.42, seconds: 0.9 });
      },
    });
    land(t, god, road.end, true);
  },
  /** Heracles runs, head down, and it takes him a moment to stop. */
  async run(t, god, road, dir) {
    const { color } = god.style;
    t.sound("step");
    await gather(t, god, dir, 0.14, 0.16);
    await walk(t, god, road, {
      per: 2, each: 0.165, high: 0.22, rock: 0.15, lean: 0.4, ground: 0.12, deep: 0.06,
      touch: (at) => foot(t, at, { count: 6 }),
      along: (at) => Math.random() < 0.4 && t.dust(at.clone().setY(0), { count: 1, force: 0.6, big: 0.45, color: 0x9a8a78 }),
    });
    land(t, god, road.end, true);
    t.dust(road.end, { count: 14, force: 2.4, color, big: 0.35, life: 0.6 });
  },
  /** Magni jumps, and where he comes down the stone breaks. */
  async bound(t, god, road, dir) {
    const { color } = god.style;
    t.sound("step");
    await gather(t, god, dir, 0.2, 0.2);
    await walk(t, god, road, {
      each: 0.42, high: 1.05, pitch: 0.2, lean: 0.12, ground: 0.22, deep: 0.17,
      touch(at) {
        foot(t, at, { heavy: true });
        t.crack(at, { color, big: 0.7, seconds: 1 });
        t.rubble(at, { count: 4, force: 1.3, up: 1.8, big: 0.05, from: 0.5 });
      },
    });
    t.crack(road.end, { color, big: 1.15 });
    land(t, god, road.end, true);
  },
  /** Hermes: hardly to be seen, but he leaves his picture on every stone. */
  async dash(t, god, road, dir) {
    const { color } = god.style;
    t.sound("step", { key: "dash" });
    await gather(t, god, dir, 0.13, 0.13);
    const cuts = [0.25, 0.75, 1.25].map((up) => t.ribbon(() => chest(god, up), { color, wide: up === 0.75 ? 0.13 : 0.06, long: 26, glow: 1.3 }));
    let next = 0;
    await glide(t, god, road, lasting(road, 0.16, 0.13), {
      high: 0.1, lean: 0.6, turn: 0.95, ease: soft,
      each(at, n) {
        t.spark(vec(at.x + spread() * 0.3, at.y + god.lift + Math.random() * 1.3, at.z + spread() * 0.3), vec(spread() * 0.3, 0.4 + Math.random() * 0.5, spread() * 0.3), { color: 0xfff4cf, life: 1, big: 0.1, fall: 0.5, drag: 2.4, glow: 1.3 });
        if (n * road.count < next || next >= road.count) return;
        next += 1;
        shade(t, god, vec(), color, 0.5);
      },
    });
    for (const cut of cuts) cut();
    t.dust(road.end, { count: 9, force: 1.6, big: 0.35, life: 0.6 });
    t.sound("land");
    ease(t, god, 0.25);
  },
  /** Baldr: turns into light, flows along the stones, and back. */
  async light(t, god, road) {
    const { color } = god.style;
    t.sound("step", { key: "shimmer" });
    t.glow(god, color, 2.5, 0.3);
    god.rings = false;
    await t.dissolve(god, 1, 0.2);
    const spin = (late, wide) => () => {
      const a = t.clock() * 11 + late;
      return chest(god, 0.7).add(vec(Math.cos(a) * wide, Math.sin(a * 0.7) * 0.22, Math.sin(a) * wide));
    };
    const cuts = [t.ribbon(() => chest(god, 0.7), { color, wide: 0.24, long: 24, glow: 2 }), ...[0, 2.1, 4.2].map((late) => t.ribbon(spin(late, 0.34), { color, wide: 0.07, long: 20, glow: 1.4 }))];
    const seconds = lasting(road, 0.2, 0.2);
    t.globe(() => chest(god, 0.7), { color: 0xfff6d8, rim: color, soft: 0.8, seconds: seconds + 0.1, size: (n) => 0.42 * Math.min(1, n * 6, (1 - n) * 6) });
    await glide(t, god, road, seconds, { high: 0.25, ease: soft, each: () => t.burst(chest(god, 0.7), { count: 2, color, force: 0.6, up: 0.4, fall: 0, big: 0.09 }) });
    for (const cut of cuts) cut();
    god.rings = true;
    t.flare(chest(god), color, 1.6);
    t.shine(road.end, color, 0.8);
    t.sound("land");
    await t.dissolve(god, 0, 0.26);
  },
  /** Zeus: lightning that strikes from stone to stone. */
  async bolt(t, god, road) {
    t.glow(god, god.style.color, 3, 0.25);
    t.pose(god, { squash: -0.1 }, 0.16);
    god.rings = false;
    await t.dissolve(god, 1, 0.16);
    for (let i = 1; i <= road.count; i++) {
      const from = chest(god, 0.5);
      t.sound("step", { key: "zap" });
      const leg = roadOf(god.node.position, [road.spots[i]]);
      const to = leg.end.clone().setY(from.y);
      t.tread(leg.end, god.style.color);
      t.bolt(to, { from, wide: 0.06, seconds: 0.34 });
      t.bolt(to, { from, wide: 0.024, seconds: 0.4 });
      t.flare(to, 0xcfe8ff, 0.9);
      t.burst(to, { count: 10, color: 0xbfe0ff, force: 1.8, big: 0.05 });
      await glide(t, god, leg, 0.6 / (road.count + 3), { lit: false, turn: 0.8 });
    }
    god.rings = true;
    const to = chest(god, 0.5);
    t.bolt(road.end, { wide: 0.045, seconds: 0.32, branches: 2, flash: 0.05 });
    t.flare(to, 0xcfe8ff, 1.9);
    t.burst(to, { count: 26, color: 0xbfe0ff, force: 2.4, big: 0.06 });
    await t.dissolve(god, 0, 0.16);
    land(t, god, road.end);
  },
  /** Hades: sinks into his own shadow. It creeps along the ground, and he rises out of it. */
  async shadow(t, god, road) {
    const { color } = god.style;
    const here = god.node.position.clone();
    const under = () => god.node.position.clone().setY(0.02);
    t.sound("step", { key: "shadow" });
    const seconds = lasting(road, 0.2, 0.21);
    t.pool(here, { rim: color, big: 1, seconds: 0.36 + seconds + 0.55, follow: under });
    const veil = { color, rim: 0x1a0636, wide: [0.62, 0.42], tall: [0.6, 1.9], seconds: 0.55, rough: 1, flow: 1.6 };
    t.veil(here, veil);
    t.pose(god, { y: -0.7, squash: 0.2 }, 0.34, easeIn);
    god.rings = false;
    await t.dissolve(god, 1, 0.34);
    t.veil(under(), { ...veil, wide: 0.5, tall: [0.35, 0.5], seconds: seconds + 0.2, follow: under });
    await glide(t, god, road, seconds, {
      ease: soft,
      each(at) {
        t.puff(vec(at.x + spread() * 0.4, 0.12, at.z + spread() * 0.4), vec(0, 0.35, 0), { color: 0x2a1444, life: 0.9, big: 0.5, thick: 0.45 });
        if (Math.random() < 0.5) t.spark(vec(at.x + spread() * 0.4, 0.1, at.z + spread() * 0.4), vec(0, 0.9, 0), { color, life: 0.7, big: 0.07 });
      },
    });
    god.rings = true;
    t.veil(road.end, { ...veil, wide: [0.42, 0.66], tall: [2.1, 0.8] });
    t.sound("land");
    t.pose(god, { y: 0, squash: 0 }, 0.36, easeOut);
    await t.dissolve(god, 0, 0.34);
  },
  /** Hel: floats, and the cold mist comes with her. */
  async mist(t, god, road) {
    const { color } = god.style;
    t.sound("step", { key: "ghost" });
    await t.pose(god, { y: 0.28 }, 0.2);
    let owed = 0;
    await glide(t, god, road, lasting(road, 0.3, 0.27), {
      high: 0.12, lean: -0.2,
      each(at, n) {
        god.pose.y = 0.28 + Math.sin(n * road.count * 5) * 0.05;
        god.pose.twist = Math.sin(n * road.count * 3) * 0.16 * Math.sin(n * Math.PI);
        if ((owed += 1) % 2) return;
        const spot = vec(at.x + spread() * 0.35, at.y + 0.15 + Math.random() * 0.4, at.z + spread() * 0.35);
        t.puff(spot, vec(spread() * 0.2, 0.15, spread() * 0.2), { color: 0x6d5a96, life: 1.3, big: 0.65, thick: 0.32 });
        t.spark(spot, vec(0, 0.4, 0), { color, life: 1, big: 0.06 });
      },
    });
    t.sound("land");
    await ease(t, god, 0.3);
  },
  /** Poseidon rides a wave. */
  async wave(t, god, road) {
    t.sound("step", { key: "wave" });
    const under = () => god.node.position.clone().setY(0.02);
    const seconds = lasting(road, 0.25, 0.23);
    t.pool(under(), { color: 0x06304f, rim: 0x59d0ff, big: 1.05, seconds: seconds + 0.6, follow: under });
    t.veil(under(), { color: 0xaef0ff, rim: 0x0f6fc0, wide: [0.7, 0.98], tall: [0.4, 0.95], top: 1.25, seconds: seconds + 0.45, rough: 0.9, flow: 1.7, follow: under });
    await t.pose(god, { y: 0.24, squash: 0.05 }, 0.16);
    await glide(t, god, road, seconds, {
      lean: 0.26, ease: soft,
      each(at, n) {
        // Up on each swell, down behind it.
        const swell = Math.sin(n * road.count * Math.PI) ** 2;
        god.pose.y = 0.2 + swell * 0.34;
        const dir = road.dir(n);
        const ahead = Math.cos(n * road.count * Math.PI) * Math.sin(n * road.count * Math.PI) * -0.3;
        god.pose.rx = dir.x * ahead;
        god.pose.rz = dir.z * ahead;
        for (let i = 0; i < 3; i++) t.spark(vec(at.x - dir.x * 0.4 + spread() * 0.55, 0.15, at.z - dir.z * 0.4 + spread() * 0.55), vec(spread() * 0.7, 1.3 + Math.random(), spread() * 0.7), { color: 0x8fe0ff, life: 0.7, big: 0.08, fall: 4 });
      },
    });
    t.sound("land", { key: "splash" });
    t.burst(road.end.clone().setY(0.15), { count: 44, color: 0x8fe0ff, force: 2.2, up: 2.6, fall: 6, big: 0.08 });
    t.wave(road.end, 0x59d0ff, 1.5);
    ease(t, god, 0.3);
  },
  /** Loki: gone in a green flame. One sees him on every stone, but he is never there. */
  async flame(t, god, road) {
    const { color, rim } = god.style;
    const fire = { color, rim, wide: [0.5, 0.66], tall: [0.9, 2.3], seconds: 0.55, flow: 2.2, soft: 0.8 };
    t.sound("step", { key: "flame" });
    t.veil(god.node.position.clone(), fire);
    t.pose(god, { twist: 2.2 }, 0.26, easeIn);
    god.rings = false;
    await t.dissolve(god, 1, 0.24);
    god.pose.twist = 0;
    for (let i = 1; i < road.count; i++) {
      const at = road.spots[i];
      god.settled = false;
      god.node.position.copy(at);
      t.tread(at, color);
      t.veil(at, { ...fire, tall: [0.5, 1.5], seconds: 0.42 });
      const dir = road.dir(i / road.count);
      shade(t, god, dir.multiplyScalar(0.3), color, 0.5);
      await t.wait(0.42 / (road.count + 0.6));
    }
    god.settled = false;
    god.node.position.copy(road.end);
    god.rings = true;
    t.tread(road.end, color);
    t.sound("land", { key: "flame" });
    t.veil(road.end, fire);
    t.rise(road.end, { count: 26, color, up: 2.2, big: 0.09 });
    god.pose.twist = -2.2;
    t.pose(god, { twist: 0 }, 0.34, easeOut);
    await t.dissolve(god, 0, 0.28);
  },

  /** Thor throws the hammer ahead and holds on to it. */
  async hammer(t, god, road, dir) {
    const { color } = god.style;
    t.sound("step");
    const hammer = t.propOf("hammer");
    const gone = t.show(hammer, { order: 0 });
    // He swings it round once.
    t.pose(god, { squash: 0.13, twist: -0.9 }, 0.26);
    const cut = t.ribbon(() => hammer.position, { color, wide: 0.17, long: 20 });
    const first = Math.atan2(dir.x, dir.z);
    await t.run(0.28, (n) => {
      const a = first + Math.PI * 2 * (easeIn(n) - 1);
      hammer.scale.setScalar(1.35 * Math.min(1, n * 4));
      hammer.position.copy(chest(god, 1.1)).add(vec(Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75));
      hammer.lookAt(chest(god, 1.1));
    });
    t.pose(god, { squash: -0.12, twist: 0 }, 0.1);
    t.dust(god.node.position, { count: 8, force: 1.6, big: 0.4 });
    t.sound("step", { key: "dash" });
    await glide(t, god, road, lasting(road, 0.2, 0.17), {
      high: 0.55 + Math.min(4, road.count) * 0.28, lean: 0.62, ease: soft,
      each(at, n) {
        const way = road.dir(n);
        // Up behind the hammer, down after it.
        hammer.position.copy(chest(god, 1 + Math.cos(n * Math.PI) * 0.3)).addScaledVector(way, 0.8);
        hammer.lookAt(hammer.position.clone().sub(way));
        t.spark(chest(god, Math.random() * 1.4), vec(spread(), spread(), spread()), { color, life: 0.35, big: 0.09 });
      },
    });
    cut();
    gone();
    t.bolt(road.end.clone().addScaledVector(road.dir(1), 0.35), { color, wide: 0.032, seconds: 0.26, branches: 2, flash: 0.04 });
    land(t, god, road.end, true);
  },
  /** Odin goes as ravens: a whirl of feathers here, and there. */
  async ravens(t, god, road) {
    const { color } = god.style;
    const whirl = (at) => {
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * 6.28;
        const spot = vec(at.x + Math.cos(a) * 0.5, at.y + god.lift + Math.random() * 1.5, at.z + Math.sin(a) * 0.5);
        if (i % 3) t.puff(spot, vec(-Math.sin(a) * 1.5, spread() * 0.6, Math.cos(a) * 1.5), { color: 0x10182c, life: 0.8, big: 0.32, thick: 0.85, fall: 0.5 });
        else t.spark(spot, vec(-Math.sin(a), 0.4, Math.cos(a)), { color, life: 0.7, big: 0.06 });
      }
    };
    t.sound("step", { key: "shadow" });
    whirl(god.node.position);
    t.pose(god, { twist: 1.8 }, 0.18);
    god.rings = false;
    await t.dissolve(god, 1, 0.18, color);
    const seconds = lasting(road, 0.26, 0.2);
    const up = god.lift + 0.8;
    for (const i of [-1, 1]) {
      const raven = t.beastOf("raven");
      const gone = t.show(raven, { order: 6 });
      const path = (n) => road.at(n).addScaledVector(beside(road.dir(n)), Math.sin(n * Math.PI * Math.max(1, road.count / 2)) * 0.5 * i).add(vec(0, up + Math.sin(n * Math.PI) * 0.6, 0));
      const cut = t.ribbon(() => raven.position, { color, wide: 0.05, long: 18, glow: 0.8 });
      t.run(seconds, (n) => {
        raven.position.copy(path(n));
        raven.lookAt(path(Math.min(1.02, n + 0.03)).addScaledVector(road.dir(n), 0.02));
        raven.scale.setScalar(1.9);
        raven.flap(Math.sin(n * seconds * 24 + i) * 0.8);
        raven.fade(Math.min(1, n * 6, (1 - n) * 6));
        if (Math.random() < 0.2) t.puff(raven.position.clone(), vec(spread() * 0.3, -0.2, spread() * 0.3), { color: 0x10182c, life: 0.9, big: 0.16, thick: 0.9, fall: 0.6 });
      }).then(() => (cut(), gone()));
    }
    await glide(t, god, road, seconds);
    god.rings = true;
    whirl(road.end);
    god.pose.twist = -1.8;
    t.pose(god, { twist: 0 }, 0.26, easeOut);
    t.sound("land");
    t.jolt(road.end, 0.05, 1);
    await t.dissolve(god, 0, 0.24, color);
  },
  /** Freyr walks and Idunn skips, and where they set foot things grow. */
  async bloom(t, god, road, dir) {
    const { color, plant = "sprout" } = god.style;
    const grow = (at, count = 4) => blossom(t, at.clone().setY(0), plant, { count, seconds: 1.3, wide: [0.08, 0.36], late: 0.06, big: 0.65 });
    const along = (at) => t.spark(vec(at.x + spread() * 0.4, at.y + Math.random() * 1.4, at.z + spread() * 0.4), vec(0, -0.3, 0), { color, life: 1, big: 0.08, fall: 0.4 });
    const touch = (at) => (foot(t, at, { count: 2 }), grow(at));
    grow(god.node.position);
    t.sound("step");
    await gather(t, god, dir, 0.1, 0.12);
    const how = plant === "flower" ? { each: 0.33, high: 0.55, rock: 0.1, lean: 0.1, ground: 0.14 } : { per: 2, each: 0.19, high: 0.15, rock: 0.09, lean: 0.17, ground: 0.14, deep: 0.04 };
    await walk(t, god, road, { ...how, along, touch });
    land(t, god, road.end);
    blossom(t, road.end, plant, { count: 7, seconds: 1.3, wide: [0.55, 0.8], late: 0.12, big: 0.75 });
  },
  /** Tyr charges behind his shield, low and straight. Athena advances behind hers, step by step. */
  async charge(t, god, road, dir) {
    const { color, guard = "roundShield" } = god.style;
    const marching = guard === "shield";
    t.sound("step");
    const shield = t.propOf(guard);
    const gone = t.show(shield, { order: 0 });
    const hold = (big, way) => {
      shield.position.copy(chest(god, 0.6)).addScaledVector(way, 0.62);
      shield.lookAt(shield.position.clone().add(way));
      shield.scale.setScalar(Math.max(0.01, big));
    };
    t.run(0.16, (n) => hold(1.25 * easeOut(n), dir));
    await gather(t, god, dir, 0.13, 0.17);
    const cuts = [-0.35, 0.35].map((off) => t.ribbon(() => chest(god, 0.35).addScaledVector(beside(dir), off), { color, wide: 0.07, long: 18 }));
    if (marching)
      await walk(t, god, road, {
        per: 2, each: 0.2, high: 0.13, rock: 0.07, lean: 0.24, ground: 0.24, deep: 0.05,
        along: (at, n) => hold(1.25, road.dir(n)),
        touch(at) {
          foot(t, at, { count: 5 });
          t.burst(shield.position, { count: 5, color, force: 1, big: 0.045 });
        },
      });
    else
      await glide(t, god, road, lasting(road, 0.14, 0.18), {
        high: 0.12, lean: 0.55, ease: (n) => n ** 1.25,
        each(at, n) {
          hold(1.25, road.dir(n));
          t.dust(at.clone().setY(0), { count: 1, force: 0.8, big: 0.5, color: 0x77728c });
        },
      });
    for (const cut of cuts) cut();
    land(t, god, road.end, !marching);
    const last = road.dir(1);
    t.burst(shield.position, { count: 22, color, dir: last, force: 2.4, big: 0.055 });
    t.run(0.24, (n) => hold(1.25 * (1 - n), last)).then(gone);
  },
  /** Heimdallr's bridge runs ahead of him, and he walks over it. */
  async bridge(t, god, road, dir) {
    const high = Math.min(1.5, 0.45 + road.count * 0.3);
    const seconds = road.count ** 0.78 * 2 * 0.19;
    const over = (n) => Math.sin(Math.min(1, Math.max(0, n)) * Math.PI) * high;
    t.sound("step", { key: "shimmer" });
    // The colours hurry over to the far end and stay until he is there.
    t.rainbow((n) => road.at(n).add(vec(0, over(n) + 0.05, 0)), (n) => beside(road.dir(n)), seconds + 0.75, { quick: 2.6, late: 0.6, bright: 0.75, gap: 0.17, wide: 0.088 });
    await gather(t, god, dir, 0.09, 0.2);
    await walk(t, god, road, { per: 2, each: 0.19, high: 0.09, rock: 0.08, lean: 0.12, ground: 0.16, deep: 0.03, base: over, touch: () => t.sound("step") });
    t.burst(road.end.clone().setY(0.2), { count: 24, color: 0xffe6b0, force: 1.6 });
    land(t, god, road.end);
  },
  /** Hodr: night comes down over him, rolls along the stones, and leaves him elsewhere. */
  async night(t, god, road) {
    const { color } = god.style;
    const seconds = lasting(road, 0.18, 0.2);
    const all = 0.24 + seconds + 0.2;
    t.sound("step", { key: "shadow" });
    const middle = () => chest(god, 0.7);
    t.globe(middle, { color: 0x01020a, rim: 0x101c4a, soft: 0.42, light: false, seconds: all, size: (n) => 0.95 * Math.min(1, n * all * 6, (1 - n) * all * 6) ** 0.6, power: (n) => 0.95 * Math.min(1, (1 - n) * all * 9) });
    await t.wait(0.14);
    god.rings = false;
    await t.dissolve(god, 1, 0.1, color);
    await glide(t, god, road, seconds, {
      high: 0.1, ease: soft,
      each: () => t.spark(middle().add(vec(spread() * 0.8, spread() * 0.7, spread() * 0.8)), vec(0, 0.1, 0), { color: Math.random() < 0.5 ? 0xffffff : color, life: 1, big: 0.05 }),
    });
    god.rings = true;
    t.sound("land");
    await t.dissolve(god, 0, 0.12, color);
    t.rise(road.end, { count: 16, color, up: 1.2, big: 0.05 });
    t.jolt(road.end, 0.05, 1);
    await t.wait(0.12);
  },
  /** Artemis goes like the deer: long in the air, hardly on the ground. */
  async deer(t, god, road, dir) {
    const { color } = god.style;
    const cut = t.ribbon(() => chest(god, 0.35), { color, wide: 0.1, long: 30, glow: 0.9 });
    t.sound("step");
    await gather(t, god, dir, 0.13, 0.12);
    await walk(t, god, road, {
      each: 0.31, high: 0.78, pitch: 0.26, lean: 0.24, ground: 0.1, deep: 0.08,
      along: (at) => Math.random() < 0.6 && t.spark(vec(at.x + spread() * 0.2, at.y + 0.3, at.z + spread() * 0.2), vec(0, 0.2, 0), { color, life: 0.9, big: 0.07 }),
      touch(at) {
        foot(t, at, { count: 2 });
        t.wave(at, color, 0.7, 0.4);
      },
    });
    cut();
    land(t, god, road.end);
  },
  /** Asclepius glides the way a snake does. */
  async serpent(t, god, road) {
    const { color } = god.style;
    t.sound("step");
    const cuts = [0, Math.PI].map((late, i) => t.ribbon(() => {
      const a = t.clock() * 13 + late;
      return god.node.position.clone().add(vec(Math.cos(a) * 0.55, 0.15 + god.lift * 0.6 + 0.25 * Math.sin(a * 0.5), Math.sin(a) * 0.55));
    }, { color: i ? 0x8af0b0 : color, wide: 0.08, long: 30, glow: 1 }));
    await glide(t, god, road, lasting(road, 0.3, 0.26), {
      lean: 0.1,
      each(at, n) {
        const sway = Math.sin(n * Math.PI * (road.count + 1)) * Math.sin(n * Math.PI);
        const side = beside(road.dir(n));
        at.addScaledVector(side, sway * 0.26);
        god.pose.twist = sway * 0.4;
        god.pose.rx = side.x * sway * 0.14;
        god.pose.rz = side.z * sway * 0.14;
      },
    });
    for (const cut of cuts) cut();
    t.sound("land");
    t.wave(road.end, color, 1.1, 0.5);
    ease(t, god, 0.26);
  },
  /** Apollo: a day from here to there. */
  async sun(t, god, road) {
    const { color } = god.style;
    t.sound("step", { key: "flame" });
    t.glow(god, color, 2, 0.25);
    const seconds = lasting(road, 0.32, 0.21);
    const high = 0.7 + Math.min(4, road.count) * 0.3;
    const up = god.lift + 0.8;
    const spot = chest(god);
    let gone = 0;
    t.globe(() => spot, { color: 0xffe08a, rim: 0xff6a10, soft: 0.8, seconds: seconds + 0.28, size: (n) => 0.64 * Math.min(1, n * 5) * Math.min(1, (1 - n) * 4 + 0.3), power: (n) => 0.75 * Math.min(1, n * 6, (1 - n) * 5) });
    const cut = t.ribbon(() => spot, { color: 0xff9a2a, wide: 0.26, long: 30, glow: 0.9 });
    god.rings = false;
    await t.dissolve(god, 1, 0.14, color);
    await glide(t, god, road, seconds, {
      ease: soft,
      each(at, n) {
        spot.copy(at).setY(up + Math.sin(n * Math.PI) * high);
        t.spark(spot.clone(), vec(spread() * 0.6, -0.2, spread() * 0.6), { color: 0xffa03a, life: 0.7, big: 0.11 });
        // It shines down on every stone it passes.
        if (n * road.count < gone + 0.5) return;
        gone += 1;
        t.shine(at.clone(), color, 0.5);
      },
    });
    cut();
    god.rings = true;
    t.sound("land", { key: "flame" });
    t.wave(road.end, color, 1.4);
    await t.dissolve(god, 0, 0.22, color);
  },
  /** Ares: every step is an attack; fire stays behind. */
  async war(t, god, road, dir) {
    const { color } = god.style;
    const burn = (at) => t.veil(at.clone().setY(0), { color: 0xffb04a, rim: color, wide: [0.22, 0.34], tall: [0.4, 0.95], seconds: 1, flow: 2.2 });
    t.sound("step", { key: "flame" });
    burn(god.node.position);
    await gather(t, god, dir, 0.13, 0.15);
    await walk(t, god, road, {
      per: 2, each: 0.18, high: 0.22, rock: 0.1, lean: 0.34, ground: 0.18, deep: 0.07,
      along: (at) => t.spark(vec(at.x + spread() * 0.3, at.y + god.lift + Math.random(), at.z + spread() * 0.3), vec(spread() * 0.3, 0.8, spread() * 0.3), { color: 0xff7a2a, life: 0.7, big: 0.13 }),
      touch: (at) => (foot(t, at), burn(at)),
    });
    land(t, god, road.end, true);
    t.crack(road.end, { color, big: 1.1 });
  },
  /** Kronos does not walk. Time jerks him forward, and what he was stays behind for a moment. */
  async time(t, god, road) {
    const { color } = god.style;
    t.pool(god.node.position.clone(), { color: 0x120603, rim: color, seconds: 0.9 });
    for (let i = 0; i < road.count; i++) {
      const leg = roadOf(god.node.position, [road.spots[i + 1]]);
      const dir = leg.dir(0);
      t.sound("step");
      shade(t, god, vec(), color, 0.75);
      await t.pose(god, { squash: 0.06, bx: -dir.x * 0.16, bz: -dir.z * 0.16 }, 0.07);
      await glide(t, god, leg, 0.075, { high: 0.04, lean: 0.3 });
      t.burst(leg.end.clone().setY(0.1), { count: 14, color: 0xe8b86a, force: 1.2, big: 0.05 });
      if (i < road.count - 1) await t.wait(0.5 / (road.count + 2));
    }
    land(t, god, road.end, true);
  },
  /** Hephaestus is lame: one long step, one short. Each leaves glowing iron behind. */
  async forge(t, god, road, dir) {
    const print = (at, big = 0.5) => t.crack(at, { color: 0xff6a1a, big, seconds: 1.6 });
    t.sound("step");
    print(god.node.position.clone().setY(0));
    await gather(t, god, dir, 0.13, 0.16);
    await walk(t, god, road, {
      per: 2, each: 0.245, high: 0.13, rock: (i) => (i % 2 ? 0.05 : -0.22), lean: 0.16, ground: 0.24, deep: 0.09,
      touch(at, i) {
        foot(t, at, { heavy: i % 2 === 0 });
        print(at, i % 2 ? 0.36 : 0.56);
        t.burst(at.clone().setY(0.1), { count: 10, color: 0xff8a2a, force: 1.1, up: 1.6, fall: 7, big: 0.055 });
      },
    });
    land(t, god, road.end, true);
    print(road.end, 1.3);
    t.burst(road.end.clone().setY(0.15), { count: 40, color: 0xff8a2a, force: 1.8, up: 2.8, fall: 7, big: 0.07 });
  },
};

/** Pushed, pulled and carried by the powers of others. */
const FORCED = {
  /** Pipes of Pan: the wind of the song takes them. */
  async pipes(t, god, road, dir) {
    t.sound("wind");
    t.pose(god, { bx: -dir.x * 0.42, bz: -dir.z * 0.42, squash: 0.04 }, 0.15);
    const side = vec(-dir.z, 0, dir.x);
    const cuts = [-0.5, 0, 0.5].map((off, i) => {
      const from = god.node.position.clone().addScaledVector(dir, -1.8).addScaledVector(side, off).setY(0.5 + i * 0.35);
      const head = from.clone();
      t.run(0.6 + road.far * 0.1, (n) => head.copy(from).addScaledVector(dir, n * (road.far + 3)).setY(from.y + Math.sin(n * 9 + i * 2) * 0.16));
      return t.ribbon(() => head, { color: 0xa8ffc0, wide: 0.05, long: 24, glow: 0.9 });
    });
    await t.wait(0.12);
    await glide(t, god, road, lasting(road, 0.2, 0.2), { high: 0.08, turn: 0, each: (at) => Math.random() < 0.5 && t.dust(at, { count: 1, force: 0.6, big: 0.4 }) });
    for (const cut of cuts) cut();
    t.sound("land");
    await t.rest(god, 0.25);
  },
  /** Gifts of Hermes: wings for a moment. */
  async gifts(t, god, road, dir) {
    t.sound("dash");
    const wings = [1, -1].map((side) => {
      const wing = t.propOf("wing");
      return [wing, side, t.show(wing)];
    });
    const beat = (n) => {
      const facing = god.facing + god.pose.yaw;
      for (const [wing, side] of wings) {
        wing.position.copy(chest(god, 0.95)).add(vec(-Math.sin(facing) * 0.18, 0, -Math.cos(facing) * 0.18));
        wing.rotation.set(0, facing + (side < 0 ? Math.PI : 0), Math.sin(n * 15) * 0.5 + 0.15);
        wing.scale.setScalar(1.1 * Math.min(1, n * 6, (1 - n) * 7));
      }
    };
    t.pose(god, { y: 0.3, bx: dir.x * 0.3, bz: dir.z * 0.3 }, 0.15);
    const cut = t.ribbon(() => chest(god, 0.5), { color: 0xffe28a, wide: 0.14, long: 20 });
    await glide(t, god, road, lasting(road, 0.3, 0.17), {
      lean: 0.3,
      high: 0.7 + Math.min(4, road.count) * 0.2,
      each: (at, n) => {
        beat(n);
        t.spark(chest(god, Math.random() * 1.2), vec(spread() * 0.4, -0.3, spread() * 0.4), { color: 0xffeeb8, life: 0.9, big: 0.07 });
      },
    });
    cut();
    for (const [, , gone] of wings) gone();
    land(t, god, road.end);
  },
  /** Ensorcelled: dragged by nothing one could see. */
  async ensorcel(t, god, road) {
    t.sound("ghost");
    t.pose(god, { y: 0.3, twist: 0.8 }, 0.15);
    await glide(t, god, road, 0.5, { high: 0.2, turn: 0, each: () => t.spark(chest(god, Math.random()), vec(spread(), 0.5, spread()), { color: Math.random() < 0.5 ? 0xb35cff : 0x6bff4a, big: 0.09 }) });
    await t.rest(god, 0.2);
  },
  /** Hades pulls with a chain of shadow. */
  async hades(t, god, road, dir) {
    const lord = t.gods.get("hades");
    const color = 0xa44bff;
    t.sound("chain", { by: "hades" });
    if (lord) {
      const hand = lord.node.position.clone().setY(lord.lift + 1.1);
      await t.missile(hand, chest(god), { color, big: 0.2, arc: 0.4, wide: 0.12 });
      t.pose(lord, { bx: dir.x * 0.3, bz: dir.z * 0.3 }, 0.25).then(() => t.rest(lord));
    }
    const under = () => god.node.position.clone().setY(0.02);
    t.pool(under(), { rim: color, big: 0.95, seconds: lasting(road, 0.5, 0.22), follow: under });
    t.veil(under(), { color, rim: 0x14042c, wide: 0.6, tall: [1.4, 1], bands: 3, twist: 1.4, seconds: lasting(road, 0.45, 0.22), follow: under });
    t.pose(god, { bx: -dir.x * 0.5, bz: -dir.z * 0.5, y: -0.08 }, 0.15);
    await glide(t, god, road, lasting(road, 0.25, 0.22), {
      turn: 0,
      ease: easeIn,
      each: (at) => t.puff(vec(at.x + spread() * 0.4, 0.15, at.z + spread() * 0.4), vec(0, 0.4, 0), { color: 0x2a1444, life: 0.9, big: 0.55, thick: 0.45 }),
    });
    await t.rest(god, 0.25);
  },
};

export async function step(t, event, { crushed = [] } = {}) {
  const god = t.gods.get(event.god);
  if (!god || (god.hex === event.to && !crushed.length)) return;
  const act = FORCED[t.casting] ?? STEPS[god.style.step] ?? STEPS.leap;
  const lying = new Map();
  for (const e of crushed) lying.set(e.hex, [...(lying.get(e.hex) ?? []), e]);
  // On its way it finishes off the fallen that lie there. It comes down hard
  // on each of them, and goes on from there.
  let leg = [];
  for (const hex of findWay(t, god, event.to, [...lying.keys()])) {
    leg.push(t.placeOf(hex));
    const under = lying.get(hex);
    if (!under && hex !== event.to) continue;
    const road = roadOf(god.node.position.clone().setY(0), leg);
    leg = [];
    if (road.far < 0.01) continue;
    await (under ? STEPS.heavy : act)(t, god, road, road.dir(0));
    const broken = under?.map((e) => crush(t, e));
    lying.delete(hex);
    if (hex !== event.to) await Promise.all(broken ?? []);
  }
  god.pose.squash = Math.max(0, god.pose.squash);
  god.hex = event.to;
  god.settled = true;
  // Whoever walked keeps looking ahead for a moment.
  t.wait(0.3).then(() => t.pose(god, { yaw: 0 }, 0.45));
}

/** A fallen god is finished: stone breaks, and what was inside goes free. */
export async function crush(t, { god: id }) {
  const god = t.gods.get(id);
  if (!god) return;
  const at = god.node.position.clone().setY(0.25);
  t.sound("crush");
  t.shake(0.4);
  t.rubble(at, { count: 22, color: 0x8a8ea0, force: 2.8, up: 3, big: 0.1, from: 0.5 });
  t.dust(at, { count: 12, color: 0x9a9cb0 });
  await free(t, god);
}

/** A god leaves the world: it dissolves, and its light goes up. */
export async function free(t, god, color = 0xcfd8ff) {
  const at = god.node.position.clone().setY(0.2);
  t.sound("perish");
  t.rise(at, { count: 60, wide: 0.7, tall: 0.5, color, up: 2.6, life: 1.4, big: 0.075 });
  t.shine(at, color, 0.8);
  await t.dissolve(god, 1, 0.55, color);
  t.removeGod(god);
}
