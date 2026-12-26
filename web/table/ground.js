// What stands on the stones besides gods: marble columns, and the teeth of traps.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { calmShine } from "./carvings.js";

const DRUM = 0.47;
const TEETH = 9;

/** A drum of a column, with grooves all around. */
function drumShape(radius, top) {
  const n = 80;
  const outline = new THREE.Shape(
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const r = radius * (1 - 0.075 * Math.abs(Math.sin(a * 8)));
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }),
  );
  const shape = new THREE.ExtrudeGeometry(outline, { depth: DRUM - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, 0.015, 0);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const slim = 1 + (top - 1) * (at.getY(i) / DRUM);
    at.setX(i, at.getX(i) * slim);
    at.setZ(i, at.getZ(i) * slim);
  }
  shape.computeVertexNormals();
  return shape.deleteAttribute("uv");
}
const box = (w, h, y, turn = 0) => new THREE.BoxGeometry(w, h, w).rotateY(turn).translate(0, y + h / 2, 0).toNonIndexed().deleteAttribute("uv");
const disc = (r, R, h, y) => new THREE.CylinderGeometry(R, r, h, 32).translate(0, y + h / 2, 0).toNonIndexed().deleteAttribute("uv");

/** Marble with grey veins and weather in it, the same whichever way it is cut. */
function veins(shader) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
      varying vec3 vAt;
      float grit(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float grain(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(grit(i), grit(i + vec3(1,0,0)), f.x), mix(grit(i + vec3(0,1,0)), grit(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(grit(i + vec3(0,0,1)), grit(i + vec3(1,0,1)), f.x), mix(grit(i + vec3(0,1,1)), grit(i + vec3(1,1,1)), f.x), f.y), f.z);
      }`,
    )
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float cloud = grain(vAt * 5.) * .6 + grain(vAt * 13.) * .4;
      float vein = smoothstep(.09, .0, abs(grain(vAt * 3.1 + cloud * 1.6) - .5));
      diffuseColor.rgb *= .72 + cloud * .5;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .21, .27), vein * .55);`,
    );
}

export function createGround({ scene }, { ground, gods, placeOf }) {
  const marble = new THREE.MeshStandardMaterial({ color: 0x9c9382, roughness: 0.5, metalness: 0.02 });
  marble.onBeforeCompile = (shader) => {
    veins(shader);
    calmShine(shader, 0.5);
  };
  const make = (shape, material, n) => {
    const mesh = new THREE.InstancedMesh(shape, material, n);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const drums = make(drumShape(0.27, 0.965), marble, 24);
  const bases = make(mergeGeometries([box(0.74, 0.07, 0, 0.5), disc(0.34, 0.31, 0.06, 0.07)]), marble, 8);
  const capitals = make(mergeGeometries([disc(0.25, 0.37, 0.09, 0), box(0.76, 0.07, 0.09, 0.5)]), marble, 8);
  const iron = make(new THREE.ConeGeometry(0.06, 0.5, 5).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({ color: 0x9aa3b5, metalness: 0.9, roughness: 0.3, emissive: 0x1a1430 }), TEETH * 6);
  const ice = make(
    new THREE.ConeGeometry(0.1, 0.78, 5).translate(0, 0.39, 0),
    new THREE.MeshStandardMaterial({ color: 0xaee4ff, roughness: 0.1, metalness: 0.1, emissive: 0x1a5a86, transparent: true, opacity: 0.9 }),
    TEETH * 6,
  );

  const body = new THREE.Object3D();
  const put = (mesh, x, y, z, set = () => {}) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    body.position.set(x, y, z);
    body.rotation.set(0, 0, 0);
    body.scale.setScalar(1);
    set(body);
    body.updateMatrix();
    mesh.setMatrixAt(mesh.count++, body.matrix);
  };
  let frozen = new Set();
  const risen = new Map(); // hex -> how far a column has come out of the ground
  const shut = new Map(); // hex -> how far a trap has closed

  return {
    /** The hexes whose trap is Skadi's snare. */
    snares: (hexes = []) => (frozen = new Set(hexes)),
    freeze: (hex) => frozen.add(hex),
    /** How far a column has come out of the ground, from 0 to 1. */
    rising: (hex, n) => (n < 1 ? risen.set(hex, n) : risen.delete(hex)),
    /** How far a trap is closed, from 0 to 1; null leaves it to whoever stands there. */
    biting: (hex, n) => (n === null ? shut.delete(hex) : shut.set(hex, n)),
    tall: DRUM,
    tick(dt, time, heights) {
      for (const mesh of [drums, bases, capitals, iron, ice]) mesh.count = 0;
      for (const [hex, { arch, trap }] of ground) {
        const { x, z } = placeOf(hex);
        const y = heights[hex];
        if (arch) {
          const up = y - (1 - (risen.get(hex) ?? 1)) * (0.13 + DRUM * 3.4);
          put(bases, x, up, z);
          for (let i = 0; i < arch; i++)
            put(drums, x, up + 0.13 + i * DRUM, z, (one) => {
              one.rotation.y = i * 0.13;
              // The top of a broken column stands askew.
              if (arch < 3 && i === arch - 1) one.rotation.z = 0.07;
              one.scale.set(1 - i * 0.035, 1, 1 - i * 0.035);
            });
          if (arch >= 3) put(capitals, x, up + 0.13 + arch * DRUM, z);
        }
        if (trap) {
          const held = [...gods.values()].some((g) => g.hex === hex && g.settled && !g.fallen);
          const cold = frozen.has(hex);
          const closed = shut.get(hex) ?? (held ? 0.62 : 0.12 + Math.sin(time * 1.6) * 0.03);
          const far = cold ? 0.72 : 0.68;
          for (let i = 0; i < TEETH; i++) {
            const a = (i / TEETH) * Math.PI * 2;
            put(cold ? ice : iron, x + Math.cos(a) * far, y, z + Math.sin(a) * far, (one) => {
              one.rotation.order = "YXZ";
              one.rotation.y = -a - Math.PI / 2;
              one.rotation.x = closed * 1.1 - 0.35;
              one.scale.y = cold ? 0.75 + ((i * 7) % 5) * 0.12 : 1;
            });
          }
        }
      }
      for (const mesh of [drums, bases, capitals, iron, ice]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
