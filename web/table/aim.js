// The way a choice would take, drawn before it is made: arrows over the hexes
// for a walk, in a bow through the air for a shot.
import * as THREE from "three";
import { placeOf } from "./board.js";
import { findWay } from "./moves/road.js";

const MOST = 90;
const APART = 0.36;

function arrow() {
  const shape = new THREE.Shape();
  for (const [i, [x, y]] of [[0, 0.17], [0.15, -0.05], [0.15, -0.15], [0, 0.03], [-0.15, -0.15], [-0.15, -0.05]].entries())
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  // It lies flat, and points along +z.
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2).scale(1.35, 1, 1.35);
}

/** `chest` tells where the middle of the figure on a hex is, or null for a bare one. */
export function createAim({ scene, onTick, calm }, chest) {
  const mesh = new THREE.InstancedMesh(
    arrow(),
    new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false, opacity: 0.95 }),
    MOST,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  mesh.renderOrder = 4;
  mesh.setColorAt(0, new THREE.Color());
  scene.add(mesh);
  const tint = new THREE.Color();
  const color = new THREE.Color();
  const stand = new THREE.Object3D();
  let trails = [];

  function lay() {
    let n = 0;
    for (const { curve, long } of trails) {
      const count = Math.max(1, Math.floor(long / APART));
      for (let i = 0; i < count && n < MOST; i++) {
        const part = (i + 0.5) / count;
        stand.position.copy(curve.getPointAt(part));
        stand.lookAt(curve.getTangentAt(part).add(stand.position));
        stand.updateMatrix();
        mesh.setMatrixAt(n++, stand.matrix);
      }
    }
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }
  onTick((dt, time) => {
    if (!mesh.visible) return;
    let n = 0;
    for (const { long } of trails) {
      const count = Math.max(1, Math.floor(long / APART));
      for (let i = 0; i < count && n < MOST; i++) {
        // A wave of light runs along it, to where it leads.
        const wave = calm ? 0.5 : (time * 1.5 - i / 7) % 1;
        mesh.setColorAt(n++, color.copy(tint).multiplyScalar(1.15 + 1.6 * Math.max(0, wave < 0 ? wave + 1 : wave) ** 3));
      }
    }
    mesh.instanceColor.needsUpdate = true;
  });

  const trailOf = (curve) => ({ curve, long: curve.getLength() });
  return {
    /** Along the hexes a god would walk. `gods` and `ground` are the table as it stands. */
    walk(god, to, { gods, ground, crushed, tone }) {
      const way = findWay({ gods, ground, placeOf }, god, to, crushed);
      const spots = [god.hex, ...way].map((hex) => placeOf(hex).setY(0.09));
      // It begins outside the foot of the figure.
      spots[0].lerp(spots[1], 0.36);
      tint.set(tone);
      trails = [trailOf(new THREE.CatmullRomCurve3(spots, false, "centripetal"))];
      lay();
    },
    /** From one hex at others. */
    strike(from, targets, { far, tone }) {
      tint.set(tone);
      trails = targets.map((to) => {
        const a = chest(from) ?? placeOf(from).setY(0.8);
        const b = chest(to) ?? placeOf(to).setY(0.45);
        const long = a.distanceTo(b);
        const [start, end] = [a.clone().lerp(b, 0.42 / long), b.clone().lerp(a, 0.42 / long)];
        const top = start.clone().add(end).multiplyScalar(0.5);
        top.y = Math.max(start.y, end.y) + (far ? 0.35 + long * 0.13 : 0.3);
        return trailOf(new THREE.QuadraticBezierCurve3(start, top, end));
      });
      lay();
    },
    clear() {
      if (!trails.length) return;
      trails = [];
      lay();
    },
  };
}
