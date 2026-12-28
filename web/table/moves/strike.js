// Attacks: a blow from next to the enemy, or something thrown from afar.
import { easeIn, easeOut, smooth, spread, vec } from "../effects.js";
import { shade } from "./arrivals.js";
import { BLOWS as BODIES } from "./blows.js";
import { cast, hasBody, hurl, strike } from "./bodies.js";

const UP = vec(0, 1, 0);

/** Where a blow lands: light, sparks away from the attacker, and a held breath. */
export function impact(t, at, { color = 0xffffff, dir = null, power = 1, stone = false, water = false, held = 0, flare = 1 } = {}) {
  t.flare(at, color, (1.2 + power * 0.32) * flare, 0.24);
  t.burst(at, { count: 26 + power * 12, color, dir, wide: 1.1, force: 3.4 + power * 0.5, big: 0.07, life: 0.6, from: 0.25, glow: 1.1 });
  t.burst(at, { count: 12, color: 0xffffff, dir, force: 5, big: 0.045, life: 0.4, from: 0.2, glow: 1 });
  t.shine(at, color, (0.7 + power * 0.12) * flare);
  t.shake(0.26 + power * 0.07);
  t.hold(held + 0.035 + power * 0.012);
  if (stone) t.rubble(at.clone().setY(0.1), { count: 6 + power * 2, dir, force: 1.8 });
  if (water) t.burst(at, { count: 40, color: 0x8fe0ff, dir, force: 2.6, up: 2.6, fall: 7, big: 0.09 });
}

/** The jump at the enemy and the way back. `reach` is how near it goes. */
async function lunge(t, god, dir, far, { reach = 0.85, high = 0.4, wind = 0.13, fly = 0.12, back = true, blow }) {
  const near = Math.max(0.1, far - reach);
  await t.pose(god, { x: -dir.x * 0.16, z: -dir.z * 0.16, bx: -dir.x * 0.24, bz: -dir.z * 0.24, squash: 0.09 }, wind);
  t.pose(god, { bx: dir.x * 0.42, bz: dir.z * 0.42, squash: -0.05 }, fly);
  const start = { x: god.pose.x, z: god.pose.z };
  await t.run(fly, (n) => {
    god.pose.x = start.x + (dir.x * near - start.x) * n;
    god.pose.z = start.z + (dir.z * near - start.z) * n;
    god.pose.y = Math.sin(n * Math.PI * 0.75) * high;
  }, easeIn);
  await blow();
  if (!back) return;
  const from = { ...god.pose };
  t.pose(god, { bx: 0, bz: 0, twist: 0, squash: 0 }, 0.3);
  t.run(0.28, (n) => {
    god.pose.x = from.x * (1 - n);
    god.pose.z = from.z * (1 - n);
    god.pose.y = from.y * (1 - n) + Math.sin(n * Math.PI) * 0.35;
  }, smooth).then(() => t.pose(god, { yaw: 0 }, 0.4));
}

/** A weapon of light held out in front, that comes with a blow and goes with it. */
function wield(t, name, big, place, seconds) {
  const thing = t.propOf(name);
  const end = t.show(thing);
  return t.run(seconds, (n) => {
    place(thing, n);
    thing.scale.setScalar(big * Math.min(1, n * 8, (1 - n) * 5));
  }).then(end);
}

/**
 * The kinds of blow. Each gets the attacker, the direction and the distance to
 * the target and its middle, and calls `land` at the moment it strikes.
 */
const BLOWS = {
  /** A cut from the side. */
  slash: (t, god, { dir, far, aim, land }) => {
    const side = Math.random() < 0.5 ? 1 : -1;
    t.pose(god, { twist: 0.9 * side }, 0.12);
    return lunge(t, god, dir, far, {
      async blow() {
        t.sound("swing", { key: "slash" });
        t.pose(god, { twist: -1 * side }, 0.12);
        const over = UP.clone().addScaledVector(vec(-dir.z, 0, dir.x), 0.45 * side);
        t.slash(aim.clone().addScaledVector(dir, -0.75), dir, over.cross(dir).multiplyScalar(side), { color: 0xffffff, rim: god.style.edge, big: 1.35 * (god.style.big ?? 1), seconds: 0.4 });
        // What the blade is made of flies off along its way.
        const tint = god.style.bow ? [0xff5a4a, 0xffd34d, 0x6dff7a, 0x4fb0ff, 0xa06bff] : god.style.hot ? [0xffb03a, 0xff5a1a] : null;
        if (tint)
          for (let i = 0; i < 46; i++) {
            const a = (i / 45 - 0.5) * 2.6 * side;
            const out = dir.clone().applyAxisAngle(UP, a);
            t.wait((i / 45) * 0.12).then(() => t.spark(aim.clone().addScaledVector(dir, -0.75).addScaledVector(out, 1.25).add(vec(0, spread() * 0.2, 0)), out.multiplyScalar(0.8).setY(god.style.hot ? 1.1 : 0.2), { color: tint[i % tint.length], life: 0.7, big: 0.13 }));
          }
        await t.wait(0.075);
        await land();
      },
    });
  },
  /** Loki waves at them from the front, and stabs from behind. */
  async trick(t, god, { dir, far, aim, land }) {
    const { color, edge, rim } = god.style;
    const here = god.node.position.clone();
    t.sound("step", { key: "flame" });
    shade(t, god, vec(dir.x * 0.3, 0, dir.z * 0.3), color, 0.75);
    await t.dissolve(god, 1, 0.12, color);
    const { yaw } = god.pose;
    Object.assign(god.pose, { x: dir.x * (far + 0.78), z: dir.z * (far + 0.78), y: 0.15, yaw: yaw + Math.PI });
    const behind = here.clone().add(vec(dir.x * (far + 0.8), 0, dir.z * (far + 0.8)));
    t.veil(behind, { color, rim, wide: [0.4, 0.55], tall: [0.7, 2], seconds: 0.5, flow: 2.2, soft: 0.8 });
    await t.dissolve(god, 0, 0.1, color);
    t.pose(god, { bx: -dir.x * 0.4, bz: -dir.z * 0.4 }, 0.08);
    t.sound("swing", { key: "slash" });
    const back = dir.clone().negate();
    for (const side of [1, -1]) t.slash(aim.clone().addScaledVector(dir, 0.6), back, vec(-dir.z * side, 0.7, dir.x * side), { color: 0xffffff, rim: edge, big: 1.15, seconds: 0.34 });
    await t.wait(0.07);
    await land();
    // Gone again, and back where he was.
    await t.wait(0.1);
    if (!god.fallen) await t.dissolve(god, 1, 0.1, color);
    Object.assign(god.pose, { x: 0, z: 0, y: 0, bx: 0, bz: 0, yaw });
    t.veil(here, { color, rim, wide: [0.4, 0.55], tall: [0.6, 1.8], seconds: 0.45, flow: 2.2, soft: 0.8 });
    await t.dissolve(god, 0, 0.14, color);
  },
  /** The serpent of Asclepius bites; he only holds the staff. */
  async bite(t, god, { dir, aim, land }) {
    const { color } = god.style;
    t.pose(god, { bx: dir.x * 0.3, bz: dir.z * 0.3, squash: 0.03 }, 0.16).then(() => t.rest(god, 0.45));
    t.sound("swing");
    const from = god.node.position.clone().setY(god.node.position.y + god.lift + 1.2);
    const side = vec(-dir.z, 0, dir.x);
    const heads = [1, -1].map(() => from.clone());
    const cuts = heads.map((head, i) => t.ribbon(() => head, { color: i ? 0x8af0b0 : color, wide: 0.13, long: 24, glow: 1.2 }));
    await t.run(0.26, (n) =>
      heads.forEach((head, i) => {
        const coil = Math.sin(n * 9 + i * Math.PI) * 0.45 * (1 - n * 0.7);
        head.lerpVectors(from, aim, n).addScaledVector(side, coil).add(vec(0, Math.sin(n * Math.PI) * 0.35, 0));
      }), easeIn);
    for (const cut of cuts) cut();
    for (const i of [-1, 1]) t.slash(aim.clone().addScaledVector(dir, -0.35), dir, vec(0, i, 0), { color: 0xffffff, rim: color, big: 0.75, sweep: 2, inner: 0.7, seconds: 0.26 });
    await land();
  },
  /** Many cuts, faster than one can count. */
  flurry: (t, god, { dir, far, aim, land }) =>
    lunge(t, god, dir, far, {
      wind: 0.08,
      fly: 0.07,
      async blow() {
        const middle = aim.clone().addScaledVector(dir, -0.6);
        for (let i = 0; i < 4; i++) {
          const side = i % 2 ? 1 : -1;
          t.sound("swing", { key: "slash" });
          t.pose(god, { twist: side * 1.1, x: god.pose.x + spread() * 0.2, z: god.pose.z + spread() * 0.2 }, 0.05);
          t.slash(middle.clone().add(vec(0, spread() * 0.3, 0)), dir, vec(-dir.z * side, spread() * 1.2, dir.x * side), { color: 0xffffff, rim: god.style.edge, big: 0.95, seconds: 0.2 });
          if (i === 3) await land();
          else await t.wait(0.055);
        }
      },
    }),
  /** Straight in with a spear, a trident or a staff's point. */
  thrust: (t, god, { dir, far, aim, land }) => {
    const { prop = "spear", edge, water } = god.style;
    return lunge(t, god, dir, far, {
      reach: 1.15,
      high: 0.18,
      wind: 0.15,
      fly: 0.09,
      async blow() {
        t.sound(water ? "wave" : "thrust");
        const back = aim.clone().addScaledVector(dir, -1.5);
        wield(t, prop, 1.15, (thing, n) => {
          thing.position.copy(back).addScaledVector(dir, easeOut(Math.min(1, n * 4)) * 0.75);
          thing.lookAt(thing.position.clone().add(dir));
        }, 0.34);
        const head = back.clone();
        const cut = t.ribbon(() => head, { color: edge, wide: 0.17, long: 10, glow: 2 });
        await t.run(0.07, (n) => head.copy(back).addScaledVector(dir, n * 1.7));
        cut();
        await land();
      },
    });
  },
  /** A hammer from above. */
  smash: (t, god, { dir, far, aim, land }) =>
    lunge(t, god, dir, far, {
      high: 1,
      wind: 0.16,
      fly: 0.2,
      async blow() {
        t.sound("swing", { key: "smash" });
        t.pose(god, { y: 0, squash: 0.12 }, 0.07);
        t.slash(aim.clone().addScaledVector(dir, -0.7).add(vec(0, 0.05, 0)), dir, vec(0, -1, 0), { color: 0xffffff, rim: god.style.edge, big: 1.45, sweep: 2.8, start: -2.3, seconds: 0.4 });
        await t.wait(0.05);
        const base = aim.clone().setY(0);
        t.crack(base, { color: god.style.edge, big: 1.5 });
        t.jolt(base, 0.17, 2);
        if (god.style.storm) t.bolt(aim, { wide: 0.04, seconds: 0.3 });
        if (god.style.embers) t.burst(aim, { count: 60, color: 0xff8a2a, force: 3.2, up: 3, fall: 6, big: 0.07, life: 1.2 });
        await land({ stone: true });
      },
    }),
  /** Bare fists: two, and the second is the one that counts. */
  punch: (t, god, { dir, far, aim, land }) =>
    lunge(t, god, dir, far, {
      reach: 0.8,
      async blow() {
        t.sound("swing", { key: "punch" });
        t.pose(god, { twist: 0.8 }, 0.06);
        t.flare(aim.clone().add(vec(0, 0.2, 0)), god.style.edge, 1.1, 0.16);
        await t.wait(0.1);
        t.pose(god, { twist: -0.9 }, 0.06);
        const front = aim.clone().addScaledVector(dir, -0.2);
        ringOut(t, front, dir, god.style.edge);
        t.sound("swing", { key: "smash" });
        await land({ stone: true });
      },
    }),
  /** The scythe of Kronos takes everything in its circle. */
  reap: (t, god, { dir, far, aim, land }) =>
    lunge(t, god, dir, far, {
      reach: 1,
      wind: 0.22,
      async blow() {
        t.sound("swing", { key: "reap" });
        t.pose(god, { twist: -1.5 }, 0.2);
        const middle = aim.clone().addScaledVector(dir, -0.95);
        const across = vec(-dir.z, 0.12, dir.x);
        t.slash(middle, dir, across, { color: 0xffffff, rim: god.style.edge, big: 1.9, sweep: 4.4, inner: 0.6, seconds: 0.42 });
        wield(t, "scythe", 1.2, (thing, n) => {
          const a = -1.6 + easeOut(n) * 3.2;
          thing.position.copy(middle);
          thing.lookAt(middle.clone().addScaledVector(dir, Math.cos(a)).addScaledVector(across, Math.sin(a)));
        }, 0.36);
        await t.wait(0.11);
        await land();
      },
    }),
  /** Three claws out of the dark. */
  claw: (t, god, { dir, far, aim, land }) =>
    lunge(t, god, dir, far, {
      high: 0.15,
      async blow() {
        t.sound("swing", { key: "claw" });
        for (const i of [-1, 0, 1])
          t.slash(aim.clone().addScaledVector(dir, -0.5).add(vec(-dir.z * i * 0.2, i * 0.13, dir.x * i * 0.2)), dir, vec(-dir.z * 0.4, -1, dir.x * 0.4), { color: god.style.edge, rim: god.style.rim ?? 0x4a1a8a, big: 1.05, sweep: 2.6, inner: 0.82, seconds: 0.34 });
        for (let i = 0; i < 6; i++) t.puff(aim.clone().add(vec(spread() * 0.3, spread() * 0.4, spread() * 0.3)), vec(0, 0.4, 0), { color: 0x241038, life: 0.8, big: 0.6, thick: 0.5 });
        await t.wait(0.06);
        await land();
      },
    }),
  /** With whatever is in the hand. */
  bash: (t, god, { dir, far, aim, land }) =>
    lunge(t, god, dir, far, {
      high: 0.55,
      async blow() {
        t.sound("swing");
        t.slash(aim.clone().addScaledVector(dir, -0.6), dir, vec(0, -1, 0), { color: god.style.edge, big: 1.05, sweep: 2.4, start: -1.9, seconds: 0.24 });
        await t.wait(0.075);
        await land();
      },
    }),
  /** Freyr's sword fights by itself. He only points. */
  async blade(t, god, { dir, aim, also, land }) {
    t.pose(god, { bx: dir.x * 0.22, bz: dir.z * 0.22, twist: 0.5 }, 0.15).then(() => t.rest(god, 0.5));
    t.sound("swing", { key: "thrust" });
    const sword = t.propOf("sword");
    const end = t.show(sword);
    const from = god.node.position.clone().setY(god.lift + 1.7);
    const cut = t.ribbon(() => sword.position, { color: god.style.edge, wide: 0.1, long: 18 });
    sword.scale.setScalar(1.35);
    sword.position.copy(from);
    // It circles once over his head, then goes for them one after the other.
    await t.run(0.26, (n) => {
      sword.position.set(from.x + Math.sin(n * 6.28) * 0.5, from.y + n * 0.35, from.z + (1 - Math.cos(n * 6.28)) * 0.35);
      sword.rotation.set(-1.2, n * 9, 0);
    });
    let one = from.clone().add(vec(0, 0.35, 0));
    for (const [i, spot] of [aim, also].filter(Boolean).entries()) {
      const way = spot.clone().sub(one);
      const past = spot.clone().addScaledVector(way.clone().setY(0).normalize(), 0.45);
      const start = one.clone();
      await t.run(0.12, (n) => {
        sword.position.lerpVectors(start, past, n);
        sword.lookAt(past.clone().add(way));
      }, easeIn);
      t.sound("swing", { key: "slash" });
      const flat = way.clone().setY(0).normalize();
      t.slash(spot.clone().addScaledVector(flat, -0.35), flat, vec(-flat.z, 0.8, flat.x), { color: 0xffffff, rim: god.style.edge, big: 0.95, seconds: 0.28 });
      await land({}, i);
      one = past;
    }
    const start = sword.position.clone();
    t.run(0.32, (n) => {
      sword.position.lerpVectors(start, from, n).setY(start.y + (from.y - start.y) * n + Math.sin(n * Math.PI) * 0.7);
      sword.rotation.set(-1.2, n * 12, 0);
      sword.scale.setScalar(1.35 * Math.min(1, (1 - n) * 4));
    }, smooth).then(() => {
      cut();
      end();
    });
  },
};

/** A ring of air that stands upright and bursts outwards. */
function ringOut(t, at, dir, color) {
  t.slash(at, vec(-dir.z, 0, dir.x), UP, { color, big: 1.1, sweep: 6.28, inner: 0.85, start: 0, seconds: 0.25 });
  t.slash(at, vec(dir.z, 0, -dir.x), UP, { color, big: 0.8, sweep: 6.28, inner: 0.8, start: 0, seconds: 0.2 });
}

// --- from afar ---------------------------------------------------------------------------
async function shoot(t, god, { dir, aim, event, land }) {
  const { style } = god;
  let from = god.node.position.clone().setY(god.node.position.y + god.lift + 1.2).addScaledVector(dir, 0.3);
  const special = event.shot;
  const shot = (special && style.shot.special) || style.shot;
  const { color = style.color, big = 1 } = shot;
  const arrive = (at) => {
    if (shot.storm || (god.id === "magni" && special)) {
      t.sound("bolt");
      t.bolt(at, { color, wide: special ? 0.07 : 0.035, seconds: 0.45 });
    }
    if (shot.blast) {
      const ground = at.clone().setY(0);
      t.sound("boom");
      t.veil(ground, { color, rim: style.rim ?? color, wide: [0.4, 1.7], tall: [0.6, 1.1], seconds: 0.6, flow: 2 });
      t.crack(ground, { color, big: 1.9 });
      t.wave(ground, color, 2.1);
      t.jolt(ground, 0.14, 1.6);
    }
  };
  /** The great shots gather light first. */
  const charge = (at) => {
    t.sound("draw", { key: "charge" });
    t.seal(god.node.position.clone(), god.seat ? "greek" : "norse", color, { seconds: 0.8 });
    t.gather(at, { count: 46, color, seconds: 0.32, big: 0.09 });
    if (style.shot.storm || god.id === "magni") t.bolt(at, { color, wide: 0.035, seconds: 0.3 });
  };
  const body = hasBody(god);
  /** What a body does while it aims. */
  const ready = async (hand) => {
    if (!special) return void t.sound("draw");
    await t.wait(0.24);
    charge(hand());
    await t.wait(0.34);
  };
  const how = { hex: event.hex, dir, aim, shot, special, arrive, land, ready };
  if (body && BODIES[god.id].shoot) return BODIES[god.id].shoot(t, god, how);
  if (body && god.limbs.rig.throws) return hurl(t, god, how);
  if (body) {
    const drawn = await cast(t, god, how);
    from = drawn.from;
    aim = drawn.touch;
    t.wait(0.25).then(drawn.rest);
  } else {
    // Aim, draw, let go.
    t.pose(god, { bx: -dir.x * 0.26, bz: -dir.z * 0.26, twist: 0.7, squash: 0.04 }, special ? 0.3 : 0.16);
    if (special) {
      charge(from);
      await t.wait(0.34);
    } else {
      t.sound("draw");
      await t.wait(0.15);
    }
    t.pose(god, { bx: dir.x * 0.34, bz: dir.z * 0.34, twist: -0.5 }, 0.09).then(() => t.rest(god, 0.45));
  }

  if (shot === "bolt") {
    t.sound("shoot", { key: "bolt" });
    t.flare(from, 0xcfe8ff, 1.4);
    t.bolt(aim, { from, wide: 0.06, seconds: 0.45 });
    t.bolt(aim, { from, wide: 0.025, seconds: 0.4 });
    t.bolt(aim, { wide: 0.03, seconds: 0.35 });
    await t.wait(0.07);
    t.crack(aim.clone().setY(0), { color: 0x8fd0ff, big: 1.3 });
    return land();
  }
  if (shot.souls) {
    t.sound("shoot", { key: "ghost" });
    const n = shot.souls;
    await Promise.all(
      Array.from({ length: n }, (_, i) =>
        t.wait(i * 0.07).then(() =>
          t.missile(from, aim, { color, big: shot.big ?? 0.17, arc: 0.7, swerve: n > 1 ? (i - 1) * 1 : 0.5, wide: 0.12, fast: 0.8, each: (at) => t.puff(at, vec(0, 0.2, 0), { color: 0x2c1648, life: 0.6, big: 0.4, thick: 0.35 }) }),
        ),
      ),
    );
    return land();
  }
  const thing = shot.prop ? t.propOf(shot.prop) : null;
  thing?.scale.setScalar(big * (special ? 1.25 : 1));
  t.sound("shoot", { key: { arrow: "arrow", fireArrow: "arrow", mistletoe: "arrow", hammer: "throw", apple: "throw" }[shot.prop] ?? "spear", at: from });
  let turned = 0;
  const flight = {
    color, thing, arc: shot.arc ?? 0.5, swerve: shot.swerve ?? 0, wide: (shot.wide ?? 0.1) * (special ? 1.4 : 1), big: thing ? 0.12 : (shot.big ?? 0.16),
    spin: thing && ((one) => {
      turned += 0.016 * (shot.tumble ?? shot.roll ?? 0);
      if (shot.tumble) one.rotateX(turned * 1.6);
      else one.rotateZ(turned);
    }),
    each: shot.burn ? (at) => t.spark(at, vec(spread() * 0.3, 0.6, spread() * 0.3), { color, life: 0.7, big: 0.15 }) : null,
  };
  await t.missile(from, aim, flight);
  arrive(aim);
  if (shot.back) {
    // The hammer always comes home.
    const home = t.propOf(shot.prop);
    home.scale.setScalar(big);
    t.wait(0.12).then(() => t.missile(aim, god.node.position.clone().setY(god.lift + 1.2), { ...flight, thing: home, arc: 1.3, trail: 1, fast: 1.1 }));
  }
  return land();
}

export async function attack(t, event, { take }) {
  t.casting = null;
  const god = t.gods.get(event.god);
  const results = take("damage", "base", "break", "fall");
  if (!god) return t.hits(results);
  const aim = t.high(event.hex);
  const there = t.placeOf(event.hex);
  const dir = there.clone().sub(god.node.position).setY(0);
  const far = dir.length();
  dir.normalize();
  const also = event.also ? t.high(event.also) : null;
  if (!hasBody(god)) t.face(god, dir);
  const melee = event.how === "melee";
  const { style } = god;
  const shot = (event.shot && style.shot.special) || style.shot;
  const color = melee ? style.edge : (shot.color ?? style.color);
  // What Freyr's sword does to the second hex waits for the second blow.
  const second = also ? results.filter((e) => e.hex === event.also || (e.type === "base" && t.homeOf(e.seat).at.distanceTo(t.placeOf(event.also)) < 0.1) || (e.type === "fall" && t.gods.get(e.god)?.hex === event.also)) : [];
  const first = results.filter((e) => !second.includes(e));
  let done = Promise.resolve();
  const land = (more = {}, i = 0) => {
    const mine = i ? second : first;
    const power = Math.max(0, ...mine.map((e) => e.n ?? 0));
    const at = more.at ?? (i ? also : aim);
    t.sound(melee ? "hit" : "strike", { at, n: power });
    impact(t, at, { color, dir, power, water: melee && style.water, ...more });
    done = Promise.all([done, t.hits(mine, { from: i ? t.placeOf(event.also) : there, dir, color, struck: true })]);
    return t.wait(0.05);
  };
  if (melee && hasBody(god) && (!also || god.limbs.rig.both)) await strike(t, god, { hex: event.hex, dir, aim, also, second: event.also, land });
  else if (melee) await (BLOWS[also ? "blade" : style.strike] ?? BLOWS.slash)(t, god, { dir, far, aim, also, land });
  else await shoot(t, god, { dir, aim, event, land });
  await done;
  // The attacker may have fallen to Vidar's vengeance.
  if (t.gods.get(god.id) === god && !god.fallen && !hasBody(god)) t.wait(0.3).then(() => t.pose(god, { yaw: 0 }, 0.4));
  await t.wait(0.1);
}
