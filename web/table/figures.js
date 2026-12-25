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

// Norse gods are cut from ice-blue stone, Greek gods from warm marble.
const LOOKS = {
  norse: { light: 0x86a9c8, dark: 0x050f22, roughness: 0.34 },
  greek: { light: 0xcfb48a, dark: 0x1f0d05, roughness: 0.38 },
};

/** Stone, with the creases of the model (its vertex colors) in a dark tone. */
function stone({ light, dark, roughness }) {
  const material = new THREE.MeshPhysicalMaterial({
    color: light,
    roughness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.crease = { value: new THREE.Color(dark) };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 crease;")
      .replace(
        "#include <color_fragment>",
        `float open = pow(smoothstep(.1, 1., vColor.r), 1.5);
        diffuseColor.rgb = mix(crease, diffuseColor.rgb, open);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = mix(.8, roughness, open);",
      );
  };
  return material;
}

const shapes = new Map();
/** The shape of a god, loaded once. */
function shapeOf(id) {
  if (!shapes.has(id))
    shapes.set(
      id,
      loader.loadAsync(`figures/${id}.glb`).then(({ scene }) => {
        let mesh = null;
        scene.updateMatrixWorld(true);
        scene.traverse((part) => (mesh = part.isMesh ? part : mesh));
        // The model is packed into whole numbers; this unpacks its place.
        return { geometry: mesh.geometry, matrix: mesh.matrixWorld.clone() };
      }),
    );
  return shapes.get(id);
}

async function picture(id) {
  const map = await new THREE.TextureLoader().loadAsync(`art/${id}.webp`);
  map.colorSpace = THREE.SRGBColorSpace;
  const { width, height } = map.image;
  const tall = 3.1;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry((tall * width) / height, tall).translate(0, tall / 2 + 0.1, 0),
    new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }),
  );
  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1, 0.16, 40).translate(0, 0.08, 0),
    new THREE.MeshStandardMaterial({ color: 0x55506a, roughness: 0.5 }),
  );
  return [mesh, foot];
}

/** A god's figure. It is empty until its model has arrived. */
export function createFigure(id, pantheon) {
  const figure = new THREE.Group();
  const material = stone(LOOKS[pantheon] ?? LOOKS.greek);
  figure.scale.setScalar(SCALE);
  figure.userData.material = material;
  const add = (parts) => {
    for (const part of parts) {
      part.castShadow = part.receiveShadow = true;
      figure.add(part);
    }
  };
  const statue = ({ geometry, matrix }) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.applyMatrix4(matrix);
    return [mesh];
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
