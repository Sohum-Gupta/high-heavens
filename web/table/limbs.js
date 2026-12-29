// Bodies that move: turns stances (rigs.js) into the places of the bones, lets
// capes swing after, and knows where every point of a figure is.
import * as THREE from "three";
import { RIGS } from "./rigs.js";

const V = (list) => new THREE.Vector3(...list);
const [q, e, a, b] = [new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()];
const [one, there, back] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const RAD = Math.PI / 180;
/** Turns the axes x, y, z so that z points along `way` and y as near to `face` as it can. */
const frame = (way, face) => {
  const z = way.clone().normalize();
  const x = face.clone().cross(z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
};
const ease = (n) => n * n * (3 - 2 * n);

/** The turns of all bones for a stance, each against the bone it hangs on. */
function turnsOf(bones, stance) {
  const full = []; // as the chest or the hips see it
  const all = bones.map(({ name, way, face, parent }, i) => {
    const want = stance[name];
    // The chest itself does not count: what hangs on it is told as it sees it.
    const held = parent >= 0 && bones[parent].way ? full[parent] : new THREE.Quaternion();
    const turn = new THREE.Quaternion();
    if (want?.length === 6) {
      // Where it points, and where its face looks.
      turn.copy(held).invert().multiply(frame(V(want.slice(0, 3)), V(want.slice(3)))).multiply(frame(way, face).invert());
    } else if (want && way) {
      a.copy(way).applyQuaternion(held);
      turn.copy(held).invert().multiply(q.setFromUnitVectors(a, b.set(...want).normalize())).multiply(held);
    } else if (want) turn.setFromEuler(e.set(want[0] * RAD, want[1] * RAD, want[2] * RAD, "YXZ"));
    full[i] = held.clone().multiply(turn);
    return turn;
  });
  // A spear may slide through the hand, towards its point.
  return Object.assign(all, { slide: stance.slide ?? 0 });
}

/**
 * The string of a bow. A rig with one says
 *   string: { ends: [[point, bone], [point, bone]], nock: [point, bone], flex, slack }
 * Its bones are string1, string and string2: the ends and the middle. The middle is
 * in the hand (the bone of `nock`) as far as it is `held`, or else straight between the
 * ends. Bones bowU and bowD, the arms of the bow, spring by `flex` when it is let go.
 * With `slack` there is no string to be seen until it is `shown`.
 */
function createString({ string: { ends, nock, flex = 0, slack = false } }, at) {
  const [up, down] = ends.map(([point]) => V(point));
  const middle = V(nock[0]);
  const bow = { held: slack ? 0 : 1, shown: !slack };
  const axis = up.clone().sub(down).cross(up.clone().add(down).multiplyScalar(0.5).sub(middle)).normalize();
  const [x, y, hand] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return Object.assign(bow, {
    reset: () => Object.assign(bow, { held: slack ? 0 : 1, shown: !slack }),
    bend(small) {
      const by = flex * (1 - bow.held);
      if (!flex) return;
      small[at.bowU] = () => e.setFromQuaternion(q.setFromAxisAngle(axis, -by));
      small[at.bowD] = () => e.setFromQuaternion(q.setFromAxisAngle(axis, by));
    },
    place(holds) {
      x.copy(up).applyMatrix4(holds[at[ends[0][1]]]);
      y.copy(down).applyMatrix4(holds[at[ends[1][1]]]);
      if (!bow.shown) {
        for (const name of ["string1", "string", "string2"]) holds[at[name]].makeScale(0, 0, 0).setPosition(x);
        return;
      }
      hand.copy(middle).applyMatrix4(holds[at[nock[1]]]);
      x.add(y).multiplyScalar(0.5).lerp(hand, bow.held).sub(middle);
      holds[at.string].makeTranslation(x.x, x.y, x.z);
    },
  });
}

const STANCES = ["wind", "strike", "follow", "draw", "loose", "hurt", "call"];

/** A body for a god, or null when it is one solid piece. */
export function createLimbs(id) {
  const rig = RIGS[id];
  if (!rig) return null;
  const bones = rig.bones.map(({ name, on, joint, way, face }) => ({
    name, joint: V(joint), way: way ? V(way).normalize() : null, face: face ? V(face) : null,
    parent: rig.bones.findIndex((other) => other.name === on),
  }));
  const at = Object.fromEntries(bones.map(({ name }, i) => [name, i]));
  const still = Object.assign(bones.map(() => new THREE.Quaternion()), { slide: 0 });
  const stances = { rest: still, ...Object.fromEntries(STANCES.map((name) => [name, turnsOf(bones, rig[name] ?? {})])) };
  for (const [name, turns] of Object.entries(rig.more ?? {})) stances[name] = turnsOf(bones, turns);
  const copy = (turns) => Object.assign(turns.map((turn) => turn.clone()), { slide: turns.slide });
  const now = copy(still);
  const holds = bones.map(() => new THREE.Matrix4());
  /** What the shader gets: the same, in the measure of the packed model. */
  const uniform = { value: bones.map(() => new THREE.Matrix4()) };
  const fit = new THREE.Matrix4();
  const unfit = new THREE.Matrix4();
  let armed = rig.sheathed ? 0 : 1; // 0 while the weapon is not in the hand
  let long = 1; // a bone called "tail" shrinks into the hand while the god is not at rest
  let rested = true;
  let move = null;
  const cord = rig.string && createString(rig, at);
  const cape = { x: 0, z: 0, vx: 0, vz: 0, seen: null, speed: new THREE.Vector3(), yaw: 0 };
  const hits = rig.hits ?? "weapon"; // the bone that touches the enemy
  // What hangs: how much each piece of cloth swings.
  const cloths = bones.flatMap(({ name }, i) => {
    const [, kind, n] = /^(cape|cloth|hair)(\d)/.exec(name) ?? [];
    return kind ? [{ i, much: rig.swing?.[name] ?? { cape: 1, cloth: 0.45, hair: 0.3 }[kind], end: n !== "1" }] : [];
  });
  const extra = new THREE.Quaternion();
  const own = Math.random() * 7;

  /** The turns as the whole figure sees them. */
  const wholly = (turns) => {
    const list = [];
    turns.forEach((turn, i) => list.push(bones[i].parent >= 0 ? list[bones[i].parent].clone().multiply(turn) : turn.clone()));
    return list;
  };
  const whole = wholly(now);

  // How low each foot of those who stand on the ground is at rest.
  const feet = (rig.feet ?? []).map(([point, name]) => ({ point: V(point), i: at[name] }));
  /** Puts the bones where the turns say. `more(i)` may add a turn. */
  function hang(turns, out, more = null) {
    bones.forEach(({ joint, parent }, i) => {
      q.copy(turns[i]);
      if (more) q.multiply(more(i));
      one.makeRotationFromQuaternion(q);
      a.copy(joint).applyQuaternion(q);
      one.setPosition(joint.x - a.x, joint.y - a.y, joint.z - a.z);
      if (i === at.weapon && rig.slip) {
        // The further it leaves its painted place, the more it slips through the hand.
        const far = ease(Math.min(1, 1.6 * Math.acos(Math.min(1, Math.abs(turns[i].w)))));
        one.multiply(back.makeTranslation(...a.copy(bones[i].way).multiplyScalar(rig.slip * far)));
      }
      if (i === at.weapon && turns.slide) one.multiply(there.makeTranslation(a.copy(bones[i].way).multiplyScalar(turns.slide)));
      if (parent < 0) out[i].copy(one);
      else out[i].multiplyMatrices(out[parent], one);
    });
    if (feet.length) {
      // With bent knees the body sinks until a foot is on the ground.
      const down = Math.min(...feet.map(({ point, i }) => a.copy(point).applyMatrix4(out[i]).y)) - Math.min(...feet.map(({ point }) => point.y));
      for (const hold of out) hold.elements[13] -= down;
    }
    return out;
  }

  const limbs = {
    rig,
    uniform,
    stances,
    get armed() {
      return armed > 0;
    },
    /**
     * Takes the weapon out of the hand, or puts it back. One that is `sheathed` is
     * drawn and put away: while it is in the hand, that other bone is not seen.
     */
    arm: (yes) => (armed = yes ? 1 : 0),
    /** The string of a bow, for those who have one (see createString). */
    cord,
    /** The model is packed in other measures; `matrix` unpacks it. */
    fits(matrix) {
      fit.copy(matrix);
      unfit.copy(matrix).invert();
    },
    /**
     * Goes to a stance, or to a list of turns, over `run` (see effects.js). A bone
     * that a stance leaves out goes to rest, unless `keep` is set.
     */
    to(run, stance, seconds, { keep = false, how = ease } = {}) {
      const end = typeof stance === "string" ? stances[stance] : stance;
      rested = end === still;
      const named = typeof stance === "string" ? (rig[stance] ?? rig.more?.[stance]) : null;
      // On the way a bone turns as the whole figure sees it, not as the bone it
      // hangs on does: so a spear that points at the enemy keeps pointing there.
      const from = wholly(now);
      const goal = wholly(end);
      const mine = (move = {});
      const slid = now.slide;
      return run(seconds, (n) => {
        if (move !== mine) return;
        now.slide = slid + ((end.slide ?? 0) - slid) * n;
        now.forEach((turn, i) => {
          const { parent, name } = bones[i];
          if (!(keep && named && !named[name])) {
            turn.slerpQuaternions(from[i], goal[i], Math.min(1.25, n));
            if (parent >= 0) turn.premultiply(q.copy(whole[parent]).invert());
          }
          if (parent >= 0) whole[i].multiplyQuaternions(whole[parent], turn);
          else whole[i].copy(turn);
        });
      }, how);
    },
    /** Where a corner of the packed model is now, still in its own measure. */
    held(corner, index, weight, i) {
      b.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const much = weight.getComponent(i, k);
        if (much) b.addScaledVector(a.copy(corner).applyMatrix4(uniform.value[index.getComponent(i, k)]), much);
      }
      return corner.copy(b);
    },
    /** Back to rest after a move that was cut short. */
    settle(run) {
      armed = rig.sheathed ? 0 : 1;
      cord?.reset();
      if (now.slide || now.some((turn) => Math.abs(turn.w) < 0.9999)) limbs.to(run, "rest", 0.3);
    },
    /** Lets everything hang as the painting has it, at once. */
    still() {
      move = null;
      armed = rig.sheathed ? 0 : 1;
      long = 1;
      rested = true;
      cord?.reset();
      now.slide = 0;
      now.forEach((turn) => turn.identity());
    },
    /**
     * A stance with the arm that strikes lifted or lowered by an angle, and the
     * chest with it.
     */
    lifted(stance, angle) {
      const turns = copy(stances[stance]);
      if (rig.raise) {
        turns[at.chest].premultiply(q.setFromAxisAngle(a.set(...rig.raise).normalize(), -angle));
        return turns;
      }
      let arm = at[hits];
      while (bones[arm].parent >= 0 && !bones[arm].name.startsWith("upper")) arm = bones[arm].parent;
      if (!bones[arm].name.startsWith("upper")) arm = at[hits]; // it is in no hand
      turns[arm].premultiply(q.setFromAxisAngle(a.set(1, 0, 0), -angle * 0.75));
      turns[at.chest].multiply(q.setFromAxisAngle(a.set(1, 0, 0), -angle * 0.25));
      return turns;
    },
    /** Where a point that a bone holds is in the model, in a stance or now. */
    where(point, name = hits, turns = null, out = new THREE.Vector3()) {
      const all = turns ? hang(turns, limbs.spare ??= bones.map(() => new THREE.Matrix4())) : holds;
      return out.set(...point).applyMatrix4(all[at[name]]);
    },
    /**
     * Once for every picture. `speed` is how fast the figure moves, `yaw` where it
     * faces; the cape hangs behind both.
     */
    tick(dt, time, place, yaw, { calm = false, stone = 0 } = {}) {
      const alive = calm ? 0 : 1 - stone;
      cape.seen ??= { at: place.clone(), yaw };
      const step = Math.max(dt, 0.001);
      a.copy(place).sub(cape.seen.at).divideScalar(step);
      let turned = (yaw - cape.seen.yaw) / step;
      cape.seen.at.copy(place);
      cape.seen.yaw = yaw;
      if (a.length() > 22) a.set(0, 0, 0); // it is suddenly elsewhere
      if (Math.abs(turned) > 30) turned = 0;
      cape.speed.lerp(a, 1 - Math.exp(-dt * 14));
      // As the figure sees it: its own front and side.
      const front = cape.speed.x * Math.sin(yaw) + cape.speed.z * Math.cos(yaw);
      const side = cape.speed.x * Math.cos(yaw) - cape.speed.z * Math.sin(yaw);
      e.setFromQuaternion(now[at.chest], "YXZ");
      const wantX = Math.max(-0.08, Math.min(1, front * 0.13 - e.x * 0.7 - cape.speed.y * 0.07 + Math.abs(turned) * 0.02)) * alive;
      const wantZ = Math.max(-0.4, Math.min(0.4, -side * 0.08 - turned * 0.025 - e.y * 0.12)) * alive;
      cape.vx += ((wantX - cape.x) * 90 - cape.vx * 9) * Math.min(dt, 0.03);
      cape.vz += ((wantZ - cape.z) * 90 - cape.vz * 9) * Math.min(dt, 0.03);
      cape.x = Math.max(-0.1, Math.min(1.1, cape.x + cape.vx * Math.min(dt, 0.03)));
      cape.z += cape.vz * Math.min(dt, 0.03);
      const breath = Math.sin(time * 1.5 + own) * alive;
      const wind = (Math.sin(time * 1.9 + own) * 0.6 + Math.sin(time * 3.1 + own * 2) * 0.4) * alive;
      const slow = Math.sin(time * 0.43 + own * 3) * alive;
      const lag = Math.max(-0.5, Math.min(0.5, front * 0.05)) * alive;
      const small = {
        [at.chest]: () => e.set(breath * 0.012, slow * 0.02, 0),
        [at.head]: () => e.set(-breath * 0.01, slow * 0.07, 0),
        [at.upperR]: () => e.set(breath * 0.022 + lag, 0, -breath * 0.012),
        [at.upperL]: () => e.set(breath * 0.02 + lag, 0, breath * 0.014),
      };
      for (const { i, much, end } of cloths)
        small[i] = end
          ? () => e.set((cape.x * 0.7 + 0.035 + 0.035 * wind) * much, 0, (cape.z * 0.7 + 0.015 * wind) * much)
          : () => e.set((cape.x * 0.55 + 0.012 * wind) * much, 0, cape.z * 0.5 * much);
      const want = rested && armed ? 1 : 0;
      long += Math.max(-dt * 9, Math.min(dt * 5, want - long));
      cord?.bend(small);
      hang(now, holds, (i) => (small[i] ? extra.setFromEuler(small[i]()) : extra.identity()));
      cord?.place(holds);
      holds.forEach((hold, i) => {
        if (armed ? i === at[rig.sheathed] : i === at.weapon) there.makeScale(0, 0, 0).setPosition(bones[i].joint);
        else if (i === at.tail && long < 1) there.makeScale(long, long, long).setPosition(a.copy(bones[i].joint).multiplyScalar(1 - long));
        else there.identity();
        uniform.value[i].multiplyMatrices(unfit, back.multiplyMatrices(hold, there)).multiply(fit);
      });
    },
  };
  hang(now, holds);
  return limbs;
}
