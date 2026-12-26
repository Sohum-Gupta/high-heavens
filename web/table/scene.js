// The stage: sky, light, camera and the picture drawn from them. It knows
// nothing of the game.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { paintClouds, paintDark, paintSky } from "./noise.js";
import { LEVELS, SIMPLE, createPace, isWeak, remember, remembered } from "./pace.js";
import { createSpace } from "./space.js";

/**
 * The ways to look at the board. `side` is -1 for a player whose home is in the
 * west, 1 for the east. `wide` is what has to fit: how wide it is against how
 * tall, as seen from there.
 */
const VIEWS = {
  board: () => ({ from: [0, 13.75, 15.4], at: [0, 0.65, 0.95], wide: 1.78 }),
  above: () => ({ from: [0, 24.4, 0.72], at: [0, 0, 0.7], wide: 1.8 }),
  // The way in: low and close, between the two armies. On a phone the title is above.
  door: (side, tall) => (tall ? { from: [0, 3.4, 15], at: [0, 1.1, 0.4], wide: 0.5 } : { from: [0, 2.7, 12.4], at: [0, 1.75, 0], wide: 1.62 }),
  behind: (side) => ({ from: [side * 23.4, 12.9, 0], at: [side * 2, 0.62, 0], wide: 0.82 }),
};

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
/** What draws the pictures, as the browser calls it. */
function nameOf(gl) {
  const more = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(more?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
}

/**
 * `graphics` is "auto", "full" or "simple". Simple is for very slow graphics:
 * fewer pixels, no glow. On its own the table finds out what runs smoothly.
 */
export function createScene(canvas, { graphics = "auto" } = {}) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: false, stencil: false, powerPreference: "high-performance" });
  // Where the graphics cannot keep more light than a screen shows, there is no glow.
  const fine = Boolean(context?.getExtension("EXT_color_buffer_float") ?? context?.getExtension("EXT_color_buffer_half_float"));
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: context ?? undefined,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const chip = nameOf(renderer.getContext());
  const weak = graphics === "simple" || (graphics === "auto" && isWeak(chip));
  const dots = innerWidth * innerHeight * devicePixelRatio;
  let level = graphics === "auto" ? (remembered(chip, dots) ?? (weak ? 1 : 0)) : 0;
  let ways = graphics;
  const drawn = () => (ways === "simple" ? SIMPLE : LEVELS[level]);
  const sharp = () => Math.min(devicePixelRatio, fine ? drawn().dots : 1);
  renderer.setPixelRatio(sharp());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, 0.5, 260);
  camera.position.set(0, 13, 15);

  // --- sky -----------------------------------------------------------------
  const sky = paintDark(renderer, weak ? 2048 : 4096);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(120, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: sky }, flash: { value: 0 } },
      vertexShader:
        "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: /* glsl */ `
        varying vec3 d; uniform sampler2D sky; uniform float flash;
        void main() {
          vec3 n = normalize(d);
          vec2 at = vec2(atan(n.z, n.x) / 6.2831853, asin(n.y) / 3.1415927 + .5);
          // The seam of the angle would blur; ask for the sharp size there.
          vec3 c = textureLod(sky, at, 0.).rgb;
          gl_FragColor = vec4(c * c * (1. + flash * 3.), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const space = createSpace({ scene, cloud: paintClouds(renderer, weak ? 1024 : 2048), fine, calm });

  // --- light ---------------------------------------------------------------
  // What shines back from polished stone is a dawn, brighter than the dark around the table.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflected = new THREE.Scene();
  const mirror = new THREE.Mesh(dome.geometry, dome.material.clone());
  mirror.material.uniforms.sky.value = paintSky(renderer, 1024);
  reflected.add(mirror);
  scene.environment = pmrem.fromScene(reflected, 0, 1, 200).texture;
  scene.environmentIntensity = 1.5;
  pmrem.dispose();

  const sun = new THREE.DirectionalLight(0xffdcb0, 3.1);
  sun.position.set(9, 13, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(drawn().shadow);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 2, far: 34 });
  const moon = new THREE.DirectionalLight(0x6fa8ff, 1.7);
  moon.position.set(-11, 7, -5);
  const fill = new THREE.HemisphereLight(0x9fb6e8, 0x2a2338, 0.65);
  // Comes from the viewer, so that figures seen against the sun keep their colours.
  const lamp = new THREE.DirectionalLight(0xffe6cc, 0);
  scene.add(sun, moon, fill, lamp);

  // --- camera --------------------------------------------------------------
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = 1.32;
  controls.minDistance = 6;
  controls.maxDistance = 75;
  controls.zoomToCursor = true;
  controls.addEventListener("change", () => {
    controls.target.clamp({ x: -8, y: -0.5, z: -4 }, { x: 8, y: 1.5, z: 4 });
  });
  const usual = new THREE.Vector3();
  let looking = { name: "door", side: -1 };
  let glide = null;
  /** The place of the camera for the chosen view, whatever the window's shape. */
  function wanted(view = looking.name) {
    const { from, at, wide } = VIEWS[view](looking.side, camera.aspect < 0.9);
    const target = new THREE.Vector3(...at);
    // Step back when the window is too narrow for the board.
    // In a low one the sides and the cards cover more of it.
    const low = canvas.clientHeight < 520 && view !== "door" ? 1.2 : 1;
    const back = Math.max(low, wide / camera.aspect);
    const arm = new THREE.Vector3(...from).sub(target).multiplyScalar(back);
    return { target, arm: new THREE.Spherical().setFromVector3(arm) };
  }
  function put(target, arm) {
    controls.target.copy(target);
    camera.position.setFromSpherical(arm).add(target);
    controls.update();
  }
  function goHome(smooth) {
    const end = wanted();
    if (!smooth) return put(end.target, end.arm);
    const target = controls.target.clone();
    const arm = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    // Turn the short way round.
    const turn = Math.atan2(Math.sin(end.arm.theta - arm.theta), Math.cos(end.arm.theta - arm.theta));
    glide = { at: 0, target, arm, end, turn };
  }
  function gliding(dt) {
    glide.at = Math.min(1, glide.at + dt / 0.9);
    const t = glide.at * glide.at * (3 - 2 * glide.at);
    const { target, arm, end, turn } = glide;
    const mix = THREE.MathUtils.lerp;
    put(
      target.clone().lerp(end.target, t),
      new THREE.Spherical(mix(arm.radius, end.arm.radius, t), mix(arm.phi, end.arm.phi, t), arm.theta + turn * t),
    );
    if (glide.at === 1) glide = null;
  }

  // The camera leans towards a great moment and comes back, and on the way in it
  // sways slowly. This lies on top of the view the player has chosen: it is
  // taken off before every step, so that the view itself never wanders.
  const lean = { on: false, k: 0, want: 0, pull: 1.4, at: new THREE.Vector3(), orbit: 0, turn: 0, sway: 0 };
  const chosen = { at: new THREE.Vector3(), facing: new THREE.Quaternion() };
  const [aim, around, UP] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  function upright() {
    if (!lean.on) return;
    camera.position.copy(chosen.at);
    camera.quaternion.copy(chosen.facing);
    lean.on = false;
  }
  function leaning(dt, seconds) {
    if (calm) return;
    lean.k += (lean.want - lean.k) * Math.min(1, dt * (lean.want ? lean.pull : 1.1));
    lean.sway += ((looking.name === "door" && atHome ? 1 : 0) - lean.sway) * Math.min(1, dt * 1.5);
    lean.turn = lean.want && lean.orbit ? lean.turn + dt * lean.orbit : lean.turn * Math.max(0, 1 - dt);
    const turn = Math.sin(seconds * 0.16) * 0.055 * lean.sway + lean.turn;
    if (lean.k < 0.002 && Math.abs(turn) < 0.0004) return;
    chosen.at.copy(camera.position);
    chosen.facing.copy(camera.quaternion);
    lean.on = true;
    aim.copy(controls.target).lerp(lean.at, Math.min(1, lean.k * 1.3));
    around.copy(camera.position).lerp(lean.at, lean.k).sub(aim).applyAxisAngle(UP, turn);
    camera.position.copy(aim).add(around);
    // Straight above there is no upright to keep.
    if (Math.hypot(around.x, around.z) > 1) camera.lookAt(aim);
    camera.updateMatrixWorld();
  }

  // --- picture -------------------------------------------------------------
  let composer = null;
  let bloom = null;
  if (fine) {
    composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: drawn().samples }),
    );
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.92);
    // The glow comes from no more than this much light, so that a flash or one
    // stray dazzling dot cannot wash out the whole picture.
    const { materialHighPassFilter: bright } = bloom;
    bright.fragmentShader = bright.fragmentShader.replace(/(vec4 texel = [^;]+;)/, "$1 texel = vec4(clamp(texel.rgb, 0., 5.), texel.a);");
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    bloom.enabled = drawn().glow;
  }

  let atHome = true;
  controls.addEventListener("start", () => {
    // Whoever takes hold of the view goes on from what they see.
    if (lean.on) controls.target.copy(aim);
    Object.assign(lean, { on: false, k: 0, want: 0, turn: 0, sway: 0 });
    atHome = false;
    glide = null;
  });
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    composer?.setPixelRatio(renderer.getPixelRatio());
    composer?.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (atHome && !glide) goHome();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  // --- time ----------------------------------------------------------------
  const ticks = new Set();
  let shake = 0;
  let flash = 0;
  let last = 0;
  const offset = new THREE.Vector3();
  /** Moves everything on to `now` without drawing it. */
  function step(now) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000 || 0.016); // time never runs back
    last = now;
    for (const tick of ticks) tick(dt, now / 1000);
    flash = Math.max(0, flash - dt * 3.2);
    dome.material.uniforms.flash.value = flash * 0.4;
    space.tick(now / 1000, flash, canvas.height);
    moon.intensity = 1.7 + flash * 9;
    upright();
    if (glide) gliding(dt);
    controls.update();
    leaning(dt, now / 1000);
    lamp.position.copy(camera.position);
    lamp.intensity = Math.max(0, (-camera.position.x / camera.position.length()) * 1.9);
    shake = Math.max(0, shake - dt * 1.4);
    offset.set(Math.sin(now * 0.071), Math.sin(now * 0.093), 0).multiplyScalar(shake * shake * 0.35);
  }
  // A computer that cannot keep up gets a plainer picture, step by step.
  function setLevel(next) {
    level = next;
    const { samples, shadow, glow } = drawn();
    renderer.setPixelRatio(sharp());
    if (composer) {
      for (const target of [composer.renderTarget1, composer.renderTarget2]) {
        if (target.samples === samples) continue;
        target.samples = samples;
        target.dispose(); // it is made anew at the next picture
      }
      bloom.enabled = glow;
    }
    if (sun.shadow.mapSize.x !== shadow) {
      sun.shadow.mapSize.setScalar(shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      renderer.shadowMap.needsUpdate = true;
    }
    resize();
    if (ways === "auto") remember(chip, dots, level);
  }
  const watch = () => (ways === "auto" ? createPace({ level, best: weak ? 1 : 0, change: setLevel }) : null);
  let pace = watch();
  /** Draws the table another way from now on, without starting anew. */
  function setGraphics(next) {
    ways = next;
    setLevel(ways === "auto" ? (remembered(chip, dots) ?? (weak ? 1 : 0)) : 0);
    pace = watch();
  }

  // --- getting ready -------------------------------------------------------
  /** Once built, a shader stays, even when the last thing that wore it is gone. */
  const kept = new Set();
  function keepShaders() {
    for (const program of renderer.info.programs) {
      if (kept.has(program)) continue;
      kept.add(program);
      program.usedTimes += 1;
    }
  }
  /** All pictures that something wears. */
  function picturesOf(thing) {
    const found = new Set();
    thing.traverse(({ material }) => {
      for (const one of [material].flat()) for (const key of ["map", "bumpMap"]) if (one?.[key]) found.add(one[key]);
    });
    return found;
  }
  const given = new WeakSet(); // pictures that the graphics card has
  /**
   * Builds the shaders of something beside the game and hands its pictures to the
   * graphics card, one at a time, so that nothing has to wait when it appears.
   */
  async function prepare(thing) {
    const before = renderer.getRenderTarget();
    // The shaders depend on where the picture is drawn to.
    renderer.setRenderTarget(composer?.renderTarget1 ?? null);
    const built = renderer.compileAsync(thing, camera, scene);
    renderer.setRenderTarget(before);
    keepShaders();
    await Promise.race([built, pause(8000)]);
    for (const map of picturesOf(thing)) {
      if (given.has(map)) continue;
      given.add(map);
      renderer.initTexture(map);
      if (running) await pause(16);
    }
  }
  // Down here things are drawn once, too small to see: only then has the graphics
  // card really got them.
  const cellar = new THREE.Group();
  cellar.position.y = -30;
  cellar.scale.setScalar(0.001);
  scene.add(cellar);
  const waiting = []; // those who wait for the next picture
  const nextPicture = () => new Promise((done) => waiting.push(done));
  let heating = Promise.resolve();
  let busy = 1; // how much is still being got ready; one is the start itself
  /** Gets something ready long before it is needed, between two moves. `make` builds it. */
  function heat(make) {
    const quiet = async () => {
      while (!running || api.moving()) await pause(150);
    };
    busy += 1;
    heating = heating
      .then(async () => {
        await quiet();
        const thing = await make();
        await prepare(thing);
        await quiet();
        await show(thing);
      })
      .catch((error) => console.warn(error))
      .finally(() => (busy -= 1));
    return heating;
  }
  /** Draws something once in the cellar. */
  async function show(thing, pictures = 1) {
    thing.traverse((one) => (one.frustumCulled = false));
    cellar.add(thing);
    for (let i = 0; i < pictures; i++) {
      renderer.shadowMap.needsUpdate = due = true;
      await nextPicture();
    }
    cellar.remove(thing);
  }

  let due = true; // the shadows have to be drawn anew
  let turnedAt = 0;
  controls.addEventListener("change", () => (turnedAt = performance.now()));
  /** For every picture the browser offers. */
  function offered(now) {
    pace?.picture(now, busy > 0);
    // Fast screens show 120 a second. While nothing happens, half of them do.
    if (now - last < 11 && !api.moving() && !glide && performance.now() - turnedAt > 300) return;
    draw(now);
  }
  function draw(now) {
    step(now);
    // Shadows cost as much as the picture itself, so while nothing happens
    // they are only drawn now and then, for models that arrive late.
    renderer.shadowMap.needsUpdate = due || api.moving() || ++still % 10 === 0;
    due = false;
    camera.position.add(offset);
    if (composer) composer.render();
    else renderer.render(scene, camera);
    camera.position.sub(offset);
    keepShaders();
    for (const done of waiting.splice(0)) done();
  }

  // After a crash of the graphics nothing on the table is left. Start again, plainer.
  canvas.addEventListener("webglcontextlost", () => {
    remember(chip, dots, Math.min(LEVELS.length - 1, level + 2));
    canvas.addEventListener("webglcontextrestored", () => location.reload(), { once: true });
  });

  let still = 0;
  let running = false;
  let first = null; // all that is there from the start, got ready
  const early = new THREE.Group();
  renderer.shadowMap.autoUpdate = false;
  const api = {
    /** Whether the view must hold still, as somebody is about to click on a hex. */
    steady: () => false,
    /** Whether something moves on the table. The stage knows. */
    moving: () => true,
    THREE,
    calm,
    scene,
    camera,
    renderer,
    controls,
    canvas,
    step,
    draw,
    /** For weak graphics: smaller pictures of everything. */
    weak,
    prepare,
    setGraphics,
    /** How far away the camera is, against its place in the view from behind. */
    away() {
      const { target, arm } = wanted("behind");
      return camera.position.length() / usual.setFromSpherical(arm).add(target).length();
    },
    /** Whether edges are smoothed, by several samples for each dot. */
    get smooth() {
      return !!composer?.renderTarget1.samples;
    },
    heat,
    /** Adds something that is drawn once before the table is first seen. */
    warm: (thing) => early.add(thing),
    /** Shows the table from now on. The answer comes with the first picture. */
    async start() {
      running = true;
      first ??= (async () => {
        scene.add(early);
        await prepare(scene);
        scene.remove(early);
      })();
      await first;
      if (!running) return;
      renderer.setAnimationLoop(offered);
      if (!early.children.length) return nextPicture();
      await show(early, 2);
      early.clear();
      setTimeout(() => (busy -= 1), 5000); // the figures of the start page are still coming
    },
    stop() {
      running = false;
      renderer.setAnimationLoop(null);
    },
    /** Calls `tick(seconds since last, seconds)` for every picture. */
    onTick(tick) {
      ticks.add(tick);
      return () => ticks.delete(tick);
    },
    shake: (n) => (shake = Math.max(shake, n)),
    flash: (n) => (flash = Math.max(flash, n)),
    /**
     * Leans towards a place, `near` of the way (0 to 1), until it is called without
     * one. `orbit` goes round it, in radians a second. Not in the view from above.
     */
    lean(at, { near = 0.14, pull = 1.4, orbit = 0 } = {}) {
      if (looking.name === "above" || (at && (!atHome || api.steady()))) at = null;
      lean.want = at ? near : 0;
      if (at) Object.assign(lean, { pull, orbit }).at.copy(at);
    },
    /** Looks from "board", "above" or "behind", which needs a side. */
    look(name = looking.name, side = looking.side) {
      looking = { name, side };
      lean.want = 0;
      atHome = true;
      goHome(true);
    },
  };
  return api;
}
