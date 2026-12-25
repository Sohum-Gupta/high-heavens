// Shows a game on the table: where the gods stand, on how many rings, and what
// happens to them. `show(view)` gets there step by step from what was shown
// before, by acting out the new lines of the game's record.
import * as THREE from "three";
import { BASES, NEIGHBOURS } from "../../game/board.js";
import { CARDS } from "../../game/cards.js";
import { COLORS, createBoard, placeOf } from "./board.js";
import { createEffects, outBack, smooth } from "./effects.js";
import { createFigure, life } from "./figures.js";

const RING = 0.092;
const RINGS = {
  poison: { color: 0x55c638, emissive: 0x174a08 },
  health: { color: 0x9c0d14, emissive: 0x1c0102 },
  attack: { color: 0xff8a1f, emissive: 0x5a2400 },
  armor: { color: 0xc9d2de, metalness: 0.95, roughness: 0.22 },
  black: { color: 0x15131b, roughness: 0.18, emissive: 0x100818 },
  arch: { color: 0xf5f0e4, roughness: 0.4 },
};
const MOST = 130;
/** What a god's shot looks like. */
const SHOTS = {
  thor: "bolt",
  zeus: "bolt",
  magni: "bolt",
  loki: { color: 0x6dff8a },
  hel: { color: 0xb98bff },
  hades: { color: 0xb14bff },
  odin: { color: 0x9fe0ff, big: 0.17, arc: 0.3 },
  tyr: { color: 0x9fe0ff, arc: 0.3 },
  hodr: { color: 0x8fb8ff, arc: 0.9 },
  artemis: { color: 0xcfe8ff, arc: 0.9 },
  apollo: { color: 0xffd34d, arc: 0.9 },
  ares: { color: 0xff5a2a, big: 0.17 },
};

export function createStage(scene3d, { sound = () => {}, say = () => {} } = {}) {
  const { scene, onTick } = scene3d;
  const board = createBoard(scene3d);
  const effects = createEffects(scene3d);
  const { run } = effects;

  // --- rings -------------------------------------------------------------------
  const profile = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    profile.push(new THREE.Vector2(0.45 + Math.cos(a) * 0.12, Math.sin(a) * RING * 0.5));
  }
  const ringShape = new THREE.LatheGeometry(profile, 40);
  const rings = Object.fromEntries(
    Object.entries(RINGS).map(([kind, look]) => {
      const mesh = new THREE.InstancedMesh(
        ringShape,
        new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide, ...look }),
        MOST,
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return [kind, mesh];
    }),
  );
  const matrix = new THREE.Matrix4();
  /** The rings of a stack from the bottom up. */
  const stackOf = (x) =>
    ["arch", "trap", "poison", "health", "attack", "armor"]
      .flatMap((kind) => Array(x[kind] ?? 0).fill(kind === "trap" ? "black" : kind))
      .concat(x.disabled == null ? [] : ["black"]);

  // --- gods ----------------------------------------------------------------------
  const gods = new Map(); // id -> what is shown of a god
  const ground = new Map(); // hex -> chips lying there
  let homes = [30, 30];

  function addGod(id, seat, hex) {
    const { pantheon } = CARDS[id];
    const node = new THREE.Group();
    const figure = createFigure(id, pantheon);
    node.add(figure);
    node.position.copy(placeOf(hex));
    figure.rotation.y = seat === 0 ? 0.55 : -0.55;
    scene.add(node);
    const god = {
      id, seat, hex, node, figure,
      health: 0, poison: 0, armor: 0, attack: 0, disabled: null, fallen: false,
      lift: 0, // how high the figure stands now
      tilt: 0,
      gone: 0, // how far it has dissolved
      bump: new THREE.Vector3(),
    };
    gods.set(id, god);
    return god;
  }
  function removeGod(god) {
    scene.remove(god.node);
    god.figure.traverse((part) => part.isMesh && part.material.dispose());
    gods.delete(god.id);
  }

  let chosen = null;
  onTick((dt, time) => {
    life.value = time;
    const count = Object.fromEntries(Object.keys(rings).map((kind) => [kind, 0]));
    const put = (at, stack, bend = 0) =>
      stack.forEach((kind, i) => {
        if (count[kind] >= MOST) return;
        matrix.makeTranslation(at.x + Math.sin(i * 2.4) * 0.008 + bend * i, at.y + RING * (i + 0.5) + 0.004, at.z + Math.cos(i * 1.7) * 0.008);
        rings[kind].setMatrixAt(count[kind]++, matrix);
      });
    for (const god of gods.values()) {
      const lying = ground.get(god.hex);
      const stack = [...(lying && god.settled ? stackOf(lying) : []), ...stackOf(god)];
      const height = god.fallen ? (lying ? stackOf(lying).length * RING : 0) : stack.length * RING;
      god.lift += (height - god.lift) * Math.min(1, dt * 11);
      god.tilt += ((god.fallen ? 1 : 0) - god.tilt) * Math.min(1, dt * 7);
      const { figure, node } = god;
      const hop = god.id === chosen && !god.fallen ? 0.05 + Math.sin(time * 3.4) * 0.035 : 0;
      figure.position.set(-0.62 * god.tilt * (god.seat ? -1 : 1), god.lift + hop + 0.16 * god.tilt, 0).add(god.bump);
      figure.rotation.z = god.tilt * 1.42 * (god.seat ? -1 : 1);
      if (!god.fallen) put(node.position, stack.slice(lying && god.settled ? stackOf(lying).length : 0).length ? stack : []);
    }
    for (const [hex, lying] of ground) {
      const held = [...gods.values()].some((g) => g.hex === hex && g.settled && !g.fallen);
      if (!held) put(placeOf(hex), stackOf(lying));
    }
    for (const [kind, mesh] of Object.entries(rings)) {
      mesh.count = count[kind];
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  // --- acting out the record -------------------------------------------------------
  const high = (hex) => {
    const god = [...gods.values()].find((g) => g.hex === hex && !g.fallen);
    return placeOf(hex).setY((god ? god.lift : 0) + (god ? 0.85 : 0.5));
  };
  const change = (hex, kind, n) => {
    const lying = { ...(ground.get(hex) ?? { armor: 0, attack: 0, trap: 0, arch: 0 }) };
    lying[kind] = Math.max(0, lying[kind] + n);
    if (Object.values(lying).some(Boolean)) ground.set(hex, lying);
    else ground.delete(hex);
  };
  const tell = (at, text, kind) => say(at, text, kind);
  async function vanish(god, color) {
    if (!god) return;
    effects.burst(god.node.position.clone().setY(0.4), { count: 70, color, force: 1.2, up: 3, fall: -1, life: 1.1 });
    sound("perish");
    await run(0.4, (t) => god.node.scale.setScalar(1 - t * 0.98), smooth);
    removeGod(god);
  }
  const colorOf = (seat) => (seat === 0 ? COLORS.norse : COLORS.greek);

  let casting = null; // the power being played, for the looks of what follows
  const acts = {
    async turn({ seat }) {
      casting = null;
      sound("turn");
      effects.wave(placeOf(BASES[seat]), colorOf(seat), 3, 1);
    },
    async invoke({ god: id, seat, hex }) {
      const at = placeOf(hex);
      const god = gods.get(id) ?? addGod(id, seat, hex);
      god.node.visible = false;
      await Promise.race([god.figure.userData.ready, run(1.5)]);
      sound("invoke");
      effects.beam(at, colorOf(seat), 1.15);
      await run(0.22);
      god.node.visible = true;
      god.settled = true;
      await run(0.42, (t) => (god.bump.y = (1 - t) * 4.5), (t) => t * t);
      god.bump.y = 0;
      sound("land");
      effects.wave(at, colorOf(seat), 1.6);
      effects.burst(at, { count: 30, color: colorOf(seat), force: 2 });
      const { health } = CARDS[id];
      for (let i = 0; i < health; i++) {
        god.health += 1;
        await run(0.035);
      }
      for (const [kind, n] of Object.entries(CARDS[id].needs ?? {})) god[kind] = n;
      await run(0.15);
    },
    async step({ god: id, to }) {
      const god = gods.get(id);
      if (!god) return;
      const from = god.node.position.clone();
      const end = placeOf(to);
      const far = from.distanceTo(end);
      god.settled = false;
      sound("move");
      await run(0.24 + far * 0.055, (t) => {
        god.node.position.lerpVectors(from, end, t);
        god.node.position.y = Math.sin(t * Math.PI) * (0.35 + far * 0.08);
      }, smooth);
      god.hex = to;
      god.settled = true;
      sound("land");
      effects.burst(end, { count: 10, color: 0xbfc8dd, force: 1, up: 0.5, big: 0.05, life: 0.4 });
    },
    async swap({ god: a, with: b }) {
      const [one, two] = [gods.get(a), gods.get(b)];
      const [p, q] = [one.node.position.clone(), two.node.position.clone()];
      sound("magic");
      effects.beam(p, 0xffe08a, 0.9);
      effects.beam(q, 0xffe08a, 0.9);
      await run(0.5, (t) => {
        one.node.position.lerpVectors(p, q, t).setY(Math.sin(t * Math.PI) * 1.4);
        two.node.position.lerpVectors(q, p, t).setY(Math.sin(t * Math.PI) * 0.8);
      }, smooth);
      [one.hex, two.hex] = [two.hex, one.hex];
    },
    async attack({ god: id, hex, how }) {
      const god = gods.get(id);
      if (!god) return;
      const target = high(hex);
      const aim = placeOf(hex).sub(god.node.position).setY(0);
      const far = aim.length();
      aim.normalize();
      turnTo(god, aim);
      if (how === "melee") {
        sound("swing");
        await run(0.17, (t) => god.bump.copy(aim).multiplyScalar(-0.18 * t), smooth);
        await run(0.1, (t) => god.bump.copy(aim).multiplyScalar(-0.18 + (far - 0.55) * t));
        sound("hit");
        effects.burst(target, { count: 45, color: 0xffc27a, force: 3 });
        effects.shine(target, 0xffc27a, 0.8);
        scene3d.shake(0.45);
        run(0.28, (t) => god.bump.copy(aim).multiplyScalar((far - 0.73) * (1 - t)), smooth);
      } else {
        const from = god.node.position.clone().setY(god.lift + 1.15);
        const shot = SHOTS[id] ?? {};
        await run(0.12, (t) => god.bump.copy(aim).multiplyScalar(-0.12 * Math.sin(t * Math.PI)));
        god.bump.set(0, 0, 0);
        if (shot === "bolt") {
          sound("bolt");
          effects.bolt(target, { from });
          await run(0.1);
        } else {
          sound("shoot");
          await effects.missile(from, target, shot);
        }
        sound("hit");
        effects.burst(target, { count: 40, color: shot.color ?? 0xa9d4ff, force: 2.6 });
        scene3d.shake(0.35);
      }
      await run(0.06);
    },
    async damage({ god: id, hex, n }) {
      const god = gods.get(id);
      if (!god) return;
      const at = high(hex);
      tell(at, n ? `−${n}` : "Blocked", n ? "hurt" : "block");
      if (casting) effects.burst(at, { count: 24, color: 0xffa060, force: 2.2 });
      if (!n) return void sound("block");
      god.health = Math.max(0, god.health - n);
      effects.burst(god.node.position.clone().setY(god.lift * 0.6), { count: 8 + n * 5, color: 0xff2a2a, force: 1.8, up: 1.4, big: 0.08 });
      run(0.3, (t) => (god.bump.x = Math.sin(t * 26) * 0.07 * (1 - t)));
      await run(0.13);
    },
    async poisoned({ god: id, n }) {
      const god = gods.get(id);
      if (!god) return;
      sound("poison");
      tell(high(god.hex), `−${n}`, "poison");
      god.health = Math.max(0, god.health - n);
      effects.burst(god.node.position.clone().setY(0.5), { count: 30, color: 0x6bff4a, force: 0.9, up: 1.6, fall: 0 });
      await run(0.4);
    },
    async heal({ god: id, n }) {
      const god = gods.get(id);
      if (!god) return;
      sound("heal");
      god.fallen = false;
      god.health += n;
      tell(high(god.hex), `+${n}`, "heal");
      effects.burst(god.node.position.clone().setY(0.3), { count: 40, color: 0xffe28a, force: 0.7, up: 2.4, fall: -1 });
      await run(0.45);
    },
    async fall({ god: id }) {
      const god = gods.get(id);
      if (!god) return;
      sound("fall");
      for (const kind of ["armor", "attack"]) if (god[kind]) change(god.hex, kind, god[kind]);
      Object.assign(god, { health: 0, poison: 0, armor: 0, attack: 0, disabled: null, fallen: true });
      scene3d.shake(0.4);
      await run(0.4);
      effects.burst(god.node.position.clone().setY(0.1), { count: 24, color: 0xb9bfd4, force: 1.6, up: 0.6, life: 0.5 });
      await run(0.1);
    },
    async perish({ god: id }) {
      await vanish(gods.get(id), 0xcfd8ff);
    },
    async consume({ by }) {
      effects.beam(gods.get(by).node.position, 0xff7a3a, 0.8);
      sound("magic");
    },
    async base({ seat, n }) {
      if (!n) return;
      const at = placeOf(BASES[seat]);
      const home = board.homes[seat];
      homes[seat] -= n;
      tell(at.clone().setY(1.7), `−${n}`, "hurt");
      sound("crash");
      scene3d.shake(0.5 + n * 0.06);
      effects.burst(at.clone().setY(0.8), { count: 30 + n * 8, color: 0xffa04a, force: 2.8 });
      await run(0.3, (t) => home.position.copy(at).setX(at.x + Math.sin(t * 40) * 0.05 * (1 - t)));
      home.position.copy(at);
    },
    async mend({ seat, n }) {
      const at = placeOf(BASES[seat]);
      homes[seat] += n;
      sound("heal");
      tell(at.clone().setY(1.7), `+${n}`, "heal");
      await effects.beam(at, 0xffe28a, 0.9);
    },
    async break({ what, hex, n }) {
      sound("crash");
      change(hex, what, -n);
      effects.burst(placeOf(hex).setY(0.3), { count: 26, color: what === "trap" ? 0x9a7bff : 0xf5e7c8, force: 2.4 });
      await run(0.2);
    },
    async trap({ hex, n }) {
      sound("trap");
      effects.wave(placeOf(hex), 0x9a7bff, 1.3);
      change(hex, "trap", n);
      await run(0.35);
    },
    async build({ hex, n }) {
      sound("land");
      change(hex, "arch", n);
      effects.wave(placeOf(hex), 0xffe9bf, 1.4);
      scene3d.shake(0.25);
      await run(0.4);
    },
    async disable({ god: id }) {
      const god = gods.get(id);
      if (!god) return;
      sound("trap");
      god.disabled = 0;
      effects.burst(high(god.hex), { count: 36, color: 0x9a7bff, force: 1.3, up: 0.3, fall: 0 });
      tell(high(god.hex), "Disabled", "block");
      await run(0.35);
    },
    async poison({ god: id, n }) {
      const god = gods.get(id);
      if (!god) return;
      sound("poison");
      god.poison += n;
      effects.burst(god.node.position.clone().setY(0.4), { count: 26, color: 0x6bff4a, force: 1, up: 1.2, fall: 0 });
      await run(0.25);
    },
    async acquire({ god: id, hex, armor, attack }) {
      const god = gods.get(id);
      sound("take");
      change(hex, "armor", -armor);
      change(hex, "attack", -attack);
      god.armor += armor;
      god.attack += attack;
      effects.burst(high(god.hex), { count: 24, color: 0xffd9a0, force: 1.2 });
      await run(0.3);
    },
    async destroy({ hex }) {
      sound("crash");
      effects.burst(high(hex), { count: 34, color: 0xff8a1f, force: 2.4 });
      await run(0.25);
    },
    async steal({ god: id, by, hex }) {
      sound("take");
      await effects.missile(high(hex), high(gods.get(by)?.hex ?? hex), { color: 0xffe08a });
    },
    async give({ by, hex }) {
      sound("take");
      await effects.missile(high(gods.get(by)?.hex ?? hex), high(hex), { color: 0xffe08a });
    },
    async morph({ for: old, hex, god: id }) {
      sound("magic");
      const at = placeOf(hex);
      effects.beam(at, 0x7dff9a, 1);
      const before = gods.get(old);
      const { seat } = before;
      if (gods.has(id)) removeGod(gods.get(id));
      removeGod(before);
      const loki = addGod(id, seat, hex);
      loki.settled = true;
      loki.health = CARDS[id].health;
      await run(0.6, (t) => (loki.figure.rotation.y = 0.55 + (1 - t) * 9), smooth);
    },
    async ability({ god: id }) {
      const god = gods.get(id);
      if (!god) return;
      sound("magic");
      effects.burst(high(god.hex), { count: 40, color: colorOf(god.seat), force: 1.4, up: 1, fall: 0 });
      effects.shine(high(god.hex), colorOf(god.seat), 0.8);
      await run(0.3);
    },
    async power({ card, seat }) {
      casting = card;
      sound("power");
      await play(card, seat);
    },
    async over() {
      sound("over");
      scene3d.flash(1);
    },
  };

  /** The looks of a power, before its effects land. */
  async function play(card, seat) {
    showCard(card, seat);
    await run(1.15);
    if (card === "thunderbolt") sound("bolt");
    if (/Earthquake/.test(card)) {
      sound("quake");
      scene3d.shake(1);
      await run(0.5);
    }
    if (card === "valkyrie") {
      for (const god of gods.values())
        if (!god.fallen) effects.bolt(high(god.hex), { color: 0xffd7a0, wide: 0.03 });
      sound("bolt");
      await run(0.2);
    }
  }
  let showCard = () => {};

  function turnTo(god, aim) {
    const from = god.figure.rotation.y;
    // The figures look straight out of their model, along +z.
    let by = Math.atan2(aim.x, aim.z) - from;
    by = Math.atan2(Math.sin(by), Math.cos(by)) * 0.8;
    run(0.16, (t) => (god.figure.rotation.y = from + by * t), smooth);
  }

  // --- getting there ---------------------------------------------------------------
  /** Puts everything where the view has it, without a word. */
  function settle(view) {
    for (const god of [...gods.values()]) if (!view.gods[god.id]) removeGod(god);
    for (const now of Object.values(view.gods)) {
      const god = gods.get(now.id) ?? addGod(now.id, now.seat, now.hex);
      const { hex, health, poison, armor, attack, disabled, fallen } = now;
      Object.assign(god, { hex, health, poison, armor, attack, disabled, fallen, settled: true });
      god.bump.set(0, 0, 0);
      god.node.visible = true;
      god.node.scale.setScalar(1);
      god.node.position.copy(placeOf(hex));
    }
    ground.clear();
    for (const [hex, lying] of Object.entries(view.ground)) ground.set(hex, { ...lying });
    homes = view.seats.map((p) => p.base);
  }

  let shown = null; // the last view that was acted out
  let wanted = null;
  let busy = false;
  /** New lines of the record, or null when the game was taken back or is new. */
  function news(view) {
    if (!shown) return null;
    const old = shown.log;
    if (view.log.length < old.length) return null;
    const same = old.every((e, i) => JSON.stringify(e) === JSON.stringify(view.log[i]));
    return same ? view.log.slice(old.length) : null;
  }
  async function follow() {
    if (busy) return;
    busy = true;
    while (wanted) {
      const view = wanted;
      wanted = null;
      const events = news(view);
      if (events && events.length < 60 && !document.hidden)
        for (const event of events) {
          effects.setSpeed(wanted ? 2.5 : 1);
          await acts[event.type]?.(event);
          for (const hear of ears) hear(event);
        }
      shown = view;
      settle(view);
      if (!wanted) for (const hear of ears) hear(null);
    }
    busy = false;
  }
  const ears = new Set();

  return {
    board,
    effects,
    gods,
    homes: () => homes,
    show(view) {
      wanted = view;
      return follow();
    },
    isBusy: () => busy,
    /** Calls back after every acted line, and with null once all is still. */
    onEvent: (ear) => ears.add(ear),
    onCard: (fn) => (showCard = fn),
    choose: (id) => (chosen = id),
    clear() {
      for (const god of [...gods.values()]) removeGod(god);
      ground.clear();
      shown = null;
    },
    /** Where the label of a god belongs, in the world. */
    headOf(god) {
      const more = { artemis: 0.16, hermes: 0.28 }[god.id] ?? 0; // bow and staff rise above their heads
      return god.node.position.clone().add(new THREE.Vector3(0, god.fallen ? 0.55 : god.lift + 1.92 + more, 0));
    },
    /** The god whose figure or rings a ray hits first, or null. */
    pick(ray) {
      let best = null;
      let near = Infinity;
      const middle = new THREE.Vector3();
      const hit = new THREE.Vector3();
      for (const god of gods.values()) {
        const top = god.fallen ? 0.4 : god.lift + 1.5;
        const cylinder = new THREE.Box3(
          new THREE.Vector3(-0.42, 0, -0.42).add(god.node.position),
          new THREE.Vector3(0.42, top, 0.42).add(god.node.position),
        );
        if (!ray.intersectBox(cylinder, hit)) continue;
        const d = hit.distanceTo(ray.origin);
        if (d < near) [best, near] = [god, d];
        cylinder.getCenter(middle);
      }
      return best;
    },
    neighbours: NEIGHBOURS,
  };
}
