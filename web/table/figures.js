// The gods as statues. A figure is a model in web/figures/ named after its god;
// a god without one stands there as its painted picture instead, so figures can
// be added or swapped one by one.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { BUILDINGS, FIGURES } from "../figures/list.js";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** The models stand on a round base of radius 1. On the table it is this big. */
const SCALE = 0.56;

/** The round foot under every god, in the colours of its pantheon. */
const FEET = {
  norse: { stone: 0x4d6076, rim: 0xaebfd2, cloud: 0x8ea6c4 },
  greek: { stone: 0x9b8a72, rim: 0xd9a443, cloud: 0xd9c8b2 },
};
const FOOT = 0.28;

/**
 * Paint. Seen from the front a figure carries its painting itself (`map`), so
 * faces and jewels are as sharp as on the card. Elsewhere it has the colours of
 * its corners. The alpha of a corner says how much of the painting shows there.
 */
/** The clock of all figures, in seconds. */
export const life = { value: 0 };

/**
 * What shines by itself: where on the painting, and its light. Zeus's bolt has
 * its colour in dots at the right edge, the flame of Asclepius is the only thing
 * on him that is green blue, Apollo's arrow and the embers
 * of Hephaestus are the brightest orange.
 */
const FIRE = "vec3(3., 1.1, .15) * smoothstep(.76, .93, coat.r - coat.b) * (.8 + .2 * sin(life * 9.) * sin(life * 3.7))";
const GLOW = {
  zeus: "vec3(.45, .75, 1.7) * step(.985, vMapUv.x) * smoothstep(.55, .75, coat.b) * (.75 + .25 * sin(life * 23.) * sin(life * 7.3) + .6 * step(.985, sin(life * 1.9)))",
  apollo: FIRE,
  hephaestus: FIRE,
  asclepius: "vec3(.1, .8, .85) * smoothstep(.03, .12, min(coat.g, coat.b) - coat.r) * smoothstep(.2, .5, coat.g) * (.75 + .25 * sin(life * 2.1))",
};

function paint(map, sway = 0, glow = "vec3(0.)") {
  const own = { value: Math.random() * 7 };
  const material = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: map,
    bumpScale: 1.4,
    roughness: 0.62,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    // They breathe: a slow sway that grows with the height, each at its own pace.
    shader.uniforms.life = life;
    shader.uniforms.own = own;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float life;\nuniform float own;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 high = modelMatrix * vec4(position, 1.);
        float tall = (high.y - modelMatrix[3].y) * ${sway.toFixed(4)};
        vec3 drift = vec3(sin(life * 1.3 + own), 0., cos(life * .9 + own * 1.6)) * tall * tall;
        transformed += inverse(mat3(modelMatrix)) * drift;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <color_fragment>", "")
      .replace(
        "#include <map_fragment>",
        `vec3 side = sRGBTransferEOTF(vec4(vColor.rgb, 1.)).rgb;
        float front = smoothstep(.1, .8, vColor.a);
        vec3 coat = mix(side, texture2D(map, vMapUv).rgb, front);
        diffuseColor.rgb *= coat;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        // Bright yellow paint is gold, and shines. An alpha of .83 says that it is hair or skin.
        `float gold = smoothstep(.12, .4, coat.r - coat.b) * smoothstep(.55, .75, coat.g / max(coat.r, .01)) * smoothstep(.25, .6, coat.r) * step(.9, vColor.a);
        float roughnessFactor = mix(roughness, .38, gold);`,
      )
      .replace("#include <common>", "#include <common>\nuniform float life;")
      .replace(
        "#include <emissivemap_fragment>",
        `totalEmissiveRadiance += ${glow};`,
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = .55 * gold;")
      .replace("dHdxy_fwd()", "front * dHdxy_fwd()");
  };
  material.customProgramCacheKey = () => `${sway} ${glow}`;
  return material;
}

/** The foot: a low drum of stone with a metal rim, and the clouds the gods walk on. */
function footOf(id, { stone, rim, cloud }) {
  const outline = [[0, 0], [1, 0], [1, 0.07], [0.96, 0.1], [0.96, 0.13], [0.9, 0.17], [0, 0.17]];
  const drum = new THREE.Mesh(
    new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), 64),
    new THREE.MeshStandardMaterial({ color: stone, roughness: 0.55 }),
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.965, 0.028, 10, 72).rotateX(Math.PI / 2).translate(0, 0.115, 0),
    new THREE.MeshStandardMaterial({ color: rim, roughness: 0.28, metalness: 0.85 }),
  );
  let seed = [...id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) >>> 0;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const clouds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshStandardMaterial({ color: cloud, roughness: 0.85 }),
    46,
  );
  const spot = new THREE.Object3D();
  for (let i = 0; i < clouds.count; i++) {
    // Even places in a sunflower's pattern, lower towards the rim.
    const far = Math.sqrt((i + 0.5) / clouds.count);
    const turn = i * 2.39996 + random() * 0.5;
    const size = 0.12 + random() * 0.09;
    spot.position.set(Math.cos(turn) * far * 0.76, FOOT - 0.06 - far * far * 0.09, Math.sin(turn) * far * 0.76);
    spot.scale.set(size * 1.25, size * 0.85, size * 1.25);
    spot.rotation.y = random() * 3;
    spot.updateMatrix();
    clouds.setMatrixAt(i, spot.matrix);
  }
  return [drum, ring, clouds];
}

const loadMap = async (path) => {
  const map = await new THREE.TextureLoader().loadAsync(path);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

const shapes = new Map();
/** The shape and the painting of a god, loaded once. */
function shapeOf(id) {
  if (!shapes.has(id))
    shapes.set(
      id,
      Promise.all([loader.loadAsync(`figures/${id}.glb`), loadMap(`figures/${id}.webp`)]).then(([{ scene }, map]) => {
        map.flipY = false;
        let mesh = null;
        scene.updateMatrixWorld(true);
        scene.traverse((part) => (mesh = part.isMesh ? part : mesh));
        // The model is packed into whole numbers; this unpacks its place.
        return { geometry: mesh.geometry, matrix: mesh.matrixWorld.clone(), map };
      }),
    );
  return shapes.get(id);
}

async function picture(id) {
  const map = await loadMap(`art/${id}.webp`);
  const { width, height } = map.image;
  const tall = 3;
  return new THREE.Mesh(
    new THREE.PlaneGeometry((tall * width) / height, tall).translate(0, tall / 2 + FOOT, 0),
    new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }),
  );
}

/** A painted building, 3 high like the gods. Fails when there is none. */
export async function createBuilding(id) {
  if (!BUILDINGS.includes(id)) throw new Error("no model");
  const { geometry, matrix, map } = await shapeOf(id);
  const mesh = new THREE.Mesh(geometry, paint(map));
  mesh.applyMatrix4(matrix);
  return new THREE.Group().add(mesh);
}

/** A god's figure. Only its foot is there until its model has arrived. */
export function createFigure(id, pantheon) {
  const figure = new THREE.Group();
  figure.scale.setScalar(SCALE);
  const add = (...parts) => {
    for (const part of parts) {
      part.castShadow = part.receiveShadow = true;
      figure.add(part);
    }
  };
  const feet = footOf(id, FEET[pantheon] ?? FEET.greek);
  add(...feet);
  const statue = ({ geometry, matrix, map }) => {
    const mesh = new THREE.Mesh(geometry, paint(map, 0.11, GLOW[id]));
    mesh.applyMatrix4(matrix);
    const size = id === "hermes" ? 1.2 : 1; // his raised arms count in his height
    mesh.scale.multiplyScalar(size);
    mesh.position.multiplyScalar(size);
    mesh.position.y += FOOT + 0.02;
    return mesh;
  };
  figure.userData.ready = (FIGURES.includes(id) ? shapeOf(id).then(statue) : Promise.reject())
    .catch(() => picture(id))
    .then(add, () => {});
  return figure;
}

let waiting = [];
let fetching = false;
/** Fetches models ahead, one by one, so that a god never enters late. The last ones asked for go first. */
export async function loadFigures(ids) {
  const wanted = ids.filter((id) => FIGURES.includes(id) && !shapes.has(id));
  waiting = [...wanted, ...waiting.filter((id) => !wanted.includes(id))];
  if (fetching) return;
  fetching = true;
  while (waiting.length) await shapeOf(waiting.shift()).catch(() => {});
  fetching = false;
}
