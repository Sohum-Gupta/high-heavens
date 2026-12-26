// The ground a god stands on: basalt for the Norse, broken marble for the
// Greeks, on a low drum with a metal rim. Every god has a piece of its own.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** How high the middle of the ground lies, where the feet are. */
export const FOOT = 0.28;

const LOOKS = {
  norse: { drum: 0x2c3646, rim: 0xaebfd2, dark: 0x1f2530, light: 0x566274 },
  greek: { drum: 0x8d7a62, rim: 0xd9a443, dark: 0x9a8a78, light: 0xe6ddcf, stones: 17, rough: 0.035, loose: 13 },
};

const chance = (id) => {
  let seed = [...id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) >>> 0;
  return () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
};

/** The part of `shape` nearer to `a` than to `b`, a little less for the crack. */
function nearer(shape, a, b, crack) {
  const [nx, ny] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(nx, ny);
  const edge = (nx * (a[0] + b[0]) + ny * (a[1] + b[1])) / 2 - crack * long;
  const out = ([x, y]) => x * nx + y * ny - edge;
  const kept = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length];
    const [s, t] = [out(p), out(q)];
    if (s <= 0) kept.push(p);
    if (s * t < 0) kept.push([p[0] + ((q[0] - p[0]) * s) / (s - t), p[1] + ((q[1] - p[1]) * s) / (s - t)]);
  });
  return kept;
}

/** Paints a whole piece in one colour. */
function tinted(geometry, color) {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  plain.deleteAttribute("uv");
  const n = plain.attributes.position.count;
  const tint = color.toArray();
  plain.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => tint[i % 3]), 3));
  return plain;
}

/** A pillar with cut edges, from the bottom of the drum up to `top`. */
function pillar(shape, top, tilt) {
  const [cx, cy] = shape.reduce(([x, y], p) => [x + p[0] / shape.length, y + p[1] / shape.length], [0, 0]);
  const cut = 0.022;
  const inner = shape.map(([x, y]) => {
    const d = Math.hypot(x - cx, y - cy) || 1;
    const k = Math.max(0.3, 1 - cut / d);
    return [cx + (x - cx) * k, cy + (y - cy) * k];
  });
  const height = ([x, y]) => top + (x - cx) * tilt[0] + (y - cy) * tilt[1];
  const at = [];
  const put = (...points) => points.forEach((p) => at.push(...p));
  shape.forEach((p, i) => {
    const j = (i + 1) % shape.length;
    const q = shape[j];
    const [pu, qu] = [height(p) - cut, height(q) - cut];
    const [a, b] = [inner[i], inner[j]];
    put([p[0], 0.05, p[1]], [p[0], pu, p[1]], [q[0], qu, q[1]], [p[0], 0.05, p[1]], [q[0], qu, q[1]], [q[0], 0.05, q[1]]);
    put([p[0], pu, p[1]], [a[0], height(a), a[1]], [b[0], height(b), b[1]], [p[0], pu, p[1]], [b[0], height(b), b[1]], [q[0], qu, q[1]]);
    put([a[0], height(a), a[1]], [cx, top, cy], [b[0], height(b), b[1]]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Finds the two stones nearest to a point fast: they lie sorted in the squares of
 * a grid, and the search ends when nothing nearer can come.
 */
function sorted(stones) {
  const wide = Math.sqrt(4 / stones.length); // about one stone in each square
  const across = Math.ceil(2 / wide);
  const column = (n) => Math.min(across - 1, Math.max(0, Math.floor((n + 1) / wide)));
  const squares = Array.from({ length: across * across }, () => []);
  for (const stone of stones) squares[column(stone.y) * across + column(stone.x)].push(stone);
  const found = { near: 0, next: 0, first: null, second: null };
  return (x, y) => {
    let [near, next, first, second] = [Infinity, Infinity, stones[0], stones[0]];
    const [cx, cy] = [column(x), column(y)];
    for (let reach = 0; reach <= across; reach++) {
      for (let j = Math.max(0, cy - reach); j <= Math.min(across - 1, cy + reach); j++)
        for (let i = Math.max(0, cx - reach); i <= Math.min(across - 1, cx + reach); i++) {
          if (Math.max(Math.abs(i - cx), Math.abs(j - cy)) !== reach) continue;
          for (const stone of squares[j * across + i]) {
            const [dx, dy] = [x - stone.x, y - stone.y];
            const d = dx * dx + dy * dy;
            if (d < near) {
              next = near;
              second = first;
              near = d;
              first = stone;
            } else if (d < next) {
              next = d;
              second = stone;
            }
          }
        }
      // Whatever is farther out is at least this far away.
      if (next <= (reach * wide) ** 2) break;
    }
    return Object.assign(found, { near: Math.sqrt(near), next: Math.sqrt(next), first, second });
  };
}

/**
 * Craggy ground, shaped like a sculptor would cut it: big tilted faces, broken
 * into smaller ones, with an outcrop behind the god and a ragged rim.
 */
function crag(random, back, dark, light) {
  const scatter = (count, tilt, rise) =>
    Array.from({ length: count }, (_, i) => {
      const far = Math.sqrt((i + 0.5) / count) * 0.98;
      const turn = i * 2.39996 + (random() - 0.5) * 1.1;
      return { x: Math.cos(turn) * far, y: Math.sin(turn) * far, up: (random() - 0.5) * rise, tx: (random() - 0.5) * tilt, ty: (random() - 0.5) * tilt, tone: random() };
    });
  const faces = [scatter(24, 0.5, 0.11), scatter(120, 0.7, 0.036), scatter(420, 0.8, 0.012)].map(sorted);
  // The height of the face a point lies on, sloping steeply over to the next one.
  const cut = (stones, x, y, soft) => {
    const { near, next, first, second } = stones(x, y);
    const on = (stone) => stone.up + (x - stone.x) * stone.tx + (y - stone.y) * stone.ty;
    const gap = Math.min(1, (next - near) / soft);
    const mix = 0.5 + 0.5 * gap;
    return { up: on(first) * mix + on(second) * (1 - mix), gap, tone: first.tone * mix + second.tone * (1 - mix) };
  };
  const peaks = Array.from({ length: 5 }, (_, i) => {
    const turn = back + (i - 2) * 0.36 + (random() - 0.5) * 0.2;
    const far = 0.72 + random() * 0.1;
    return { x: Math.cos(turn) * far, y: Math.sin(turn) * far, high: (0.3 - Math.abs(i - 2) * 0.07) * (0.65 + random() * 0.6), wide: 0.2 + random() * 0.08 };
  });
  const [rings, around] = [56, 240];
  const [at, colors, index] = [[], [], []];
  const color = new THREE.Color();
  for (let ring = 0; ring <= rings + 1; ring++) {
    for (let step = 0; step < around; step++) {
      const turn = (step / around) * Math.PI * 2;
      const ragged = 0.9 + 0.022 * Math.sin(turn * 7 + back * 9) + 0.016 * Math.sin(turn * 17 + back * 5);
      const far = Math.min(1, ring / rings) * ragged;
      const [x, y] = [Math.cos(turn) * far, Math.sin(turn) * far];
      const [big, mid, small] = [cut(faces[0], x, y, 0.045), cut(faces[1], x, y, 0.022), cut(faces[2], x, y, 0.02)];
      const feet = 0.3 + 0.7 * Math.min(1, Math.max(0, (far - 0.3) / 0.35)); // flatter where the god stands
      let rock = 0;
      for (const peak of peaks) rock = Math.max(rock, peak.high * (1 - Math.hypot(x - peak.x, y - peak.y) / peak.wide));
      const crack = (1 - big.gap) * 0.03 + (1 - mid.gap) * 0.01;
      let up = FOOT + (big.up + mid.up) * feet + small.up - crack + rock * (1 + big.up * 3 + mid.up * 9) - 0.09 * Math.max(0, (far - 0.76) / 0.14) ** 2;
      if (ring > rings) up = 0.08;
      at.push(x * (ring > rings ? 1.03 : 1), up, y * (ring > rings ? 1.03 : 1));
      color.copy(dark).lerp(light, 0.15 + big.tone * 0.4 + mid.tone * 0.4 + rock * 0.5).multiplyScalar(0.45 + 0.4 * big.gap + 0.15 * mid.gap);
      colors.push(color.r, color.g, color.b);
      if (ring <= rings) {
        const [a, b] = [ring * around + step, ring * around + ((step + 1) % around)];
        index.push(a, b, a + around, b, b + around, a + around);
      }
    }
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  ground.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  ground.setIndex(index);
  ground.computeVertexNormals();
  return ground;
}

function build(id, pantheon) {
  const look = LOOKS[pantheon];
  const random = chance(id);
  const dark = new THREE.Color(look.dark);
  const shade = () => dark.clone().lerp(new THREE.Color(look.light), random());
  // Behind the god the rock rises, out of the way of legs and weapons.
  const back = Math.PI * (1.25 + random() * 0.5);
  if (pantheon === "norse") return crag(random, back, dark, new THREE.Color(look.light));
  const parts = [];

  // Split the round ground into stones, each nearest to its own middle.
  const middles = Array.from({ length: look.stones }, (_, i) => {
    const far = Math.sqrt((i + 0.5) / look.stones) * 0.9;
    const turn = i * 2.39996 + (random() - 0.5) * 0.9;
    return [Math.cos(turn) * far, Math.sin(turn) * far];
  });
  const round = Array.from({ length: 36 }, (_, i) => [Math.cos((i / 36) * Math.PI * 2) * 0.93, Math.sin((i / 36) * Math.PI * 2) * 0.93]);
  for (const a of middles) {
    let shape = round;
    for (const b of middles) if (a !== b) shape = nearer(shape, a, b, 0.011);
    if (shape.length < 3) continue;
    const far = Math.hypot(...a);
    const edge = Math.max(0, (far - 0.5) / 0.4);
    const behind = Math.max(0, Math.cos(Math.atan2(a[1], a[0]) - back)) ** 3;
    const top = FOOT + (random() - 0.5) * look.rough * (0.3 + edge * 1.6) - edge * 0.05 + edge * behind * 0.05;
    const lean = 0.05 * edge;
    parts.push(tinted(pillar(shape, Math.max(0.2, top), [(random() - 0.5) * lean * 2, (random() - 0.5) * lean * 2]), shade()));
  }

  // Loose rocks, most of them near the rim.
  for (let i = 0; i < look.loose; i++) {
    const size = 0.035 + random() ** 2 * 0.075;
    const turn = back + (random() - 0.5) * (i < 5 ? 1.6 : 6.28);
    const far = 0.66 + random() * 0.2;
    const rock = new THREE.DodecahedronGeometry(size, 0);
    rock.scale(1 + random() * 0.6, 0.7 + random() * 0.5, 1).rotateY(random() * 6).rotateX(random() * 0.6);
    rock.translate(Math.cos(turn) * far, FOOT - 0.03 + size * 0.45, Math.sin(turn) * far);
    parts.push(tinted(rock, shade()));
  }
  {
    // A piece of a fallen column.
    const grooves = 14;
    const wave = new THREE.Shape(
      Array.from({ length: grooves * 4 }, (_, i) => {
        const a = (i / (grooves * 4)) * Math.PI * 2;
        const r = 0.135 - 0.016 * Math.abs(Math.sin((a * grooves) / 2)) ** 0.7;
        return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
      }),
    );
    const drum = new THREE.ExtrudeGeometry(wave, { depth: 0.17 + random() * 0.16, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
    const lies = random() < 0.5;
    if (lies) drum.rotateY(random() * 1.2 - 0.6);
    else drum.rotateX(-Math.PI / 2 + 0.12);
    drum.translate(Math.cos(back) * 0.7, FOOT + (lies ? 0.1 : -0.04), Math.sin(back) * 0.7);
    parts.push(tinted(drum, new THREE.Color(look.light)));
  }
  const ground = mergeGeometries(parts);
  ground.computeVertexNormals(); // every face flat, as if broken off
  return ground;
}

/** Stone with grain: frost on the basalt, veins in the marble. */
function stoneOf(pantheon) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: pantheon === "norse" ? 0.78 : 0.62, envMapIntensity: 0.6 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 lies; varying vec3 faces; varying mat3 turned;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nlies = position; faces = normal; turned = normalMatrix;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 lies; varying vec3 faces; varying mat3 turned;
        float dice(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float grainy(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(dice(i), dice(i + vec3(1,0,0)), f.x), mix(dice(i + vec3(0,1,0)), dice(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(dice(i + vec3(0,0,1)), dice(i + vec3(1,0,1)), f.x), mix(dice(i + vec3(0,1,1)), dice(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float layers(vec3 p) { return grainy(p) * .5 + grainy(p * 2.1) * .27 + grainy(p * 4.3) * .15 + grainy(p * 8.7) * .08; }
        float pits(vec3 p) { return grainy(p * 19.) * .6 + grainy(p * 47.) * .4; }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        float g = layers(lies * 9.);
        diffuseColor.rgb *= .5 + g;
        ${
          pantheon === "norse"
            ? `float frost = smoothstep(.6, 1., faces.y) * smoothstep(.45, .85, layers(lies * 6. + 7.));
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .64, .82), frost * .7);`
            : `float vein = 1. - smoothstep(0., .035, abs(layers(lies * 3.4 + 3.) - .5));
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .33, .27), vein * .55);`
        }
        diffuseColor.rgb *= mix(.45, 1., smoothstep(.12, .27, lies.y)); // dark in the cracks`,
      )
      // Grain that catches the light.
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
        {
          vec2 e = vec2(.004, 0.);
          vec3 slope = vec3(pits(lies + e.xyy), pits(lies + e.yxy), pits(lies + e.yyx)) - pits(lies);
          normal = normalize(normal - turned * slope * ${pantheon === "norse" ? "3.4" : "1.5"});
        }`,
      );
  };
  material.customProgramCacheKey = () => `rock ${pantheon}`;
  return material;
}

const outline = [[0, 0], [1, 0], [1, 0.07], [0.96, 0.1], [0.96, 0.13], [0.9, 0.17], [0, 0.17]];
const drumShape = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 64);
const rimShape = new THREE.TorusGeometry(0.965, 0.028, 10, 72).rotateX(Math.PI / 2).translate(0, 0.115, 0);
const grounds = new Map();

/** The ground under a god: drum, rim and rock. */
export function groundOf(id, pantheon) {
  const side = LOOKS[pantheon] ? pantheon : "greek";
  if (!grounds.has(id)) grounds.set(id, build(id, side));
  return [
    new THREE.Mesh(drumShape, new THREE.MeshStandardMaterial({ color: LOOKS[side].drum, roughness: 0.55 })),
    new THREE.Mesh(rimShape, new THREE.MeshStandardMaterial({ color: LOOKS[side].rim, roughness: 0.28, metalness: 0.85 })),
    new THREE.Mesh(grounds.get(id), stoneOf(side)),
  ];
}
