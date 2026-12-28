// What the gods' own powers look like. The record's lines that come of a power
// are taken with `take` where they belong to the picture; the rest follow.
import { easeIn, easeOut, smooth, spread, vec } from "../effects.js";
import { shade } from "./arrivals.js";
import { hasBody, limb } from "./bodies.js";

const chest = (god, up = 0.85) => god.node.position.clone().setY(god.node.position.y + god.lift + up);
const ground = (god) => god.node.position.clone().setY(god.node.position.y);
const hexIn = (on) => on.match(/\d,\d/)?.[0] ?? null;
const lying = (t, hex) => [...t.gods.values()].find((g) => g.hex === hex);

export const abilities = {
  /** Two snakes of light wind up around the one he heals. */
  async asclepius(t, god, { on }, { take }) {
    const heals = take("heal");
    const whom = lying(t, hexIn(on)) ?? god;
    t.sound("magic");
    t.glow(god, god.style.color, 0.9, 0.5);
    if (whom !== god) await t.missile(chest(god, 1.1), chest(whom), { color: god.style.color, big: 0.16, arc: 0.8 });
    const at = ground(whom);
    t.seal(at, "greek", god.style.color, { seconds: 1.3 });
    const snakes = [0, Math.PI].map((start, i) => {
      const head = at.clone();
      t.run(0.75, (n) => {
        const a = start + n * 11;
        head.set(at.x + Math.cos(a) * (0.62 - n * 0.2), at.y + n * (whom.lift + 1.8), at.z + Math.sin(a) * (0.62 - n * 0.2));
        t.spark(head, vec(0, 0.2, 0), { color: 0x9dffe9, life: 0.6, big: 0.08 });
      });
      return t.ribbon(() => head, { color: i ? 0x5df0d8 : 0xaaffd0, wide: 0.075, long: 34, glow: 2 });
    });
    await t.wait(0.4);
    for (const e of heals) await t.act(e);
    for (const end of snakes) end();
  },

  /** A golden apple falls into the hands of whoever needs it. */
  async idunn(t, god, { on }, { take }) {
    const heals = take("heal");
    const whom = lying(t, hexIn(on)) ?? god;
    const apple = t.propOf("apple");
    const end = t.show(apple);
    const from = chest(god, 0.8);
    const over = chest(whom, whom.fallen ? 1.3 : 1.45);
    t.sound("shimmer");
    const cut = t.ribbon(() => apple.position, { color: 0xffd34d, wide: 0.08 });
    await t.run(0.42, (n) => {
      apple.position.lerpVectors(from, over, n).y += Math.sin(n * Math.PI) * 0.6;
      apple.rotation.y = n * 7;
      apple.scale.setScalar(0.6 + n * 1.3);
      t.spark(apple.position, vec(spread() * 0.4, 0.2, spread() * 0.4), { color: 0xffe28a, life: 0.6 });
    }, smooth);
    cut();
    await t.run(0.16, (n) => apple.scale.setScalar(1.9 + Math.sin(n * Math.PI) * 0.5));
    end();
    t.flare(over, 0xffd34d, 2.2, 0.35);
    t.burst(over, { count: 70, color: 0xffd34d, force: 1.8, up: 1, fall: 2.4, life: 1.2 });
    t.seal(ground(whom), "norse", 0xffd34d, { seconds: 1 });
    for (const e of heals) await t.act(e);
  },

  /** Kronos eats: what is left of the fallen is pulled into him. */
  async kronos(t, god, event, { take }) {
    t.sound("reap");
    t.pool(ground(god), { color: 0x120302, rim: 0xc4501a, big: 1.2, seconds: 1.2 });
    await t.pose(god, { squash: 0.1, bx: 0 }, 0.12);
    const [meal] = take("consume");
    if (meal) {
      take("perish");
      await t.act(meal);
    }
  },
  async devour(t, meal, god) {
    if (!meal) return;
    if (!god) return t.removeGod(meal);
    const from = meal.node.position.clone();
    const to = chest(god, 0.7);
    const way = from.clone().sub(god.node.position).setY(0).normalize();
    t.face(god, way);
    t.pose(god, { bx: way.x * 0.55, bz: way.z * 0.55 }, 0.2);
    t.sound("growl");
    t.dissolve(meal, 0.55, 0.5, 0xff6a2a);
    meal.settled = false;
    await t.run(0.52, (n) => {
      meal.node.position.lerpVectors(from, to, n).y += Math.sin(n * Math.PI) * 0.6;
      meal.node.scale.setScalar(1 - n * 0.92);
      meal.pose.yaw = n * 7;
      t.spark(meal.node.position, vec(spread(), spread(), spread()), { color: 0xff7a3a, life: 0.5, big: 0.1 });
    }, easeIn);
    t.removeGod(meal);
    t.sound("gulp");
    t.shake(0.3);
    t.flare(to, 0xff6a2a, 2);
    t.glow(god, 0xff5a1a, 1.6, 0.7);
    t.burst(to, { count: 50, color: 0xff6a2a, force: 2.4 });
    await t.pose(god, { squash: -0.14, bx: 0, bz: 0 }, 0.12);
    await t.rest(god, 0.25);
  },

  /** Hades reaches out; the pull itself is in step.js. */
  async hades(t, god) {
    t.sound("shadow");
    t.pool(ground(god), { rim: god.style.color, big: 1.1, seconds: 1.1 });
    t.veil(ground(god), { color: god.style.color, rim: 0x14042c, wide: [0.55, 0.7], tall: [0.8, 2], seconds: 0.8, bands: 4, twist: 1 });
    await t.pose(god, { y: 0.2, squash: -0.07 }, 0.22);
    t.rest(god, 0.4);
  },

  /** A burning arrow that wants only the weapon. */
  async apollo(t, god, { on }, { take }) {
    const gone = take("destroy");
    const hex = hexIn(on);
    const aim = t.high(hex);
    const dir = aim.clone().sub(god.node.position).setY(0).normalize();
    t.face(god, dir);
    t.pose(god, { bx: -dir.x * 0.25, bz: -dir.z * 0.25, twist: 0.6 }, 0.2);
    t.sound("charge");
    t.gather(chest(god, 1.2), { count: 40, color: 0xffb02e, seconds: 0.25 });
    await t.wait(0.26);
    t.rest(god, 0.35);
    t.sound("arrow");
    const arrow = t.propOf("fireArrow");
    arrow.scale.setScalar(1.35);
    await t.missile(chest(god, 1.2).addScaledVector(dir, 0.3), aim, { color: 0xffb02e, thing: arrow, arc: 0.8, wide: 0.13, each: (at) => t.spark(at, vec(0, 0.6, 0), { color: 0xff8a1f, life: 0.7, big: 0.15 }) });
    t.veil(t.placeOf(hex), { color: 0xffc23a, rim: 0xff4a10, wide: [0.5, 0.8], tall: [0.6, 1.8], seconds: 0.6, flow: 2 });
    for (const e of gone) await t.act(e);
  },

  /** Three blows on an anvil nobody sees. */
  async hephaestus(t, god, { on }, { take }) {
    const gains = take("gain");
    const whom = t.standing(hexIn(on)) ?? god;
    const at = chest(whom, 1.45);
    const dir = whom.node.position.clone().sub(god.node.position).setY(0).normalize();
    t.face(god, dir);
    const shield = t.propOf("roundShield");
    const hammer = t.propOf("hammer");
    const ends = [t.show(shield), t.show(hammer)];
    shield.position.copy(at);
    shield.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      t.pose(god, { bx: dir.x * 0.35, bz: dir.z * 0.35 }, 0.1).then(() => t.pose(god, { bx: 0, bz: 0 }, 0.1));
      await t.run(0.15, (n) => {
        shield.scale.setScalar(0.5 + (i + n) * 0.25);
        hammer.position.copy(at).add(vec(0, 0.25 + (1 - n) * 0.8, 0));
        hammer.rotation.set(-0.3 - (1 - n) * 0.9, 0.6, 0);
      }, easeIn);
      t.sound("forge");
      t.flare(at, 0xffa04a, 1.3 + i * 0.3);
      t.shine(at, 0xff8a2a, 0.9);
      t.shake(0.18);
      t.burst(at, { count: 34, color: 0xffa03a, force: 2.8, up: 2.6, fall: 7, big: 0.055, life: 0.9 });
    }
    ends[1]();
    const start = shield.position.clone();
    const end = chest(whom, 0.6);
    await t.run(0.18, (n) => {
      shield.position.lerpVectors(start, end, n);
      shield.scale.setScalar(1.25 * (1 - n * 0.6));
    }, easeIn);
    ends[0]();
    for (const e of gains) await t.act(e);
  },

  /** Hermes is at the other's side and back before it is noticed. */
  async hermes(t, god, { on }, { take }) {
    const goods = take("steal", "give");
    const hex = hexIn(on);
    const other = t.standing(hex);
    if (other) {
      const way = other.node.position.clone().sub(god.node.position).setY(0);
      const dir = way.clone().normalize();
      const side = vec(-dir.z, 0, dir.x);
      t.sound("dash");
      const cut = t.ribbon(() => chest(god, 0.6).add(vec(god.pose.x, 0, god.pose.z)), { color: 0xffe28a, wide: 0.13, long: 22 });
      await t.run(0.34, (n) => {
        // Once around the other.
        const a = n * Math.PI * 2;
        const near = way.length();
        god.pose.x = dir.x * near * (1 - Math.cos(a)) * 0.62 + side.x * Math.sin(a) * 0.75;
        god.pose.z = dir.z * near * (1 - Math.cos(a)) * 0.62 + side.z * Math.sin(a) * 0.75;
        god.pose.y = 0.2 * Math.sin(n * Math.PI);
        god.pose.twist = Math.sin(a) * 0.7;
      }, smooth);
      cut();
      t.pose(other, { twist: 0.8 }, 0.07).then(() => t.rest(other, 0.35));
      t.rest(god, 0.1);
    }
    for (const e of goods) await t.act(e);
  },

  /** An arrow of moonlight, and where it lands the jaws open. */
  async artemis(t, god, { on }, { take }) {
    const traps = take("trap");
    const at = t.placeOf(hexIn(on));
    const dir = at.clone().sub(god.node.position).setY(0).normalize();
    t.face(god, dir);
    t.pose(god, { bx: -dir.x * 0.3, bz: -dir.z * 0.3 }, 0.14);
    await t.wait(0.15);
    t.rest(god, 0.35);
    t.sound("arrow");
    const arrow = t.propOf("arrow");
    arrow.scale.setScalar(1.25);
    await t.missile(chest(god, 1.2), at.setY(0.05), { color: 0xcfe8ff, thing: arrow, arc: 2.4, wide: 0.08 });
    for (const e of traps) await t.act(e);
  },

  /** The sea comes up around Poseidon and breaks over his enemies. */
  async poseidon(t, god, event, { take }) {
    const results = take("damage", "fall", "base", "break");
    const at = ground(god);
    const { color } = god.style;
    t.sound("wave");
    t.pose(god, { y: 0.55, squash: -0.08 }, 0.3);
    const trident = t.propOf("trident");
    const end = t.show(trident);
    const top = chest(god, 1.9);
    t.pool(at, { color: 0x06304f, rim: color, big: 1.5, seconds: 1.3 });
    t.veil(at, { color: 0xbdf2ff, rim: 0x0f6fc0, wide: [0.7, 0.8], tall: [0.3, 2.2], bands: 4, twist: 1.6, seconds: 0.65, rough: 0.6, flow: 2 });
    await t.run(0.34, (n) => {
      trident.position.copy(top).setY(top.y + n * 0.5);
      trident.rotation.set(Math.PI / 2, n * 6, 0);
      trident.scale.setScalar(1.2 * Math.min(1, n * 3));
    }, easeOut);
    await t.run(0.1, (n) => trident.position.setY(top.y + 0.5 - n * 1.7), easeIn);
    t.sound("splash");
    t.pose(god, { y: 0, squash: 0.12 }, 0.07).then(() => t.rest(god, 0.3));
    t.shake(0.5);
    t.jolt(at, 0.2, 2.2);
    t.flare(at.clone().setY(0.6), 0xaef0ff, 2.6);
    for (const [wide, tall, wait] of [[2.7, 1.15, 0], [2.2, 0.8, 0.09]])
      t.wait(wait).then(() => t.veil(at, { color: 0xc8f6ff, rim: 0x0a62b4, wide: [0.6, wide], tall: [0.5, tall], top: 1.12, seconds: 0.75, rough: 0.55, flow: 2.4, soft: 0.6, power: 1.2 }));
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * 6.28;
      t.spark(vec(at.x + Math.cos(a) * 0.7, 0.3, at.z + Math.sin(a) * 0.7), vec(Math.cos(a) * 3.4, 1.8 + Math.random() * 2, Math.sin(a) * 3.4), { color: 0xaef0ff, life: 0.9, big: 0.09, fall: 7, drag: 0.8 });
    }
    t.run(0.3, (n) => trident.scale.setScalar(1.2 * (1 - n))).then(end);
    await t.wait(0.14);
    await t.hits(results, { from: at, color });
  },

  /** Zeus calls; the lightning of it is in acts.js. */
  async zeus(t, god) {
    t.sound("charge");
    await t.pose(god, { y: 0.25, squash: -0.08 }, 0.16);
    t.rest(god, 0.3);
  },

  /** Loki cheats, and says with what. */
  async loki(t, god, { on }) {
    const { color, rim } = god.style;
    const what = { movement: "Movement +1", melee: "Melee +1", range: "Range +1", rangePower: "Range power +1" }[on] ?? "+1";
    t.sound("laugh");
    t.veil(ground(god), { color, rim, wide: [0.5, 0.75], tall: [0.7, 2.4], seconds: 0.8, flow: 2.4, soft: 0.8 });
    t.glow(god, color, 1.2, 0.6);
    t.tell(chest(god, 1.1), what, "heal");
    t.rise(ground(god), { count: 40, color, up: 2.4, big: 0.09 });
    // Two false Lokis step out of him and are gone.
    for (const side of [-1, 1]) shade(t, god, vec(side * 0.95, 0, 0.1), color, 0.7);
    god.pose.yaw = 0;
    await t.pose(god, { yaw: Math.PI * 2 }, 0.55, smooth);
    god.pose.yaw = 0;
  },

  /** Hel opens the gate, and a light goes home through it. */
  async hel(t, god, event, { take }) {
    take("return");
    const at = ground(god);
    const home = t.homeOf(god.seat).at.setY(1.2);
    t.sound("ghost");
    t.pool(at, { color: 0x04020c, rim: 0xb98bff, big: 1.3, seconds: 1.6 });
    t.veil(at, { color: 0xc9a2ff, rim: 0x2a1060, wide: [0.8, 0.6], tall: [0.6, 2.6], bands: 3, twist: 1.3, seconds: 1.1 });
    t.pose(god, { y: 0.35 }, 0.4).then(() => t.rest(god, 0.5));
    await t.wait(0.45);
    t.sound("perish");
    t.tell(chest(god, 1.2), "Baldr returns", "heal");
    await t.missile(chest(god, 1.3), home, { color: 0xffe9a8, big: 0.32, arc: 1.8, wide: 0.2, trail: 7, fast: 0.6 });
    t.flare(home, 0xffe9a8, 2.6, 0.4);
    t.rise(home, { count: 50, color: 0xffe9a8, up: 2 });
    await t.wait(0.2);
  },

  /** The Gjallerhorn: everyone hears it. */
  async heimdallr(t, god, event, { take }) {
    const mends = take("mend");
    const at = ground(god);
    const home = t.homeOf(god.seat).at;
    t.sound("gjallerhorn");
    t.face(god, home.clone().sub(at).normalize());
    if (hasBody(god)) limb(t, god, "breath", 0.16).then(() => limb(t, god, "blow", 0.3));
    t.pose(god, { squash: -0.1, y: 0.1 }, 0.2);
    for (let i = 0; i < 4; i++) {
      t.wave(at.clone().setY(god.lift + 1.1), 0xffd98a, 4.5, 1);
      t.wave(at, 0xffd98a, 6, 1.1);
      t.jolt(at, 0.05, 4);
      await t.run(0.2);
    }
    t.rest(god, 0.3);
    if (hasBody(god)) limb(t, god, "rest", 0.5);
    t.bifrost(home, 1.1);
    for (const e of mends) await t.act(e);
  },
};
