// Where the Heavens end: a carved border around the outermost hexes, crystals
// on its corners, and broken stone that drifts beside it or falls away.
import * as THREE from "three";
import { HEXES } from "../../game/board.js";
import { placeOf } from "./board.js";
import { bands, calmShine } from "./carvings.js";
import { weather } from "./weather.js";

const random = (n) => {
  const x = Math.sin(n * 91.3 + 4.1) * 15731.7431;
  return x - Math.floor(x);
};
const mix = THREE.MathUtils.lerp;

/** The corners around the board in order, each with the way out from it. */
export function outline() {
  const sides = new Map();
  const name = ([x, z]) => `${Math.round(x * 50)},${Math.round(z * 50)}`;
  for (const { id } of HEXES) {
    const { x, z } = placeOf(id);
    const corner = (i) => [x + Math.cos((Math.PI / 3) * i + Math.PI / 6), z + Math.sin((Math.PI / 3) * i + Math.PI / 6)];
    for (let i = 0; i < 6; i++) {
      const [a, b] = [corner(i), corner(i + 1)];
      // A side that two hexes share is not on the outside.
      if (sides.has(name(b) + name(a))) sides.delete(name(b) + name(a));
      else sides.set(name(a) + name(b), { a, b, out: [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z].map((n) => n / 0.8660254) });
    }
  }
  const next = new Map([...sides.values()].map((side) => [name(side.a), side]));
  const loop = [];
  let side = next.values().next().value;
  do {
    loop.push(side);
    side = next.get(name(side.b));
  } while (side !== loop[0]);
  return loop.map(({ a, out }, i) => {
    const before = loop.at(i - 1).out;
    const both = 1 + before[0] * out[0] + before[1] * out[1];
    const way = [(before[0] + out[0]) / both, (before[1] + out[1]) / both];
    const turn = before[0] * out[1] - before[1] * out[0];
    return { at: a, way, peak: turn > 0 };
  });
}

/** The cut through the border: how far out, how high. The pattern lies on top. */
const CUT = [[-0.01, -0.2], [0.02, 0.06], [0.055, 0.1], [0.37, 0.1], [0.43, 0.05], [0.43, -0.13], [0.36, -0.19], [0.36, -0.4], [0.44, -0.46], [0.42, -0.56], [0.2, -0.85], [-0.1, -1.05]];
const TOP = 2;

function border(corners) {
  const at = [];
  const uv = [];
  let along = 0;
  corners.forEach(({ at: a, way: m }, i) => {
    const { at: b, way: n } = corners[(i + 1) % corners.length];
    for (let k = 0; k + 1 < CUT.length; k++) {
      const [[d, y], [e, z]] = [CUT[k], CUT[k + 1]];
      const p = [a[0] + m[0] * d, y, a[1] + m[1] * d];
      const q = [b[0] + n[0] * d, y, b[1] + n[1] * d];
      const r = [b[0] + n[0] * e, z, b[1] + n[1] * e];
      const s = [a[0] + m[0] * e, z, a[1] + m[1] * e];
      for (const v of [p, q, r, p, r, s]) at.push(...v);
      const v = k === TOP ? [0, 1] : k > TOP ? [2, 2] : [-1, -1];
      const [u, w] = [along, along + 1];
      uv.push(u, v[0], w, v[0], w, v[1], u, v[0], w, v[1], u, v[1]);
    }
    along += 1;
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  shape.computeVertexNormals();
  return shape;
}

/** Dark iron with a plait before Asgard, marble and gold with a key before Olympus. */
function metal({ time }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.5 });
  material.defines = { USE_UV: "" };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { band: { value: bands() }, time });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt; uniform sampler2D band; uniform float time;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float east = smoothstep(-.35, .35, vAt.x);
        float on = step(-.01, vUv.y) * step(vUv.y, 1.01);
        float half_ = clamp(vUv.y, .02, .98) * .5;
        vec2 far = vec2(vUv.x * .75, 0.);
        float cut = on * mix(textureGrad(band, vec2(far.x, half_), dFdx(vUv) * .5, dFdy(vUv) * .5).r,
          textureGrad(band, vec2(far.x, .5 + half_), dFdx(vUv) * .5, dFdy(vUv) * .5).r, east);
        diffuseColor.rgb = mix(vec3(.06, .085, .13), vec3(.30, .235, .16), east);
        vec3 inlay = mix(vec3(.42, .55, .72), vec3(1., .62, .2), east);
        diffuseColor.rgb = mix(diffuseColor.rgb, inlay, max(cut, step(.095, vAt.y) * (1. - on)));
        // Down into the dark.
        diffuseColor.rgb *= smoothstep(-1.15, -.1, vAt.y);`,
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(.25, .9, cut);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.5, .28, cut);")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        // A light runs along the pattern, one way before Asgard, the other before Olympus.
        float runs = pow(.5 + .5 * sin(vUv.x * .8976 * .5 - time * mix(-.9, .9, east)), 10.);
        totalEmissiveRadiance += mix(vec3(.15, .5, 1.), vec3(1., .5, .12), east) * cut * (.1 + runs * .9);`,
      );
    calmShine(shader, 0.6);
  };
  return material;
}

/** A stone with flat broken sides. */
function shard() {
  const stone = new THREE.IcosahedronGeometry(1, 2);
  const at = stone.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const n = random(Math.round(v.x * 40) * 3 + Math.round(v.y * 40) * 7 + Math.round(v.z * 40) * 11);
    const broad = Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 2.7 + 2) * Math.sin(v.z * 3.7);
    v.multiplyScalar(0.78 + broad * 0.42 + n * 0.16);
    at.setXYZ(i, v.x, v.y * 0.8, v.z);
  }
  stone.computeVertexNormals();
  return stone;
}

const DRIFT = 46;
const FALL = 9;

export function createEdge({ onTick, calm }, group, stone) {
  const corners = outline();
  const rim = new THREE.Mesh(border(corners), metal(stone));
  rim.castShadow = rim.receiveShadow = true;
  group.add(rim);

  const peaks = corners.filter(({ peak }) => peak);
  const crystal = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.075, 0).scale(1, 1.7, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.12 }),
    peaks.length,
  );
  const cold = new THREE.Color(0x3f9dff);
  const warm = new THREE.Color(0xffa02e);
  const color = new THREE.Color();
  peaks.forEach(({ at }, i) => crystal.setColorAt(i, color.copy(cold).lerp(warm, THREE.MathUtils.smoothstep(at[0], -2, 2))));
  crystal.frustumCulled = false;

  const rocks = new THREE.InstancedMesh(shard(), weather(new THREE.MeshStandardMaterial({ metalness: 0.08 }), "rock", stone), DRIFT + FALL);
  rocks.frustumCulled = false;
  const stones = Array.from({ length: DRIFT + FALL }, (_, i) => {
    const { at, way } = corners[Math.floor(random(i) * corners.length)];
    const out = i < DRIFT ? 0.9 + random(i + 100) ** 2 * 5 : 0.34;
    const big = i < DRIFT ? 0.05 + random(i + 200) ** 3 * 0.42 : 0.05 + random(i + 200) * 0.07;
    const x = at[0] + way[0] * out;
    rocks.setColorAt(i, color.setHex(x < 0 ? 0x33445c : 0x7a6650).multiplyScalar(0.7 + random(i + 300) * 0.5));
    return { x, y: -0.5 - random(i + 400) * (1.2 + out * 1.1) - big, z: at[1] + way[1] * out, way, big, own: random(i + 500) * 60 };
  });
  group.add(crystal, rocks);

  const body = new THREE.Object3D();
  onTick((dt, now) => {
    const time = calm ? 0 : now;
    peaks.forEach(({ at, way }, i) => {
      body.position.set(at[0] + way[0] * 0.21, 0.3 + Math.sin(time * 1.1 + i * 1.7) * 0.03, at[1] + way[1] * 0.21);
      body.rotation.set(0, time * 0.5 + i, 0);
      body.scale.setScalar(1);
      body.updateMatrix();
      crystal.setMatrixAt(i, body.matrix);
    });
    crystal.instanceMatrix.needsUpdate = true;
    stones.forEach(({ x, y, z, way, big, own }, i) => {
      const t = time + own;
      body.position.set(x + Math.sin(t * 0.11) * 0.12, y + Math.sin(t * 0.23) * 0.16, z);
      body.rotation.set(t * 0.07, t * 0.05, own);
      body.scale.setScalar(big);
      if (i >= DRIFT) {
        // Breaks off the border, hangs for a moment, and is gone for good.
        const n = calm ? 9 : t % 13;
        const gone = Math.max(0, n - 1.2);
        body.position.set(x + way[0] * (n * 0.05 + gone * 0.35), -0.3 - gone * gone * 1.4, z + way[1] * (n * 0.05 + gone * 0.35));
        body.rotation.set(gone * 2.1, own, gone * 1.4);
        body.scale.setScalar(n < 1.2 ? big * Math.min(1, n * 3) : gone > 7.5 ? 0 : big);
      }
      body.updateMatrix();
      rocks.setMatrixAt(i, body.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
  });
}
