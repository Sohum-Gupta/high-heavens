// How each god enters the world. An arrival gets the table `t`, the god (made,
// but still unseen), the place `at`, and two calls:
//
//   call()       starts the god's own sound. It is built so that the god touches
//                down UNTIL seconds later; so plan the landing by it.
//   touch(how)   the god is there: the stones jump, and what lay there breaks.
//
// It ends when the god stands. What is still in the air then fades by itself.
// A god without an arrival, such as one of a pantheon to come, uses `common`.
import { easeIn, easeOut, outBack, smooth, spread, vec } from "../effects.js";

export const UNTIL = 0.67;
const TAU = Math.PI * 2;
const over = (at, y, x = 0, z = 0) => vec(at.x + x, at.y + y, at.z + z);
const around = (at, a, r, y = 0) => vec(at.x + Math.cos(a) * r, at.y + y, at.z + Math.sin(a) * r);
const range = (n, make) => Array.from({ length: n }, (_, i) => make(i, i / n));

/** Shows a prop, moves it for some seconds, and takes it away. */
function act(t, thing, seconds, move, ease) {
  const end = t.show(thing, { order: 0 });
  move(0, thing);
  return t.run(seconds, (n) => move(n, thing), ease).then(end);
}
/** The god becomes visible: out of nothing within `seconds`. */
function appear(t, god, seconds, color, start = {}) {
  Object.assign(god.pose, start);
  god.settled = true;
  god.node.visible = true;
  return t.dissolve(god, 0, seconds, color);
}
/** Down from the sky onto the hex. */
async function drop(t, god, { from = 3.6, seconds = 0.36, turn = 3, color, show = 0.3 } = {}) {
  appear(t, god, show, color, { y: from, yaw: god.seat ? -turn : turn });
  t.pose(god, { yaw: 0 }, seconds * 1.3, easeOut);
  await t.pose(god, { y: 0, squash: -0.1 }, seconds, easeIn);
}
/** Dark or bright clouds that turn over a hex. */
function clouds(t, at, color, { seconds = 0.9, high = 3.1, wide = 1.3, count = 2, thick = 0.6 } = {}) {
  let a = 0;
  return t.run(seconds, () => {
    for (let i = 0; i < count; i++) {
      a += 2.4;
      const r = wide * (0.3 + Math.random() * 0.8);
      t.puff(around(at, a, r, high + spread() * 0.25), vec(-Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2), { color, life: 0.8, big: 1.1, thick, fall: 0, drag: 0.8 });
    }
  });
}
/** A bird on its way: `path(n)` says where it is. */
function fly(t, name, path, { seconds = 0.9, big = 1, beat = 22, late = 0, trail = null } = {}) {
  const bird = t.beastOf(name);
  return act(t, bird, seconds, (n) => {
    const spot = path(n);
    bird.position.copy(spot);
    const next = path(n + 0.02);
    if (next.distanceTo(spot) > 1e-4) bird.lookAt(next);
    bird.scale.setScalar(big);
    bird.flap(Math.sin(n * seconds * beat + late) * 0.75 + 0.1);
    bird.fade(Math.min(1, n * 7, (1 - n) * 6));
    if (trail && Math.random() < 0.6) t.spark(spot, vec(spread() * 0.3, -0.2, spread() * 0.3), { color: trail, life: 0.7, big: 0.08 });
  });
}
/** Dark feathers that whirl around a place. */
function feathers(t, at, { count = 60, color = 0x10182c, rim = 0x7fb4ff, wide = 0.7 } = {}) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const spot = around(at, a, wide * (0.3 + Math.random() * 0.8), Math.random() * 1.7);
    const v = vec(-Math.sin(a) * 1.6, 0.6 * spread(), Math.cos(a) * 1.6);
    if (i % 3) t.puff(spot, v, { color, life: 0.9, big: 0.34, thick: 0.85, fall: 0.5 });
    else t.spark(spot, v, { color: rim, life: 0.9, big: 0.06, fall: 0.6 });
  }
}
const seal = (t, god, at, color, more = {}) => t.seal(at, god.seat ? "greek" : "norse", color, { big: 1.25, seconds: 1.5, turn: 2, ...more });

/** What the gods without an arrival of their own do: down the bridge, or in a beam. */
export async function common(t, god, at, { call, touch }) {
  const color = t.colorOf(god.seat);
  call();
  seal(t, god, at, color);
  t.gather(over(at, 0.8), { count: 40, color, reach: 1.8, seconds: 0.35 });
  await t.wait(0.2);
  if (god.seat === 0) t.bifrost(at, 0.95);
  else t.beam(at, 0xffcf7a, 1.1, 1.05);
  await t.wait(UNTIL - 0.2 - 0.36);
  await drop(t, god, { color });
  touch();
}

export const arrivals = {
  // --- Norse -------------------------------------------------------------------------

  /** The storm gathers, Mjolnir comes first, and Thor steps out of the lightning. */
  async thor(t, god, at, { call, touch }) {
    const blue = 0x8fd0ff;
    clouds(t, at, 0x1b2740, { seconds: 1.2, count: 2, thick: 0.6, wide: 1.7, high: 3.7 });
    t.sound("wind");
    for (const wait of [0.08, 0.24]) t.wait(wait).then(() => t.bolt(around(at, Math.random() * TAU, 1.1, 2.4), { from: around(at, Math.random() * TAU, 0.9, 3.4), wide: 0.03, seconds: 0.22 }));
    await t.wait(0.3);
    call();
    const hammer = t.propOf("hammer");
    const cut = t.ribbon(() => hammer.position, { color: blue, wide: 0.2, long: 12 });
    const falls = act(t, hammer, 1.15, (n) => {
      const down = Math.min(1, n / 0.3);
      // Down into the stone, and later up into his hand.
      const up = smooth(Math.max(0, (n - 0.72) / 0.28));
      hammer.position.copy(over(at, 5.4 * (1 - down * down) + 0.4 + up * 1.6, 0.15 + up * 0.25, 0.25));
      hammer.rotation.set(Math.PI / 2 + (1 - down) * 14 + up * 6, 0, 0);
      hammer.scale.setScalar(1.7 * Math.min(1, (1 - n) * 7));
    });
    await t.wait(0.345);
    cut();
    t.sound("hit", { key: "hammer", n: 3 });
    t.crack(at, { color: blue, big: 1.9 });
    t.wave(at, blue, 1.6);
    t.jolt(at, 0.1, 1.5);
    t.shake(0.25);
    t.burst(over(at, 0.3), { count: 40, color: blue, force: 3 });
    await t.wait(UNTIL - 0.345);
    t.bolt(at, { wide: 0.12, seconds: 0.55, branches: 6, flash: 0.3 });
    t.bolt(over(at, 0.4), { wide: 0.05, seconds: 0.45 });
    appear(t, god, 0.16, blue, { squash: 0.2 });
    t.glow(god, blue, 2.4, 0.5);
    touch({ color: blue, big: 1.4 });
    for (let i = 0; i < 4; i++) t.bolt(around(at, i * 1.6 + Math.random(), 1.3, 0.05), { from: over(at, 0.6), wide: 0.022, seconds: 0.4, lit: false });
    falls.then(() => t.glow(god, blue, 0.6, 0.3));
  },

  /** Huginn and Muninn circle down, Gungnir strikes, and the feathers become a man. */
  async odin(t, god, at, { call, touch }) {
    const blue = 0x9fe0ff;
    seal(t, god, at, blue, { seconds: 1.7 });
    call();
    for (const i of [0, 1])
      fly(t, "raven", (n) => around(at, i * Math.PI + n * 7.4 + 0.6, 1.75 * (1 - n) ** 0.7 + 0.3, 2.4 * (1 - n) + 0.8), { seconds: 0.95, big: 1.9, late: i * 2, trail: 0x7fb4ff });
    await t.wait(0.12);
    const spear = t.propOf("gungnir");
    const cut = t.ribbon(() => spear.position, { color: blue, wide: 0.15, long: 12 });
    act(t, spear, 1.25, (n) => {
      const down = Math.min(1, n / 0.24);
      spear.position.copy(over(at, 0.95 + 5 * (1 - down), 0.5 + 1.2 * (1 - down), 0.3));
      spear.lookAt(over(at, 0, 0.42, 0.28));
      spear.rotateZ(n * 3);
      spear.scale.setScalar(1.25 * Math.min(1, (1 - n) * 5));
    });
    await t.wait(0.3);
    cut();
    t.sound("trap");
    t.crack(over(at, 0, 0.42, 0.28), { color: blue, big: 1 });
    t.jolt(at, 0.06, 1);
    await t.wait(0.06);
    feathers(t, at, { count: 80 });
    appear(t, god, 0.42, blue, { twist: -2.4, yaw: -4 });
    t.pose(god, { twist: 0, yaw: 0 }, 0.42, easeOut);
    await t.wait(UNTIL - 0.48);
    feathers(t, at, { count: 50, wide: 0.9 });
    touch({ color: blue });
  },

  /** Somebody else arrives, in all their glory. Then the mask burns off. */
  async loki(t, god, at, { call, touch }) {
    const { color, rim } = god.style;
    const taken = new Set([...t.gods.values()].map((g) => g.id));
    // He likes to come as one of his enemies.
    const [mask] = ["zeus", "thor", "athena", "ares", "odin"].filter((id) => !taken.has(id));
    const fake = t.addDouble(mask, 1, god.hex);
    fake.facing = god.facing;
    fake.node.visible = false;
    fake.look.gone.value = 1;
    await Promise.race([fake.figure.userData.ready, t.wait(0.6)]);
    const gold = 0xffd98a;
    t.seal(at, "greek", gold, { big: 1.25, seconds: 0.75 });
    t.beam(at, gold, 0.75, 0.9);
    t.sound("shimmer");
    await drop(t, fake, { from: 2.6, seconds: 0.3, color: gold, show: 0.2 });
    t.pose(fake, { squash: 0.12 }, 0.06).then(() => t.rest(fake, 0.2));
    t.dust(at, { count: 8 });
    call();
    await t.wait(0.26);
    // It flickers: something is wrong with this one.
    t.sound("flame");
    for (const side of [1, -1, 1]) {
      t.glow(fake, color, 1.8, 0.12);
      t.pose(fake, { twist: 0.5 * side, bx: 0.12 * side }, 0.05);
      await t.wait(0.055);
    }
    const fire = { color, rim, seconds: 0.95, flow: 2.4, soft: 0.8 };
    t.pool(at, { color: 0x021006, rim: color, seconds: 1.3 });
    t.veil(at, { ...fire, wide: [0.45, 0.8], tall: [0.8, 3] });
    t.veil(at, { ...fire, wide: [0.4, 0.55], tall: [0.6, 2.2], bands: 3, twist: 1.4 });
    t.pose(fake, { twist: 3, yaw: 6 }, 0.25, easeIn);
    t.dissolve(fake, 1, 0.24, color).then(() => t.removeGod(fake));
    appear(t, god, 0.4, color, { twist: -2.6, yaw: -6 });
    t.pose(god, { twist: 0, yaw: 0 }, 0.5, easeOut);
    await t.wait(UNTIL - 0.425);
    t.sound("laugh");
    t.rise(at, { count: 60, color, up: 2.8, big: 0.1, wide: 0.7 });
    touch({ color, heavy: false });
    // Two false images step aside and are gone.
    for (const side of [-1, 1]) shade(t, god, vec(side * 0.95, 0, 0), color, 0.6);
  },

  /** Dawn: light comes from everywhere, and where it meets he stands among flowers. */
  async baldr(t, god, at, { call, touch }) {
    const gold = 0xffe9a8;
    call();
    t.sound("shimmer");
    const middle = over(at, 1.2);
    t.globe(over(at, 1.2, 0, -0.5), { color: 0xffe2a0, rim: 0xffa84a, seconds: 1.5, size: (n) => 0.3 + easeOut(n) * 1.25, soft: 1.3, power: (n) => Math.min(1, n * 4) * (1 - n) * 0.35 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const far = around(at, a, 3.4, 0.2 + (i % 3) * 0.9);
      t.wait(i * 0.015).then(() => t.missile(far, middle, { color: 0xffcf7a, big: 0.09, arc: 0.7, wide: 0.06, trail: 1, fast: 0.62, swerve: 0.8 }));
    }
    blossom(t, at, "flower", { count: 13, seconds: 1.9, wide: [0.55, 1], late: 0.35 });
    await t.wait(0.3);
    appear(t, god, 0.5, 0xfff6d8, { y: 0.9, squash: -0.06 });
    t.glow(god, gold, 1.6, 0.9);
    await t.pose(god, { y: 0, squash: 0 }, UNTIL - 0.3, smooth);
    touch({ color: gold, heavy: false });
    seal(t, god, at, gold);
    t.veil(at, { color: 0xffdf9a, rim: 0xff9a3a, wide: [0.7, 1.15], tall: [1, 3.4], bands: 9, twist: 0.1, rough: 0.2, soft: 1.6, seconds: 1.1, flow: 0.5, power: 0.55 });
    t.rise(at, { count: 50, color: gold, wide: 0.9, up: 1.4, life: 1.5 });
  },

  /** Corn and leaves shoot out of bare stone, his sword dances, and spring is here. */
  async freyr(t, god, at, { call, touch }) {
    const green = 0xa6f08a;
    seal(t, god, at, green);
    t.crack(at, { color: green, big: 1.4 });
    call();
    t.sound("rise");
    blossom(t, at, "sprout", { count: 16, seconds: 1.75, wide: [0.5, 0.95], late: 0.42 });
    const sword = t.propOf("sword");
    const cut = t.ribbon(() => sword.position, { color: 0xd9ffd0, wide: 0.13, long: 24 });
    act(t, sword, 1.35, (n) => {
      const spot = around(at, n * 15, 1.05 - n * 0.2, 0.3 + n * 1.9);
      sword.position.copy(spot);
      sword.lookAt(around(at, n * 15 + 0.6, 1.05, 0.5 + n * 1.9));
      sword.scale.setScalar(1.35 * Math.min(1, n * 9, (1 - n) * 5));
    }).then(cut);
    await t.wait(0.3);
    appear(t, god, 0.4, green, { y: -0.7, squash: 0.3, twist: 1 });
    await t.pose(god, { y: 0.12, squash: -0.12, twist: 0 }, UNTIL - 0.3, easeOut);
    touch({ color: green, heavy: false });
    for (let i = 0; i < 34; i++) t.puff(over(at, 0.4 + Math.random(), spread() * 0.5, spread() * 0.5), vec(spread() * 1.6, 1.2 * Math.random(), spread() * 1.6), { color: i % 3 ? 0x7fd45c : 0xffd76a, life: 1.3, big: 0.13, thick: 0.95, fall: 0.8 });
  },

  /** The jaws of Fenrir close on him. He comes out of them, the wolf does not. */
  async tyr(t, god, at, { call, touch }) {
    const blue = 0x9fc4ff;
    call();
    t.sound("growl");
    t.pool(at, { color: 0x02040c, rim: 0x5a86ff, big: 1.35, seconds: 1.2 });
    for (let i = 0; i < 14; i++) t.dust(at, { count: 1, force: 0.8, color: 0x3a4460 });
    // Two rows of teeth and, above them, two burning eyes.
    const teeth = range(14, (i) => {
      const a = (i / 14) * TAU;
      const tooth = t.propOf("tooth");
      const front = Math.abs(Math.sin(a)) > 0.75 ? 1.25 : 0.85;
      return act(t, tooth, 0.86, (n) => {
        const up = easeOut(Math.min(1, n * 3.4));
        const shut = easeIn(Math.min(1, Math.max(0, (n - 0.5) / 0.24)));
        tooth.position.copy(around(at, a, 1.02 - shut * 0.34, -0.9 * (1 - up)));
        tooth.rotation.set(0, Math.PI * 1.5 - a, 0);
        tooth.rotateX(-0.45 * up * (1 - shut) + 0.35 * shut);
        tooth.scale.set(1.9, 2.5 * front, 1.9);
      });
    });
    for (const x of [-0.42, 0.42]) {
      const eye = over(at, 2.15, x, -0.75);
      t.run(0.7, (n) => n > 0.08 && t.spark(eye, vec(0, 0.15, 0), { color: 0xff3a1a, life: 0.18, big: 0.3, glow: 2.2 }));
    }
    await t.wait(0.42);
    appear(t, god, 0.18, blue, { squash: 0.3 });
    await t.wait(UNTIL - 0.42);
    t.sound("snap");
    // He breaks out of them.
    touch({ color: blue, big: 1.2 });
    t.pose(god, { twist: 1.4, y: 0.35, squash: -0.14 }, 0.1, easeOut).then(() => t.rest(god, 0.3, easeIn));
    t.slash(over(at, 0.7), vec(1, 0, 0), vec(0, 0.1, 1), { color: 0xffffff, rim: blue, big: 1.6, sweep: TAU, inner: 0.7, seconds: 0.45 });
    t.rubble(over(at, 0.5), { count: 30, color: 0x97a2b8, force: 3.4, up: 2.8, from: 0.8, big: 0.1 });
    await Promise.all(teeth);
  },

  /** The gate of Helheim: ice, mist, and the dead who come along. */
  async hel(t, god, at, { call, touch }) {
    const { color } = god.style;
    call();
    t.sound("ghost");
    t.pool(at, { color: 0x03010a, rim: 0x3f6f9c, big: 1.5, seconds: 2.1 });
    range(11, (i) => {
      const spike = t.propOf("iceTooth");
      const a = Math.PI * (0.92 + (i / 10) * 1.16);
      const tall = 1.1 + Math.sin((i / 10) * Math.PI) * 1.5;
      act(t, spike, 1.9, (n) => {
        const up = outBack(Math.min(1, Math.max(0, n * 6 - i * 0.12)));
        spike.position.copy(around(at, a, 0.95, -0.05));
        spike.rotation.set(0, -a - Math.PI / 2, 0);
        spike.rotateX(-0.6);
        spike.scale.set(1.2, tall * Math.max(0.01, up) * Math.min(1, (1 - n) * 5), 1.2);
      });
    });
    t.run(1.3, () => t.puff(around(at, Math.random() * TAU, 0.9 * Math.random(), 0.1), vec(spread() * 0.7, 0.3, spread() * 0.7), { color: 0x9db4d8, life: 1.3, big: 0.75, thick: 0.28 }));
    for (let i = 0; i < 5; i++)
      t.wait(0.1 + i * 0.11).then(() => {
        const a = (i / 5) * TAU;
        const head = around(at, a, 0.6);
        const cut = t.ribbon(() => head, { color: i % 2 ? 0x9fd8ff : color, wide: 0.13, long: 24 });
        t.run(1, (n) => head.copy(around(at, a + n * 5, 0.6 + n * 0.5, n * 3.1)), easeOut).then(cut);
      });
    await t.wait(0.16);
    appear(t, god, 0.55, 0xbfe6ff, { y: -1.5 });
    god.look.stone.value = 1;
    t.run(0.9, (n) => (god.look.stone.value = 1 - n));
    await t.pose(god, { y: 0.25 }, UNTIL - 0.16, easeOut);
    touch({ color, heavy: false });
    t.pose(god, { y: 0 }, 0.5);
  },

  /** The horn calls, the bridge comes down, and its watchman walks in on it. */
  async heimdallr(t, god, at, { call, touch }) {
    const gold = 0xffd98a;
    call();
    for (let i = 0; i < 3; i++) t.wait(i * 0.13).then(() => t.wave(over(at, 2.6 - i * 0.8), gold, 3.4 - i * 0.5, 0.8));
    t.bifrost(at, 1.35);
    seal(t, god, at, gold, { big: 1.5 });
    await t.wait(0.18);
    appear(t, god, 0.2, 0xfff0c8, { x: -2.7, z: -0.9, y: 3.5 });
    const steps = 3;
    await t.run(UNTIL - 0.18, (n) => {
      // Three strides down the light.
      const left = 1 - n;
      Object.assign(god.pose, { x: -2.7 * left, z: -0.9 * left, y: 3.5 * left ** 1.25 + Math.abs(Math.sin(n * steps * Math.PI)) * 0.3, bx: 0.12 * left });
      t.spark(over(at, god.pose.y + 0.1, god.pose.x, god.pose.z), vec(0, 0.3, 0), { color: [0xff6a5a, 0xffd34d, 0x6dff8a, 0x5fb8ff, 0xb98bff][Math.floor(n * 14) % 5], life: 0.8, big: 0.13 });
    });
    touch({ color: gold });
  },

  /** Night falls on the hex. An arrow finds its way in the dark; so does he. */
  async hodr(t, god, at, { call, touch }) {
    const blue = 0x7f9cff;
    t.sound("shadow");
    const size = (n) => (n < 0.3 ? easeOut(n / 0.3) * 1.75 : n < 0.72 ? 1.75 : 1.75 * (1 - easeIn((n - 0.72) / 0.28)));
    t.globe(over(at, 0.75), { color: 0x01020a, rim: 0x101c4a, seconds: 1.25, size, soft: 0.42, light: false, power: (n) => Math.min(1, n * 7) * 0.97 });
    t.run(1, () => {
      const a = Math.random() * TAU;
      t.spark(over(at, 0.4 + Math.random() * 1.5, Math.cos(a) * 1.1, 0.9 + Math.random() * 0.5), vec(), { color: Math.random() < 0.3 ? 0xffffff : blue, life: 0.5, big: 0.05, glow: 2.4 });
    });
    await t.wait(0.2);
    call();
    await t.wait(0.18);
    const arrow = t.propOf("mistletoe");
    arrow.scale.setScalar(1.7);
    t.sound("arrow");
    t.missile(over(at, 3.4, -4.2, 0.8), over(at, 0.9, 0, 0.3), { color: 0x9dff70, thing: arrow, arc: 0.5, wide: 0.1, fast: 1.1 });
    await t.wait(0.3);
    appear(t, god, 0.2, blue, { squash: 0.15 });
    await t.wait(UNTIL - 0.48);
    touch({ color: blue, heavy: false });
    t.gather(over(at, 0.8), { count: 60, color: blue, reach: 1.7, seconds: 0.3 });
    t.glow(god, blue, 1.1, 0.7);
    for (let i = 0; i < 16; i++) t.puff(around(at, Math.random() * TAU, 0.6, Math.random() * 1.2), vec(spread() * 1.4, 0.2, spread() * 1.4), { color: 0x05081a, life: 1, big: 0.8, thick: 0.6 });
  },

  /** A golden apple falls and takes root; the tree of youth grows, and she steps out. */
  async idunn(t, god, at, { call, touch }) {
    const gold = 0xffd34d;
    const apple = t.propOf("apple");
    await act(t, apple, 0.26, (n) => {
      apple.position.copy(over(at, 3.4 * (1 - n * n) + 0.15));
      apple.rotation.set(n * 5, n * 3, 0);
      apple.scale.setScalar(2);
    });
    call();
    t.flare(over(at, 0.2), gold, 1.8);
    t.wave(at, gold, 1.5);
    t.sound("shimmer");
    seal(t, god, at, gold, { seconds: 1.7 });
    // The trunk, and from it the branches, all of light.
    const top = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3;
      const reach = 0.75 + (i % 3) * 0.24;
      const head = at.clone();
      const cut = t.ribbon(() => head, { color: i % 2 ? gold : 0xb8f08a, wide: 0.1, long: 46, glow: 1.5 });
      const place = (n) => around(at, a + n * 0.9, 0.1 + Math.max(0, n - 0.4) ** 1.3 * reach * 2, Math.min(n * 3.1, 2.5) - Math.max(0, n - 0.75) * 1.2);
      t.run(0.5, (n) => head.copy(place(n)), easeOut).then(() => t.wait(0.3)).then(cut);
      top.push(place(1));
    }
    t.wait(0.4).then(() => {
      for (const spot of top) {
        const bough = t.propOf("bough");
        const turn = Math.random() * TAU;
        act(t, bough, 1.35, (n) => {
          bough.position.copy(spot);
          bough.rotation.set(Math.sin(n * 7 + turn) * 0.08, turn, 0);
          bough.scale.setScalar(Math.max(0.01, outBack(Math.min(1, n * 5)) * Math.min(1, (1 - n) * 5)));
        });
        const fruit = t.propOf("apple");
        const wait = Math.random() * 0.35;
        act(t, fruit, 1.15, (n) => {
          const down = Math.max(0, n - 0.35 - wait * 0.6);
          fruit.position.copy(spot).setY(Math.max(0.12, spot.y - down * down * 14));
          fruit.scale.setScalar(0.95 * Math.min(1, n * 5, (1 - n) * 6));
        });
      }
    });
    await t.wait(0.28);
    appear(t, god, 0.4, gold, { squash: -0.1, twist: 0.8 });
    t.pose(god, { squash: 0, twist: 0 }, 0.4, easeOut);
    await t.wait(UNTIL - 0.28);
    touch({ color: gold, heavy: false });
  },

  /** He says nothing. One hears only the iron shoe, nearer and nearer. */
  async vidar(t, god, at, { call, touch }) {
    const home = t.homeOf(god.seat).at;
    const way = at.clone().sub(home).setY(0).normalize();
    // From the edge of the world, along the hexes, each step a stone.
    const steps = [2.6, 1.75, 0.9].map((back) => at.clone().addScaledVector(way, back * -0.4).add(vec((god.seat ? 1 : -1) * back * 0.9, 0, 0)));
    const thud = (spot, hard) => {
      t.sound("land", { key: "stomp" });
      t.jolt(spot, hard * 0.11, 1);
      t.shake(0.12 + hard * 0.12);
      t.crack(spot, { color: 0xb0623a, big: 0.5 + hard * 0.3, seconds: 1.4 });
      t.dust(spot, { count: 16, force: 1.6, from: 0.15, color: 0x8a7a70, big: 0.7 });
      t.wave(spot, 0xb0704a, 1.1, 0.5);
      t.rubble(spot, { count: 4, force: 1.2, up: 1.8, big: 0.05, from: 0.2 });
    };
    thud(steps[0], 0.5);
    await t.wait(0.2);
    call();
    await t.wait(0.06);
    thud(steps[1], 0.75);
    appear(t, god, 0.25, 0x8a4a2a, { x: steps[1].x - at.x, z: steps[1].z - at.z });
    god.look.stone.value = 1;
    const stride = async (from, to, seconds) => {
      t.pose(god, { x: to.x - at.x, z: to.z - at.z }, seconds, smooth);
      await t.run(seconds, (n) => (god.pose.y = Math.sin(n * Math.PI) * 0.45));
    };
    await stride(steps[1], steps[2], 0.26);
    thud(steps[2], 1);
    t.run(0.4, (n) => (god.look.stone.value = 1 - n));
    await t.run(UNTIL - 0.32, (n) => {
      god.pose.x = (steps[2].x - at.x) * (1 - n);
      god.pose.z = (steps[2].z - at.z) * (1 - n);
      god.pose.y = Math.sin(n ** 1.3 * Math.PI) * 1.1;
    });
    touch({ color: 0xffa060, big: 1.35 });
    t.crack(at, { color: 0xff6a2a, big: 2.1, seconds: 1.8 });
    t.rubble(at, { count: 16, force: 2.6, up: 3, big: 0.09, from: 0.6 });
  },

  /** A mountain falls on the hex. He was under it, and lifts it off. */
  async magni(t, god, at, { call, touch }) {
    const blue = 0x9fc4ff;
    t.sound("wind");
    const boulder = t.propOf("boulder");
    const end = t.show(boulder, { order: 0 });
    const place = (y, more = 0) => {
      boulder.position.copy(over(at, y + 0.62));
      boulder.scale.setScalar(0.92);
      boulder.rotation.set(0.3 + more, 0.5, more * 0.6);
    };
    await t.run(0.26, (n) => place(6 * (1 - n * n), (1 - n) * 2));
    t.sound("crash");
    t.shake(0.5);
    t.jolt(at, 0.14, 2);
    t.dust(at, { count: 22, force: 2.4, from: 0.7, color: 0x7f86a0 });
    t.crack(at, { color: blue, big: 1.8 });
    call();
    // It stirs, light in its cracks, and goes up.
    await t.run(0.3, (n) => {
      place(Math.abs(Math.sin(n * 13)) * 0.06, Math.sin(n * 40) * 0.05);
      if (Math.random() < 0.7) t.spark(around(at, Math.random() * TAU, 0.85, 0.1 + Math.random()), vec(spread(), 0.8, spread()), { color: blue, life: 0.5, big: 0.14 });
    });
    appear(t, god, 0.05, blue, { squash: 0.35 });
    t.pose(god, { squash: -0.12 }, 0.25, outBack);
    await t.run(UNTIL - 0.3, (n) => place(easeOut(n) * 2.1, n * 0.6), smooth);
    // One blow from below, and it is gravel.
    end();
    const high = over(at, 2.7);
    t.sound("hit", { key: "hammer", n: 5 });
    t.flare(high, blue, 2.6, 0.35);
    for (const big of [0.3, 0.17, 0.1]) t.rubble(high, { count: big > 0.2 ? 7 : 22, color: 0x6f7488, force: 3.6, up: 2.4, from: 0.7, big });
    t.dust(high, { count: 16, force: 2.2, color: 0x8a90a8, big: 0.9 });
    touch({ color: blue, big: 1.2 });
  },

  // --- Greek --------------------------------------------------------------------------------

  /** Lightning walks a circle around the hex, his eagle comes down, and he is there. */
  async zeus(t, god, at, { call, touch }) {
    const white = 0xdcecff;
    const gold = 0xffe2a0;
    clouds(t, at, 0x9a8a78, { seconds: 1, count: 1, wide: 1.9, thick: 0.4, high: 4.1 });
    fly(t, "eagle", (n) => over(at, 2.6 * (1 - n) ** 1.2 + 1.3, 3.2 * (1 - n), -0.8 * (1 - n)), { seconds: 0.95, big: 2.1, beat: 13, trail: gold });
    await t.wait(0.12);
    seal(t, god, at, gold, { big: 1.7, seconds: 1.7 });
    for (let i = 0; i < 6; i++)
      t.wait(i * 0.105).then(() => {
        const spot = around(at, -1.2 + (i / 6) * TAU, 1.35, 0.02);
        t.bolt(spot, { from: over(spot, 9, spread(), -1), color: 0xbfe0ff, wide: 0.045, seconds: 0.3, branches: 2, flash: 0.05 });
        t.burst(spot, { count: 14, color: white, force: 1.8 });
        t.jolt(spot, 0.05, 0.6);
      });
    await t.wait(0.13);
    call();
    await t.wait(UNTIL - 0.3);
    appear(t, god, 0.3, white, { y: 2.2 });
    t.glow(god, white, 1.6, 0.6);
    await t.pose(god, { y: 0 }, 0.3, easeIn);
    t.bolt(at, { color: gold, wide: 0.1, seconds: 0.5, branches: 5, flash: 0.35 });
    // The circle closes: it leaps from place to place.
    for (let i = 0; i < 6; i++) t.bolt(around(at, -1.2 + ((i + 1) / 6) * TAU, 1.35, 0.15), { from: around(at, -1.2 + (i / 6) * TAU, 1.35, 0.15), color: 0xbfe0ff, wide: 0.022, seconds: 0.4, branches: 0, lit: false });
    touch({ color: white, big: 1.4 });
  },

  /** Drums, and a burning spear for every beat. The last beat is his. */
  async ares(t, god, at, { call, touch }) {
    const { color, rim } = god.style;
    call();
    for (let i = 0; i < 4; i++) {
      const spot = around(at, 0.75 + i * 1.62, 1.02, 0);
      const spear = t.propOf("fireSpear");
      const lean = around(at, 0.75 + i * 1.62, 1.35, 0);
      t.wait(i * 0.165).then(() => {
        t.wait(0.08).then(() => {
          t.sound("hit");
          t.burst(over(spot, 0.1), { count: 26, color, force: 2.2 });
          t.crack(spot, { color, big: 0.8 });
          t.jolt(spot, 0.07, 0.8);
          t.veil(spot, { color: 0xffb04a, rim: color, wide: [0.16, 0.26], tall: [0.5, 1.3], seconds: 1.1, flow: 2.2 });
        });
        act(t, spear, 1.5 - i * 0.12, (n) => {
          const down = Math.min(1, n * 14);
          spear.position.copy(spot).lerp(over(lean, 5.5), 1 - down).setY(0.62 + (1 - down) * 5);
          spear.lookAt(spot.clone().setY(-0.5).sub(lean).add(spot));
          spear.rotation.x += Math.sin(Math.min(1, n * 5) * 30) * 0.05 * (1 - Math.min(1, n * 5));
          spear.scale.setScalar(1.15 * Math.min(1, (1 - n) * 6));
        });
      });
    }
    await t.wait(UNTIL - 0.26);
    appear(t, god, 0.14, color, { y: 4.4, bx: 0.3 });
    const cut = t.ribbon(() => over(at, god.pose.y + 0.9), { color, wide: 0.35, long: 12 });
    await t.pose(god, { y: 0, bx: 0 }, 0.26, easeIn);
    cut();
    touch({ color, big: 1.35 });
    t.sound("boom");
    t.crack(at, { color, big: 2.1 });
    t.veil(at, { color: 0xffa040, rim, wide: [0.4, 1.5], tall: [0.7, 1.3], seconds: 0.7, flow: 2 });
    t.rise(at, { count: 60, color: 0xff7a2a, wide: 1.1, up: 2.4, big: 0.09 });
  },

  /** The staff takes root, the serpents wind up around him and give him breath. */
  async asclepius(t, god, at, { call, touch }) {
    const { color } = god.style;
    call();
    seal(t, god, at, color, { seconds: 1.8 });
    const rod = t.propOf("rod");
    act(t, rod, 1.15, (n) => {
      const up = outBack(Math.min(1, n * 4));
      rod.position.copy(over(at, 0));
      rod.rotation.y = n * 5;
      rod.scale.set(1.5, 1.35 * Math.max(0.01, up), 1.5);
      if (n > 0.7) rod.scale.multiplyScalar(Math.max(0.01, (1 - n) / 0.3));
    });
    const heads = [0, Math.PI].map((start, i) => {
      const head = at.clone();
      const cut = t.ribbon(() => head, { color: i ? 0x8af0b0 : color, wide: 0.13, long: 40, glow: 0.9 });
      t.run(0.95, (n) => {
        const a = start + n * 11;
        head.copy(around(at, a, 1.05 - n * 0.55, n * 2.5));
        t.spark(head, vec(0, 0.2, 0), { color: 0xbfffee, life: 0.7, big: 0.11 });
      }, smooth).then(cut);
      return head;
    });
    t.rise(at, { count: 50, wide: 0.9, color, up: 1.5, life: 1.4 });
    await t.wait(0.26);
    appear(t, god, 0.45, 0xbfffee, {});
    t.glow(god, color, 1.4, 0.9);
    // A heartbeat, and another.
    await t.wait(UNTIL - 0.26);
    touch({ color, heavy: false });
    for (const wait of [0, 0.2]) t.wait(wait).then(() => t.wave(over(at, 0.6), color, 1.7, 0.6));
    for (const head of heads) t.burst(head, { count: 20, color: 0xbfffee, force: 1.4 });
  },

  /** An owl looks first. Then the shields close, and open on her. */
  async athena(t, god, at, { call, touch }) {
    const gold = 0xffd98a;
    call();
    fly(t, "owl", (n) => over(at, 3.2 * (1 - n) + 1.35, -3 * (1 - n) ** 1.3, -1.5 * (1 - n) + Math.sin(n * 3) * 0.5), { seconds: 0.62, big: 1.7, beat: 17, trail: gold });
    seal(t, god, at, gold, { big: 1.5, seconds: 1.7 });
    range(6, (i) => {
      const shield = t.propOf("shield");
      const a = (i / 6) * TAU + 0.5;
      act(t, shield, 1.25, (n) => {
        const up = outBack(Math.min(1, n * 5));
        const open = easeOut(Math.max(0, (n - 0.55) / 0.45));
        const turn = a + (1 - Math.min(1, n * 2.2)) * 1.6;
        shield.position.copy(around(at, turn, 0.82 + open * 1.1, 0.75 * up + open * 0.9));
        shield.lookAt(around(at, turn, 4, 0.75 * up + open * 1.8));
        shield.scale.setScalar(1.05 * Math.max(0.01, Math.min(1, n * 6)) * Math.min(1, (1 - n) * 4));
      });
    });
    t.wait(0.24).then(() => t.sound("clang"));
    await t.wait(0.4);
    appear(t, god, 0.2, gold, {});
    await t.wait(UNTIL - 0.4);
    t.sound("clang");
    touch({ color: gold });
    t.ward(over(at, 0.85), gold, { big: 1.1, seconds: 0.8, dir: vec(0, 0, -1) });
    t.glow(god, gold, 1.2, 0.7);
  },

  /** Time runs backwards: broken stone mends itself into a Titan, and the scythe swings. */
  async kronos(t, god, at, { call, touch }) {
    const { color, rim } = god.style;
    call();
    t.pool(at, { color: 0x120603, rim: color, big: 1.7, seconds: 1.7 });
    const clock = t.plate(clockOf(t), 3.6, 3.6);
    clock.rotation.x = -Math.PI / 2;
    act(t, clock, 1.6, (n) => {
      clock.position.copy(over(at, 0.05));
      clock.rotation.z = (1 - (1 - n) ** 2) * 9; // against the clock
      clock.material.opacity = Math.min(1, n * 7, (1 - n) * 3);
      clock.scale.setScalar(0.7 + 0.3 * easeOut(Math.min(1, n * 4)));
    });
    // The rubble comes back from all sides and finds its place.
    for (let i = 0; i < 26; i++) {
      const stone = t.propOf("boulder");
      const a = Math.random() * TAU;
      const far = around(at, a, 1.6 + Math.random() * 1.3, Math.random() * 1.6);
      const goal = around(at, a + 2, 0.18 * Math.random(), 0.2 + Math.random() * 1.7);
      const big = 0.08 + Math.random() * 0.14;
      act(t, stone, 0.4 + Math.random() * 0.25, (n) => {
        stone.position.lerpVectors(far, goal, n * n);
        stone.rotation.set(n * -6, n * 5 + a, 0);
        stone.scale.setScalar(big * Math.min(1, n * 6) * (1 - n * n * 0.6));
      });
    }
    for (let i = 0; i < 90; i++) t.wait(Math.random() * 0.6).then(() => t.spark(around(at, Math.random() * TAU, 0.9, 0.05), vec(spread() * 0.2, 2.8 * Math.random() + 0.6, spread() * 0.2), { color: 0xe8b86a, life: 0.6, big: 0.06, drag: 0 }));
    await t.wait(0.28);
    appear(t, god, UNTIL - 0.3, color, {});
    god.look.stone.value = 1;
    await t.wait(UNTIL - 0.28);
    t.run(0.35, (n) => (god.look.stone.value = 1 - n));
    touch({ color, big: 1.5 });
    t.sound("swing", { key: "reap" });
    t.pose(god, { twist: -1.2 }, 0.14).then(() => t.rest(god, 0.35));
    t.slash(over(at, 0.75), vec(1, 0, 0), vec(0, 0.08, 1), { color: 0xffffff, rim: color, big: 2.2, sweep: TAU * 0.95, inner: 0.7, seconds: 0.55 });
    const scythe = t.propOf("scythe");
    act(t, scythe, 0.5, (n) => {
      const a = easeOut(n) * 5.6;
      scythe.position.copy(over(at, 0.8));
      scythe.lookAt(around(at, a, 1, 0.8));
      scythe.scale.setScalar(1.7 * Math.min(1, n * 9, (1 - n) * 5));
    });
    t.veil(at, { color: 0xffb070, rim, wide: [0.8, 1.6], tall: [0.5, 0.9], seconds: 0.7, rough: 1 });
  },

  /** The ground splits, chains shoot out of it, and pull the lord of the dead up. */
  async hades(t, god, at, { call, touch }) {
    const { color } = god.style;
    call();
    t.sound("chain", { by: "hades" });
    t.crack(at, { color, big: 2.1, seconds: 1.9 });
    t.pool(at, { color: 0x030007, rim: color, big: 1.25, seconds: 1.8 });
    range(5, (i) => {
      const a = (i / 5) * TAU + 0.35;
      const chain = Array.from({ length: 13 }, () => t.propOf("link"));
      const ends = chain.map((link) => t.show(link, { order: 0 }));
      t.run(1.15, (n) => {
        const out = n < 0.3 ? easeOut(n / 0.3) : 1 - easeIn(Math.max(0, (n - 0.62) / 0.38));
        chain.forEach((link, k) => {
          const s = (k / 12) * out;
          // Out of the hole, over, and down into the stone around it.
          const spot = around(at, a + s * 0.35, 0.3 + s * 1.15, Math.sin(s * Math.PI * 0.94) * 1.5 - 0.1);
          const next = around(at, a + (s + 0.05) * 0.35, 0.3 + (s + 0.05) * 1.15, Math.sin((s + 0.05) * Math.PI * 0.94) * 1.5 - 0.1);
          link.position.copy(spot);
          link.lookAt(next);
          link.rotateX(Math.PI / 2);
          link.rotateY(k % 2 ? Math.PI / 2 : 0);
          link.scale.setScalar(1.15 * Math.min(1, out * 4));
        });
      }).then(() => ends.forEach((end) => end()));
      t.wait(0.3).then(() => t.burst(around(at, a + 0.33, 1.4, 0.05), { count: 14, color, force: 1.6 }));
    });
    await t.wait(0.24);
    t.veil(at, { color, rim: 0x1a0636, wide: [0.7, 0.95], tall: [0.8, 2.7], seconds: 1.2, flow: 2 });
    t.run(0.9, () => t.puff(around(at, Math.random() * TAU, 0.7, 0.1), vec(spread() * 0.6, 1.1, spread() * 0.6), { color: 0x150622, life: 1.1, big: 0.75, thick: 0.6 }));
    appear(t, god, 0.4, color, { y: -1.7, squash: -0.05 });
    await t.pose(god, { y: 0, squash: 0 }, UNTIL - 0.24, easeOut);
    touch({ color, big: 1.2 });
    t.glow(god, color, 1.2, 0.8);
    for (let i = 0; i < 6; i++) t.wait(i * 0.05).then(() => t.missile(over(at, 0.4), around(at, i * 1.05, 1.4, 2.6), { color: i % 2 ? color : 0x6a5cff, big: 0.15, arc: 0.3, swerve: 0.7, wide: 0.08, fast: 0.45 }));
  },

  /** The sun leaves its road, rolls down over the board, and goes out in his hands. */
  async apollo(t, god, at, { call, touch }) {
    const gold = 0xffc23a;
    const from = over(at, 3.1, god.seat ? 3.4 : -3.4, -2);
    const road = (n) => vec().lerpVectors(from, over(at, 0.95), n).add(vec(0, Math.sin(n * Math.PI) * 1.1, 0));
    const sun = from.clone();
    const cut = t.ribbon(() => sun, { color: 0xff9a2a, wide: 0.45, long: 26, glow: 0.8 });
    const fly = 0.62;
    t.globe((n) => sun.copy(road(Math.min(1, n / fly) ** 1.35)), {
      color: 0xffe08a, rim: 0xff6a10, seconds: 1.05, soft: 0.75,
      size: (n) => (n < fly ? 0.45 + 0.3 * n : 0.65 + easeOut((n - fly) / (1 - fly)) * 0.8),
      power: (n) => (n < fly ? Math.min(1, n * 8) : (1 - (n - fly) / (1 - fly)) ** 1.5) * 0.8,
    });
    t.run(0.62, () => {
      for (let i = 0; i < 3; i++) t.spark(sun.clone().add(vec(spread() * 0.4, spread() * 0.4, spread() * 0.4)), vec(spread() * 0.6, 0.3, spread() * 0.6), { color: i ? 0xff9a2a : 0xffe9a0, life: 0.8, big: 0.12 });
    });
    call();
    t.sound("flame");
    await t.wait(UNTIL - 0.02);
    cut();
    appear(t, god, 0.35, gold, { squash: 0.1 });
    t.glow(god, 0xffa63a, 2.4, 0.9);
    touch({ color: gold, big: 1.2 });
    seal(t, god, at, gold, { big: 1.9, turn: 1 });
    // Twelve rays over the stones.
    for (let i = 0; i < 12; i++) t.missile(over(at, 0.35), around(at, (i / 12) * TAU, 2.1, 0.12), { color: i % 2 ? gold : 0xff8a1f, big: 0.12, arc: 0.1, wide: 0.1, trail: 1, fast: 0.8 });
  },

  /** Three blows on the anvil, and what comes off it, red hot, is himself. */
  async hephaestus(t, god, at, { call, touch }) {
    const orange = 0xff8a2a;
    call();
    t.crack(at, { color: 0xff6a1a, big: 2, seconds: 1.9 });
    t.pool(at, { color: 0x2a0800, rim: 0xff6a1a, big: 1.15, seconds: 1.8 });
    const anvil = t.propOf("anvil");
    const front = over(at, 0, 0.1, 0.72);
    const hammer = t.propOf("hammer");
    act(t, anvil, 1.5, (n) => {
      anvil.position.copy(front);
      anvil.scale.setScalar(1.15 * Math.min(1, n * 14, (1 - n) * 6));
    });
    const blow = (n) => {
      t.sound("forge");
      t.flare(over(front, 0.75), 0xffa04a, 1.2 + n * 0.3);
      t.shine(front, orange, 1);
      t.burst(over(front, 0.72), { count: 34 + n * 14, color: 0xffa03a, force: 3, up: 3, fall: 8, big: 0.06, life: 1 });
      t.jolt(at, 0.05 + n * 0.03, 1);
      t.shake(0.12 + n * 0.08);
      t.glow(god, 0xff5a10, 4 - n, 0.6);
    };
    act(t, hammer, 0.8, (n) => {
      const beat = (n * 0.8 - 0.02) / 0.325;
      const up = Math.abs(Math.sin(beat * Math.PI));
      hammer.position.copy(over(front, 0.86 + up * 1.15, 0.1, 0.1));
      hammer.rotation.set(-0.2 - up, 1.2, 0);
      hammer.scale.setScalar(1.15 * Math.min(1, n * 20, (1 - n) * 9));
    });
    appear(t, god, 0.6, 0xff7a1a, { squash: 0.55 });
    t.wait(0.02).then(() => blow(0));
    t.pose(god, { squash: 0.28 }, 0.3);
    await t.wait(0.335);
    blow(1);
    t.pose(god, { squash: 0.06 }, 0.3);
    await t.wait(UNTIL - 0.335);
    blow(2);
    touch({ color: orange });
    for (let i = 0; i < 4; i++) {
      const spot = around(at, 0.9 + i * 1.57, 1.1, 0);
      t.wait(i * 0.06).then(() => t.burst(spot, { count: 40, color: 0xff6a1a, force: 1, up: 5.5, fall: 9, big: 0.11, life: 1.1 }));
    }
    for (let i = 0; i < 12; i++) t.puff(over(at, 0.3, spread() * 0.6, spread() * 0.6), vec(spread() * 0.4, 1.1, spread() * 0.4), { color: 0x2c2622, life: 1.5, big: 0.8, thick: 0.45 });
  },

  /** His two pillars stand in the way. They do not stand long. */
  async heracles(t, god, at, { call, touch }) {
    const gold = 0xffc07a;
    const pillars = [-1, 1].map((side) => ({ side, thing: t.propOf("column"), tilt: 0, high: 5 }));
    const ends = pillars.map(({ thing }) => t.show(thing, { order: 0 }));
    const place = () => {
      for (const { side, thing, tilt, high } of pillars) {
        thing.position.copy(over(at, high, side * 0.72));
        thing.rotation.z = -side * tilt;
        thing.scale.setScalar(0.92);
      }
    };
    await t.run(0.22, (n) => {
      for (const one of pillars) one.high = 5 * (1 - n * n);
      place();
    });
    t.sound("land", { key: "stomp" });
    t.shake(0.35);
    for (const side of [-1, 1]) t.dust(over(at, 0, side * 0.72), { count: 9, color: 0xc9c0b0, force: 1.4 });
    t.jolt(at, 0.1, 1.5);
    call();
    await t.wait(0.12);
    appear(t, god, 0.25, gold, { squash: 0.3 });
    t.pose(god, { squash: 0 }, 0.2);
    // He leans against both, they shudder, and go.
    await t.run(0.2, (n) => {
      for (const one of pillars) one.tilt = Math.abs(Math.sin(n * 30)) * 0.03;
      place();
    });
    t.pose(god, { squash: 0.16 }, 0.25);
    await t.run(UNTIL - 0.32, (n) => {
      for (const one of pillars) one.tilt = 0.03 + n ** 2.4 * 1.45;
      place();
    });
    for (const end of ends) end();
    t.sound("crash");
    for (const side of [-1, 1])
      for (const far of [0.9, 1.5, 2.2]) {
        const spot = over(at, 0.15, side * (0.7 + far * 0.8));
        t.rubble(spot, { count: 9, color: 0xe2d9c6, force: 1.9, up: 2.6, from: 0.4, big: 0.2 });
        t.dust(spot, { count: 5, color: 0xd8cdb8, force: 1.4, big: 0.75, life: 1.1 });
      }
    touch({ color: gold, big: 1.5 });
    t.pose(god, { squash: -0.14, y: 0.15 }, 0.1, easeOut).then(() => t.rest(god, 0.3, outBack));
  },

  /** A streak of gold all over the board. When it stops, it is Hermes. */
  async hermes(t, god, at, { call, touch }) {
    const { color } = god.style;
    // Corner after corner, always nearer.
    const side = god.seat ? 1 : -1;
    const path = [over(at, 0.7, side * 3, -3.4), over(at, 0.5, side * -5.5, 1.6), over(at, 0.5, side * -2.6, -2.4), over(at, 0.5, side * -1.5, 1.7), over(at, 0.5, 0.9, -0.8), over(at, 0.6)];
    const spot = path[0].clone();
    const cuts = [0, 0.3, -0.25].map((up) => t.ribbon(() => over(spot, up), { color: up ? 0xfff4cf : color, wide: up ? 0.06 : 0.19, long: 22, glow: 1.2 }));
    appear(t, god, 0.05, color, {});
    god.settled = false;
    t.sound("dash");
    const legs = path.length - 1;
    let called = false;
    let corner = 0;
    const all = 0.86;
    await t.run(all, (n) => {
      if (!called && n * all >= all - UNTIL) {
        called = true;
        call();
      }
      const leg = Math.min(legs - 1, Math.floor(n * legs));
      if (leg > corner) {
        corner = leg;
        const turn = path[leg].clone().setY(0);
        t.dust(turn, { count: 5, force: 1.6, big: 0.4 });
        t.wave(turn, color, 0.9, 0.4);
        t.jolt(turn, 0.05, 0.6);
      }
      const k = smooth(n * legs - leg);
      spot.lerpVectors(path[leg], path[leg + 1], k);
      Object.assign(god.pose, { x: spot.x - at.x, z: spot.z - at.z, y: spot.y - 0.5, bx: (path[leg + 1].x - path[leg].x) * 0.13, bz: (path[leg + 1].z - path[leg].z) * 0.13 });
      t.spark(over(spot, spread() * 0.4), vec(spread() * 0.4, 0.3, spread() * 0.4), { color: 0xfff4cf, life: 0.9, big: 0.1, fall: 0.5 });
    });
    god.settled = true;
    for (const cut of cuts) cut();
    t.pose(god, { x: 0, z: 0, y: 0, bx: -0.35, bz: 0 }, 0.08).then(() => t.rest(god, 0.35, outBack));
    touch({ color, heavy: false });
    // The wings open once, and let feathers go.
    for (const to of [1, -1]) {
      const wing = t.propOf("wing");
      act(t, wing, 0.75, (n) => {
        const facing = god.facing;
        wing.position.copy(over(at, god.lift + 0.95, -Math.sin(facing) * 0.2, -Math.cos(facing) * 0.2));
        wing.rotation.set(0, facing + (to < 0 ? Math.PI : 0), 0.9 - easeOut(Math.min(1, n * 3)) * 0.9 + Math.sin(n * 14) * 0.15);
        wing.scale.setScalar(1.35 * Math.min(1, n * 8, (1 - n) * 4));
      });
    }
    for (let i = 0; i < 24; i++) t.spark(over(at, 0.8 + Math.random(), spread() * 0.7, spread() * 0.5), vec(spread() * 1.2, 0.6, spread() * 1.2), { color: 0xfff4cf, life: 1.4, big: 0.1, fall: 0.9, drag: 2 });
  },

  /** The moon rises, a stag of light leaps in, and three arrows say whose hunt it is. */
  async artemis(t, god, at, { call, touch }) {
    const { color } = god.style;
    const moon = t.plate(moonOf(t), 2.3, 2.3);
    act(t, moon, 1.75, (n) => {
      moon.position.copy(over(at, 0.4 + easeOut(Math.min(1, n * 2)) * 1.3, 0, -0.75));
      moon.quaternion.copy(t.camera.quaternion);
      moon.material.opacity = Math.min(1, n * 5, (1 - n) * 2.5) * 0.9;
    });
    const stag = t.beastOf("stag");
    const side = god.seat ? 1 : -1;
    t.sound("shimmer");
    act(t, stag, 0.72, (n) => {
      // Two bounds, and at the end of the second it goes up in light.
      const bound = Math.abs(Math.sin(n * Math.PI * 2));
      stag.position.copy(over(at, 0.95 + bound * 0.75, side * 3.7 * (1 - n), 0.25));
      stag.quaternion.copy(t.camera.quaternion);
      stag.rotateZ(side * Math.cos(n * Math.PI * 2) * (n < 0.5 ? -0.28 : 0.28));
      stag.scale.set(-side, 1, 1);
      stag.fade(Math.min(1, n * 6, (1 - n) * 6));
      t.spark(over(at, 0.4 + bound * 0.75, side * 3.7 * (1 - n) + side * 0.4 + spread() * 0.4, 0.25), vec(side * 0.4, 0.2, 0), { color, life: 0.8, big: 0.09 });
    });
    await t.wait(0.16);
    call();
    for (let i = 0; i < 3; i++) {
      const goal = around(at, 0.5 + i * 2.09, 0.98, 0.3);
      const arrow = t.propOf("arrow");
      t.wait(0.24 + i * 0.12).then(async () => {
        act(t, arrow, 1, (n) => {
          const down = Math.min(1, n * 7);
          arrow.position.copy(goal).add(vec(side * 1.6 * (1 - down), 4.6 * (1 - down), 0));
          arrow.lookAt(goal.clone().add(vec(side * -0.35, -1, 0)));
          arrow.scale.setScalar(1.5 * Math.min(1, (1 - n) * 6));
        });
        await t.wait(0.14);
        t.sound("trap");
        t.burst(goal, { count: 16, color, force: 1.4 });
        t.wave(goal.clone().setY(0), color, 0.7, 0.5);
      });
    }
    await t.wait(0.42);
    appear(t, god, 0.35, color, { y: 0.9, x: side * 0.5 });
    await t.pose(god, { y: 0, x: 0 }, UNTIL - 0.42, easeIn);
    touch({ color, heavy: false });
    seal(t, god, at, color);
    t.glow(god, color, 1.3, 0.8);
  },

  /** The sea comes up through the stones, stands as a tower, and falls down around him. */
  async poseidon(t, god, at, { call, touch }) {
    const { color } = god.style;
    call();
    t.sound("wave");
    t.pool(at, { color: 0x04263f, rim: color, big: 1.9, seconds: 2 });
    const water = { color: 0x9fe4ff, rim: 0x0a62b4, flow: 2.6, soft: 0.35 };
    t.veil(at, { ...water, wide: [1.1, 0.75], tall: [0.4, 3.6], bands: 3, twist: 1.5, rough: 0.5, seconds: 0.85 });
    t.veil(at, { ...water, wide: [0.9, 0.55], tall: [0.3, 3.2], bands: 4, twist: -1.2, rough: 0.4, seconds: 0.85 });
    t.run(0.6, () => {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * TAU;
        t.spark(around(at, a, 0.8, Math.random() * 2.4), vec(-Math.sin(a) * 2.4, 2, Math.cos(a) * 2.4), { color: 0xaef0ff, life: 0.6, big: 0.1, fall: 2 });
      }
    });
    const trident = t.propOf("trident");
    act(t, trident, 0.78, (n) => {
      const up = easeOut(Math.min(1, n * 1.6));
      const down = easeIn(Math.max(0, (n - 0.72) / 0.28));
      trident.position.copy(over(at, 0.6 + up * 2.4 - down * 1.5, 0, 0.2));
      trident.rotation.set(-Math.PI / 2, 0, 0);
      trident.rotateZ(n * 7);
      trident.scale.setScalar(1.6 * Math.min(1, n * 6, (1 - n) * 9));
    });
    await t.wait(0.22);
    appear(t, god, 0.3, 0xaef0ff, { y: 0.2, yaw: -4 });
    t.pose(god, { yaw: 0 }, 0.42, easeOut);
    await t.pose(god, { y: 1.5 }, 0.25, easeOut);
    await t.pose(god, { y: 0 }, UNTIL - 0.47, easeIn);
    touch({ color, big: 1.3 });
    t.sound("splash");
    for (const [wide, tall, wait] of [[2.5, 1.2, 0], [2, 0.8, 0.1]]) t.wait(wait).then(() => t.veil(at, { ...water, wide: [0.5, wide], tall: [0.6, tall], top: 1.12, seconds: 0.85, rough: 0.55, soft: 0.6, power: 0.6 }));
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * TAU;
      t.spark(around(at, a, 0.6, 0.3), vec(Math.cos(a) * 3, 2 + Math.random() * 2.6, Math.sin(a) * 3), { color: 0xaef0ff, life: 1, big: 0.1, fall: 7, drag: 0.8 });
    }
  },
};

/** A false image of a god that glides away and dissolves. */
export async function shade(t, god, off, color, seconds = 0.55) {
  const twin = t.addDouble(god.id, god.seat, god.hex);
  twin.settled = false;
  twin.node.position.copy(god.node.position).setY(god.node.position.y + god.lift);
  Object.assign(twin.pose, god.pose, { squash: 0 });
  twin.look.edge.value.set(color);
  twin.look.gone.value = 0.15;
  t.glow(twin, color, 1.6, seconds);
  t.pose(twin, { x: off.x, z: off.z }, seconds * 0.7, easeOut);
  await t.wait(seconds * 0.3);
  await t.dissolve(twin, 1, seconds * 0.7, color);
  t.removeGod(twin);
}

/** Plants that shoot up around a place, sway, and sink again. */
export function blossom(t, at, name, { count = 12, seconds = 1.6, wide = [0.5, 0.9], late = 0.3, big = 1 } = {}) {
  return Promise.all(
    range(count, (i) => {
      const plant = t.propOf(name);
      const a = (i / count) * TAU + Math.random() * 0.4;
      const spot = around(at, a, wide[0] + Math.random() * (wide[1] - wide[0]), 0);
      const own = big * (0.75 + Math.random() * 0.5);
      const wait = Math.random() * late;
      return t.wait(wait).then(() =>
        act(t, plant, seconds - wait, (n) => {
          plant.position.copy(spot);
          plant.rotation.set(Math.sin(a) * 0.25 + Math.sin(n * 9 + i) * 0.06, a, -Math.cos(a) * 0.25 + Math.sin(n * 7 + i) * 0.06);
          plant.scale.setScalar(own * Math.max(0.01, outBack(Math.min(1, n * 5)) * Math.min(1, (1 - n) * 6)));
        }),
      );
    }),
  );
}

const drawn = {};
const canvasOf = (t, name, size, draw) => {
  if (drawn[name]) return drawn[name];
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const pen = canvas.getContext("2d");
  pen.translate(size / 2, size / 2);
  draw(pen);
  return (drawn[name] = t.sheet(canvas));
};
/** The dial of Kronos, with Greek numbers. */
const clockOf = (t) =>
  canvasOf(t, "clock", 512, (pen) => {
    pen.strokeStyle = pen.fillStyle = "#ffcf8f";
    pen.shadowColor = "#ff8a3a";
    pen.shadowBlur = 12;
    for (const [r, wide] of [[246, 5], [196, 3], [70, 3]]) {
      pen.lineWidth = wide;
      pen.beginPath();
      pen.arc(0, 0, r, 0, 7);
      pen.stroke();
    }
    pen.font = "600 38px Georgia, serif";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    ["ΙΒ", "Α", "Β", "Γ", "Δ", "Ε", "Ϛ", "Ζ", "Η", "Θ", "Ι", "ΙΑ"].forEach((sign, i) => {
      pen.save();
      pen.rotate((i / 12) * Math.PI * 2);
      pen.fillText(sign, 0, -220);
      pen.fillRect(-2, -192, 4, 16);
      pen.restore();
    });
    for (const [turn, long, wide] of [[0.5, 180, 9], [-1.9, 120, 13]]) {
      pen.save();
      pen.rotate(turn);
      pen.beginPath();
      pen.moveTo(-wide, 20);
      pen.lineTo(0, -long);
      pen.lineTo(wide, 20);
      pen.fill();
      pen.restore();
    }
  });
/** A crescent, with the old moon in its arms. */
const moonOf = (t) =>
  canvasOf(t, "moon", 512, (pen) => {
    const halo = pen.createRadialGradient(0, 0, 120, 0, 0, 250);
    halo.addColorStop(0, "rgba(150,190,255,.42)");
    halo.addColorStop(1, "rgba(120,160,255,0)");
    pen.fillStyle = halo;
    pen.fillRect(-256, -256, 512, 512);
    pen.beginPath();
    pen.arc(0, 0, 168, 0, 7);
    pen.clip();
    pen.fillStyle = "rgba(24,36,74,.8)";
    pen.fillRect(-256, -256, 512, 512);
    const face = pen.createLinearGradient(-170, 0, 80, 0);
    face.addColorStop(0, "#fbfdff");
    face.addColorStop(1, "#b7cdf2");
    pen.fillStyle = face;
    pen.beginPath();
    pen.arc(0, 0, 168, 0, 7);
    pen.arc(66, -26, 146, 0, 7, true);
    pen.fill("evenodd");
    pen.globalAlpha = 0.16;
    pen.fillStyle = "#5c78b0";
    for (const [x, y, r] of [[-120, 20, 20], [-104, 78, 13], [-128, -48, 12], [-60, 128, 17], [-92, -98, 10]]) {
      pen.beginPath();
      pen.arc(x, y, r, 0, 7);
      pen.fill();
    }
  });
/** Draws what the arrivals show, before the first game needs it. */
export const drawings = (t) => [clockOf(t), moonOf(t)];
