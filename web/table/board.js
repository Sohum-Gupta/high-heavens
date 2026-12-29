// The battlefield: an island of six-sided stone columns, floating in the sky.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BASES, CENTRAL, HEXES, INVOKING } from "../../game/board.js";
import { CARVED, MARKS, carvings, calmShine } from "./carvings.js";
import { createHomes } from "./homes.js";
import { paintStone } from "./noise.js";
import { createEdge } from "./edge.js";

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

/** Which carving a hex has. Many are plain, so that the others are seen. */
function markOf(id, i) {
  if (CENTRAL.includes(id)) return MARKS.bolt;
  const { x } = placeOf(id);
  if (INVOKING.flat().includes(id) || BASES.includes(id) || random(i + 9) < 0.18 + 0.5 * Math.max(0, 1 - Math.abs(x) / 3.4)) return MARKS.plain;
  const own = x < 0 ? [MARKS.knot, MARKS.runes, MARKS.stave] : [MARKS.key, MARKS.laurel, MARKS.waves];
  return own[Math.floor(random(i + 31) * 3)];
}

export const COLORS = {
  norse: new THREE.Color(0x7fc4ff),
  greek: new THREE.Color(0xffc46b),
};

/**
 * The light that lives in the stone. Every few breaths a ring of it runs out
 * from each home, cold from Asgard and golden from Olympus, until the two meet
 * in the middle. In between a slow shimmer wanders through the veins.
 */
const TIDE = /* glsl */ `
  vec3 tide(vec3 at, float cut, float vein, float middle) {
    vec3 cold = vec3(.2, .55, 1.), warm = vec3(1., .55, .16);
    vec3 c = vec3(0.);
    float beat = mod(time, 11.);
    for (int i = 0; i < 2; i++) {
      float far = length(at.xz - vec2(i == 0 ? -6.0622 : 6.0622, 0.));
      float run = beat * 2.1 - far;
      // A sharp front and a long tail.
      float glow = run < 0. ? exp(run * 5.) : exp(-run * .85);
      glow *= smoothstep(8.4, 5., far) * smoothstep(0., .6, beat);
      c += (i == 0 ? cold : warm) * glow * (cut * 1.15 + vein * .75 + .045) * (1. - .55 * middle);
    }
    float drift = texture2D(grain, at.xz * .045 + time * vec2(.006, .0035)).r;
    float wander = smoothstep(.5, .72, drift);
    vec3 side = mix(cold, warm, smoothstep(-5., 5., at.x));
    c += side * wander * (cut * .3 + vein * .4);
    // The four hexes in the middle always glow a little, and answer the waves.
    float answer = exp(-max(0., beat - 2.7) * .8) * step(2.7, beat);
    c += vec3(1., .62, .22) * middle * (cut * (.42 + .1 * sin(time * 1.7) + answer * .5) + .035 + answer * .025);
    return c;
  }`;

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
  const tide = { time: { value: 0 }, carving: { value: carvings() } };
  stone.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, tide, { grain: { value: grain } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float mark; varying float vMark; varying vec3 vAt, vOwn;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vMark = mark; vOwn = position;
        vAt = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying float vMark; varying vec3 vAt, vOwn; uniform sampler2D grain; uniform float time;
        ${CARVED}
        vec3 grainAt(vec3 p) { return texture2D(grain, p.xz * .11 + p.y * vec2(.13, .07)).rgb; }
        ${TIDE}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 g = grainAt(vAt), g2 = grainAt(vAt * 2.7 + 5.);
        float top = vMark < 0. ? 0. : step(-.012, vOwn.y);
        float middle = step(6.5, vMark);
        float cut = top * carved(vOwn.xz, max(vMark, 0.));
        diffuseColor.rgb *= .5 + g.r * .75 + (g2.r - .5) * .5 + (g.b - .5) * .1;
        diffuseColor.rgb += vColor.rgb * g.g * .85;
        // The chisel leaves a dark groove; in the middle it is filled with gold.
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .34, vec3(.95, .58, .2), middle), cut * .9);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(clamp(roughness + (g2.r - .5) * .7 - g.g * .25, .16, 1.), .3, cut * middle);",
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(metalness, .85, cut * middle);")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float e = .02;
        vec2 slope = vec2(grainAt(vAt * 2.7 + 5. + vec3(e, 0., 0.)).r, grainAt(vAt * 2.7 + 5. + vec3(0., 0., e)).r) - g2.r;
        if (top > 0.) slope -= (vec2(carved(vOwn.xz + vec2(.012, 0.), vMark), carved(vOwn.xz + vec2(0., .012), vMark)) - cut) * .22;
        normal = normalize(normal - (viewMatrix * vec4(slope.x, 0., slope.y, 0.)).xyz * 2.2);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += tide(vAt, cut, g.g, middle);`,
      );
    calmShine(shader, 0.35);
  };

  const tops = new THREE.InstancedMesh(top, stone, HEXES.length);
  const pillar = new THREE.CylinderGeometry(0.955, 0.8, 1, 6, 1).translate(0, -0.5, 0);
  const pillars = new THREE.InstancedMesh(pillar, stone, HEXES.length);
  const cold = new THREE.Color(0x3a5170);
  const middle = new THREE.Color(0x3b3a52);
  const warm = new THREE.Color(0x7d6a5b);
  const golden = new THREE.Color(0x9a6a34);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const flat = new THREE.Quaternion();
  HEXES.forEach(({ id }, i) => {
    const at = placeOf(id);
    const side = at.x / 8;
    color.copy(middle).lerp(side < 0 ? cold : warm, Math.min(1, Math.abs(side) * 1.25));
    color.offsetHSL(0, 0, (random(i) - 0.5) * 0.035);
    if (CENTRAL.includes(id)) color.lerp(golden, 0.55);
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
  tops.geometry.setAttribute("mark", new THREE.InstancedBufferAttribute(Float32Array.from(HEXES, ({ id }, i) => markOf(id, i)), 1));
  pillars.geometry.setAttribute("mark", new THREE.InstancedBufferAttribute(new Float32Array(HEXES.length).fill(-1), 1));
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
    lines.setColorAt(i, CENTRAL.includes(id) ? color.set(0xffb347).multiplyScalar(0.95) : color.multiplyScalar(0.5));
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
    // It covers the stone as well as lighting it, or the golden middle would turn it white.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { color: { value: new THREE.Color() }, time: { value: 0 }, power: { value: 0 } },
    vertexShader:
      "varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: /* glsl */ `
      varying vec2 p; uniform vec3 color; uniform float time, power;
      void main() {
        vec2 q = abs(p);
        float edge = max(q.x, q.x * .5 + q.y * .8660254) / .8054;
        float rim = smoothstep(.72, .99, edge), body = .16 + .3 * pow(edge, 3.);
        float wave = .82 + .18 * sin(time * 3.2 - edge * 5.);
        gl_FragColor = vec4(color * (body + rim * 1.15) * wave * power, min(1., (.34 + .2 * edge + rim * .5) * power));
      }`,
  });
  for (const { id } of HEXES) {
    const mesh = new THREE.Mesh(plate, glow.clone());
    mesh.position.copy(placeOf(id)).setY(0.012);
    mesh.visible = false;
    mesh.renderOrder = 2;
    lit.add(mesh);
    lights.set(id, { mesh, want: 0, now: 0, hint: null });
  }
  let hovered = null;
  // Numbers that lie on the hexes, the right way up for whoever looks.
  const digits = new Map();
  const slab = new THREE.PlaneGeometry(0.8, 0.8).rotateX(-Math.PI / 2);
  function inkOf(n) {
    if (!digits.has(n)) {
      const page = document.createElement("canvas");
      page.width = page.height = 128;
      const pen = page.getContext("2d");
      Object.assign(pen, { font: "900 92px Cinzel, serif", textAlign: "center", textBaseline: "middle", lineWidth: 14, lineJoin: "round", strokeStyle: "#1a0503", fillStyle: "#ffd9cf" });
      pen.strokeText(n, 64, 66);
      pen.fillText(n, 64, 66);
      const map = new THREE.CanvasTexture(page);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      digits.set(n, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    }
    return digits.get(n);
  }
  function number(id, light, n) {
    if (!n) return void (light.number && (light.number.visible = false));
    if (!light.number) {
      light.number = new THREE.Mesh(slab, inkOf(n));
      light.number.position.copy(placeOf(id)).setY(0.03);
      light.number.renderOrder = 3;
      lit.add(light.number);
    }
    Object.assign(light.number, { visible: true, material: inkOf(n) });
  }
  function paint({ mark, hint, now, mesh }) {
    const { color } = mesh.material.uniforms;
    if (mark || hint) color.value.set(mark || hint.color);
    else if (now < 0.05) color.value.set(0xbcd3ff);
  }
  onTick((dt, time) => {
    if (!stage.calm) tide.time.value = time;
    const { elements } = stage.camera.matrixWorld;
    const turned = Math.atan2(-elements[2], elements[0]);
    for (const { number } of lights.values()) if (number?.visible) number.rotation.y = turned;
    for (const [id, light] of lights) {
      const want = light.want * (id === hovered ? 2 : 1) || Math.max(light.hint?.power ?? 0, id === hovered ? 0.35 : 0);
      light.now += (want - light.now) * Math.min(1, dt * 14);
      light.mesh.visible = light.now > 0.01;
      const { uniforms } = light.mesh.material;
      uniforms.time.value = time;
      uniforms.power.value = light.now;
    }
  });

  const old = { grain, time: tide.time };
  const { homes, peek } = createHomes(stage, group, old);
  createEdge(stage, group, old);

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
    peek,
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
        light.mark = mark;
        paint(light);
      }
    },
    /** What lies under the lights: `hints` maps hexes to a color, how strong it is, 0 to 1, and maybe a number. */
    area(hints) {
      for (const [id, light] of lights) {
        light.hint = hints.get(id) ?? null;
        paint(light);
        number(id, light, light.hint?.n);
      }
    },
    /** The hexes that are lit. */
    lit: () => [...lights].filter(([, light]) => light.want).map(([id]) => id),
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
