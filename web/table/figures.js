// The gods as statues. A figure is a model in web/figures/ named after its god;
// a god without one stands there as its painted picture instead, so figures can
// be added or swapped one by one.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { FIGURES } from "../figures/list.js";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** The models stand on a round base of radius 1. On the table it is this big. */
const SCALE = 0.56;

/** The round foot under every god, in the colours of its pantheon. */
const FEET = {
  norse: { stone: 0x4d6076, rim: 0xaebfd2 },
  greek: { stone: 0x9b8a72, rim: 0xd9a443 },
};
const FOOT = 0.2;

/**
 * Paint. Seen from the front a figure carries its painting itself (`map`), so
 * faces and jewels are as sharp as on the card. Elsewhere it has the colours of
 * its corners. The alpha of a corner says how much of the painting shows there.
 */
function paint(map) {
  const material = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap: map,
    bumpScale: 1.4,
    roughness: 0.62,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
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
        // Bright yellow paint is gold, and shines.
        `float gold = smoothstep(.12, .4, coat.r - coat.b) * smoothstep(.55, .75, coat.g / max(coat.r, .01)) * smoothstep(.25, .6, coat.r);
        float roughnessFactor = mix(roughness, .3, gold);`,
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = .55 * gold;")
      .replace("dHdxy_fwd()", "front * dHdxy_fwd()");
  };
  return material;
}

/** The foot: a low drum of stone with a metal rim. */
function footOf({ stone, rim }) {
  const outline = [[0, 0], [1, 0], [1, 0.07], [0.96, 0.1], [0.96, 0.13], [0.9, FOOT], [0, FOOT]];
  const drum = new THREE.Mesh(
    new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 64),
    new THREE.MeshStandardMaterial({ color: stone, roughness: 0.55, flatShading: false }),
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.965, 0.028, 10, 72).rotateX(Math.PI / 2).translate(0, 0.115, 0),
    new THREE.MeshStandardMaterial({ color: rim, roughness: 0.28, metalness: 0.85 }),
  );
  return [drum, ring];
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
        return { geometry: mesh.geometry, matrix: mesh.matrixWorld.clone(), map, unpack: mesh.material.map };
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
  const feet = footOf(FEET[pantheon] ?? FEET.greek);
  add(...feet);
  const statue = ({ geometry, matrix, map }) => {
    const mesh = new THREE.Mesh(geometry, paint(map));
    mesh.applyMatrix4(matrix);
    mesh.position.y += FOOT - 0.02;
    return mesh;
  };
  figure.userData.ready = (FIGURES.includes(id) ? shapeOf(id).then(statue) : Promise.reject())
    .catch(() => picture(id))
    .then(add, () => {});
  return figure;
}

/** Fetches models ahead, so that a god never enters late. */
export async function loadFigures(ids) {
  for (const id of ids) if (FIGURES.includes(id)) await shapeOf(id).catch(() => {});
}
