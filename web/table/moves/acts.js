// One entry for every kind of line in the game's record. `t` is the table (see
// stage.js), `event` the line. `take` picks lines out of those that come of it;
// whatever is not taken is acted out afterwards, one by one.
import { easeIn, easeOut, outBack, smooth, spread, vec } from "../effects.js";
import { arrivals, common } from "./arrivals.js";
import { crush, free, step } from "./step.js";
import { attack } from "./strike.js";

const chest = (god, up = 0.85) => god.node.position.clone().setY(god.node.position.y + god.lift + up);
const kindOf = (seat) => (seat === 0 ? "norse" : "greek");
const NONE = () => [];

export const acts = {
  attack,
  step,

  async turn(t, { seat }) {
    t.casting = null;
    t.rage(null);
    t.sound("turn", { key: kindOf(seat) });
    const { at } = t.homeOf(seat);
    const color = t.colorOf(seat);
    t.wave(at, color, 3, 1);
    t.seal(at, kindOf(seat), color, { big: 1.7, seconds: 1.2 });
    t.rise(at, { count: 30, wide: 0.9, color, up: 2, life: 1.2 });
    for (const god of t.gods.values())
      if (god.seat === seat && !god.fallen) t.glow(god, color, 0.5, 0.7);
  },

  async invoke(t, { god: id, seat, hex }, { take = NONE } = {}) {
    const at = t.placeOf(hex);
    const color = t.colorOf(seat);
    const crushed = take("smite", "perish").filter((e) => e.type === "smite");
    const gains = take("gain");
    const god = t.gods.get(id) ?? t.addGod(id, seat, hex);
    const { style } = god;
    god.node.visible = false;
    god.look.gone.value = 1;
    t.lean(at.clone().setY(1), { near: 0.17 });
    await Promise.race([god.figure.userData.ready, t.run(1.5)]);
    const breaks = [];
    await (arrivals[id] ?? common)(t, god, at, {
      call: () => t.sound("invoke"),
      /** It stands. A heavy one makes the stones jump. */
      touch({ color: light = color, heavy = true, big = 1 } = {}) {
        t.sound("land", heavy ? { key: "stomp", by: id } : { by: id });
        t.pose(god, { squash: heavy ? 0.17 : 0.07, y: 0 }, 0.06).then(() => t.rest(god, 0.35, outBack));
        t.flare(at.clone().setY(0.5), light, heavy ? 1.8 * big : 1.2, 0.3);
        t.wave(at, light, 2.2 * big);
        t.dust(at, { count: heavy ? 16 : 6, force: heavy ? 2.2 : 1.2, color: seat ? 0xa8987f : 0x7f8fa8 });
        t.burst(at.clone().setY(0.2), { count: heavy ? 44 : 26, color: style.color, force: heavy ? 2.6 : 1.6, up: 2.2 });
        t.jolt(at, heavy ? 0.16 * big : 0.05, heavy ? 2 : 1);
        if (heavy) t.shake(0.3 * big);
        breaks.push(...crushed.map((e) => crush(t, e)));
      },
    });
    await Promise.all(breaks);
    t.lean(null);
    // Its rings rise out of the ground under its feet.
    const { health } = t.cards[id];
    for (let i = 0; i < health; i++) {
      god.health += 1;
      if (i % 3 === 0) t.sound("ring");
      await t.run(0.03);
    }
    for (const gain of gains) await acts.gain(t, gain);
    t.burst(chest(god), { count: 26, color: style.color, force: 1.2, up: 1, fall: 0, life: 1 });
    await t.run(0.12);
  },

  async swap(t, { god: a, with: b }) {
    const [one, two] = [t.gods.get(a), t.gods.get(b)];
    const [p, q] = [one.node.position.clone(), two.node.position.clone()];
    t.sound("charge");
    for (const god of [one, two]) {
      t.seal(god.node.position.clone(), "greek", 0xcfe8ff, { seconds: 1.1 });
      t.glow(god, 0xbfe0ff, 3, 0.3);
      god.rings = false;
    }
    await Promise.all([t.dissolve(one, 1, 0.24, 0xbfe0ff), t.dissolve(two, 1, 0.24, 0xbfe0ff)]);
    t.sound("bolt");
    const up = vec(0, 1, 0);
    for (let i = 0; i < 3; i++) t.bolt(q.clone().add(up), { from: p.clone().add(up), wide: 0.05 - i * 0.015, seconds: 0.4 });
    one.node.position.copy(q);
    two.node.position.copy(p);
    [one.hex, two.hex] = [two.hex, one.hex];
    for (const [god, at] of [[one, q], [two, p]]) {
      god.rings = true;
      t.bolt(at, { wide: 0.035, seconds: 0.35 });
      t.flare(at.clone().add(up), 0xcfe8ff, 2.2);
      t.jolt(at, 0.09, 1);
    }
    await Promise.all([t.dissolve(one, 0, 0.3), t.dissolve(two, 0, 0.3)]);
  },

  async damage(t, { god: id, n, by }, { dir = null, color = null, avenging = false } = {}) {
    const god = t.gods.get(id);
    if (!god) return;
    const at = chest(god, 0.9);
    if (avenging && t.gods.get(by)) {
      // Vidar pays it back at once.
      const from = chest(t.gods.get(by));
      const way = at.clone().sub(from).setY(0).normalize();
      t.sound("claw");
      t.glow(t.gods.get(by), 0xff4a2a, 2, 0.4);
      await t.missile(from, at, { color: 0xff5a3a, big: 0.18, arc: 0.3, wide: 0.13, fast: 1.3 });
      t.slash(at.clone().addScaledVector(way, -0.5), way, vec(0, -1, 0), { color: 0xffffff, rim: 0xff3a1a, big: 1 });
      dir = way;
      color = 0xff5a3a;
    }
    t.tell(at, n ? `−${n}` : "Blocked", n ? "hurt" : "block");
    const push = dir ?? vec(spread() * 0.4, 0, spread() * 0.4);
    if (!n) {
      t.sound("block", { by: id });
      const gold = id === "baldr";
      t.ward(chest(god, 0.75), gold ? 0xffe2a0 : 0xbcd4ff, { dir: push });
      t.burst(at.clone().addScaledVector(push, -0.6), { count: 22, color: gold ? 0xffe2a0 : 0xdfe9ff, dir: push.clone().negate(), force: 2.6, big: 0.055 });
      await t.pose(god, { bx: push.x * 0.12, bz: push.z * 0.12 }, 0.07);
      await t.rest(god, 0.2);
      return;
    }
    t.sound("hurt", { by: id, n });
    const hard = Math.min(1, 0.4 + n * 0.14);
    t.throwRings(god, "health", n, dir);
    god.limbs?.to(t.run, "hurt", 0.09, { how: easeOut }).then(() => god.limbs.to(t.run, "rest", 0.5));
    god.health = Math.max(0, god.health - n);
    t.glow(god, color ?? 0xff5030, 0.35, 0.3);
    t.burst(chest(god, 0.5), { count: 8 + n * 6, color: 0xff2a2a, dir, force: 2.2, up: 1.8, big: 0.08 });
    t.pose(god, { bx: push.x * 0.6 * hard, bz: push.z * 0.6 * hard, x: push.x * 0.13 * hard, z: push.z * 0.13 * hard, twist: spread() * 0.5 * hard }, 0.07, easeOut).then(() => t.rest(god, 0.4, outBack));
    await t.run(0.26);
  },

  async poisoned(t, { god: id, n }, { take = NONE } = {}) {
    const god = t.gods.get(id);
    if (!god) return;
    const falls = take("fall");
    t.sound("poison");
    t.tell(chest(god), `−${n}`, "poison");
    t.veil(god.node.position, { color: 0x9dff70, rim: 0x1c6a12, wide: [0.62, 0.74], tall: [0.7, 1.9], top: 0.7, bands: 2, twist: 1.2, rough: 0.8, seconds: 0.7 });
    t.rise(god.node.position, { count: 26, wide: 0.6, color: 0x6bff4a, up: 1.6 });
    t.glow(god, 0x48e02a, 1.1, 0.6);
    t.throwRings(god, "health", n);
    god.health = Math.max(0, god.health - n);
    for (const side of [1, -1, 0.5]) await t.pose(god, { bx: 0.2 * side, twist: 0.25 * side }, 0.09);
    await t.rest(god, 0.15);
    for (const e of falls) await acts.fall(t, e);
  },

  async heal(t, { god: id, n }) {
    const god = t.gods.get(id);
    if (!god) return;
    if (!n) return;
    if (god.fallen) {
      // Up again: the stone turns back into flesh.
      god.fallen = false;
      t.sound("rise");
      t.beam(god.node.position, 0xffe28a, 0.8);
      t.glow(god, 0xffd98a, 1.6, 0.7);
      const { stone } = god.look;
      const from = god.tilt;
      await t.run(0.45, (k) => {
        god.tilt = from * (1 - k);
        stone.value = 1 - k;
        god.pose.y = Math.sin(k * Math.PI) * 0.3;
      }, smooth);
    }
    t.sound("heal");
    t.tell(chest(god), `+${n}`, "heal");
    t.rise(god.node.position, { count: 40, wide: 0.6, color: 0xffe28a, up: 1.9 });
    for (let i = 0; i < n; i++) {
      await t.addRing(god, "health");
      t.sound("ring");
      t.pose(god, { squash: 0.05 }, 0.04).then(() => t.pose(god, { squash: 0 }, 0.12));
    }
    await t.run(0.12);
  },

  async fall(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("fall", { by: id });
    for (const kind of ["armor", "attack"]) if (god[kind]) t.change(god.hex, kind, god[kind]);
    if (god.poison) t.throwRings(god, "poison", god.poison);
    Object.assign(god, { health: 0, poison: 0, armor: 0, attack: 0, disabled: null });
    const side = god.seat ? 1 : -1;
    const { stone } = god.look;
    // It sways, tips over, bounces once, and all colour leaves it.
    await t.pose(god, { bx: side * -0.14, twist: 0.3 }, 0.14);
    t.run(0.7, (k) => (stone.value = k));
    await t.run(0.36, (k) => {
      god.tilt = k;
      god.pose.bx = side * -0.14 * (1 - k);
    }, (k) => k ** 2.6);
    god.fallen = true;
    const at = god.node.position.clone().add(vec(side * 0.3, 0.1, 0));
    t.sound("down", { by: id });
    t.shake(0.45);
    t.hold(0.04);
    t.jolt(god.node.position, 0.15, 2);
    t.dust(at, { count: 22, force: 2, from: 0.5, color: 0x8f8ba0 });
    t.rubble(at, { count: 10, force: 2, up: 2.4, from: 0.6, color: 0x8a8ea0, big: 0.07 });
    t.rise(at, { count: 18, wide: 0.7, color: 0xcfd8ff, up: 1.3, life: 1.3, big: 0.05 });
    await t.run(0.26, (k) => (god.tilt = 1 - Math.sin(k * Math.PI) * 0.1 * (1 - k)));
    god.tilt = 1;
    t.rest(god, 0.1);
  },

  async perish(t, { god: id }) {
    const god = t.gods.get(id);
    if (god) await free(t, god);
  },
  async smite(t, event) {
    await crush(t, event);
  },

  async base(t, { seat, n }, { color = null, dir = null } = {}) {
    if (!n) return;
    const { node, at, high } = t.homeOf(seat);
    t.lose(seat, n);
    t.tell(at.clone().setY(high * 0.7), `−${n}`, "hurt");
    t.sound("base", { at, n });
    t.shake(0.42 + n * 0.07);
    const middle = at.clone().setY(high * 0.4);
    const push = dir ?? vec(seat ? 1 : -1, 0, 0);
    if (color) t.flare(middle, color, 2.4);
    t.burst(middle, { count: 34 + n * 9, color: 0xffa04a, dir: push, wide: 1.4, force: 3.2, big: 0.085 });
    t.rubble(middle, { count: 8 + n * 3, color: seat ? 0xcdbd9f : 0x7a6250, force: 2.6, up: 3.4, from: 0.4, big: 0.1 });
    for (let i = 0; i < 6 + n; i++) t.puff(middle.clone().add(vec(spread() * 0.6, spread() * 0.4, spread() * 0.5)), vec(spread(), 0.8, spread()), { color: 0x4a444f, life: 1.4, big: 0.7, thick: 0.45 });
    t.jolt(at, 0.12, 1.5);
    await t.run(0.42, (k) => {
      const shudder = Math.sin(k * 34) * (1 - k) ** 2;
      node.position.x = at.x + shudder * 0.07;
      node.rotation.z = -push.x * 0.09 * Math.sin(k * Math.PI) * (1 - k) + shudder * 0.02;
    });
  },

  async mend(t, { seat, n }) {
    const { node, at, high } = t.homeOf(seat);
    t.sound("heal");
    t.beam(at, 0xffe28a, 1.4, 1.5);
    t.veil(at, { color: 0xffeeb0, rim: 0xff9a2a, wide: [1, 0.85], tall: [0.5, high + 0.6], bands: 5, twist: 1.1, rough: 0.35, seconds: 1 });
    t.rise(at, { count: 60, wide: 0.9, color: 0xffe28a, up: 2.2, life: 1.3 });
    t.wait(0.2).then(() => t.tell(at.clone().setY(high * 0.7), `+${n}`, "heal"));
    for (let i = 0; i < n; i++) {
      t.lose(seat, -1);
      await t.run(0.08);
    }
    await t.run(0.25, (k) => node.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.06));
  },

  async break(t, { what, hex, n }, { dir = null } = {}) {
    const lying = t.ground.get(hex);
    const at = t.placeOf(hex);
    if (what === "arch") {
      t.sound("crash");
      const top = at.clone().setY(0.2 + t.extra.tall * Math.max(0, (lying?.arch ?? 1) - n / 2));
      t.rubble(top, { count: 12 + n * 9, color: 0xd9cfbc, dir, force: 2.5, up: 2.6, from: 0.3, big: 0.13 });
      t.dust(at, { count: 12 + n * 4, color: 0xc9c0b0, force: 1.7, life: 1.2, big: 0.7 });
      t.shake(0.3 + n * 0.06);
      t.jolt(at, 0.08, 1);
    } else {
      t.sound("trap");
      t.rubble(at.clone().setY(0.3), { count: 8 + n * 4, color: 0x6a7086, dir, force: 2.6, up: 2.6, from: 0.6, big: 0.06 });
      t.burst(at.clone().setY(0.3), { count: 30, color: 0x9a7bff, force: 2.4 });
    }
    t.change(hex, what, -n);
    await t.run(0.24);
  },

  async trap(t, { hex, n }) {
    // The jaws come up open and snap shut.
    const at = t.placeOf(hex);
    const cold = t.casting === "snare";
    if (cold) t.extra.freeze(hex);
    const color = cold ? 0x9fe2ff : 0xb9a8ff;
    t.sound(cold ? "ice" : "trap");
    t.pool(at, { color: cold ? 0x07243a : 0x080512, rim: color, seconds: 1 });
    t.wave(at, color, 1.5);
    t.extra.biting(hex, -0.6);
    t.change(hex, "trap", n);
    if (cold) {
      t.burst(at.clone().setY(0.4), { count: 60, color, force: 2, up: 2, big: 0.075 });
      for (let i = 0; i < 12; i++) t.puff(at.clone().add(vec(spread() * 0.8, 0.2, spread() * 0.8)), vec(spread() * 0.4, 0.5, spread() * 0.4), { color: 0xbfe6ff, life: 1.3, big: 0.7, thick: 0.28 });
    } else t.rubble(at, { count: 8, force: 1.5, up: 2, big: 0.06, from: 0.7 });
    await t.run(0.2);
    t.sound("snap");
    await t.run(0.13, (k) => t.extra.biting(hex, -0.6 + 1.6 * k), easeIn);
    t.shake(0.2);
    t.flare(at.clone().setY(0.4), color, 1.6);
    const held = t.standing(hex);
    if (held) {
      t.glow(held, color, 1.2, 0.4);
      t.pose(held, { twist: 0.5, squash: 0.06 }, 0.06).then(() => t.rest(held, 0.3));
    }
    const end = held ? 0.62 : 0.12;
    await t.run(0.28, (k) => t.extra.biting(hex, 1 + (end - 1) * k), smooth);
    t.extra.biting(hex, null);
  },

  async build(t, { hex, n }) {
    const at = t.placeOf(hex);
    t.sound("quake", { key: "columns" });
    t.crack(at, { color: 0xffd98a, big: 1.2 });
    t.extra.rising(hex, 0);
    t.change(hex, "arch", n);
    const dust = setDust(t, at);
    await t.run(0.55, (k) => {
      t.extra.rising(hex, Math.min(0.999, k));
      dust();
    }, easeOut);
    t.extra.rising(hex, 1);
    t.sound("stomp");
    t.shake(0.25);
    t.jolt(at, 0.07, 1);
    t.wave(at, 0xffe9bf, 1.6);
    t.rise(at, { count: 24, wide: 0.5, tall: 1.4, color: 0xffe9bf });
    await t.run(0.1);
  },

  async disable(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    const color = 0x9a7bff;
    t.sound("chain");
    t.veil(god.node.position, { color, rim: 0x1d0a4a, wide: [1.15, 0.55], tall: 2.1, bands: 3, twist: 2, rough: 0.15, soft: 0.5, seconds: 0.6, flow: 1.8 });
    await t.run(0.28);
    t.sound("snap");
    god.disabled = 0;
    t.glow(god, color, 1.4, 0.5);
    t.ward(chest(god, 0.75), color, { seconds: 0.7, dir: vec(0, -1, 0) });
    t.burst(chest(god), { count: 30, color, force: 1.2, up: 0.3, fall: 0 });
    t.tell(chest(god), "Disabled", "block");
    await t.pose(god, { squash: 0.09, bx: 0.1 }, 0.09);
    await t.rest(god, 0.2);
  },
  async free(t, { god: id }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("snap");
    t.throwRings(god, "black", 1);
    god.disabled = null;
    t.burst(chest(god), { count: 30, color: 0xb9a4ff, force: 2.4 });
    await t.run(0.2);
  },

  async poison(t, { god: id, n }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("poison");
    t.veil(god.node.position, { color: 0x9dff70, rim: 0x1c6a12, wide: [0.9, 0.6], tall: [1.7, 0.6], bands: 2, twist: 1.2, seconds: 0.6 });
    t.glow(god, 0x48e02a, 1, 0.5);
    for (let i = 0; i < n; i++) await t.addRing(god, "poison");
    await t.run(0.08);
  },

  /** Armor or an attack bonus from a power. */
  async gain(t, { god: id, what, n }) {
    const god = t.gods.get(id);
    if (!god) return;
    const color = what === "armor" ? 0xd5e2f5 : 0xffa04a;
    t.glow(god, color, 1.1, 0.45);
    t.burst(chest(god, 0.4), { count: 22, color, force: 1.3 });
    for (let i = 0; i < n; i++) {
      await t.addRing(god, what);
      t.sound("ring");
    }
    await t.run(0.08);
  },

  async acquire(t, { god: id, hex, armor, attack: bonus }) {
    const god = t.gods.get(id);
    if (!god) return;
    t.sound("take");
    const way = t.placeOf(hex).sub(god.node.position).setY(0).normalize();
    t.face(god, way);
    t.pose(god, { bx: way.x * 0.45, bz: way.z * 0.45, squash: 0.07 }, 0.15).then(() => t.rest(god, 0.35));
    await t.run(0.12);
    const from = t.placeOf(hex).setY(0.2);
    for (const [kind, n, color] of [["armor", armor, 0xd5e2f5], ["attack", bonus, 0xffa04a]])
      for (let i = 0; i < n; i++) {
        t.change(hex, kind, -1);
        t.missile(from, chest(god, 0.3), { color, arc: 1, big: 0.14 });
        await t.run(0.16);
        await t.addRing(god, kind);
        t.sound("ring");
      }
    t.glow(god, 0xffd9a0, 0.9, 0.4);
    await t.run(0.08);
  },

  async destroy(t, { hex }) {
    const god = t.standing(hex);
    t.sound("crash");
    const at = t.high(hex);
    t.flare(at, 0xffb02e, 2);
    t.burst(at, { count: 44, color: 0xff8a1f, force: 2.8 });
    if (god?.attack) {
      t.throwRings(god, "attack", 1);
      god.attack -= 1;
      t.glow(god, 0xffa03a, 1.2, 0.3);
    } else t.change(hex, "attack", -1);
    await t.run(0.25);
  },

  async steal(t, { god: id, by, what }) {
    await hand(t, t.gods.get(id), t.gods.get(by), what);
  },
  async give(t, { god: id, by, what }) {
    await hand(t, t.gods.get(by), t.gods.get(id), what);
  },

  async consume(t, { god: id, by }, { take = NONE } = {}) {
    take("perish");
    await t.abilities.devour(t, t.gods.get(id), t.gods.get(by));
  },

  async morph(t, { for: old, hex, god: id }) {
    const at = t.placeOf(hex);
    const before = t.gods.get(old);
    if (!before) return;
    const green = 0x6dff8a;
    const fire = { color: green, rim: 0x0f7a2c, wide: [0.55, 0.75], tall: [1, 2.8], seconds: 1.1, flow: 2.2, soft: 0.8 };
    t.sound("flame");
    t.pool(at, { color: 0x021006, rim: green, seconds: 1.4 });
    t.veil(at, fire);
    t.pose(before, { twist: 2.6, squash: -0.08 }, 0.5, easeIn);
    t.pose(before, { yaw: 5 }, 0.5, easeIn);
    await t.dissolve(before, 1, 0.5, green);
    // His bonuses go over to Loki, his wounds and poison go with him.
    const { seat, armor, attack: bonus, disabled } = before;
    const other = t.gods.get(id);
    if (other) t.removeGod(other);
    t.removeGod(before);
    const loki = t.addGod(id, seat, hex);
    Object.assign(loki, { settled: true, health: t.cards[id].health, armor, attack: bonus, disabled });
    loki.look.gone.value = 1;
    loki.pose.twist = -2.6;
    loki.pose.yaw = -5;
    await Promise.race([loki.figure.userData.ready, t.run(1.5)]);
    t.sound("laugh");
    t.flare(chest(loki), green, 2.6, 0.4);
    t.burst(chest(loki), { count: 60, color: green, force: 2.4, up: 2 });
    t.pose(loki, { twist: 0, yaw: 0 }, 0.5, easeOut);
    await t.dissolve(loki, 0, 0.45, green);
  },

  async ability(t, event, how) {
    const god = t.gods.get(event.god);
    t.casting = event.god;
    if (!god) return;
    t.sound("ability", { key: event.on });
    const own = t.abilities[event.god];
    if (own) await own(t, god, event, how);
    else {
      t.sound("magic");
      t.seal(god.node.position.clone(), kindOf(god.seat), god.style.color);
      t.burst(chest(god), { count: 40, color: god.style.color, force: 1.4, up: 1, fall: 0 });
      await t.run(0.35);
    }
  },

  async power(t, { card, seat, on = "" }, how) {
    t.casting = card;
    t.sound("power", { by: card });
    t.card(card, seat);
    const { at } = t.homeOf(seat);
    const color = t.colorOf(seat);
    t.seal(at, kindOf(seat), color, { big: 2, seconds: 1.5, turn: 2 });
    t.gather(at.clone().setY(1), { count: 50, color, reach: 2.4, seconds: 0.8 });
    await t.run(1.05);
    t.sound("cast");
    const [hex] = on.match(/\d,\d/) ?? [];
    await t.powers[card]?.(t, { card, seat, on, hex, at: hex && t.placeOf(hex) }, how);
  },

  async discard(t, { seat }) {
    // Only a card that somebody else threw away is worth a look.
    if (t.casting === "odinsEye" || t.casting === "sickle") await t.powers.burnCard(t, seat);
  },

  async return(t, { seat }) {
    const { at } = t.homeOf(seat);
    t.sound("perish");
    await t.beam(at, 0xffe9a8, 0.7);
  },

  async over(t, { winner, by }) {
    const lost = winner === null ? [0, 1] : [1 - winner];
    if (by === "base" || winner === null)
      await Promise.all(lost.filter((seat) => t.left(seat) <= 0).map((seat) => ruin(t, seat)));
    t.sound("over");
    t.flash(1);
    if (winner === null) return;
    const { at } = t.homeOf(winner);
    const color = t.colorOf(winner);
    // The eye stays with the winner, and goes slowly round.
    t.lean(at.clone().setY(1.2), { near: 0.3, pull: 1.6, orbit: winner ? 0.045 : -0.045 });
    t.beam(at, color, 2.2, 2);
    t.seal(at, kindOf(winner), color, { big: 3, seconds: 2.4, turn: 2 });
    for (const god of t.gods.values()) {
      if (god.seat !== winner || god.fallen) continue;
      t.beam(god.node.position, color, 1.8);
      t.glow(god, color, 1, 1.4);
      t.pose(god, { y: 0.5 }, 0.3, easeOut).then(() => t.pose(god, { y: 0 }, 0.25, easeIn));
    }
    for (let i = 0; i < 9; i++) {
      const spot = at.clone().add(vec(spread() * 3.4, 2.4 + Math.random() * 1.6, spread() * 2.6));
      t.burst(spot, { count: 60, color: [color, 0xfff0c0, 0xffffff][i % 3], force: 3.2, up: 0, fall: 1.6, life: 1.4, big: 0.09 });
      t.sound("firework");
      await t.run(0.16);
    }
    await t.run(0.5);
  },
};

/** Dust that comes out of the ground all around while something rises. */
const setDust = (t, at) => () => {
  t.dust(at, { count: 1, force: 0.9, from: 0.45, color: 0xb9ae9c, big: 0.5 });
  if (Math.random() < 0.4) t.rubble(at, { count: 1, force: 1, up: 1.8, from: 0.6, color: 0xb9ae9c, big: 0.06 });
};

/** A bonus goes from one god to another. */
async function hand(t, from, to, what) {
  if (!from || !to) return;
  t.sound("take");
  const color = what === "armor" ? 0xd5e2f5 : 0xffa04a;
  from[what] -= 1;
  t.glow(from, 0xff5a3a, 0.8, 0.3);
  await t.missile(chest(from, 0.2), chest(to, 0.4), { color, big: 0.2, arc: 1.2, wide: 0.12 });
  await t.addRing(to, what);
  t.sound("ring");
  t.glow(to, color, 1.1, 0.4);
  await t.run(0.08);
}

/** A home breaks down and sinks into the stones. */
async function ruin(t, seat) {
  const { node, at, high } = t.homeOf(seat);
  t.sound("quake");
  t.lean(at.clone().setY(1), { near: 0.36, pull: 2.4 });
  t.crack(at, { color: 0xff6a2a, big: 3, seconds: 2.6 });
  t.jolt(at, 0.3, 4);
  let next = 0;
  await t.run(1.5, (k) => {
    node.userData.down = node.userData.sunk * k * k;
    node.position.set(at.x + Math.sin(k * 90) * 0.04 * (1 - k), node.userData.down, at.z);
    node.rotation.set(0.12 * k * k, 0, 0.16 * k * k + Math.sin(k * 70) * 0.02 * (1 - k));
    if (k < next) return;
    next = k + 0.07;
    t.sound("crash");
    t.shake(0.6);
    const spot = at.clone().add(vec(spread() * 0.9, 0.4 + Math.random() * high * 0.6 * (1 - k * 0.6), spread() * 0.8));
    t.flare(spot, 0xffa04a, 1.8);
    t.burst(spot, { count: 40, color: 0xff9a3a, force: 3.4, up: 3 });
    t.rubble(spot, { count: 10, color: seat ? 0xcdbd9f : 0x7a6250, force: 3, up: 3.6, big: 0.14 });
    t.dust(at, { count: 6, force: 2.4, big: 1, life: 1.8, color: 0x57505c });
  });
}
