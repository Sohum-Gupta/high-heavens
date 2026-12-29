// Shows a game on the table: where the gods stand, on how many rings, and what
// happens to them. `show(view)` gets there step by step from what was shown
// before, by acting out the new lines of the game's record. How each line looks
// is in moves/.
import * as THREE from "three";
import { BASES, HEXES, NEIGHBOURS } from "../../game/board.js";
import { CARDS } from "../../game/cards.js";
import { COLORS, createBoard, placeOf } from "./board.js";
import { createAim } from "./aim.js";
import { createEffects, smooth, vec } from "./effects.js";
import { STAND, TALL, createFigure, life, setMoving, weaponOf, workFor } from "./figures.js";
import { createGround } from "./ground.js";
import { abilities } from "./moves/abilities.js";
import { drawings } from "./moves/arrivals.js";
import { styleOf } from "./moves/gods.js";
import { acts } from "./moves/acts.js";
import { powers, sights } from "./moves/powers.js";
import { BEASTS, beastOf } from "./beasts.js";
import { PROPS, propOf } from "./props.js";
import { createRings, RING } from "./rings.js";

const MOST = 170;
/** How fast the moves are played. Below 1 leaves the eye more time. */
const PACE = 0.88;
/** How much of its speed a figure's head keeps when it stops. */
const SWING = 0.95;
const UP = new THREE.Vector3(0, 1, 0);
const STILL = { x: 0, y: 0, z: 0, bx: 0, bz: 0, twist: 0, squash: 0, yaw: 0, rx: 0, rz: 0 };
/** Lines of the record that begin something; the lines after them come of it. */
const STARTS = new Set(["turn", "invoke", "attack", "ability", "power", "over", "poisoned", "draw"]);

export function createStage(scene3d, { sound = () => {}, say = () => {} } = {}) {
  const { scene, onTick } = scene3d;
  workFor(scene3d); // before the board, whose homes are models too
  const board = createBoard(scene3d);
  const effects = createEffects(scene3d);
  const { run, spark, puff } = effects;
  for (const name of PROPS) scene3d.warm(propOf(name));
  for (const name of BEASTS) scene3d.warm(beastOf(name));

  // --- rings -------------------------------------------------------------------
  const rings = createRings(scene, MOST);
  const matrix = new THREE.Matrix4();
  /** The rings of a stack from the bottom up. */
  const stackOf = (x) =>
    ["trap", "poison", "health", "attack", "armor"]
      .flatMap((kind) => Array(x[kind] ?? 0).fill(kind === "trap" ? "black" : kind))
      .concat(x.disabled == null ? [] : ["black"]);

  // Rings on their way: thrown off by a blow, or coming down onto a stack.
  const loose = new Set();
  const body = new THREE.Object3D();
  /** Throws rings off a stack, away from the blow. */
  function throwRings(god, kind, n, dir = null) {
    const top = stackOf(god).length;
    for (let i = 0; i < Math.min(n, 12); i++) {
      const a = Math.random() * 7;
      const v = vec(Math.cos(a), 0, Math.sin(a)).multiplyScalar(dir ? 0.6 : 1);
      if (dir) v.addScaledVector(dir, 1.1);
      loose.add({
        kind: kind === "trap" ? "black" : kind,
        at: god.node.position.clone().setY(god.node.position.y + RING * (top - i * 0.5)),
        v: v.multiplyScalar(1.3 + Math.random() * 1.5).setY(2.2 + Math.random() * 2),
        turn: vec(),
        spin: vec(Math.random() * 14 - 7, Math.random() * 6, Math.random() * 14 - 7),
        life: 0.9 + Math.random() * 0.3,
        big: 1,
      });
    }
  }
  /** Lets a ring come down onto a god's stack, and counts it when it is there. */
  async function addRing(god, kind, count = true) {
    const one = { kind, at: vec(), v: null, turn: vec(), big: 1 };
    loose.add(one);
    await run(0.2, (t) => {
      const { x, y, z } = god.node.position;
      one.at.set(x, y + RING * (stackOf(god).length + 0.5) + (1 - t) * 1.9, z);
      one.big = 1 + (1 - t) * 0.5;
    }, (t) => t * t);
    loose.delete(one);
    if (count) god[kind] += 1;
  }

  // --- gods ----------------------------------------------------------------------
  const gods = new Map(); // id -> what is shown of a god
  const ground = new Map(); // hex -> chips lying there
  const extra = createGround(scene3d, { ground, gods, placeOf });
  let homes = [30, 30];
  let fury = null; // the side that is berserk this turn
  const heights = Object.fromEntries(HEXES.map(({ id }) => [id, 0]));

  /** Copies of gods that are not in the game: masks and false images. */
  const doubles = new Set();
  function build(id, seat, hex) {
    const { pantheon } = CARDS[id];
    const node = new THREE.Group();
    const figure = createFigure(id, pantheon);
    node.add(figure);
    node.position.copy(placeOf(hex));
    scene.add(node);
    const god = {
      id, seat, hex, node, figure,
      look: figure.userData.look,
      limbs: figure.userData.limbs, // of a god whose body can move, or null
      planted: null, // stands firm while it strikes: no swinging
      style: styleOf(id),
      health: 0, poison: 0, armor: 0, attack: 0, disabled: null, fallen: false,
      lift: 0, // how high the figure stands now
      tilt: 0,
      facing: seat === 0 ? 0.55 : -0.55,
      pose: { ...STILL },
      sway: { x: 0, z: 0, vx: 0, vz: 0, sx: 0, sz: 0, at: null }, // how it swings after its movement
      last: {}, // which movement of the pose is the newest
      size: figure.scale.x,
      rings: true, // whether its rings are shown
    };
    god.look.edge.value.set(god.style.color);
    // On a slow line a god may stand there before its figure has come. Then it
    // appears in its light, unless a move is just showing how it appears.
    const from = performance.now();
    figure.visible = false;
    figure.userData.ready.then(() => {
      figure.visible = true;
      if (performance.now() - from < 500 || god.look.gone.value || !node.visible) return;
      god.look.gone.value = 1;
      dissolve(god, 0, 0.8);
    });
    return god;
  }
  function addGod(id, seat, hex) {
    const god = build(id, seat, hex);
    gods.set(id, god);
    return god;
  }
  board.peek.follow(() => [
    ...[...gods.values(), ...doubles].filter(({ node }) => node.visible).map((god) => {
      const { x, y, z } = god.node.position;
      return { key: god, x, y: y + 1.25, z, wide: 0.85, tall: 1.45 };
    }),
    ...board.lit().map((hex) => ({ key: hex, x: placeOf(hex).x, y: 0, z: placeOf(hex).z, wide: 0.95, tall: 0.62 })),
  ]);
  /** A false god. It has no rings, and is taken away with removeGod. */
  function addDouble(id, seat, hex) {
    const god = Object.assign(build(id, seat, hex), { rings: false, double: true });
    doubles.add(god);
    return god;
  }
  function removeGod(god) {
    scene.remove(god.node);
    doubles.delete(god);
    // The painted statue shares its shape and picture with the next one.
    god.figure.traverse((part) => part.isMesh && part.material.dispose());
    if (gods.get(god.id) === god) gods.delete(god.id);
  }

  /** Moves a god's body: where it is off its place, how it bends, twists and turns. */
  function pose(god, to, seconds = 0.2, ease = smooth) {
    const from = { ...god.pose };
    const mark = {};
    for (const key of Object.keys(to)) god.last[key] = mark;
    return run(seconds, (t) => {
      for (const [key, value] of Object.entries(to))
        if (god.last[key] === mark) god.pose[key] = from[key] + (value - from[key]) * t;
    }, ease);
  }
  const rest = (god, seconds = 0.3, ease = smooth) => pose(god, STILL, seconds, ease);
  /** Turns a god towards a direction, not all the way, so that its face stays in sight. */
  function face(god, dir, seconds = 0.16, much = 0.8) {
    // The figures look straight out of their model, along +z.
    let by = Math.atan2(dir.x, dir.z) - god.facing;
    by = Math.atan2(Math.sin(by), Math.cos(by)) * much;
    return pose(god, { yaw: by }, seconds);
  }
  const tipped = new THREE.Quaternion();
  const axis = vec();
  const tipped2 = vec();
  /**
   * Weight. A figure hangs behind when its place starts to move, leans out in
   * a bend, and swings on when it stops: its head is on a spring.
   */
  function swing({ node, sway }, dt) {
    const { x, z } = node.position;
    sway.at ??= { x, z };
    const [fast, wide] = [(x - sway.at.x) / Math.max(dt, 0.001), (z - sway.at.z) / Math.max(dt, 0.001)];
    Object.assign(sway.at, { x, z });
    if (effects.calm) return;
    // Who is suddenly elsewhere did not get there on foot.
    const [sx, sz] = Math.hypot(fast, wide) > 22 ? [0, 0] : [fast, wide];
    const near = 1 - Math.exp(-dt * 20);
    const [ax, az] = [(sx - sway.sx) * near, (sz - sway.sz) * near];
    sway.sx += ax;
    sway.sz += az;
    if (Math.abs(sway.x) + Math.abs(sway.z) + Math.abs(sway.vx) + Math.abs(sway.vz) + Math.abs(ax) + Math.abs(az) < 0.001) {
      sway.x = sway.z = 0;
      return;
    }
    sway.vx += -ax * SWING - (sway.x * 190 + sway.vx * 9) * dt;
    sway.vz += -az * SWING - (sway.z * 190 + sway.vz * 9) * dt;
    sway.x += sway.vx * dt;
    sway.z += sway.vz * dt;
    const far = Math.hypot(sway.x, sway.z) / 0.42;
    if (far > 1) Object.assign(sway, { x: sway.x / far, z: sway.z / far });
  }
  /** Lets a figure glow for a moment. */
  function glow(god, color, strength = 1.4, seconds = 0.3) {
    const mark = (god.last.flash = {});
    const light = new THREE.Color(color).multiplyScalar(strength * 0.55);
    return run(seconds, (t) => god.last.flash === mark && god.look.flash.value.copy(light).multiplyScalar((1 - t) ** 2));
  }
  /** Dissolves a figure (to 1) or brings it back (to 0). */
  function dissolve(god, to, seconds = 0.4, color = god.style.color) {
    const { gone, edge } = god.look;
    const from = gone.value;
    edge.value.set(color);
    return run(seconds, (t) => {
      gone.value = from + (to - from) * t;
      const shadow = gone.value < 0.5;
      if (god.shadow !== shadow) god.figure.traverse((part) => part.isMesh && (part.castShadow = shadow));
      god.shadow = shadow;
    });
  }

  /**
   * Where a point of a moving body is on the table (see limbs.js), were the figure
   * in `pose`. Does what the shader does.
   */
  function pointOf(god, spot, pose = god.pose) {
    const p = { ...god.pose, ...pose };
    const { x, y, z } = god.node.position;
    const at = spot.clone().setY(spot.y + STAND);
    at.multiply(axis.set(god.size * (1 + p.squash * 0.5), god.size * (1 - p.squash), god.size * (1 + p.squash * 0.5)));
    at.applyAxisAngle(UP, god.facing + p.yaw);
    const up = Math.max(0, at.y) / TALL;
    at.applyAxisAngle(UP, p.twist * up);
    const lean = up ** 1.4;
    at.y -= (p.bx ** 2 + p.bz ** 2) * 0.3 * up;
    return at.add(axis.set(x + p.x + p.bx * lean, y + god.lift + p.y, z + p.z + p.bz * lean));
  }
  /** All corners of the statue of a god, or of a home, as they are now. */
  function skinOf(thing) {
    const list = [];
    const root = thing.figure ?? thing;
    root.updateWorldMatrix(true, true);
    root.traverse((part) => {
      if (!part.isMesh || (thing.figure && part !== root.userData.statue)) return;
      const { position, skinIndex, skinWeight } = part.geometry.attributes;
      const step = Math.max(1, Math.floor(position.count / 24000));
      for (let i = 0; i < position.count; i += step) {
        const at = vec().fromBufferAttribute(position, i);
        if (thing.limbs && skinIndex) thing.limbs.held(at, skinIndex, skinWeight, i);
        list.push(at.applyMatrix4(part.matrixWorld));
      }
    });
    return list;
  }

  let chosen = null;
  let owed = 0; // sparks that the gods still have to give off
  onTick((dt, time) => {
    life.value = time;
    heave(time);
    const count = Object.fromEntries(Object.keys(rings).map((kind) => [kind, 0]));
    const put = (at, stack) =>
      stack.forEach((kind, i) => {
        if (count[kind] >= MOST) return;
        matrix.makeTranslation(at.x + Math.sin(i * 2.4) * 0.008, at.y + RING * (i + 0.5) + 0.004, at.z + Math.cos(i * 1.7) * 0.008);
        rings[kind].setMatrixAt(count[kind]++, matrix);
      });
    for (const god of [...gods.values(), ...doubles]) {
      const { figure, node, look, pose: p } = god;
      const lying = god.settled && ground.get(god.hex);
      const below = lying ? stackOf(lying) : [];
      // Its rings come and go one by one, from the top.
      const want = god.rings ? 1 : 0;
      god.shown = effects.calm || god.shown === undefined ? want : god.shown + Math.max(-dt * 7, Math.min(dt * 7, want - god.shown));
      const all = god.shown ? stackOf(god) : [];
      const own = all.slice(0, Math.ceil(all.length * god.shown - 0.001));
      if (god.settled) node.position.y = heights[god.hex];
      const height = (below.length + (god.fallen ? 0 : own.length)) * RING;
      god.lift += (height - god.lift) * Math.min(1, dt * 11);
      const hop = god.id === chosen && !god.fallen ? 0.05 + Math.sin(time * 3.4) * 0.035 : 0;
      const side = god.seat ? -1 : 1;
      figure.position.set(0.62 * god.tilt * side + p.x, god.lift + hop + 0.16 * god.tilt + p.y, p.z);
      figure.rotation.set(0, god.facing + p.yaw, god.tilt * 1.42 * side);
      const tip = Math.hypot(p.rx, p.rz);
      if (tip > 0.001) {
        // It tips over the edge of its foot, not through the ground.
        figure.quaternion.premultiply(tipped.setFromAxisAngle(axis.set(p.rz / tip, 0, -p.rx / tip), tip));
        figure.position.y += Math.sin(tip) * 0.4;
      }
      figure.scale.set(god.size * (1 + p.squash * 0.5), god.size * (1 - p.squash), god.size * (1 + p.squash * 0.5));
      // Who leaps at an enemy leaves the foot where it is.
      const { foot } = figure.userData;
      if (god.planted) foot.position.set(-p.x, -p.y, -p.z).applyQuaternion(tipped.copy(figure.quaternion).invert()).divide(figure.scale);
      else foot.position.set(0, 0, 0);
      look.root.value.copy(node.position).add(figure.position);
      const { sway } = god;
      swing(god, dt);
      if (god.planted) sway.x = sway.z = 0;
      god.limbs?.tick(dt, time, tipped2.copy(node.position).add(figure.position), figure.rotation.y, { calm: effects.calm, stone: look.stone.value });
      look.bend.value.set(p.bx + sway.x, p.bz + sway.z);
      look.twist.value = p.twist;
      if (!god.fallen && own.length) put(node.position, [...below, ...own]);
    }
    for (const [hex, lying] of ground) {
      const held = [...gods.values()].some((g) => g.hex === hex && g.settled && !g.fallen && g.rings);
      if (!held) put(placeOf(hex).setY(heights[hex]), stackOf(lying));
    }
    for (const one of loose) {
      if (one.v) {
        one.life -= dt;
        if (one.life <= 0) {
          loose.delete(one);
          continue;
        }
        one.v.y -= 10 * dt;
        one.at.addScaledVector(one.v, dt);
        one.turn.addScaledVector(one.spin, dt);
        one.big = Math.min(1, one.life * 3);
        if (one.at.y < 0.08 && one.v.y < 0 && Math.abs(one.at.z) < 4) one.v.multiplyScalar(0.6).setY(Math.abs(one.v.y) * 0.6);
      }
      if (count[one.kind] >= MOST) continue;
      body.position.copy(one.at);
      body.rotation.set(one.turn.x, one.turn.y, one.turn.z);
      body.scale.setScalar(one.big);
      body.updateMatrix();
      rings[one.kind].setMatrixAt(count[one.kind]++, body.matrix);
    }
    for (const [kind, mesh] of Object.entries(rings)) {
      mesh.count = count[kind];
      mesh.instanceMatrix.needsUpdate = true;
    }
    extra.tick(dt, time, heights);
    linger(dt, time);
  });

  // --- what goes on while nothing happens ---------------------------------------------
  const at = vec();
  const v = vec();
  const around = (god, wide, tall) => {
    const a = Math.random() * 7;
    const r = wide * (0.5 + Math.random() * 0.5);
    return at.set(Math.cos(a) * r, god.lift + Math.random() * tall, Math.sin(a) * r).add(god.node.position);
  };
  function linger(dt, time) {
    owed += dt;
    if (owed < 0.05) return;
    const often = (perSecond) => Math.random() < perSecond * owed;
    for (const god of gods.values()) {
      if (god.fallen || !god.node.visible || god.look.gone.value > 0.3) continue;
      const { style } = god;
      if (often(style.aura ?? 0)) spark(around(god, 0.5, 1.4), v.set(0, 0.35, 0), { color: style.color, life: 1.3, big: 0.045, glow: 1.4 });
      if (god.id === "zeus" && often(0.35)) effects.bolt(around(god, 0.6, 0.2).clone(), { from: god.node.position.clone().setY(god.lift + 1.2), wide: 0.012, seconds: 0.2, branches: 1, lit: false });
      if (god.poison && often(3 + god.poison * 3)) spark(around(god, 0.55, 0.6), v.set(0, 0.5, 0), { color: 0x6bff4a, life: 1.1, big: 0.07, glow: 1.2 });
      if (god.disabled !== null && often(9)) {
        const a = time * 2.4 + Math.floor(Math.random() * 3) * 2.09;
        spark(at.set(Math.cos(a) * 0.6, god.lift + 0.75 + Math.sin(a * 2) * 0.12, Math.sin(a) * 0.6).add(god.node.position), v.set(0, 0, 0), { color: 0x9a7bff, life: 0.9, big: 0.085, glow: 1.6 });
      }
      if (fury === god.seat && often(16)) spark(around(god, 0.5, 1.2), v.set(0, 0.9, 0), { color: 0xff3a1a, life: 0.7, big: 0.075 });
    }
    for (const seat of [0, 1])
      if (homes[seat] < 15 && homes[seat] > 0 && often(2 + (15 - homes[seat]) * 0.35)) {
        const spot = placeOf(BASES[seat]).add(v.set((Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5));
        puff(spot, v.set(0.12, 0.7, 0), { color: 0x2c2833, life: 1.8, big: 0.4, thick: 0.4 });
        if (homes[seat] < 10) spark(spot, v.set(0, 0.8, 0), { color: 0xff7a2a, life: 0.7, big: 0.11 });
      }
    owed = 0;
  }

  // --- stones that jump ------------------------------------------------------------------
  const shocks = new Set();
  let level = true;
  const spots = HEXES.map(({ id }) => ({ id, at: placeOf(id) }));
  /** Sends a jolt through the stones. It runs outwards from a place. */
  function jolt(from, strength = 0.2, reach = 3) {
    if (effects.calm) return;
    const shock = { from: from.clone().setY(0), strength, reach, t: 0 };
    shocks.add(shock);
    run(0.55 + reach * 0.14, (t) => (shock.t = t * (0.55 + reach * 0.14))).then(() => shocks.delete(shock));
  }
  function heave(time) {
    if (effects.calm && !shocks.size && level) return;
    level = !shocks.size;
    spots.forEach(({ id, at }, i) => {
      let up = 0;
      for (const { from, strength, reach, t } of shocks) {
        const far = Math.hypot(at.x - from.x, at.z - from.z);
        const late = t - far * 0.09;
        if (late <= 0 || far > reach + 0.5) continue;
        up += strength * (1 - far / (reach + 1)) * Math.sin(Math.min(late * 9, Math.PI * 3)) * Math.exp(-late * 4.5);
      }
      // The stones float: slow waves lift them by a hand's breadth.
      if (!effects.calm) up += 0.02 * Math.sin(time * 0.75 - at.x * 0.62 + at.z * 0.35) + 0.012 * Math.sin(time * 0.52 + at.x * 0.3 + at.z * 0.9);
      heights[id] = up;
      board.raise(i, up);
    });
    for (const seat of [0, 1]) board.homes[seat].position.y = heights[BASES[seat]] + (board.homes[seat].userData.down ?? 0);
  }

  // --- acting out the record -------------------------------------------------------
  const standing = (hex) => [...gods.values()].find((g) => g.hex === hex && !g.fallen) ?? null;
  /** The middle of what stands on a hex. */
  function high(hex) {
    const god = standing(hex);
    if (god) return god.node.position.clone().setY(god.node.position.y + god.lift + 0.85);
    const lying = ground.get(hex);
    return placeOf(hex).setY(BASES.includes(hex) ? 0.9 : lying?.arch ? extra.tall * 0.83 * lying.arch : 0.35);
  }
  function change(hex, kind, n) {
    const lying = { ...(ground.get(hex) ?? { armor: 0, attack: 0, trap: 0, arch: 0 }) };
    lying[kind] = Math.max(0, lying[kind] + n);
    if (Object.values(lying).some(Boolean)) ground.set(hex, lying);
    else ground.delete(hex);
  }

  /** All that the moves in moves/ work with. */
  const t = {
    ...effects,
    camera: scene3d.camera,
    lean: scene3d.lean,
    cards: CARDS,
    everywhere: spots.map((spot) => spot.at),
    /** A drawing on a canvas as a picture, and a flat plate that shows one. */
    sheet: (canvas) => Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace }),
    plate: (map, wide, tall) => new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, forceSinglePass: true })),
    board, gods, ground, extra, placeOf, propOf,
    /** Every sound comes with whose moment it is: a god or a card, and where that is. */
    sound: (name, more = {}) => sound(name, { by, at: gods.get(more.by ?? by)?.node.position, ...more }),
    tell: (spot, text, kind) => say(spot, text, kind),
    pose, rest, face, glow, dissolve, pointOf, skinOf, weaponOf, jolt, throwRings, addRing, stackOf, addGod, addDouble, beastOf, removeGod, standing, high, change,
    colorOf: (seat) => (seat === 0 ? COLORS.norse : COLORS.greek).getHex(),
    homeOf: (seat) => ({ node: board.homes[seat], at: placeOf(BASES[seat]), high: board.homes[seat].userData.high }),
    lose: (seat, n) => (homes[seat] -= n),
    left: (seat) => homes[seat],
    rage: (seat) => (fury = seat),
    card: (id, seat) => showCard(id, seat),
    powers, abilities,
    casting: null, // the power or ability that the next lines come of
    act: (event, how) => acts[event.type]?.(t, event, how),
    hits,
  };
  for (const map of [...drawings(t), ...sights(t)]) scene3d.warm(t.plate(map, 1, 1));
  let showCard = () => {};
  let by = null; // the god or the card whose moment it is

  /**
   * Acts out what one blow does to several, all at once: the farther from
   * `from`, the later. What happens to one of them stays in its order.
   */
  async function hits(events, { from = null, gap = 0.05, ...how } = {}) {
    const chains = new Map();
    const later = [];
    let avenged = false;
    for (const event of events) {
      // Vidar strikes back only after he was struck.
      if (avenged && event.by === "vidar") {
        later.push(event);
        continue;
      }
      if (event.type === "damage" && event.god === "vidar" && event.n) avenged = true;
      if (avenged && later.length && later.some((e) => e.god && e.god === event.god)) {
        later.push(event);
        continue;
      }
      const key = event.type === "base" ? `base ${event.seat}` : (event.god ?? `${event.what} ${event.hex}`);
      if (!chains.has(key)) chains.set(key, []);
      chains.get(key).push(event);
    }
    await Promise.all(
      [...chains.values()].map(async (chain) => {
        const [{ hex, god, seat, type }] = chain;
        const spot = type === "base" ? placeOf(BASES[seat]) : placeOf(hex ?? gods.get(god).hex);
        const off = from ? spot.clone().sub(from).setY(0) : null;
        const far = off?.length() ?? 0;
        if (far) await run(far * gap);
        for (const event of chain) await t.act(event, { ...how, dir: far > 0.1 ? off.normalize() : (how.dir ?? null) });
      }),
    );
    for (const event of later) await t.act(event, { avenging: true });
  }

  let redress = false; // the gods get other figures as soon as nothing moves
  /** Puts everything where the view has it, without a word. */
  function settle(view) {
    if (redress) for (const god of [...gods.values()]) removeGod(god);
    redress = false;
    for (const god of doubles) removeGod(god);
    for (const god of [...gods.values()]) if (!view.gods[god.id]) removeGod(god);
    for (const now of Object.values(view.gods)) {
      const god = gods.get(now.id) ?? addGod(now.id, now.seat, now.hex);
      const { hex, health, poison, armor, attack, disabled, fallen } = now;
      Object.assign(god, { hex, health, poison, armor, attack, disabled, fallen, settled: true, rings: true, tilt: fallen ? 1 : 0 });
      god.node.visible = true;
      god.node.scale.setScalar(1);
      god.node.position.copy(placeOf(hex)).setY(heights[hex]);
      god.look.stone.value = fallen ? 1 : 0;
      if (god.look.gone.value) dissolve(god, 0, 0.001);
    }
    ground.clear();
    for (const [hex, lying] of Object.entries(view.ground)) ground.set(hex, { ...lying });
    extra.snares(view.snares);
    homes = view.seats.map((p) => p.base);
    for (const [seat, node] of board.homes.entries()) {
      const fallen = homes[seat] <= 0;
      node.userData.down = fallen ? node.userData.sunk : 0;
      node.position.copy(placeOf(BASES[seat])).setY(node.userData.down);
      node.rotation.set(fallen ? 0.12 : 0, 0, fallen ? 0.16 : 0);
    }
    fury = view.turn?.fury ? view.turn.seat : null;
    // Moves come to rest by themselves; this is for one that was cut short.
    run(0.7).then(() => {
      if (busy) return;
      for (const god of gods.values()) {
        if (Object.values(god.pose).some((n) => Math.abs(n) > 0.02)) rest(god);
        god.limbs?.settle(run);
      }
    });
  }

  let shown = null; // the last view that was acted out
  let wanted = null;
  let busy = false;
  /** New lines of the record, or null when the game was taken back or is new. */
  function news(view) {
    if (!shown?.turn) return null; // before it there was the door
    const old = shown.log;
    if (view.log.length < old.length) return null;
    const same = old.every((e, i) => JSON.stringify(e) === JSON.stringify(view.log[i]));
    return same ? view.log.slice(old.length) : null;
  }
  /** A god falls in the record before its wound is told. On the table it is the other way round. */
  function inOrder(events) {
    const list = [...events];
    for (let i = 0; i + 1 < list.length; i++) {
      const [a, b] = [list[i], list[i + 1]];
      if (a.type === "fall" && ["damage", "poisoned"].includes(b.type) && a.god === b.god) [list[i], list[i + 1]] = [b, a];
    }
    return list;
  }
  async function actOut(events) {
    const list = inOrder(events);
    while (list.length) {
      const event = list.shift();
      by = event.god ?? event.card ?? null;
      // A step takes along the fallen gods that are crushed on the way.
      let end = 0;
      if (event.type === "smite") {
        while (list[end] && ["smite", "perish"].includes(list[end].type)) end++;
        if (list[end]?.type === "step") {
          const crushed = [event, ...list.splice(0, end)].filter((e) => e.type === "smite");
          await t.act(list.shift(), { crushed });
          continue;
        }
        end = 0;
      }
      tellAll(starts, event);
      if (STARTS.has(event.type)) while (list[end] && !STARTS.has(list[end].type)) end++;
      const after = list.splice(0, end);
      /** Takes the lines of some kinds out of what comes of this one. */
      const take = (...kinds) => {
        const some = after.filter((e) => kinds.includes(e.type));
        for (const one of some) after.splice(after.indexOf(one), 1);
        return some;
      };
      await t.act(event, { take, after });
      list.unshift(...after);
      tellAll(ears, event);
    }
  }
  /** The more there is still to show, the faster it goes. */
  const hurry = (view) => effects.hurry(wanted ? Math.min(2.2, 1.1 + Math.max(0, wanted.log.length - view.log.length) * 0.15) : PACE);
  scene3d.moving = () => busy;
  async function follow() {
    if (busy) return;
    busy = true;
    while (wanted) {
      const view = wanted;
      wanted = null;
      const events = news(view);
      if (events && events.length < 60 && !document.hidden) {
        // A move that was not part of the card before it costs an action.
        const { turn } = shown;
        if (turn.points !== view.turn.points || turn.number !== view.turn.number) t.casting = null;
        const watch = onTick(() => hurry(view));
        try {
          await actOut(events);
        } catch (error) {
          // A move that goes wrong must not stop the game.
          console.error(error);
        }
        watch();
        effects.hurry(PACE);
        if (!view.result) scene3d.lean(null);
      }
      shown = view;
      settle(view);
      if (!wanted) for (const hear of [...starts, ...ears]) hear(null);
    }
    busy = false;
  }
  const ears = new Set();
  /** Whoever listens must not be able to stop a move. */
  function tellAll(listeners, event) {
    for (const hear of listeners) {
      try {
        hear(event);
      } catch (error) {
        console.error(error);
      }
    }
  }
  const starts = new Set();

  return {
    board,
    effects,
    gods,
    homes: () => homes,
    show(view) {
      wanted = view;
      return follow();
    },
    /** Shows a view as it is, without acting out how it came about. */
    jump(view) {
      if (!busy) shown = null;
      return this.show(view);
    },
    isBusy: () => busy,
    /** Shows the figures whose bodies can move, or the still ones. */
    setBodies(yes) {
      setMoving(yes);
      redress = true;
      if (shown && !busy) settle(shown);
    },
    /** Calls back after every acted line, and with null once all is still. */
    onEvent: (ear) => ears.add(ear),
    onEventStart: (ear) => starts.add(ear),
    onCard: (fn) => (showCard = fn),
    choose: (id) => (chosen = id),
    clear() {
      scene3d.lean(null);
      for (const god of [...gods.values(), ...doubles]) removeGod(god);
      ground.clear();
      loose.clear();
      shown = null;
    },
    /** Clears the table for a game: whoever stood there goes up in light. */
    depart() {
      const leaving = [...gods.values()];
      for (const god of leaving) gods.delete(god.id);
      this.clear();
      for (const god of leaving)
        dissolve(god, 1, 0.5 + Math.random() * 0.4).then(() => removeGod(god));
    },
    /** Where the label of a god belongs, in the world. */
    headOf(god) {
      const more = { artemis: 0.16, hermes: 0.28 }[god.id] ?? 0; // bow and staff rise above their heads
      return god.node.position.clone().add(new THREE.Vector3(0, god.fallen ? 0.55 : god.lift + 1.92 + more, 0));
    },
    aim: createAim(scene3d, (hex) => {
      const god = [...gods.values()].find((g) => g.hex === hex && !g.fallen);
      return god ? god.node.position.clone().setY(god.lift + 0.95) : null;
    }),
    /** The god whose figure or rings a ray hits first, of those that `may` be meant, or null. */
    pick(ray, may = () => true) {
      let best = null;
      let near = Infinity;
      const hit = new THREE.Vector3();
      for (const god of gods.values()) {
        if (!may(god)) continue;
        const top = god.fallen ? 0.4 : god.lift + 1.5;
        const cylinder = new THREE.Box3(
          new THREE.Vector3(-0.42, 0, -0.42).add(god.node.position),
          new THREE.Vector3(0.42, top, 0.42).add(god.node.position),
        );
        if (!ray.intersectBox(cylinder, hit)) continue;
        const d = hit.distanceTo(ray.origin);
        if (d < near) [best, near] = [god, d];
      }
      return best;
    },
    neighbours: NEIGHBOURS,
  };
}
