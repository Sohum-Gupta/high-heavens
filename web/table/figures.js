// The gods as statues. A figure is a model in web/figures/ named after its god;
// a god without one stands there as its painted picture instead, so figures can
// be added or swapped one by one.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { BUILDINGS, FIGURES } from "../figures/list.js";
import { CARDS } from "../../game/cards.js";
import { createLimbs } from "./limbs.js";
import { RIGS } from "./rigs.js";
import { FOOT, groundOf } from "./rocks.js";

MeshoptDecoder.useWorkers?.(2);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Unpacked beside the game. The colours stay as they are in the file.
const pictures = new THREE.ImageBitmapLoader().setOptions({ premultiplyAlpha: "none", colorSpaceConversion: "none" });
/** The models stand on a round base of radius 1. On the table it is this big. */
const SCALE = 0.56;

/**
 * Paint. Seen from the front a figure carries its painting itself (`map`), so
 * faces and jewels are as sharp as on the card. Elsewhere it has the colours of
 * its corners. The alpha of a corner says how much of the painting shows there.
 */
/** The clock of all figures, in seconds. */
export const life = { value: 0 };

/**
 * What the moves can do to a figure, though it is one solid piece: bend it like
 * a reed and twist it around its middle (both grow with the height), let it
 * glow, turn it to stone, and dissolve it from the feet up with a burning edge.
 */
const lookOf = () => ({
  root: { value: new THREE.Vector3() }, // where it stands
  bend: { value: new THREE.Vector2() }, // how far its head leans, along x and z
  twist: { value: 0 },
  flash: { value: new THREE.Color(0) },
  stone: { value: 0 },
  gone: { value: 0 }, // 1 is all gone
  edge: { value: new THREE.Color(0xffffff) },
});
export const TALL = 1.7;
/** The statue stands this high on its foot. */
export const STAND = FOOT + 0.02;
/** Where a figure turns grey; the paint of the statues has a place for it too. */
const STONE = "// (stone)";
const POSE = `
  vec4 stands = modelMatrix * vec4(transformed, 1.);
  float up = max(0., stands.y - root.y) / ${TALL};
  vec2 off = stands.xz - root.xz;
  float turn = twist * up;
  vec2 turned = vec2(off.x * cos(turn) + off.y * sin(turn), off.y * cos(turn) - off.x * sin(turn));
  vec3 moved = vec3(turned - off + bend * pow(up, 1.4), -dot(bend, bend) * .3 * up).xzy;
  transformed += inverse(mat3(modelMatrix)) * moved;`;
const HERE = `
  #ifdef USE_INSTANCING
    placed = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz - root;
  #else
    placed = (modelMatrix * vec4(transformed, 1.)).xyz - root;
  #endif`;
/** A body with bones (limbs.js): every corner goes where those that hold it go. */
const HELD = "mat4 held = skinWeight.x * bones[int(skinIndex.x)] + skinWeight.y * bones[int(skinIndex.y)] + skinWeight.z * bones[int(skinIndex.z)] + skinWeight.w * bones[int(skinIndex.w)];";
function boned(shader, limbs) {
  shader.uniforms.bones = limbs.uniform;
  const lit = shader.vertexShader.includes("#include <defaultnormal_vertex>");
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\nuniform mat4 bones[${limbs.uniform.value.length}]; attribute vec4 skinIndex; attribute vec4 skinWeight;`)
    .replace("#include <beginnormal_vertex>", lit ? `#include <beginnormal_vertex>\n${HELD}\nobjectNormal = mat3(held) * objectNormal;` : "#include <beginnormal_vertex>")
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${lit ? "" : HELD}\ntransformed = (held * vec4(transformed, 1.)).xyz;`);
}
/** Lets a material follow a look. `poses` is for the statue, not for its foot. */
function enchant(material, look, poses = false, limbs = null) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, look);
    if (limbs) boned(shader, limbs);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec3 root; uniform vec2 bend; uniform float twist; varying vec3 placed;")
      .replace("#include <project_vertex>", `${poses ? POSE : ""}${HERE}\n#include <project_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 flash, edge; uniform float stone, gone; varying vec3 placed;
        float grit(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float grain(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(grit(i), grit(i + vec3(1,0,0)), f.x), mix(grit(i + vec3(0,1,0)), grit(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(grit(i + vec3(0,0,1)), grit(i + vec3(1,0,1)), f.x), mix(grit(i + vec3(0,1,1)), grit(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`,
      )
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${STONE}`)
      .replace("// (stone)", "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))) * vec3(.62, .66, .78) + .015, stone);")
      .replace(
        "#include <opaque_fragment>",
        `float melt = grain(placed * 9.) * .55 + clamp(placed.y / 1.8, 0., 1.) * .45;
        float away = gone * 1.16 - .08;
        if (gone > 0. && melt < away) discard;
        outgoingLight += flash + edge * 5. * step(.0001, gone) * smoothstep(.09, .0, melt - away);
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `${key} ${poses} ${limbs?.uniform.value.length ?? 0}`;
  return material;
}

/**
 * What shines by itself: where on the painting, and its light. Zeus's bolt has
 * its colour in dots at the right edge, the flame of Asclepius is the only thing
 * on him that is green blue, Apollo's arrow and the embers
 * of Hephaestus are the brightest orange, like the bowls of fire at Olympus.
 */
const FIRE = "vec3(3., 1.1, .15) * smoothstep(.76, .93, coat.r - coat.b) * (.8 + .2 * sin(life * 9.) * sin(life * 3.7))";
const GLOW = {
  zeus: "vec3(.45, .75, 1.7) * step(.985, vMapUv.x) * smoothstep(.55, .75, coat.b) * (.75 + .25 * sin(life * 23.) * sin(life * 7.3) + .6 * step(.985, sin(life * 1.9)))",
  apollo: FIRE,
  hephaestus: FIRE,
  olympus: FIRE,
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
        float roughnessFactor = mix(roughness, .38, gold);
        ${STONE}`,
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

const loadMap = async (path) => {
  const map = await new THREE.TextureLoader().loadAsync(path);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
};

/**
 * The scene that shows the figures. It gets them ready, and knows whether the
 * graphics are weak.
 */
let scene = { weak: false, prepare: async () => {}, heat: async () => {} };
export const workFor = (it) => (scene = it);
/** Over a line from somebody else's computer the light copies come first. */
const FAR = !["localhost", "127.0.0.1", "[::1]"].includes(globalThis.location?.hostname);

/**
 * There are two sets of figures: the still ones, each one solid piece, and in
 * figures/moving/ those of the gods whose bodies can move. Either can be shown.
 */
let moving = true;
export const setMoving = (yes) => (moving = yes);
const MOVING = "moving/";
/** The model that a god has now: its id, or "moving/id". */
const modelOf = (id) => (moving && RIGS[id] ? MOVING + id : id);
const idOf = (name) => name.replace(MOVING, "");

/** Fetches a model and its painting; the light copies are in a folder small/. */
async function fetchShape(name, small) {
  const id = idOf(name);
  const light = small ? "small/" : "";
  const folder = name === id ? "" : MOVING;
  // Both sets have the same painting, unless a moving god brought its own.
  const painted = folder && RIGS[id].painted ? folder : "";
  const [{ scene: model }, image] = await Promise.all([loader.loadAsync(`figures/${folder}${light}${id}.glb`), pictures.loadAsync(`figures/${painted}${light}${id}.webp`)]);
  const map = new THREE.Texture(image);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8, flipY: false, needsUpdate: true });
  // The graphics card has it then; the unpacked picture would only fill the memory.
  map.onUpdate = () => image.close();
  let mesh = null;
  model.updateMatrixWorld(true);
  model.traverse((part) => (mesh = part.isMesh ? part : mesh));
  // The model is packed into whole numbers; the matrix unpacks its place.
  return { geometry: mesh.geometry, matrix: mesh.matrixWorld.clone(), map, small };
}

/** Who wears the shape of a model: they change when the full one comes. */
const worn = new Map(); // name of the model -> Set of functions
const shapes = new Map();
/** The shape and the painting of a god, loaded once. */
function shapeOf(id) {
  if (!shapes.has(id)) {
    const coming = fetchShape(id, scene.weak || FAR);
    shapes.set(id, coming);
    coming.catch(() => shapes.delete(id)); // the next time may have more luck
  }
  return shapes.get(id);
}
/** Dresses a mesh in the shape of a god, now and whenever a better one comes. */
function wear(id, mesh, shape, { size = 1, foot = 0, limbs = null } = {}) {
  const dress = ({ geometry, matrix, map }) => {
    limbs?.fits(matrix);
    mesh.geometry = geometry;
    mesh.material.map = mesh.material.bumpMap = map;
    matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.scale.multiplyScalar(size);
    mesh.position.multiplyScalar(size);
    mesh.position.y += foot;
  };
  dress(shape);
  if (!worn.has(id)) worn.set(id, new Set());
  worn.get(id).add(dress);
  mesh.material.addEventListener("dispose", () => worn.get(id).delete(dress));
  return mesh;
}
/**
 * The weapon of a god out of its hand, as a thing of its own that points along
 * +z and turns around its middle. It shares the painting of the statue.
 */
export function weaponOf(god) {
  const { statue, limbs } = god.figure.userData;
  if (!statue || !limbs) return null;
  const { geometry } = statue;
  if (!geometry.userData.weapon) {
    const { skinIndex, skinWeight, position } = geometry.attributes;
    const bone = limbs.rig.bones.findIndex(({ name }) => name === "weapon");
    const mine = (i) => skinIndex.getX(i) === bone && skinWeight.getX(i) > 0.5;
    const { array } = geometry.index;
    const corners = [];
    for (let i = 0; i < array.length; i += 3) if (mine(array[i]) && mine(array[i + 1]) && mine(array[i + 2])) corners.push(array[i], array[i + 1], array[i + 2]);
    // Only the corners it needs, turned to point along +z.
    const names = new Map();
    for (const i of corners) if (!names.has(i)) names.set(i, names.size);
    const { way } = limbs.rig.bones[bone];
    const matrix = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...way).normalize(), new THREE.Vector3(0, 0, 1)));
    matrix.multiply(new THREE.Matrix4().makeTranslation(...limbs.rig.middle.map((n) => -n)));
    const unpack = new THREE.Matrix4().compose(statue.position, statue.quaternion, statue.scale).premultiply(new THREE.Matrix4().makeTranslation(0, -STAND, 0));
    matrix.multiply(unpack);
    const cut = new THREE.BufferGeometry();
    for (const [name, wide] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 4]]) {
      const from = geometry.attributes[name];
      const list = new Float32Array(names.size * wide);
      for (const [i, to] of names) for (let k = 0; k < wide; k++) list[to * wide + k] = from.getComponent(i, k);
      cut.setAttribute(name, new THREE.BufferAttribute(list, wide));
    }
    cut.setIndex(corners.map((i) => names.get(i)));
    geometry.userData.weapon = cut.applyMatrix4(matrix).scale(SCALE, SCALE, SCALE);
  }
  const mesh = new THREE.Mesh(geometry.userData.weapon, paint(statue.material.map));
  mesh.castShadow = true;
  return new THREE.Group().add(mesh);
}
/** The full shape in place of the light copy. */
async function better(id) {
  const old = await shapeOf(id);
  const shape = await fetchShape(id, false);
  // Its painting goes to the graphics card between two moves.
  const trial = paint(shape.map);
  await scene.heat(() => new THREE.Mesh(shape.geometry, trial));
  trial.dispose();
  shapes.set(id, Promise.resolve(shape));
  for (const dress of worn.get(id) ?? []) dress(shape);
  old.map.dispose();
  old.geometry.userData.weapon?.dispose();
  old.geometry.dispose();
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
export async function createBuilding(id, wrap = (material) => material) {
  if (!BUILDINGS.includes(id)) throw new Error("no model");
  const shape = await shapeOf(id);
  const mesh = wear(id, new THREE.Mesh(shape.geometry, wrap(paint(shape.map, 0, GLOW[id]))), shape);
  await scene.prepare(mesh);
  return new THREE.Group().add(mesh);
}

/** A god's figure. Only its foot is there until its model has arrived. */
export function createFigure(id, pantheon) {
  const figure = new THREE.Group();
  figure.scale.setScalar(SCALE);
  // Its foot is by itself, as gods whose bodies can move step off it.
  const foot = (figure.userData.foot = new THREE.Group());
  figure.add(foot);
  const add = (to, parts) => {
    for (const part of parts) {
      part.castShadow = part.receiveShadow = true;
      to.add(part);
    }
  };
  const look = (figure.userData.look = lookOf());
  const model = modelOf(id);
  const limbs = (figure.userData.limbs = model === id ? null : createLimbs(id));
  const ground = groundOf(id, pantheon);
  for (const part of ground) enchant(part.material, look);
  add(foot, ground);
  const statue = async () => {
    const shape = await shapeOf(model);
    // Hermes' raised arms count in his height.
    const mesh = new THREE.Mesh(shape.geometry, enchant(paint(shape.map, 0.11, GLOW[id]), look, true, limbs));
    wear(model, mesh, shape, { size: id === "hermes" ? 1.2 : 1, foot: STAND, limbs });
    if (limbs) {
      // Its shadow strikes with it.
      mesh.customDepthMaterial = enchant(new THREE.MeshDepthMaterial(), look, true, limbs);
      mesh.material.addEventListener("dispose", () => mesh.customDepthMaterial.dispose());
    }
    figure.userData.statue = mesh;
    if (!ready.has(model)) await scene.prepare(mesh);
    ready.add(model);
    return mesh;
  };
  figure.userData.ready = (FIGURES.includes(id) ? statue() : Promise.reject())
    .catch(() => picture(id).then((flat) => (enchant(flat.material, look), flat)))
    .then((statue) => add(figure, [statue]), () => {});
  return figure;
}

const ready = new Set(); // gods whose shader and painting the graphics card has
let waiting = [];
const asked = new Set(BUILDINGS);
const full = new Set();
let lanes = 0;
/** The next one that is in use as a light copy only. */
async function nextBetter() {
  if (scene.weak || !FAR) return null;
  for (const [id, coming] of shapes) {
    if (full.has(id) || !(asked.has(id) || worn.get(id)?.size)) continue;
    full.add(id);
    if ((await coming.catch(() => null))?.small) return id;
  }
  return null;
}
/**
 * Fetches models ahead, so that a god never enters late, and gets them ready for
 * the first time they are seen. The last ones asked for go first. When all are
 * there, those in use get their full shape.
 */
export async function loadFigures(ids, { soon = false } = {}) {
  const names = ids.filter((id) => FIGURES.includes(id)).map(modelOf);
  if (soon) for (const name of names) asked.add(name);
  const wanted = names.filter((name) => !shapes.has(name));
  waiting = [...wanted, ...waiting.filter((id) => !wanted.includes(id))];
  if (lanes >= 2) return;
  lanes += 1;
  try {
    while (true) {
      const id = waiting.shift();
      if (id) {
        if (shapes.has(id)) continue;
        await shapeOf(id).catch(() => {});
        getReady(id);
      } else {
        const again = await nextBetter();
        if (!again) break;
        await better(again).catch(() => {});
      }
    }
  } finally {
    lanes -= 1;
  }
}
/** Builds the figure once and throws it away: what it is made of stays. */
function getReady(id) {
  let figure;
  scene
    .heat(async () => {
      figure = createFigure(idOf(id), CARDS[idOf(id)].pantheon);
      await figure.userData.ready;
      return figure;
    })
    .then(() => figure?.traverse((part) => part.isMesh && part.material.dispose()));
}
