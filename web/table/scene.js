// The stage: sky, light, camera and the picture drawn from them. It knows
// nothing of the game.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { paintClouds, paintSky } from "./noise.js";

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

/** `fine` is off for slow graphics: fewer pixels, no glow. */
export function createScene(canvas, { fine = true } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !fine,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, fine ? 2 : 1));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, 0.5, 260);
  camera.position.set(0, 13, 15);

  // --- sky -----------------------------------------------------------------
  const sky = paintSky(renderer, fine ? 4096 : 2048);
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

  // A sea of cloud far below: cold in the west, lit by the dawn in the east.
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(95, 64).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { cloud: { value: paintClouds(renderer, fine ? 2048 : 1024) }, time: { value: 0 }, flash: { value: 0 } },
      vertexShader:
        "varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: /* glsl */ `
        varying vec3 at; uniform sampler2D cloud; uniform float time, flash;
        void main() {
          vec2 p = at.xz;
          vec2 slow = texture2D(cloud, p * .017 + time * vec2(.0011, .0004)).rg;
          vec2 fast = texture2D(cloud, p * .041 + vec2(.3, .7) + time * vec2(.0029, -.0007)).rg;
          float thick = slow.r * .68 + fast.r * .32, light = slow.g * .62 + fast.g * .38;
          float east = smoothstep(-17., 19., p.x + (slow.r - .5) * 22.);
          vec3 deep = mix(vec3(.006, .012, .035), vec3(.05, .018, .035), east);
          vec3 shade = mix(vec3(.035, .07, .16), vec3(.2, .085, .1), east);
          vec3 shine = mix(vec3(.24, .4, .68), vec3(1., .5, .25), east);
          float heap = smoothstep(.1, .62, thick);
          vec3 c = mix(deep, shade, heap) + shine * pow(light, 2.6) * heap * .8;
          // Lightning wanders under the clouds.
          float spark = pow(max(0., sin(time * .83) * sin(time * 1.31 + 2.) * sin(time * 7.)), 6.);
          vec2 where = vec2(sin(floor(time * .4) * 5.3) * 19., -9. + sin(floor(time * .4) * 3.1) * 9.);
          c += vec3(.45, .6, 1.) * (spark * exp(-length(p - where) * .19) * 1.1 + flash * .5) * (1. - heap * .6);
          float far = length(p);
          gl_FragColor = vec4(c, smoothstep(92., 40., far));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sea.position.y = -9;
  sea.renderOrder = -5;
  scene.add(sea);

  // --- light ---------------------------------------------------------------
  // What shines back from polished stone is the sky itself.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflected = new THREE.Scene();
  const mirror = dome.clone();
  reflected.add(mirror);
  scene.environment = pmrem.fromScene(reflected, 0, 1, 200).texture;
  scene.environmentIntensity = 1.5;
  pmrem.dispose();

  const sun = new THREE.DirectionalLight(0xffdcb0, 3.1);
  sun.position.set(9, 13, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(fine ? 4096 : 2048);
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
  let looking = { name: "door", side: -1 };
  let glide = null;
  /** The place of the camera for the chosen view, whatever the window's shape. */
  function wanted() {
    const { from, at, wide } = VIEWS[looking.name](looking.side, camera.aspect < 0.9);
    const target = new THREE.Vector3(...at);
    // Step back when the window is too narrow for the board.
    // In a low one the sides and the cards cover more of it.
    const low = canvas.clientHeight < 520 && looking.name !== "door" ? 1.2 : 1;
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

  // --- picture -------------------------------------------------------------
  let composer = null;
  let bloom = null;
  if (fine) {
    composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
    );
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.92);
    // The glow comes from no more than this much light, so that a flash or one
    // stray dazzling dot cannot wash out the whole picture.
    const { materialHighPassFilter: bright } = bloom;
    bright.fragmentShader = bright.fragmentShader.replace(/(vec4 texel = [^;]+;)/, "$1 texel = vec4(clamp(texel.rgb, 0., 5.), texel.a);");
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  let atHome = true;
  controls.addEventListener("start", () => {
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
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    for (const tick of ticks) tick(dt, now / 1000);
    sea.material.uniforms.time.value = now / 1000;
    flash = Math.max(0, flash - dt * 3.2);
    dome.material.uniforms.flash.value = sea.material.uniforms.flash.value = flash;
    moon.intensity = 1.7 + flash * 9;
    if (glide) gliding(dt);
    controls.update();
    lamp.position.copy(camera.position);
    lamp.intensity = Math.max(0, (-camera.position.x / camera.position.length()) * 1.9);
    shake = Math.max(0, shake - dt * 1.4);
    offset.set(Math.sin(now * 0.071), Math.sin(now * 0.093), 0).multiplyScalar(shake * shake * 0.35);
  }
  // A computer that cannot keep up gets fewer pixels, step by step.
  let sharp = renderer.getPixelRatio();
  const pace = { from: 0, pictures: 0 };
  function keepUp(now) {
    // After a pause, such as a hidden page, the count starts again.
    if (now - last > 500) Object.assign(pace, { from: now, pictures: 0 });
    if (++pace.pictures < 90) return;
    const each = (now - pace.from) / pace.pictures;
    Object.assign(pace, { from: now, pictures: 0 });
    if (each < 30 || sharp <= 0.75) return;
    sharp = Math.max(0.75, sharp * 0.8);
    renderer.setPixelRatio(sharp);
    resize();
  }
  function draw(now) {
    keepUp(now);
    step(now);
    // Shadows cost as much as the picture itself, so while nothing happens
    // they are only drawn now and then, for models that arrive late.
    renderer.shadowMap.needsUpdate = api.moving() || ++still % 10 === 0;
    camera.position.add(offset);
    if (composer) composer.render();
    else renderer.render(scene, camera);
    camera.position.sub(offset);
  }

  let still = 0;
  renderer.shadowMap.autoUpdate = false;
  const api = {
    /** Whether something moves on the table. The stage knows. */
    moving: () => true,
    THREE,
    scene,
    camera,
    renderer,
    controls,
    canvas,
    step,
    draw,
    start: () => renderer.setAnimationLoop(draw),
    stop: () => renderer.setAnimationLoop(null),
    /** Calls `tick(seconds since last, seconds)` for every picture. */
    onTick(tick) {
      ticks.add(tick);
      return () => ticks.delete(tick);
    },
    shake: (n) => (shake = Math.max(shake, n)),
    flash: (n) => (flash = Math.max(flash, n)),
    /** Looks from "board", "above" or "behind", which needs a side. */
    look(name = looking.name, side = looking.side) {
      looking = { name, side };
      atHome = true;
      goHome(true);
    },
  };
  return api;
}
