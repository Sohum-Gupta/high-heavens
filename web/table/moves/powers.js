// What the power cards look like, once the card itself has been seen. `at` is
// the place that was chosen. The lines of the record that come of a card are
// taken where they belong to the picture; the rest follow by themselves.
import { easeIn, easeOut, outBack, smooth, spread, vec } from "../effects.js";

const RESULTS = ["damage", "base", "break", "fall"];
const chest = (god, up = 0.85) => god.node.position.clone().setY(god.node.position.y + god.lift + up);

/** The ground breaks open; everything on it jumps. */
async function earthquake(t, { at }, { take }) {
  t.sound("quake");
  t.shake(0.6);
  // First it only trembles.
  for (let i = 0; i < 4; i++) {
    t.jolt(at, 0.05 + i * 0.015, 3);
    t.rubble(at, { count: 4, force: 1, up: 1.8, from: 1.6, big: 0.06 });
    await t.wait(0.09);
  }
  t.sound("crash");
  t.shake(1);
  t.hold(0.05);
  t.jolt(at, 0.55, 3.4);
  t.crack(at, { color: 0xff6a1f, big: 3.1, seconds: 2.4 });
  t.flare(at.clone().setY(0.2), 0xff8a3a, 3.4, 0.4);
  t.veil(at, { color: 0xffb060, rim: 0xff3a08, wide: [0.4, 0.75], tall: [1.2, 3.6], seconds: 0.8, flow: 2.6, soft: 1.3 });
  t.rubble(at, { count: 50, force: 4, up: 5.5, big: 0.16, from: 1.2 });
  t.dust(at, { count: 40, force: 3.6, from: 0.8, big: 1, life: 1.6, color: 0x77697c });
  t.burst(at, { count: 90, color: 0xff7a2a, force: 3.6, up: 5, fall: 7, life: 1.3 });
  await t.wait(0.1);
  await t.hits(take(...RESULTS), { from: at, gap: 0.09, color: 0xff8a3a });
  await t.wait(0.2);
}

/** A weapon or a piece of armor comes out of the sky for one god. */
const gift = (prop, color, { spins = 2, big = 1.3 } = {}) =>
  async (t, { hex, at }, { take }) => {
    const gains = take("gain");
    const god = t.standing(hex);
    const from = at.clone().setY(5.5);
    const to = (god ? chest(god, 1.75) : at.clone().setY(2)).clone();
    const thing = t.propOf(prop);
    const end = t.show(thing);
    t.sound("shimmer");
    t.seal(at, god?.seat ? "greek" : "norse", color, { seconds: 1.4, turn: 2.5 });
    t.gather(to, { count: 40, color, reach: 1.6, seconds: 0.5 });
    const armor = /shield/i.test(prop);
    const cut = t.ribbon(() => thing.position, { color, wide: 0.12, long: 20 });
    await t.run(0.5, (n) => {
      thing.position.lerpVectors(from, to, n);
      thing.scale.setScalar(big);
      if (armor) thing.rotation.set(0, n * 6.28 * spins, 0);
      else thing.rotation.set(-Math.PI / 2, 0, n * 6.28 * spins);
      t.spark(thing.position, vec(spread() * 0.5, 0.4, spread() * 0.5), { color, life: 0.7 });
    }, easeOut);
    t.sound("ring");
    t.flare(to, color, 2);
    await t.wait(0.14);
    const last = god ? chest(god, 0.7) : at.clone().setY(0.6);
    await t.run(0.14, (n) => {
      thing.position.lerpVectors(to, last, n);
      thing.scale.setScalar(big * (1 - n * 0.6));
    }, easeIn);
    cut();
    end();
    t.sound("clang");
    if (god) {
      if (armor) t.ward(chest(god, 0.75), color, { seconds: 0.8 });
      t.pose(god, { squash: 0.12 }, 0.06).then(() => t.rest(god, 0.35, outBack));
    }
    t.burst(last, { count: 44, color, force: 2.4 });
    t.jolt(at, 0.07, 1);
    for (const e of gains) await t.act(e);
  };

export const powers = {
  norseEarthquake: earthquake,
  greekEarthquake: earthquake,

  /** The bolt of Zeus, thrown from the clouds. */
  async thunderbolt(t, { at, hex }, { take }) {
    const aim = t.high(hex);
    t.sound("charge");
    t.gather(at.clone().setY(3), { count: 60, color: 0xbfe0ff, reach: 2.6, seconds: 0.4 });
    t.seal(at, "greek", 0xbfe0ff, { big: 2.4, seconds: 1.2, turn: 3 });
    for (let i = 0; i < 3; i++) {
      t.bolt(at.clone().add(vec(spread() * 2, 4 + Math.random(), spread())), { wide: 0.02, seconds: 0.2 });
      await t.wait(0.11);
    }
    t.sound("bolt");
    t.flash(0.6);
    t.shake(0.9);
    for (const wide of [0.13, 0.06, 0.04]) t.bolt(aim, { wide, seconds: 0.6, branches: 6 });
    t.flare(aim, 0xdff0ff, 4.2, 0.4);
    t.crack(at, { color: 0x7fc4ff, big: 2.5, seconds: 2 });
    t.wave(at, 0xbfe0ff, 3.2, 0.6);
    t.jolt(at, 0.32, 2.5);
    t.rubble(at, { count: 24, force: 3.2, up: 4 });
    t.burst(aim, { count: 110, color: 0xbfe0ff, force: 4.4, up: 2.4 });
    t.hold(0.07);
    // It leaps on to everything around.
    const results = take(...RESULTS);
    const struck = new Set(results.map((e) => e.hex ?? (e.type === "base" ? `home ${e.seat}` : null)).filter(Boolean));
    for (const place of struck) {
      if (place === hex) continue;
      const to = place.startsWith("home") ? t.homeOf(Number(place.slice(5))).at.setY(0.9) : t.high(place);
      t.bolt(to, { from: aim, wide: 0.035, seconds: 0.5 });
    }
    await t.hits(results, { from: at, gap: 0.06, color: 0xbfe0ff });
  },

  /** The Valkyries ride over the field, and nobody is passed by. */
  async valkyrie(t, { seat }, { take }) {
    const results = take(...RESULTS);
    const side = seat === 0 ? -1 : 1;
    t.sound("valkyrie");
    const struck = [...new Set(results.filter((e) => e.type === "damage").map((e) => e.god))]
      .map((id) => t.gods.get(id))
      .filter(Boolean)
      .sort((a, b) => side * (b.node.position.x - a.node.position.x) * -1);
    await Promise.all(
      struck.map(async (god, i) => {
        await t.wait(i * 0.13);
        const aim = chest(god, 0.9);
        const start = vec(side * 11, 6.5, aim.z - 2.5);
        const away = vec(-side * 10, 7.5, aim.z - 4);
        const rider = [t.propOf("wing"), t.propOf("wing"), t.propOf("spear")];
        const ends = rider.map((part) => t.show(part));
        const here = start.clone();
        const next = vec();
        const way = (n, out) => (n < 0.5 ? out.lerpVectors(start, aim, easeOut(n * 2)).setY(start.y + (aim.y - start.y) * (n * 2) ** 1.7) : out.lerpVectors(aim, away, easeIn((n - 0.5) * 2)));
        const cut = t.ribbon(() => here, { color: 0xffd98a, wide: 0.2, long: 26, glow: 1.8 });
        const ride = (from, to) => (k) => {
          const n = from + (to - from) * k;
          way(n, here);
          way(Math.min(1, n + 0.02), next);
          const turn = Math.atan2(next.x - here.x, next.z - here.z);
          rider.slice(0, 2).forEach((wing, w) => {
            wing.position.copy(here);
            wing.rotation.set(0, turn + (w ? Math.PI : 0), Math.sin(n * 40) * 0.45 + 0.25, "YXZ");
            wing.scale.setScalar(1.25);
          });
          rider[2].position.copy(here);
          rider[2].lookAt(next);
          t.spark(here, vec(spread() * 0.5, 0.2, spread() * 0.5), { color: 0xffe6b0, life: 0.8, big: 0.1 });
        };
        await t.run(0.42, ride(0, 0.5));
        const mine = results.filter((e) => e.god === god.id);
        const own = god.seat === seat;
        t.sound("hit");
        t.flare(aim, 0xffd98a, own ? 1.5 : 2.6);
        t.slash(aim.clone().add(vec(side * 0.5, 0.1, 0)), vec(-side, 0, 0), vec(0, -1, 0.4), { color: 0xffffff, rim: 0xffc45a, big: 1.3 });
        t.burst(aim, { count: own ? 18 : 50, color: 0xffd98a, dir: vec(-side, 0.2, 0), force: 3.2 });
        t.shake(own ? 0.15 : 0.4);
        const hurt = t.hits(mine, { dir: vec(-side, 0, 0), color: 0xffd98a });
        await t.run(0.5, ride(0.5, 1));
        cut();
        for (const end of ends) end();
        await hurt;
      }),
    );
    await t.hits(results.filter((e) => !struck.some((g) => g.id === e.god)));
  },

  doubleAxe: gift("doubleAxe", 0xffb060, { big: 1.5, spins: 3 }),
  battleAxe: gift("axe", 0xffb060, { big: 1.4 }),
  kopis: gift("kopis", 0xffc070, { big: 1.4 }),
  armored: gift("roundShield", 0xcfe0f5, { big: 1.5 }),
  aresArmor: gift("shield", 0xffd98a, { big: 1.4, spins: 3 }),

  /** Brynhildr sleeps behind a wall of fire. */
  async ringOfFire(t, { at, hex }, { take }) {
    const bound = take("disable");
    t.sound("fire");
    // The fire runs around the hex, then stands up.
    const n = 40;
    await t.run(0.45, (k) => {
      for (let i = 0; i < 3; i++) {
        const a = k * Math.PI * 2 + (i * Math.PI * 2) / 3;
        const spot = vec(at.x + Math.cos(a) * 0.95, 0.1, at.z + Math.sin(a) * 0.95);
        for (let s = 0; s < 3; s++) t.spark(spot, vec(spread() * 0.2, 1 + Math.random() * 1.4, spread() * 0.2), { color: s ? 0xff6a1a : 0xffd27a, life: 0.7, big: 0.17 });
      }
    });
    t.sound("boom");
    t.shine(at.clone().setY(1), 0xff7a2a, 1.6);
    t.shake(0.4);
    const wall = { color: 0xffd27a, rim: 0xff3a08, seconds: 1.3, flow: 2.6, soft: 0.8, power: 1.3 };
    t.veil(at, { ...wall, wide: [0.9, 1], tall: [0.6, 2.4] });
    t.veil(at, { ...wall, wide: [1, 2.5], tall: [1.5, 0.9], seconds: 0.8 });
    t.crack(at, { color: 0xff5a10, big: 2.5, seconds: 2 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28;
      t.spark(vec(at.x + Math.cos(a), 0.2, at.z + Math.sin(a)), vec(Math.cos(a) * 1.6, 2 + Math.random() * 2.4, Math.sin(a) * 1.6), { color: 0xff8a2a, life: 1.2, big: 0.14, fall: 1.5 });
    }
    const results = take(...RESULTS);
    await Promise.all([t.hits(results, { from: at, gap: 0.08, color: 0xff7a2a }), ...bound.map((e) => t.wait(0.15).then(() => t.act(e)))]);
    const god = t.standing(hex);
    if (god) t.glow(god, 0xff6a1a, 0.8, 0.8);
  },

  /** Skadi brings the winter; the ice teeth are in acts.trap. */
  async snare(t, { at }) {
    t.sound("wind");
    for (let i = 0; i < 46; i++) {
      const spot = at.clone().add(vec(-2.6 + spread(), 2.4 + Math.random() * 1.6, spread() * 1.2));
      t.spark(spot, vec(4.6 + Math.random() * 2, -3.4 - Math.random() * 1.5, spread()), { color: 0xdff4ff, life: 0.9, big: 0.09, drag: 0.4 });
    }
    t.puff(at.clone().setY(0.6), vec(0, 0.2, 0), { color: 0xcfeaff, big: 2, life: 1, thick: 0.25 });
    await t.wait(0.35);
  },

  /** Chains out of the ground. */
  async disable(t, { at }) {
    t.sound("chain");
    t.pool(at, { color: 0x070312, rim: 0x9a7bff, seconds: 1.2 });
    const top = at.clone().setY(1.7);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      const from = vec(at.x + Math.cos(a) * 1.5, 0.05, at.z + Math.sin(a) * 1.5);
      t.missile(from, top.clone().setY(0.6 + (i % 3) * 0.45), { color: 0x9a7bff, big: 0.13, arc: 0.9, wide: 0.07, swerve: 0.8, fast: 0.8 });
    }
    await t.wait(0.22);
  },

  /** What Loki does with it is in acts.morph. */
  async morph(t, { at }) {
    t.sound("laugh");
    t.seal(at, "norse", 0x6dff8a, { big: 1.4, seconds: 1.6, turn: 4 });
    t.gather(at.clone().setY(0.9), { count: 50, color: 0x6dff8a, seconds: 0.4 });
    await t.wait(0.35);
  },

  /** An eye opens over the enemy's home and looks at what they hold. */
  async odinsEye(t, { seat }) {
    const { at } = t.homeOf(1 - seat);
    const spot = at.clone().setY(3);
    t.sound("ghost");
    const color = 0x7fd4ff;
    t.beam(at, color, 1.5, 1.1);
    const eye = t.plate(eyeOf(t), 3.4, 1.7);
    const end = t.show(eye, { shape: true, order: 7 });
    await t.run(1.25, (n) => {
      eye.position.copy(spot);
      eye.quaternion.copy(t.camera.quaternion);
      // It opens, looks to both sides, and shuts.
      const open = Math.min(1, n * 6, (1 - n) * 6);
      eye.rotateY(Math.sin(n * 9) * 0.35 * open);
      eye.scale.set(0.75 + 0.25 * open, Math.max(0.02, open), 1);
      eye.material.opacity = Math.min(1, open * 2);
      for (let i = 0; i < 2; i++) t.spark(spot, vec(spread() * 0.6, -2.2 - Math.random() * 2, spread() * 0.6), { color, life: 0.8, big: 0.08 });
    });
    end();
    t.flare(spot, color, 1.4, 0.25);
  },

  /** Red mist over every god of the side; it stays until the turn ends. */
  async berserk(t, { seat }) {
    t.sound("berserk");
    t.shake(0.5);
    t.rage(seat);
    const own = [...t.gods.values()].filter((g) => g.seat === seat && !g.fallen);
    const { at } = t.homeOf(seat);
    t.wave(at, 0xff2a1a, 6, 0.9);
    await Promise.all(
      own.map(async (god, i) => {
        await t.wait(i * 0.06);
        const spot = god.node.position.clone();
        t.veil(spot, { color: 0xff8a5a, rim: 0xc40808, wide: [0.5, 0.85], tall: [0.6, 2.7], seconds: 0.95, flow: 3, soft: 0.8, power: 1.2 });
        t.glow(god, 0xff2a10, 1.6, 0.9);
        t.burst(chest(god, 1), { count: 40, color: 0xff3a1a, force: 2.6, up: 2 });
        t.jolt(spot, 0.09, 1);
        t.tell(chest(god), "+2", "hurt");
        for (const side of [1, -1, 1, -1]) await t.pose(god, { squash: -0.09, twist: 0.18 * side }, 0.06);
        await t.rest(god, 0.25);
      }),
    );
  },

  /** A gate that waits for whoever is invoked next. */
  async apparate(t, { seat }) {
    const { at } = t.homeOf(seat);
    t.sound("shimmer");
    t.pool(at, { color: 0x1a0f2c, rim: 0xffd98a, big: 1.9, seconds: 1.3 });
    t.veil(at, { color: 0xfff0c8, rim: 0xb060ff, wide: [1.5, 0.7], tall: [0.6, 3.4], bands: 5, twist: 2.2, rough: 0.3, seconds: 1.1, flow: 1.6 });
    await t.run(0.7, () => {
      const a = Math.random() * 6.28;
      t.spark(vec(at.x + Math.cos(a) * 1.6, 0.1, at.z + Math.sin(a) * 1.6), vec(-Math.sin(a) * 1.6 - Math.cos(a), 1.6, Math.cos(a) * 1.6 - Math.sin(a)), { color: 0xffe2a8, life: 1, big: 0.1 });
    });
    // From there it could be anywhere: a glimmer over the whole field.
    for (const { x, z } of t.everywhere) t.rise(vec(x, 0, z), { count: 2, wide: 0.7, color: 0xffe2a8, up: 1 });
  },

  /** A tune, and the wind of it; the enemy's steps are in step.js. */
  async pipes(t, { seat }) {
    const { at } = t.homeOf(seat);
    t.sound("pipes");
    const side = seat === 0 ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const start = at.clone().setY(1.1);
      const head = start.clone();
      const cut = t.ribbon(() => head, { color: [0xa8ffc0, 0xfff0a8, 0x9fe8ff][i % 3], wide: 0.06, long: 30, glow: 1.4 });
      t.run(0.8, (n) => {
        head.set(start.x + side * n * 9, 1.1 + Math.sin(n * 10 + i) * 0.4 + i * 0.14, start.z + (i - 2) * n * 1.5);
        if (Math.random() < 0.5) t.spark(head, vec(0, 0.4, 0), { color: 0xd8ffe0, life: 0.8, big: 0.08 });
      }).then(cut);
      await t.wait(0.09);
    }
    await t.wait(0.2);
  },

  /** Feathers fall; whoever flies gets his wings in step.js. */
  async gifts(t, { seat }) {
    t.sound("shimmer");
    for (const god of t.gods.values())
      if (god.seat === seat && !god.fallen) {
        t.glow(god, 0xffe28a, 0.8, 0.5);
        for (let i = 0; i < 12; i++) t.spark(chest(god, 1.8).add(vec(spread() * 0.5, Math.random() * 0.6, spread() * 0.5)), vec(spread() * 0.5, -0.7, spread() * 0.5), { color: 0xfff4cf, life: 1.3, big: 0.11, drag: 0.6 });
      }
    await t.wait(0.25);
  },

  /** The hearth of the gods burns higher. */
  async blessing(t, { seat }) {
    const { at } = t.homeOf(seat);
    t.sound("fire");
    t.seal(at, "greek", 0xffb04a, { big: 2.1, seconds: 1.8 });
    t.veil(at.clone().setY(0.2), { color: 0xffe6a0, rim: 0xff7a1a, wide: [0.5, 0.95], tall: [1, 2.8], seconds: 1.3, flow: 1.6, soft: 0.9 });
    await t.wait(0.3);
  },

  /** A spell in green and violet winds itself around one god. */
  async ensorcel(t, { at }, { take }) {
    const bound = take("disable");
    const sick = take("poison");
    t.sound("ghost");
    t.pool(at, { color: 0x0b0316, rim: 0xb35cff, big: 1.2, seconds: 1.5 });
    t.veil(at, { color: 0xd9a2ff, rim: 0x5a12a8, wide: [1.2, 0.6], tall: [0.5, 2.4], bands: 3, twist: 1.8, rough: 0.3, seconds: 1.1 });
    t.veil(at, { color: 0xb8ff9a, rim: 0x1c7a12, wide: [0.6, 1], tall: [2, 0.8], bands: 3, twist: -1.8, rough: 0.3, seconds: 1.1 });
    await t.wait(0.35);
    for (const e of [...bound, ...sick]) await t.act(e);
  },

  /** The columns themselves rise in acts.build. */
  async columns(t, { at }) {
    t.seal(at, "greek", 0xffe9bf, { big: 1.2, seconds: 1.3 });
    t.shine(at, 0xffe9bf, 0.7);
    await t.wait(0.12);
  },

  /** The sickle goes through the enemy's hand. */
  async sickle(t, { seat }, { take }) {
    const { at } = t.homeOf(1 - seat);
    const cards = take("discard");
    const side = seat === 0 ? 1 : -1;
    const spot = at.clone().setY(1.9);
    const held = fan(t, spot, Math.max(2, cards.length));
    await t.run(0.25, (n) => held.place(n), outBack);
    const sickle = t.propOf("scythe");
    const end = t.show(sickle);
    t.sound("reap");
    t.slash(spot.clone().add(vec(-side * 0.6, 0, 0)), vec(side, 0, 0), vec(0, -1, 0.35), { color: 0xffffff, rim: 0xffa05a, big: 2, sweep: 4, inner: 0.6, seconds: 0.45 });
    await t.run(0.24, (n) => {
      const a = -1.7 + n * 3.4;
      sickle.position.copy(spot).add(vec(-side * 0.5, 0.2, 0));
      sickle.scale.setScalar(1.5 * Math.min(1, n * 5));
      sickle.lookAt(sickle.position.clone().add(vec(side * Math.cos(a), -Math.sin(a), 0.3)));
    }, easeIn);
    t.shake(0.35);
    t.flare(spot, 0xffa05a, 2.4);
    t.run(0.15, (n) => sickle.scale.setScalar(1.5 * (1 - n))).then(end);
    await held.burn();
  },

  /** One card over a home that burns up. */
  async burnCard(t, seat) {
    const held = fan(t, t.homeOf(seat).at.setY(1.9), 1);
    await t.run(0.25, (n) => held.place(n), outBack);
    t.sound("flame");
    await held.burn();
  },
};

let gaze = null;
/** The eye that Odin gave for wisdom, drawn once. */
function eyeOf(t) {
  if (gaze) return gaze;
  const sheet = Object.assign(document.createElement("canvas"), { width: 512, height: 256 });
  const pen = sheet.getContext("2d");
  const lid = () => {
    pen.beginPath();
    pen.moveTo(16, 128);
    pen.quadraticCurveTo(256, -70, 496, 128);
    pen.quadraticCurveTo(256, 326, 16, 128);
    pen.closePath();
  };
  pen.shadowColor = "#5fc8ff";
  pen.shadowBlur = 16;
  lid();
  pen.fillStyle = "rgba(8, 26, 52, .82)";
  pen.fill();
  pen.save();
  pen.clip();
  const iris = pen.createRadialGradient(256, 128, 10, 256, 128, 84);
  for (const [at, color] of [[0, "#06101f"], [0.3, "#06101f"], [0.36, "#e8fbff"], [0.6, "#4fc0ff"], [0.9, "#1560b0"], [1, "rgba(120,220,255,.9)"]]) iris.addColorStop(at, color);
  pen.fillStyle = iris;
  pen.beginPath();
  pen.arc(256, 128, 84, 0, 7);
  pen.fill();
  pen.strokeStyle = "rgba(225,250,255,.55)";
  pen.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(256 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
    pen.lineTo(256 + Math.cos(a) * (i % 2 ? 62 : 76), 128 + Math.sin(a) * (i % 2 ? 62 : 76));
    pen.stroke();
  }
  pen.restore();
  pen.strokeStyle = "#d8f6ff";
  pen.lineWidth = 7;
  lid();
  pen.stroke();
  return (gaze = t.sheet(sheet));
}
let back = null;
/** The back of a card, drawn once. */
function backOf(t) {
  if (back) return back;
  const sheet = Object.assign(document.createElement("canvas"), { width: 128, height: 180 });
  const pen = sheet.getContext("2d");
  pen.fillStyle = "#171226";
  pen.fillRect(0, 0, 128, 180);
  pen.strokeStyle = "#d9b067";
  pen.lineWidth = 5;
  pen.strokeRect(7, 7, 114, 166);
  pen.lineWidth = 2;
  pen.strokeRect(14, 14, 100, 152);
  pen.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    pen.moveTo(64 + Math.cos(a) * 12, 90 + Math.sin(a) * 12);
    pen.lineTo(64 + Math.cos(a) * (i % 2 ? 26 : 38), 90 + Math.sin(a) * (i % 2 ? 26 : 38));
  }
  pen.arc(64, 90, 10, 0, 7);
  pen.stroke();
  return (back = t.sheet(sheet));
}
/** Draws what the powers show, before the first game needs it. */
export const sights = (t) => [eyeOf(t), backOf(t)];
/** Cards held up over a home. */
function fan(t, spot, n) {
  const cards = Array.from({ length: n }, () => t.plate(backOf(t), 0.62, 0.87));
  const ends = cards.map((card) => t.show(card, { shape: true }));
  return {
    place(k) {
      cards.forEach((card, i) => {
        const off = i - (n - 1) / 2;
        card.position.copy(spot).add(vec(off * 0.5 * k, (k - 1) * 0.8, off * 0.03));
        card.quaternion.copy(t.camera.quaternion);
        card.rotateZ(-off * 0.2);
        card.scale.setScalar(Math.max(0.01, k));
      });
    },
    async burn() {
      const start = cards.map((card) => card.position.clone());
      await t.run(0.6, (k) => {
        cards.forEach((card, i) => {
          const off = i - (n - 1) / 2 || 0.4;
          card.position.copy(start[i]).add(vec(off * k * 0.9, k * 0.5 - k * k * 1.1, 0));
          card.rotateZ(off * 0.05);
          card.rotateY(0.09);
          card.material.opacity = 1 - k;
          card.material.color.setRGB(1 + k * 2, 1 - k * 0.3, 1 - k * 0.8);
          for (let s = 0; s < 2; s++) t.spark(card.position.clone().add(vec(spread() * 0.3, spread() * 0.4, 0)), vec(0, 0.9, 0), { color: 0xff8a2a, life: 0.6, big: 0.1 });
        });
      });
      for (const end of ends) end();
    },
  };
}
