// The things that fly over the table: hammers, spears, arrows, apples. Each is
// built once from simple shapes and points along its own +z. `propOf(name)`
// answers with a new one that shares its shapes.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const metal = (color, roughness = 0.25, more = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness, ...more });
const plain = (color, roughness = 0.7, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
const light = (color, strength = 3) => {
  const material = new THREE.MeshBasicMaterial({ color });
  material.color.multiplyScalar(strength);
  return material;
};
const STUFF = {
  steel: metal(0xdfe8f5, 0.22, { emissive: 0x26303f }),
  iron: metal(0x8d97a6, 0.4, { emissive: 0x171b22 }),
  gold: metal(0xffc04a, 0.25, { emissive: 0x402400 }),
  bronze: metal(0xc98240, 0.35, { emissive: 0x2c1504 }),
  wood: plain(0x6b4326),
  leather: plain(0x43291a),
  apple: plain(0xffb21f, 0.3, { emissive: 0x6b3600 }),
  leaf: plain(0x4f9a3a, 0.5, { emissive: 0x0d2406 }),
  marble: plain(0xe9e2d2, 0.45),
  stone: plain(0x6f7488, 0.85, { flatShading: true }),
  petal: plain(0xfff2d2, 0.6, { emissive: 0x2e2614 }),
  snake: plain(0x3fc9ae, 0.3, { emissive: 0x0c5a4a }),
  ice: new THREE.MeshStandardMaterial({ color: 0xaee4ff, roughness: 0.12, metalness: 0.1, emissive: 0x18527a, transparent: true, opacity: 0.88 }),
  night: metal(0x4a4560, 0.4, { emissive: 0x140a26 }),
  fire: light(0xff7a1f),
  moon: light(0xbfdcff, 2.4),
  sun: light(0xffc23a, 3),
  soul: light(0xb06bff, 2.6),
  sea: light(0x4fc9ff, 1.8),
};

/** Rods along z, from a to b. */
const rod = (a, b, r, R = r, sides = 10) => new THREE.CylinderGeometry(R, r, b - a, sides).rotateX(Math.PI / 2).translate(0, 0, (a + b) / 2);
const tip = (a, b, r, sides = 4, thin = 0.35) => new THREE.ConeGeometry(r, b - a, sides).rotateX(Math.PI / 2).scale(1, thin, 1).translate(0, 0, (a + b) / 2);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const ball = (r, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 16, 12).translate(x, y, z);
/** A flat outline in x and z, a little thick. */
const plate = (points, thick) => {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.4, bevelSize: thick * 0.5, bevelSegments: 2 })
    .rotateX(Math.PI / 2)
    .translate(0, thick / 2, 0);
};
const axeHead = (side) =>
  plate([[0.03, 0.34], [0.12, 0.36], [0.3, 0.5], [0.36, 0.3], [0.34, 0.12], [0.26, -0.02], [0.12, 0.16], [0.03, 0.18]].map(([x, z]) => [x * side, z]), 0.035);

/** A rock with broken faces, always the same for the same seed. */
const rock = (r, seed) => {
  const shape = new THREE.IcosahedronGeometry(r, 1);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = 0.86 + 0.16 * Math.sin(x * 5.1 + seed) * Math.cos(y * 4.3 + seed * 2) + 0.1 * Math.sin(z * 6.7 + seed * 3);
    position.setXYZ(i, x * n, y * n * 0.9, z * n);
  }
  shape.computeVertexNormals();
  return shape;
};

const BUILD = {
  hammer: () => ({
    iron: [new THREE.BoxGeometry(0.5, 0.26, 0.26).translate(0, 0, 0.24), box(0.05, 0.3, 0.3, 0.19, 0, 0.24), box(0.05, 0.3, 0.3, -0.19, 0, 0.24)],
    leather: [rod(-0.34, 0.12, 0.036)],
    gold: [ball(0.055, 0, 0, -0.36), rod(0.09, 0.13, 0.06)],
  }),
  spear: () => ({
    wood: [rod(-0.85, 0.42, 0.02)],
    steel: [tip(0.42, 0.86, 0.085), rod(0.36, 0.46, 0.036)],
    gold: [rod(0.33, 0.37, 0.045), rod(-0.87, -0.82, 0.032)],
  }),
  gungnir: () => ({
    wood: [rod(-1, 0.4, 0.024)],
    steel: [tip(0.42, 1, 0.13), tip(0.4, 0.62, 0.2, 4, 0.2)],
    gold: [rod(0.3, 0.42, 0.05), rod(-0.2, -0.12, 0.04), rod(-1.02, -0.94, 0.04)],
  }),
  fireSpear: () => ({ bronze: [rod(-0.8, 0.4, 0.024)], fire: [tip(0.4, 0.92, 0.11)] }),
  arrow: () => ({
    wood: [rod(-0.42, 0.3, 0.013)],
    moon: [tip(0.28, 0.5, 0.06), box(0.09, 0.006, 0.16, 0, 0, -0.36), box(0.006, 0.09, 0.16, 0, 0, -0.36)],
  }),
  fireArrow: () => ({ gold: [rod(-0.46, 0.3, 0.016)], sun: [tip(0.26, 0.62, 0.085), box(0.11, 0.006, 0.18, 0, 0, -0.38), box(0.006, 0.11, 0.18, 0, 0, -0.38)] }),
  mistletoe: () => ({
    night: [rod(-0.42, 0.34, 0.015), tip(0.3, 0.5, 0.05)],
    leaf: [-0.24, -0.1, 0.05, 0.18].flatMap((z, i) => [new THREE.SphereGeometry(0.06, 8, 6).scale(0.5, 0.2, 1.2).rotateY(0.7).translate(0.05, 0, z), new THREE.SphereGeometry(0.06, 8, 6).scale(0.5, 0.2, 1.2).rotateY(-0.7).translate(-0.05, i % 2 ? 0.02 : 0, z)]),
  }),
  sword: () => ({
    steel: [plate([[-0.045, -0.1], [0.045, -0.1], [0.04, 0.62], [0, 0.78], [-0.04, 0.62]], 0.018)],
    gold: [box(0.27, 0.05, 0.05, 0, 0, -0.12), ball(0.045, 0, 0, -0.36)],
    leather: [rod(-0.34, -0.12, 0.026)],
  }),
  kopis: () => ({
    steel: [plate([[-0.05, -0.2], [0.05, -0.2], [0.07, 0.1], [0.17, 0.42], [0.12, 0.62], [-0.02, 0.8], [-0.07, 0.4], [-0.04, 0.1]], 0.025)],
    gold: [box(0.2, 0.06, 0.06, 0, 0, -0.23), new THREE.TorusGeometry(0.08, 0.02, 6, 16, 4).rotateX(Math.PI / 2).translate(0.06, 0, -0.4)],
    leather: [rod(-0.46, -0.22, 0.034)],
  }),
  axe: () => ({ wood: [rod(-0.6, 0.42, 0.03)], steel: [axeHead(1)], gold: [rod(0.14, 0.38, 0.045), ball(0.05, 0, 0, -0.62)] }),
  doubleAxe: () => ({ wood: [rod(-0.62, 0.44, 0.032)], steel: [axeHead(1), axeHead(-1)], gold: [rod(0.12, 0.4, 0.05), tip(0.42, 0.6, 0.06), ball(0.055, 0, 0, -0.64)] }),
  scythe: () => ({
    wood: [rod(-0.95, 0.7, 0.032)],
    steel: [plate([[0, 0.62], [0.32, 0.78], [0.66, 0.7], [0.95, 0.42], [1.05, 0.12], [0.84, 0.4], [0.6, 0.54], [0.3, 0.58], [0, 0.48]], 0.02)],
    bronze: [rod(0.46, 0.7, 0.05)],
  }),
  trident: () => ({
    bronze: [rod(-0.9, 0.4, 0.024), box(0.4, 0.05, 0.05, 0, 0, 0.4), rod(0.4, 0.72, 0.02).translate(0.19, 0, 0), rod(0.4, 0.72, 0.02).translate(-0.19, 0, 0)],
    sea: [tip(0.42, 0.92, 0.06), tip(0.66, 0.84, 0.05).translate(0.19, 0, 0), tip(0.66, 0.84, 0.05).translate(-0.19, 0, 0)],
  }),
  shield: () => ({
    gold: [new THREE.SphereGeometry(0.62, 32, 10, 0, Math.PI * 2, 0, 0.62).rotateX(Math.PI / 2).translate(0, 0, -0.48), new THREE.TorusGeometry(0.36, 0.035, 10, 36)],
    bronze: [new THREE.TorusGeometry(0.22, 0.014, 8, 30).translate(0, 0, 0.1), ball(0.06, 0, 0, 0.13)],
  }),
  roundShield: () => ({
    wood: [new THREE.CylinderGeometry(0.36, 0.36, 0.04, 30).rotateX(Math.PI / 2)],
    iron: [new THREE.TorusGeometry(0.36, 0.032, 10, 36), ball(0.1, 0, 0, 0.02), ...[0, 1, 2, 3].map((i) => box(0.04, 0.68, 0.016, 0, 0, 0.026).rotateZ((i * Math.PI) / 4))],
  }),
  apple: () => ({
    apple: [new THREE.SphereGeometry(0.15, 20, 14).scale(1, 0.92, 1)],
    wood: [new THREE.CylinderGeometry(0.01, 0.014, 0.09, 6).translate(0, 0.17, 0)],
    leaf: [new THREE.SphereGeometry(0.06, 8, 6).scale(1.2, 0.2, 0.55).translate(0.06, 0.19, 0)],
  }),
  /** A marble pillar, its foot at 0, standing up along y. */
  column: () => ({
    marble: [
      new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.3, 0.1], [0.23, 0.17], [0.21, 0.24], [0.185, 1.9], [0.22, 1.96], [0.29, 2.04], [0, 2.04]].map(([x, y]) => new THREE.Vector2(x, y)), 28),
      ...Array.from({ length: 14 }, (_, i) => new THREE.CylinderGeometry(0.02, 0.024, 1.68, 5).translate(0.195, 1.08, 0).rotateY((i / 14) * Math.PI * 2)),
      box(0.66, 0.1, 0.66, 0, 2.09, 0), box(0.68, 0.08, 0.68, 0, -0.02, 0),
    ],
    gold: [new THREE.TorusGeometry(0.21, 0.022, 8, 28).rotateX(Math.PI / 2).translate(0, 1.93, 0)],
  }),
  /** A rough rock, about 1 in radius. */
  boulder: () => ({
    stone: [rock(1, 1), rock(0.62, 5).translate(0.5, 0.42, 0.2), rock(0.55, 8).translate(-0.55, 0.3, 0.3), rock(0.5, 3).translate(0.1, -0.3, 0.62)],
  }),
  anvil: () => ({
    iron: [box(0.62, 0.17, 0.3, 0, 0.5, 0), new THREE.ConeGeometry(0.13, 0.36, 12).rotateZ(-Math.PI / 2).translate(0.48, 0.52, 0), box(0.24, 0.26, 0.2, 0, 0.3, 0), box(0.5, 0.16, 0.34, 0, 0.1, 0)],
    fire: [box(0.36, 0.03, 0.12, -0.05, 0.6, 0)],
  }),
  /** One link of a chain. */
  link: () => ({ iron: [new THREE.TorusGeometry(0.085, 0.026, 8, 18).scale(1, 1, 1).scale(0.75, 1.25, 1)] }),
  /** A leaf and an ear of corn, their roots at 0. */
  sprout: () => ({
    leaf: [-1, 1].flatMap((side) => [0.12, 0.3, 0.46].map((y, i) => new THREE.SphereGeometry(0.13 - i * 0.02, 8, 6).scale(1.3, 0.16, 0.5).translate(0.14, 0, 0).rotateZ(0.7).rotateY(side > 0 ? i : i + Math.PI).translate(0, y, 0))).concat(new THREE.CylinderGeometry(0.012, 0.022, 0.8, 6).translate(0, 0.4, 0)),
    apple: Array.from({ length: 12 }, (_, i) => new THREE.SphereGeometry(0.035, 6, 5).scale(0.8, 1.5, 0.8).translate(0.035, 0, 0).rotateY(i * 2.1).translate(0, 0.74 + i * 0.026, 0)),
  }),
  /** Leaves of a tree, in a loose bunch. */
  bough: () => ({
    leaf: Array.from({ length: 16 }, (_, i) => new THREE.SphereGeometry(0.11, 7, 5).scale(1.4, 0.16, 0.6).translate(0.1, 0, 0).rotateZ(Math.sin(i * 5) * 0.7).rotateY(i * 2.4).translate(Math.cos(i * 1.7) * 0.2, Math.sin(i * 2.9) * 0.16, Math.sin(i * 1.7) * 0.2)),
  }),
  flower: () => ({
    petal: Array.from({ length: 9 }, (_, i) => new THREE.SphereGeometry(0.07, 8, 5).scale(1.2, 0.18, 0.45).translate(0.085, 0, 0).rotateZ(0.35).rotateY((i / 9) * Math.PI * 2).translate(0, 0.24, 0)),
    apple: [ball(0.04, 0, 0.25, 0)],
    leaf: [new THREE.CylinderGeometry(0.009, 0.013, 0.24, 5).translate(0, 0.12, 0)],
  }),
  /** The rod of Asclepius, standing up along y. */
  rod: () => ({
    wood: [new THREE.CylinderGeometry(0.03, 0.04, 2, 10).translate(0, 1, 0), ball(0.06, 0, 2, 0)],
    snake: [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.42) * (0.1 + 0.05 * (1 - i / 39)), 0.25 + i * 0.043, Math.sin(i * 0.42) * (0.1 + 0.05 * (1 - i / 39))))), 160, 0.032, 8), ball(0.055, 0.02, 1.97, 0.12)],
  }),
  /** A tooth of a trap, its root at 0, bent towards +z. */
  tooth: () => ({ iron: [new THREE.ConeGeometry(0.075, 0.62, 5).translate(0, 0.31, 0).rotateX(0.35)] }),
  iceTooth: () => ({ ice: [new THREE.ConeGeometry(0.12, 0.95, 5).translate(0, 0.47, 0).rotateX(0.35), new THREE.ConeGeometry(0.07, 0.5, 5).translate(0, 0.25, 0).rotateX(0.1).translate(0.13, 0, 0)] }),
  /** One wing of light, its root at 0, reaching along +x. */
  wing: () => ({
    sun: Array.from({ length: 7 }, (_, i) =>
      new THREE.PlaneGeometry(0.9 - i * 0.08, 0.085).translate(0.45 - i * 0.04, 0, 0).rotateZ(0.55 - i * 0.2).translate(0.03 * i, 0, 0.005 * i)),
  }),
};

const built = new Map();
export function propOf(name) {
  if (!built.has(name))
    built.set(
      name,
      Object.entries(BUILD[name]()).map(([stuff, parts]) => [mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), STUFF[stuff]]),
    );
  const prop = new THREE.Group();
  for (const [shape, material] of built.get(name)) {
    const part = new THREE.Mesh(shape, material);
    part.castShadow = !material.isMeshBasicMaterial;
    prop.add(part);
  }
  return prop;
}
STUFF.sun.side = THREE.DoubleSide;
export const PROPS = Object.keys(BUILD);
