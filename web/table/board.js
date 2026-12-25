// The battlefield: an island of six-sided stone columns, floating in the sky.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BASES, HEXES, INVOKING } from "../../game/board.js";
import { createBuilding } from "./figures.js";
import { paintStone } from "./noise.js";

const HALF = Math.sqrt(3) / 2;
/** Where a hex lies. The table is flat at y = 0. */
export function placeOf(hex) {
  const [r, c] = hex.split(",").map(Number);
  const { x } = HEXES.find((h) => h.r === r && h.c === c);
  return new THREE.Vector3((x - 9) * HALF, 0, (r - 2) * 1.5);
}

const corner = (radius, i) => {
  const a = (Math.PI / 3) * i + Math.PI / 6;
  return [Math.cos(a) * radius, Math.sin(a) * radius];
};
const hexShape = (radius) =>
  new THREE.Shape(
    Array.from({ length: 6 }, (_, i) => new THREE.Vector2(...corner(radius, i))),
  );
/** A flat six-sided ring, for the lines of light. */
export function hexRing(outer, inner) {
  const shape = hexShape(outer);
  shape.holes.push(hexShape(inner));
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

const random = (n) => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

export const COLORS = {
  norse: new THREE.Color(0x7fc4ff),
  greek: new THREE.Color(0xffc46b),
};

export function createBoard(stage) {
  const { scene, renderer, onTick } = stage;
  const group = new THREE.Group();
  scene.add(group);

  // --- stone ---------------------------------------------------------------
  const grain = paintStone(renderer, 1024);
  const top = new THREE.ExtrudeGeometry(hexShape(0.93), {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 3,
  }).rotateX(-Math.PI / 2);
  top.translate(0, -0.205, 0);
  const stone = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.08 });
  // The grain runs through the whole board, not from the start in every hex.
  stone.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAt;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvAt = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vAt; uniform sampler2D grain;
        vec3 grainAt(vec3 p) { return texture2D(grain, p.xz * .11 + p.y * vec2(.13, .07)).rgb; }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 g = grainAt(vAt), g2 = grainAt(vAt * 2.7 + 5.);
        diffuseColor.rgb *= .5 + g.r * .75 + (g2.r - .5) * .5 + (g.b - .5) * .1;
        diffuseColor.rgb += vColor.rgb * g.g * .85;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = clamp(roughness + (g2.r - .5) * .7 - g.g * .25, .16, 1.);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float e = .02;
        vec2 slope = vec2(grainAt(vAt * 2.7 + 5. + vec3(e, 0., 0.)).r, grainAt(vAt * 2.7 + 5. + vec3(0., 0., e)).r) - g2.r;
        normal = normalize(normal - (viewMatrix * vec4(slope.x, 0., slope.y, 0.)).xyz * 2.2);`,
      );
  };

  const tops = new THREE.InstancedMesh(top, stone, HEXES.length);
  const pillar = new THREE.CylinderGeometry(0.955, 0.8, 1, 6, 1).translate(0, -0.5, 0);
  const pillars = new THREE.InstancedMesh(pillar, stone, HEXES.length);
  const cold = new THREE.Color(0x3a5170);
  const middle = new THREE.Color(0x3b3a52);
  const warm = new THREE.Color(0x7d6a5b);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const flat = new THREE.Quaternion();
  HEXES.forEach(({ id }, i) => {
    const at = placeOf(id);
    const side = at.x / 8;
    color.copy(middle).lerp(side < 0 ? cold : warm, Math.min(1, Math.abs(side) * 1.25));
    color.offsetHSL(0, 0, (random(i) - 0.5) * 0.035);
    tops.setMatrixAt(i, matrix.makeTranslation(at.x, 0, at.z));
    tops.setColorAt(i, color);
    // Deep under the middle and shallow at the rim, like a torn-off rock.
    const rim = Math.hypot(at.x / 8.6, at.z / 4.2);
    const depth = 0.7 + Math.max(0, 1 - rim) * 3.6 + random(i + 50) * 1.3;
    matrix.compose(
      new THREE.Vector3(at.x, -0.2, at.z),
      flat,
      new THREE.Vector3(1, depth, 1),
    );
    pillars.setMatrixAt(i, matrix);
    pillars.setColorAt(i, color.multiplyScalar(0.62));
  });
  tops.receiveShadow = pillars.receiveShadow = tops.castShadow = true;
  group.add(tops, pillars);

  // --- lines of light between the stones -----------------------------------
  const lines = new THREE.InstancedMesh(
    hexRing(0.995, 0.955),
    new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    HEXES.length,
  );
  HEXES.forEach(({ id }, i) => {
    const at = placeOf(id);
    lines.setMatrixAt(i, matrix.makeTranslation(at.x, 0.004, at.z));
    const mix = THREE.MathUtils.smoothstep(at.x, -5, 5);
    color.copy(COLORS.norse).lerp(COLORS.greek, mix);
    lines.setColorAt(i, color.multiplyScalar(0.5));
  });
  lines.renderOrder = 1;
  group.add(lines);

  // --- where gods are invoked ----------------------------------------------
  const seal = new THREE.InstancedMesh(
    sealGeometry(),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    6,
  );
  INVOKING.flat().forEach((hex, i) => {
    const at = placeOf(hex);
    seal.setMatrixAt(i, matrix.makeTranslation(at.x, 0.006, at.z));
    seal.setColorAt(i, color.copy(i < 3 ? COLORS.norse : COLORS.greek).multiplyScalar(0.55));
  });
  seal.renderOrder = 1;
  group.add(seal);

  // --- light on hexes that can be chosen -----------------------------------
  const lights = new Map();
  const lit = new THREE.Group();
  scene.add(lit);
  const plate = new THREE.ShapeGeometry(hexShape(0.93)).rotateX(-Math.PI / 2);
  const glow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color() }, time: { value: 0 }, power: { value: 0 } },
    vertexShader:
      "varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      varying vec2 p; uniform vec3 color; uniform float time, power;
      void main() {
        vec2 q = abs(p);
        float edge = max(q.x, q.x * .5 + q.y * .8660254) / .8054;
        float rim = smoothstep(.72, .99, edge), body = .13 + .26 * pow(edge, 3.);
        float wave = .82 + .18 * sin(time * 3.2 - edge * 5.);
        gl_FragColor = vec4(color * (body + rim * 1.25) * wave * power, 1.);
      }`,
  });
  for (const { id } of HEXES) {
    const mesh = new THREE.Mesh(plate, glow.clone());
    mesh.position.copy(placeOf(id)).setY(0.012);
    mesh.visible = false;
    mesh.renderOrder = 2;
    lit.add(mesh);
    lights.set(id, { mesh, want: 0, now: 0 });
  }
  let hovered = null;
  onTick((dt, time) => {
    for (const [id, light] of lights) {
      const want = light.want * (id === hovered ? 2 : 1) || (id === hovered ? 0.35 : 0);
      light.now += (want - light.now) * Math.min(1, dt * 14);
      light.mesh.visible = light.now > 0.01;
      const { uniforms } = light.mesh.material;
      uniforms.time.value = time;
      uniforms.power.value = light.now;
    }
  });

  // --- the two homes ---------------------------------------------------------
  const homes = [asgard(), olympus()].map((home, seat) => {
    home.position.copy(placeOf(BASES[seat]));
    home.traverse((part) => {
      part.castShadow = part.receiveShadow = part.isMesh; // not its fire: that costs six pictures
    });
    group.add(home);
    // The painted building takes the place of the plain one once it is here.
    const [id, turn, high] = [["asgard", 2.356, 1.8], ["olympus", -0.785, 1.3]][seat];
    createBuilding(id).then((building) => {
      building.scale.setScalar(high / 3);
      building.rotation.y = turn;
      building.children[0].castShadow = building.children[0].receiveShadow = true;
      for (const part of [...home.children]) if (!part.isLight) home.remove(part);
      home.add(building);
    }, () => {});
    return home;
  });

  // Flat, unseen hexes to point at.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  scene.add(ground);

  // Heavy blows make the stones jump, and all that is drawn on them.
  const parts = [[tops, 0], [pillars, -0.2], [lines, 0.004]];
  const spots = HEXES.map(({ id }) => ({ id, up: 0 }));
  const signs = INVOKING.flat();
  /** Lifts a hex by its number in HEXES. */
  function raise(i, up) {
    const spot = spots[i];
    if (spot.up === up) return;
    spot.up = up;
    for (const [mesh, y] of parts) {
      mesh.instanceMatrix.array[i * 16 + 13] = y + up;
      mesh.instanceMatrix.needsUpdate = true;
    }
    lights.get(spot.id).mesh.position.y = 0.012 + up;
    const sign = signs.indexOf(spot.id);
    if (sign < 0) return;
    seal.instanceMatrix.array[sign * 16 + 13] = 0.006 + up;
    seal.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    homes,
    raise,
    ground,
    /** The hex under a point of the table, or null. */
    hexAt({ x, z }) {
      let best = null;
      let near = 0.98;
      for (const { id } of HEXES) {
        const at = placeOf(id);
        const d = Math.hypot(at.x - x, at.z - z);
        if (d < near) [best, near] = [id, d];
      }
      return best;
    },
    /** `marks` maps hexes to colors. */
    light(marks) {
      for (const [id, light] of lights) {
        const mark = marks.get(id);
        light.want = mark ? 1 : 0;
        if (mark) light.mesh.material.uniforms.color.value.set(mark);
        else if (light.now < 0.05) light.mesh.material.uniforms.color.value.set(0xbcd3ff);
      }
    },
    hover(hex) {
      hovered = hex;
    },
  };
}

/** Two thin circles with marks between them. */
function sealGeometry() {
  const parts = [
    new THREE.RingGeometry(0.6, 0.625, 48),
    new THREE.RingGeometry(0.75, 0.77, 48),
  ];
  for (let i = 0; i < 12; i++) {
    const mark = new THREE.PlaneGeometry(0.022, 0.09);
    if (i % 2) mark.rotateZ(0.6);
    mark.translate(0, 0.687, 0).rotateZ((i * Math.PI) / 6);
    parts.push(mark);
  }
  return mergeGeometries(parts).rotateX(-Math.PI / 2);
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const join = (parts, material) =>
  new THREE.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), material);
const prism = (points, depth) =>
  new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth,
    bevelEnabled: false,
  }).translate(0, 0, -depth / 2);

/** Mount Olympus: a marble temple on its steps. It faces the enemy. */
function olympus() {
  const home = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xb9a68a, roughness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc25a, roughness: 0.28, metalness: 1 });
  const parts = [
    box(1.34, 0.09, 1.02, 0, 0, 0),
    box(1.24, 0.09, 0.92, 0, 0.09, 0),
    box(1.14, 0.09, 0.82, 0, 0.18, 0),
    box(0.62, 0.62, 0.4, 0.06, 0.27, 0),
    box(1.12, 0.1, 0.8, 0, 0.97, 0),
    prism([[-0.44, 0], [0.44, 0], [0, 0.27]], 1.14).rotateY(Math.PI / 2).translate(0, 1.07, 0),
  ];
  const column = (x, z) => {
    const shaft = new THREE.CylinderGeometry(0.043, 0.055, 0.64, 14).translate(x, 0.61, z);
    parts.push(shaft, box(0.14, 0.04, 0.14, x, 0.27, z), box(0.14, 0.045, 0.14, x, 0.925, z));
  };
  for (let i = 0; i < 5; i++) for (const z of [-0.33, 0.33]) column(-0.48 + i * 0.24, z);
  for (const x of [-0.48, 0.48]) for (const z of [-0.11, 0.11]) column(x, z);
  home.add(join(parts, marble));
  home.add(
    join(
      [
        box(1.18, 0.028, 0.86, 0, 1.065, 0),
        new THREE.SphereGeometry(0.055, 16, 12).translate(-0.57, 1.39, 0),
        new THREE.SphereGeometry(0.055, 16, 12).translate(0.57, 1.39, 0),
        new THREE.TorusGeometry(0.075, 0.018, 10, 24).rotateY(Math.PI / 2).translate(-0.58, 1.17, 0),
      ],
      gold,
    ),
  );
  const fire = new THREE.PointLight(0xffa040, 2.6, 3.4);
  fire.position.set(-0.8, 0.7, 0);
  home.add(fire);
  return home;
}

/** Asgard: a hall of dark wood, roofed with golden shields. */
function asgard() {
  const home = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.7 });
  const rock = new THREE.MeshStandardMaterial({ color: 0x6c7f95, roughness: 0.75 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b54a, roughness: 0.3, metalness: 1 });
  home.add(join([box(1.36, 0.12, 0.98, 0, 0, 0), box(1.24, 0.1, 0.86, 0, 0.12, 0)], rock));
  const parts = [box(1.02, 0.34, 0.56, 0, 0.22, 0)];
  // Two roofs, one on the other, as in a stave church.
  const roof = (w, length, y, h) =>
    prism([[-w, 0], [w, 0], [w * 0.52, h * 0.42], [0, h], [-w * 0.52, h * 0.42]], length)
      .rotateY(Math.PI / 2)
      .translate(0, y, 0);
  parts.push(box(0.6, 0.3, 0.3, 0, 0.8, 0));
  for (const x of [-0.56, 0.56])
    for (const z of [-0.33, 0, 0.33]) parts.push(new THREE.CylinderGeometry(0.03, 0.036, 0.4, 8).translate(x, 0.42, z));
  home.add(join(parts, wood));
  home.add(join([roof(0.46, 1.3, 0.54, 0.44), roof(0.27, 0.74, 1.05, 0.44)], gold));
  // Dragon heads cross over each gable.
  const beams = [];
  for (const [x, y, s] of [[-0.66, 0.92, 1], [0.66, 0.92, 1], [-0.38, 1.42, 0.8], [0.38, 1.42, 0.8]])
    for (const side of [-1, 1])
      beams.push(box(0.045, 0.36 * s, 0.05, 0, 0, 0).rotateX(side * 0.62).translate(x, y - 0.02, side * -0.03));
  home.add(join(beams, wood));
  const fire = new THREE.PointLight(0x7fc4ff, 2.6, 3.4);
  fire.position.set(0.85, 0.7, 0);
  home.add(fire);
  return home;
}
