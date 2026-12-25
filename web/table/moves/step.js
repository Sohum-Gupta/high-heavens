// How the gods get from one hex to another.
import { easeIn, easeOut, smooth, spread, vec } from "../effects.js";
import { blossom, shade } from "./arrivals.js";

const flat = (from, to) => to.clone().sub(from).setY(0);

/** Moves a god's place on the table, in an arc. */
export function carry(t, god, end, seconds, { high = 0.4, ease = smooth, each = null } = {}) {
  const from = god.node.position.clone();
  god.settled = false;
  return t.run(seconds, (n) => {
    god.node.position.lerpVectors(from, end, n);
    god.node.position.y += Math.sin(n * Math.PI) * high;
    each?.(god.node.position, n);
  }, ease);
}
const chest = (god, up = 0.8) => god.node.position.clone().setY(god.node.position.y + god.lift + up);

/** What it looks like when a god comes down on a hex. */
export function land(t, god, at, heavy = false) {
  t.pose(god, { squash: heavy ? 0.14 : 0.09, bx: 0, bz: 0, y: 0 }, 0.05).then(() => t.rest(god, 0.22));
  t.sound("land", heavy ? { key: "stomp" } : {});
  t.dust(at, { count: heavy ? 18 : 9, force: heavy ? 2.1 : 1.3, color: 0x77728c, big: heavy ? 0.55 : 0.4, life: 0.7 });
  t.jolt(at, heavy ? 0.13 : 0.05, heavy ? 2 : 1);
  if (heavy) {
    t.shake(0.26);
    t.rubble(at, { count: 6, force: 1.6, up: 2, big: 0.055, from: 0.7 });
  }
}

const STEPS = {
  /** A jump, bent into the way. */
  async leap(t, god, end, dir, far) {
    const { color } = god.style;
    t.sound("step");
    await t.pose(god, { squash: 0.11, bx: -dir.x * 0.1, bz: -dir.z * 0.1 }, 0.08);
    t.pose(god, { squash: -0.08, bx: dir.x * 0.34, bz: dir.z * 0.34 }, 0.12);
    const cut = far > 1.8 ? t.ribbon(() => chest(god, 0.5), { color, wide: 0.13, glow: 0.7 }) : null;
    await carry(t, god, end, 0.2 + far * 0.055, { high: 0.45 + far * 0.1 });
    cut?.();
    land(t, god, end);
  },
  /** Slow and weighty; the stones feel it. */
  async heavy(t, god, end, dir, far) {
    t.sound("step");
    await t.pose(god, { squash: 0.15, bx: -dir.x * 0.14, bz: -dir.z * 0.14 }, 0.11);
    t.pose(god, { squash: -0.07, bx: dir.x * 0.22, bz: dir.z * 0.22 }, 0.16);
    await carry(t, god, end, 0.27 + far * 0.06, { high: 0.5 + far * 0.12, ease: (n) => n ** 1.35 });
    land(t, god, end, true);
  },
  /** Hermes: there before the eye can follow, feathers in the air behind him. */
  async dash(t, god, end, dir, far) {
    const { color } = god.style;
    t.sound("step", { key: "dash" });
    await t.pose(god, { bx: -dir.x * 0.2, bz: -dir.z * 0.2, squash: 0.1 }, 0.07);
    t.pose(god, { bx: dir.x * 0.75, bz: dir.z * 0.75, squash: 0 }, 0.06);
    const cuts = [0.25, 0.75, 1.25].map((up) => t.ribbon(() => chest(god, up), { color, wide: up === 0.75 ? 0.13 : 0.06, long: 20, glow: 1.3 }));
    await carry(t, god, end, 0.12 + far * 0.036, {
      high: 0.12,
      each(at) {
        t.spark(vec(at.x + spread() * 0.3, at.y + god.lift + Math.random() * 1.3, at.z + spread() * 0.3), vec(-dir.x, 0.4 + Math.random() * 0.5, -dir.z), { color: 0xfff4cf, life: 1, big: 0.1, fall: 0.5, drag: 2.4, glow: 1.3 });
      },
    });
    for (const cut of cuts) cut();
    t.dust(end, { count: 7, force: 1.4, big: 0.35, life: 0.5 });
    t.sound("land");
    t.rest(god, 0.25);
  },
  /** Baldr: turns into light, and back. */
  async light(t, god, end, dir, far) {
    const { color } = god.style;
    t.sound("step", { key: "shimmer" });
    t.glow(god, color, 2.5, 0.3);
    await t.dissolve(god, 1, 0.15);
    const cut = t.ribbon(() => chest(god), { color, wide: 0.24, long: 18, glow: 2 });
    await carry(t, god, end, 0.12 + far * 0.03, {
      high: 0.35,
      each: () => t.burst(chest(god), { count: 3, color, force: 0.6, up: 0.4, fall: 0, big: 0.09 }),
    });
    cut();
    t.flare(chest(god), color, 1.6);
    t.shine(end, color, 0.8);
    await t.dissolve(god, 0, 0.22);
  },
  /** Zeus: a stroke of lightning along the ground. */
  async bolt(t, god, end) {
    const from = chest(god);
    t.glow(god, god.style.color, 3, 0.2);
    await t.dissolve(god, 1, 0.12);
    t.sound("step", { key: "zap" });
    const to = end.clone().setY(from.y);
    t.bolt(to, { from, wide: 0.055, seconds: 0.3 });
    t.bolt(to, { from, wide: 0.022, seconds: 0.36 });
    await carry(t, god, end, 0.1, { high: 0 });
    t.flare(to, 0xcfe8ff, 1.9);
    t.burst(to, { count: 26, color: 0xbfe0ff, force: 2.4, big: 0.06 });
    t.jolt(end, 0.07, 1);
    await t.dissolve(god, 0, 0.16);
  },
  /** Hades: sinks into his own shadow and rises out of it elsewhere. */
  async shadow(t, god, end) {
    const { color } = god.style;
    const here = god.node.position.clone();
    t.sound("step", { key: "shadow" });
    t.pool(here, { rim: color, seconds: 0.75 });
    const veil = { color, rim: 0x1a0636, wide: [0.62, 0.42], tall: [0.6, 1.9], seconds: 0.55, rough: 1, flow: 1.6 };
    t.veil(here, veil);
    god.rings = false;
    t.pose(god, { y: -0.7, squash: 0.2 }, 0.3, easeIn);
    await t.dissolve(god, 1, 0.3);
    await carry(t, god, end, 0.05, { high: 0 });
    t.pool(end, { rim: color, seconds: 0.85 });
    t.veil(end, { ...veil, wide: [0.42, 0.66], tall: [2.1, 0.8] });
    god.rings = true;
    t.pose(god, { y: 0, squash: 0 }, 0.32, easeOut);
    await t.dissolve(god, 0, 0.32);
  },
  /** Hel: floats, and the cold mist comes with her. */
  async mist(t, god, end, dir, far) {
    const { color } = god.style;
    t.sound("step", { key: "ghost" });
    t.pose(god, { y: 0.28, bx: dir.x * -0.16, bz: dir.z * -0.16 }, 0.2);
    let owed = 0;
    await carry(t, god, end, 0.42 + far * 0.09, {
      high: 0.1,
      each(at) {
        if ((owed += 1) % 2) return;
        const spot = vec(at.x + spread() * 0.35, at.y + 0.15 + Math.random() * 0.4, at.z + spread() * 0.35);
        t.puff(spot, vec(spread() * 0.2, 0.15, spread() * 0.2), { color: 0x6d5a96, life: 1.1, big: 0.6, thick: 0.3 });
        t.spark(spot, vec(0, 0.4, 0), { color, life: 1, big: 0.06 });
      },
    });
    await t.rest(god, 0.24);
  },
  /** Poseidon: a wave carries him. */
  async wave(t, god, end, dir, far) {
    t.sound("step", { key: "wave" });
    const under = () => god.node.position.clone().setY(0.02);
    const seconds = 0.3 + far * 0.075;
    t.pool(under(), { color: 0x06304f, rim: 0x59d0ff, big: 1.05, seconds: seconds + 0.45, follow: under });
    t.veil(under(), { color: 0xaef0ff, rim: 0x0f6fc0, wide: [0.7, 0.98], tall: [0.4, 0.85], top: 1.25, seconds: seconds + 0.3, rough: 0.9, flow: 1.7, follow: under });
    t.pose(god, { bx: dir.x * 0.3, bz: dir.z * 0.3, y: 0.16 }, 0.16);
    await carry(t, god, end, seconds, {
      high: 0.3,
      each(at) {
        for (let i = 0; i < 2; i++) t.spark(vec(at.x - dir.x * 0.4 + spread() * 0.5, 0.15, at.z - dir.z * 0.4 + spread() * 0.5), vec(spread() * 0.7, 1.3 + Math.random(), spread() * 0.7), { color: 0x8fe0ff, life: 0.7, big: 0.08, fall: 4 });
      },
    });
    t.sound("land", { key: "splash" });
    t.burst(end.clone().setY(0.15), { count: 40, color: 0x8fe0ff, force: 2, up: 2.4, fall: 6, big: 0.08 });
    t.wave(end, 0x59d0ff, 1.5);
    t.rest(god, 0.25);
  },
  /** Loki: gone in a green flame, and here in another. */
  async flame(t, god, end) {
    const { color, rim } = god.style;
    const here = god.node.position.clone();
    t.sound("step", { key: "flame" });
    const fire = { color, rim, wide: [0.5, 0.66], tall: [0.9, 2.3], seconds: 0.55, flow: 2.2, soft: 0.8 };
    t.veil(here, fire);
    t.pose(god, { twist: 2.2 }, 0.24, easeIn);
    await t.dissolve(god, 1, 0.22);
    god.pose.twist = -2.2;
    await carry(t, god, end, 0.09, { high: 0 });
    t.sound("land", { key: "flame" });
    t.veil(end, fire);
    t.rise(end, { count: 26, color, up: 2.2, big: 0.09 });
    t.pose(god, { twist: 0 }, 0.3, easeOut);
    await t.dissolve(god, 0, 0.26);
  },

  /** Thor throws the hammer ahead and holds on to it. */
  async hammer(t, god, end, dir, far) {
    const { color } = god.style;
    t.sound("step");
    await t.pose(god, { squash: 0.12, twist: -0.9, bx: -dir.x * 0.15, bz: -dir.z * 0.15 }, 0.12);
    const hammer = t.propOf("hammer");
    const gone = t.show(hammer, { order: 0 });
    hammer.scale.setScalar(1.35);
    t.pose(god, { squash: -0.1, twist: 0, bx: dir.x * 0.6, bz: dir.z * 0.6 }, 0.1);
    const cut = t.ribbon(() => hammer.position, { color, wide: 0.16, long: 14 });
    await carry(t, god, end, 0.2 + far * 0.05, {
      high: 0.6 + far * 0.13,
      each() {
        hammer.position.copy(chest(god, 1)).addScaledVector(dir, 0.75);
        hammer.lookAt(hammer.position.clone().sub(dir));
        t.spark(chest(god, Math.random() * 1.4), vec(spread(), spread(), spread()), { color, life: 0.35, big: 0.09 });
      },
    });
    cut();
    gone();
    t.bolt(end.clone().addScaledVector(dir, 0.35), { color, wide: 0.032, seconds: 0.26, branches: 2, flash: 0.04 });
    land(t, god, end, true);
  },
  /** Odin goes as ravens: a whirl of feathers here, and there. */
  async ravens(t, god, end, dir, far) {
    const { color } = god.style;
    const here = god.node.position.clone();
    const whirl = (at) => {
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * 6.28;
        const spot = vec(at.x + Math.cos(a) * 0.5, at.y + god.lift + Math.random() * 1.5, at.z + Math.sin(a) * 0.5);
        if (i % 3) t.puff(spot, vec(-Math.sin(a) * 1.5, spread() * 0.6, Math.cos(a) * 1.5), { color: 0x10182c, life: 0.8, big: 0.32, thick: 0.85, fall: 0.5 });
        else t.spark(spot, vec(-Math.sin(a), 0.4, Math.cos(a)), { color, life: 0.7, big: 0.06 });
      }
    };
    t.sound("step", { key: "shadow" });
    whirl(here);
    t.pose(god, { twist: 1.8 }, 0.18);
    await t.dissolve(god, 1, 0.18, color);
    god.rings = false;
    const seconds = 0.26 + far * 0.07;
    const side = vec(-dir.z, 0, dir.x);
    for (const i of [-1, 1]) {
      const raven = t.beastOf("raven");
      const gone = t.show(raven, { order: 6 });
      const from = chest(god);
      const to = end.clone().setY(from.y);
      const path = (n) => from.clone().lerp(to, n).addScaledVector(side, Math.sin(n * Math.PI) * 0.55 * i).add(vec(0, Math.sin(n * Math.PI) * 0.5, 0));
      t.run(seconds, (n) => {
        raven.position.copy(path(n));
        raven.lookAt(path(n + 0.03));
        raven.scale.setScalar(1.7);
        raven.flap(Math.sin(n * seconds * 26 + i) * 0.8);
        raven.fade(Math.min(1, n * 6, (1 - n) * 6));
      }).then(gone);
    }
    await carry(t, god, end, seconds, { high: 0 });
    god.rings = true;
    whirl(end);
    god.pose.twist = -1.8;
    t.pose(god, { twist: 0 }, 0.26, easeOut);
    t.sound("land");
    t.jolt(end, 0.05, 1);
    await t.dissolve(god, 0, 0.24, color);
  },
  /** Freyr and Idunn: where they walk, things grow. */
  async bloom(t, god, end, dir, far) {
    const { color, plant = "sprout" } = god.style;
    const here = god.node.position.clone();
    t.sound("step");
    await t.pose(god, { squash: 0.1, bx: -dir.x * 0.1, bz: -dir.z * 0.1 }, 0.08);
    t.pose(god, { squash: -0.08, bx: dir.x * 0.28, bz: dir.z * 0.28 }, 0.12);
    const steps = Math.max(2, Math.round(far * 1.6));
    let next = 0;
    await carry(t, god, end, 0.26 + far * 0.07, {
      high: 0.4 + far * 0.08,
      each(at, n) {
        t.spark(vec(at.x + spread() * 0.4, at.y + Math.random() * 1.4, at.z + spread() * 0.4), vec(0, -0.3, 0), { color, life: 1, big: 0.08, fall: 0.4 });
        if (n * steps < next) return;
        next += 1;
        const spot = here.clone().lerp(end, Math.min(1, n + 0.1)).setY(0);
        blossom(t, spot, plant, { count: 3, seconds: 1.1, wide: [0.08, 0.3], late: 0.06, big: 0.6 });
      },
    });
    land(t, god, end);
    blossom(t, end, plant, { count: 7, seconds: 1.1, wide: [0.55, 0.8], late: 0.12, big: 0.7 });
  },
  /** Tyr and Athena: a charge behind the shield, low and straight. */
  async charge(t, god, end, dir, far) {
    const { color, guard = "roundShield" } = god.style;
    t.sound("step");
    await t.pose(god, { squash: 0.13, bx: -dir.x * 0.18, bz: -dir.z * 0.18 }, 0.12);
    t.pose(god, { squash: 0.02, bx: dir.x * 0.5, bz: dir.z * 0.5 }, 0.08);
    const shield = t.propOf(guard);
    const gone = t.show(shield, { order: 0 });
    const hold = (big) => {
      shield.position.copy(chest(god, 0.6)).addScaledVector(dir, 0.62);
      shield.lookAt(shield.position.clone().add(dir));
      shield.scale.setScalar(big);
    };
    const side = vec(-dir.z, 0, dir.x);
    const cuts = [-0.35, 0.35].map((off) => t.ribbon(() => chest(god, 0.35).addScaledVector(side, off), { color, wide: 0.07, long: 16 }));
    await carry(t, god, end, 0.18 + far * 0.055, {
      high: 0.12 + far * 0.02,
      each(at, n) {
        hold(1.25 * Math.min(1, n * 6));
        if (Math.random() < 0.5) t.dust(at.clone().setY(0), { count: 1, force: 0.7, big: 0.4, color: 0x77728c });
      },
    });
    for (const cut of cuts) cut();
    land(t, god, end);
    t.burst(shield.position, { count: 18, color, dir, force: 2.2, big: 0.05 });
    t.run(0.2, (n) => hold(1.25 * (1 - n))).then(gone);
  },
  /** Heimdallr lays a piece of his bridge. */
  async bridge(t, god, end, dir, far) {
    const high = 0.55 + far * 0.16;
    t.sound("step", { key: "shimmer" });
    await t.pose(god, { squash: 0.09 }, 0.08);
    t.pose(god, { squash: 0, bx: dir.x * 0.16, bz: dir.z * 0.16 }, 0.12);
    const side = vec(-dir.z, 0, dir.x);
    const cuts = [0xff5a4a, 0xffb03a, 0x6dff7a, 0x4fb0ff, 0xa06bff].map((color, i) =>
      t.ribbon(() => god.node.position.clone().addScaledVector(side, (i - 2) * 0.17).add(vec(0, god.lift * 0.4 + 0.06, 0)), { color, wide: 0.1, long: 40, glow: 1.1 }));
    await carry(t, god, end, 0.36 + far * 0.08, { high });
    for (const cut of cuts) cut();
    t.burst(end.clone().setY(0.2), { count: 24, color: 0xffe6b0, force: 1.6 });
    land(t, god, end);
  },
  /** Hodr: the light goes out around him and comes back without him. */
  async night(t, god, end) {
    const { color } = god.style;
    const here = god.node.position.clone();
    const dark = { color: 0x01020a, rim: 0x101c4a, soft: 0.42, light: false, seconds: 0.5, size: (n) => 0.95 * Math.sin(Math.min(1, n * 1.15) * Math.PI) ** 0.6, power: () => 0.95 };
    const ball = (at) => t.globe(vec(at.x, at.y + god.lift + 0.8, at.z), dark);
    t.sound("step", { key: "shadow" });
    ball(here);
    await t.wait(0.16);
    await t.dissolve(god, 1, 0.1, color);
    god.rings = false;
    ball(end);
    await carry(t, god, end, 0.16, { high: 0 });
    god.rings = true;
    t.sound("land");
    await t.dissolve(god, 0, 0.12, color);
    t.rise(end, { count: 16, color, up: 1.2, big: 0.05 });
    await t.wait(0.12);
  },
  /** Artemis in two bounds, like the deer. */
  async deer(t, god, end, dir, far) {
    const { color } = god.style;
    const here = god.node.position.clone();
    const middle = here.clone().lerp(end, 0.5);
    const cut = t.ribbon(() => chest(god, 0.35), { color, wide: 0.1, long: 22, glow: 0.9 });
    const half = 0.15 + far * 0.03;
    t.sound("step");
    await t.pose(god, { squash: 0.12, bx: -dir.x * 0.1, bz: -dir.z * 0.1 }, 0.07);
    for (const [i, goal] of [middle, end].entries()) {
      t.pose(god, { squash: -0.09, bx: dir.x * 0.38, bz: dir.z * 0.38 }, 0.08);
      await carry(t, god, goal, half, { high: 0.42 + far * 0.05, each: (at) => Math.random() < 0.6 && t.spark(vec(at.x + spread() * 0.2, at.y + 0.3, at.z + spread() * 0.2), vec(0, 0.2, 0), { color, life: 0.9, big: 0.07 }) });
      if (i) break;
      t.wave(goal.clone().setY(0), color, 0.7, 0.4);
      await t.pose(god, { squash: 0.1, bx: 0, bz: 0 }, 0.04);
    }
    cut();
    land(t, god, end);
  },
  /** Asclepius glides the way a snake does. */
  async serpent(t, god, end, dir, far) {
    const { color } = god.style;
    const from = god.node.position.clone();
    const side = vec(-dir.z, 0, dir.x);
    t.sound("step");
    t.pose(god, { squash: 0.03, bx: dir.x * 0.14, bz: dir.z * 0.14 }, 0.12);
    const cuts = [0, Math.PI].map((late, i) => t.ribbon(() => {
      const a = t.clock() * 13 + late;
      return god.node.position.clone().add(vec(Math.cos(a) * 0.55, 0.15 + god.lift * 0.6 + 0.25 * Math.sin(a * 0.5), Math.sin(a) * 0.55));
    }, { color: i ? 0x8af0b0 : color, wide: 0.08, long: 26, glow: 1 }));
    god.settled = false;
    await t.run(0.36 + far * 0.09, (n) => {
      const sway = Math.sin(n * Math.PI * 2 * Math.max(1, Math.round(far / 2))) * 0.24 * Math.sin(n * Math.PI);
      god.node.position.lerpVectors(from, end, n).addScaledVector(side, sway);
      god.pose.twist = sway * 1.6;
    }, smooth);
    for (const cut of cuts) cut();
    t.sound("land");
    t.wave(end, color, 1.1, 0.5);
    t.rest(god, 0.22);
  },
  /** Apollo: a small sunrise from here to there. */
  async sun(t, god, end, dir, far) {
    const { color } = god.style;
    t.sound("step", { key: "flame" });
    t.glow(god, color, 2, 0.25);
    const seconds = 0.3 + far * 0.07;
    const high = 0.7 + far * 0.16;
    const from = chest(god);
    const to = end.clone().setY(from.y);
    const spot = from.clone();
    t.globe((n) => spot.lerpVectors(from, to, smooth(Math.min(1, n * 1.1))).setY(from.y + Math.sin(Math.min(1, n * 1.1) * Math.PI) * high), { color: 0xffe08a, rim: 0xff6a10, soft: 0.8, seconds: seconds + 0.16, size: (n) => 0.62 * Math.min(1, n * 5) * Math.min(1, (1 - n) * 4 + 0.3), power: (n) => 0.75 * Math.min(1, n * 6, (1 - n) * 5) });
    const cut = t.ribbon(() => spot, { color: 0xff9a2a, wide: 0.26, long: 20, glow: 0.9 });
    await t.dissolve(god, 1, 0.12, color);
    god.rings = false;
    await carry(t, god, end, seconds - 0.08, { high: 0, each: () => t.spark(spot.clone(), vec(spread() * 0.6, -0.2, spread() * 0.6), { color: 0xffa03a, life: 0.7, big: 0.11 }) });
    cut();
    god.rings = true;
    t.sound("land", { key: "flame" });
    t.wave(end, color, 1.4);
    await t.dissolve(god, 0, 0.2, color);
  },
  /** Ares: every step is an attack; fire stays behind. */
  async war(t, god, end, dir, far) {
    const { color } = god.style;
    const here = god.node.position.clone();
    t.sound("step", { key: "flame" });
    await t.pose(god, { squash: 0.12, bx: -dir.x * 0.16, bz: -dir.z * 0.16 }, 0.1);
    t.pose(god, { squash: -0.08, bx: dir.x * 0.45, bz: dir.z * 0.45 }, 0.1);
    let next = 0.12;
    await carry(t, god, end, 0.2 + far * 0.055, {
      high: 0.4 + far * 0.09,
      each(at, n) {
        t.spark(vec(at.x + spread() * 0.3, at.y + god.lift + Math.random(), at.z + spread() * 0.3), vec(-dir.x, 0.8, -dir.z), { color: 0xff7a2a, life: 0.7, big: 0.13 });
        if (n < next) return;
        next += 0.9 / Math.max(2, far * 1.3);
        t.veil(here.clone().lerp(end, n).setY(0), { color: 0xffb04a, rim: color, wide: [0.2, 0.32], tall: [0.4, 0.9], seconds: 0.8, flow: 2.2 });
      },
    });
    land(t, god, end, true);
    t.crack(end, { color, big: 1.1 });
  },
  /** Kronos does not walk. Time jerks him forward, and what he was stays behind for a moment. */
  async time(t, god, end, dir, far) {
    const { color } = god.style;
    const here = god.node.position.clone();
    t.sound("step");
    t.pool(here, { color: 0x120603, rim: color, seconds: 0.8 });
    const jerks = far > 2 ? 3 : 2;
    for (let i = 1; i <= jerks; i++) {
      shade(t, god, vec(), color, 0.6);
      await t.pose(god, { squash: 0.06, bx: dir.x * 0.2, bz: dir.z * 0.2 }, 0.05);
      await carry(t, god, here.clone().lerp(end, i / jerks), 0.045 + far * 0.008, { high: 0.03 });
      t.burst(god.node.position.clone().setY(0.1), { count: 14, color: 0xe8b86a, force: 1.2, big: 0.05 });
      if (i < jerks) await t.wait(0.085);
    }
    land(t, god, end, true);
  },
  /** Hephaestus leaves molten footprints. */
  async forge(t, god, end, dir, far) {
    const here = god.node.position.clone();
    const count = Math.max(1, Math.round(far * 1.2));
    const spots = Array.from({ length: count }, (_, i) => here.clone().lerp(end, (i + 0.6) / (count + 0.6)).setY(0));
    spots.forEach((spot, i) => t.wait(0.2 + i * 0.07).then(() => t.crack(spot, { color: 0xff6a1a, big: 0.55, seconds: 1.4 })));
    await STEPS.heavy(t, god, end, dir, far);
    t.crack(end, { color: 0xff6a1a, big: 1.3 });
    t.burst(end.clone().setY(0.15), { count: 40, color: 0xff8a2a, force: 1.8, up: 2.8, fall: 7, big: 0.07 });
  },
};

/** Pushed, pulled and carried by the powers of others. */
const FORCED = {
  /** Pipes of Pan: the wind of the song takes them. */
  async pipes(t, god, end, dir, far) {
    t.sound("wind");
    t.pose(god, { bx: -dir.x * 0.42, bz: -dir.z * 0.42, squash: 0.04 }, 0.15);
    const side = vec(-dir.z, 0, dir.x);
    const cuts = [-0.5, 0, 0.5].map((off, i) => {
      const from = god.node.position.clone().addScaledVector(dir, -1.8).addScaledVector(side, off).setY(0.5 + i * 0.35);
      const head = from.clone();
      t.run(0.6 + far * 0.1, (n) => head.copy(from).addScaledVector(dir, n * (far + 3)).setY(from.y + Math.sin(n * 9 + i * 2) * 0.16));
      return t.ribbon(() => head, { color: 0xa8ffc0, wide: 0.05, long: 24, glow: 0.9 });
    });
    await t.wait(0.12);
    await carry(t, god, end, 0.3 + far * 0.08, { high: 0.08, each: (at) => Math.random() < 0.5 && t.dust(at, { count: 1, force: 0.6, big: 0.4 }) });
    for (const cut of cuts) cut();
    t.sound("land");
    await t.rest(god, 0.25);
  },
  /** Gifts of Hermes: wings for a moment. */
  async gifts(t, god, end, dir, far) {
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
    await carry(t, god, end, 0.34 + far * 0.075, {
      high: 0.6 + far * 0.1,
      each: (at, n) => {
        beat(n);
        t.spark(chest(god, Math.random() * 1.2), vec(spread() * 0.4, -0.3, spread() * 0.4), { color: 0xffeeb8, life: 0.9, big: 0.07 });
      },
    });
    cut();
    for (const [, , end] of wings) end();
    land(t, god, end);
  },
  /** Ensorcelled: dragged by nothing one could see. */
  async ensorcel(t, god, end) {
    t.sound("ghost");
    t.pose(god, { y: 0.3, twist: 0.8 }, 0.15);
    await carry(t, god, end, 0.45, { high: 0.2, each: () => t.spark(chest(god, Math.random()), vec(spread(), 0.5, spread()), { color: Math.random() < 0.5 ? 0xb35cff : 0x6bff4a, big: 0.09 }) });
    await t.rest(god, 0.2);
  },
  /** Hades pulls with a chain of shadow. */
  async hades(t, god, end, dir, far) {
    const lord = t.gods.get("hades");
    const color = 0xa44bff;
    t.sound("chain", { by: "hades" });
    if (lord) {
      const hand = lord.node.position.clone().setY(lord.lift + 1.1);
      await t.missile(hand, chest(god), { color, big: 0.2, arc: 0.4, wide: 0.12 });
      t.pose(lord, { bx: dir.x * 0.3, bz: dir.z * 0.3 }, 0.25).then(() => t.rest(lord));
    }
    const under = () => god.node.position.clone().setY(0.02);
    t.pool(under(), { rim: color, big: 0.95, seconds: 0.6 + far * 0.1, follow: under });
    t.veil(under(), { color, rim: 0x14042c, wide: 0.6, tall: [1.4, 1], bands: 3, twist: 1.4, seconds: 0.55 + far * 0.1, follow: under });
    t.pose(god, { bx: -dir.x * 0.5, bz: -dir.z * 0.5, y: -0.08 }, 0.15);
    await carry(t, god, end, 0.36 + far * 0.1, {
      high: 0,
      ease: easeIn,
      each: (at) => t.puff(vec(at.x + spread() * 0.4, 0.15, at.z + spread() * 0.4), vec(0, 0.4, 0), { color: 0x2a1444, life: 0.9, big: 0.55, thick: 0.45 }),
    });
    await t.rest(god, 0.25);
  },
};

export async function step(t, event, { crushed = [] } = {}) {
  const god = t.gods.get(event.god);
  if (!god || (god.hex === event.to && !crushed.length)) return;
  // On its way it finishes off the fallen that lie there, the nearest first.
  const start = god.node.position.clone();
  const stops = crushed
    .map((e) => [e, t.placeOf(e.hex)])
    .sort(([, a], [, b]) => a.distanceTo(start) - b.distanceTo(start));
  const act = FORCED[t.casting] ?? STEPS[god.style.step] ?? STEPS.leap;
  const go = async (end, how) => {
    const way = flat(god.node.position, end);
    const far = way.length();
    if (far < 0.01) return;
    way.normalize();
    if (!FORCED[t.casting]) t.face(god, way, 0.12, 0.55);
    await how(t, god, end, way, far);
    god.pose.squash = Math.max(0, god.pose.squash);
  };
  for (const [e, at] of stops) {
    if (flat(at, t.placeOf(event.to)).length() < 0.01) continue;
    await go(at, STEPS.heavy);
    await crush(t, e);
  }
  const last = stops.find(([, at]) => flat(at, t.placeOf(event.to)).length() < 0.01);
  await go(t.placeOf(event.to), last ? STEPS.heavy : act);
  if (last) crush(t, last[0]);
  god.hex = event.to;
  god.settled = true;
  // Whoever walked keeps looking ahead for a moment.
  t.wait(0.25).then(() => t.pose(god, { yaw: 0 }, 0.4));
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
