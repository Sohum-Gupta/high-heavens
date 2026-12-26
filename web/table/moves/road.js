// The way from one hex to another: over which hexes it goes, and how a statue
// gets along it. The ways of single gods are in step.js.
import * as THREE from "three";
import { BASES, NEIGHBOURS, distance } from "../../../game/board.js";
import { CARDS } from "../../../game/cards.js";
import { smooth } from "../effects.js";

const flat = (from, to) => to.clone().sub(from).setY(0);
const mix = (a, b, n) => a + (b - a) * n;

/**
 * The hexes a god walks over to `to`, the last one included. The record only
 * says where a move ends, so this looks for the shortest way that the rules
 * allow and that crushes exactly the fallen in `crushed`; of several, the
 * straightest. Without one, as for a god that flies, it is a straight line.
 */
export function findWay(t, god, to, crushed = []) {
  const from = god.hex;
  const blocked = new Set([...BASES, ...t.ground.keys()]);
  const holders = [];
  const lying = new Map();
  for (const other of t.gods.values()) {
    if (other === god) continue;
    if (other.fallen) lying.set(other.hex, other.id);
    else {
      blocked.add(other.hex);
      if (other.seat !== god.seat && CARDS[other.id].holds) holders.push(other.hex);
    }
  }
  blocked.delete(from);
  blocked.delete(to);
  const a = t.placeOf(from);
  const line = flat(a, t.placeOf(to));
  const long = line.length() || 1;
  const aside = (hex) => {
    const p = t.placeOf(hex);
    return Math.abs((p.x - a.x) * line.z - (p.z - a.z) * line.x) / long;
  };
  const wanted = new Set(crushed);
  let best = null;
  const look = (way, left, cost) => {
    if (best && cost >= best.cost) return;
    const at = way.at(-1) ?? from;
    if (!left) {
      if (at === to && crushed.every((hex) => way.includes(hex))) best = { way: [...way], cost };
      return;
    }
    if (distance(at, to) > left) return;
    for (const next of NEIGHBOURS[at]) {
      if (blocked.has(next) || (lying.has(next) && !wanted.has(next))) continue;
      if (holders.some((hex) => NEIGHBOURS[hex].includes(at) && !NEIGHBOURS[hex].includes(next))) continue;
      way.push(next);
      look(way, left - 1, cost + aside(next) ** 2 + 0.001);
      way.pop();
    }
  };
  for (let steps = Math.max(1, distance(from, to)); steps <= 7 && !best; steps++) look([], steps, 0);
  return best?.way ?? [...crushed.filter((hex) => hex !== to), to];
}

/** A way over the table, from where something is now through all `places`. */
export function roadOf(from, places) {
  const spots = [from.clone(), ...places];
  const curve = new THREE.CatmullRomCurve3(spots, false, "centripetal");
  const count = places.length;
  const end = spots.at(-1);
  const clamp = (n) => Math.min(1, Math.max(0, n));
  return {
    spots,
    count,
    end,
    far: spots.slice(1).reduce((sum, spot, i) => sum + spot.distanceTo(spots[i]), 0),
    /** Where one is after a part of the way, 0 to 1; the hexes lie at even parts. */
    at: (n) => curve.getPoint(clamp(n)),
    /** Which way one looks there. */
    dir: (n) => {
      const a = clamp(n);
      return flat(curve.getPoint(Math.max(0, a - 0.02)), curve.getPoint(Math.min(1, a + 0.02))).normalize();
    },
  };
}
/** Longer ways take longer, but not as much longer. */
export const lasting = (road, first, more) => first + more * road.count ** 0.85;

/** Lets every hex light up as the god comes to it. */
function lights(t, god, road) {
  let next = 1;
  return (n) => {
    while (next <= road.count && n >= (next - 0.35) / road.count) t.tread(road.spots[next++], god.style.color);
  };
}

/** Turns and leans a god into the way it goes. */
function steer(t, god, road, { lean = 0, turn = 0.8 }) {
  // From here on the way says how it stands, and no older movement does.
  const own = {};
  if (lean) god.last.bx = god.last.bz = own;
  if (turn) god.last.yaw = own;
  let before = t.clock();
  return (n) => {
    const dt = t.clock() - before;
    before += dt;
    const near = 1 - Math.exp(-dt * 15);
    const dir = road.dir(n);
    if (lean) {
      god.pose.bx = mix(god.pose.bx, dir.x * lean, near);
      god.pose.bz = mix(god.pose.bz, dir.z * lean, near);
    }
    if (!turn) return;
    let by = Math.atan2(dir.x, dir.z) - god.facing;
    by = Math.atan2(Math.sin(by), Math.cos(by));
    // Whoever has nearly turned its back does not spin round to the other side.
    if (Math.abs(by) > 2.4 && Math.abs(god.pose.yaw) > 0.5 && by * god.pose.yaw < 0) by += Math.PI * 2 * Math.sign(god.pose.yaw);
    god.pose.yaw = mix(god.pose.yaw, by * turn, near);
  };
}

/** Takes a god along the way in one go: it glides, or flies `high`. */
export function glide(t, god, road, seconds, { high = 0, ease = smooth, each = null, lit = true, ...how } = {}) {
  const light = lit ? lights(t, god, road) : () => {};
  const turn = steer(t, god, road, how);
  god.settled = false;
  return t.run(seconds, (n) => {
    god.node.position.copy(road.at(n));
    god.node.position.y += Math.sin(n * Math.PI) * high;
    turn(n);
    light(n);
    each?.(god.node.position, n);
  }, ease);
}

/**
 * Takes a god along the way on its feet. It is a statue, so it comes along as
 * one would walk a statue: from edge to edge, or in bounds.
 *   per      steps for every hex
 *   each     seconds for a step
 *   high     how high it lifts its foot
 *   rock     how far it tips to one side and the other
 *   pitch    how far it tips ahead in a bound
 *   ground   which part of a step it stands still
 *   deep     how far it gives in when it comes down
 *   touch    called with the place for each step but the last
 */
export function walk(t, god, road, { per = 1, each = 0.3, high = 0.4, rock = 0, pitch = 0, ground = 0.2, deep = 0.07, touch = null, along = null, base = null, ...how } = {}) {
  const steps = Math.max(1, Math.round(road.count * per));
  const light = lights(t, god, road);
  const turn = steer(t, god, road, how);
  god.settled = false;
  god.last.squash = god.last.rx = god.last.rz = {};
  let down = 0;
  // On a long way it gets into its stride.
  return t.run(steps * each * road.count ** -0.22, (n) => {
    const i = Math.min(steps - 1, Math.floor(n * steps));
    const last = i === steps - 1;
    const p = n * steps - i;
    const air = last ? 1 : 1 - ground;
    const q = Math.min(1, p / air);
    // On the ground it still leans on, so that nothing stops dead between two steps.
    const on = last ? q : p < air ? q * 0.93 : 0.93 + ((p - air) / ground) * 0.07;
    const gone = (i + on) / steps;
    const { position } = god.node;
    position.copy(road.at(gone));
    position.y += 4 * q * (1 - q) * high + (base?.(gone) ?? 0);
    const dir = road.dir(gone);
    const side = Math.sin(q * Math.PI) * (typeof rock === "function" ? rock(i) : rock * (i % 2 ? 1 : -1));
    const ahead = pitch * Math.sin(q * Math.PI * 2) * -1;
    god.pose.rx = -dir.z * side + dir.x * ahead;
    god.pose.rz = dir.x * side + dir.z * ahead;
    god.pose.squash = p > air ? deep * Math.sin(((p - air) / ground) * Math.PI) : -deep * 0.6 * Math.sin(q * Math.PI);
    turn(gone);
    light(gone);
    along?.(position, gone);
    if (!last && p >= air && down <= i) {
      down = i + 1;
      touch?.(road.at((i + 1) / steps), i);
    }
  });
}
