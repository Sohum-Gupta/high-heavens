// How the gods get from one hex to another.
import { easeIn, easeOut, smooth, spread, vec } from "../effects.js";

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
