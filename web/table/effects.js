// Sparks, smoke, rubble, lightning, light and marks on the ground: everything
// that the moves of the gods are painted with. Each effect cleans up after
// itself, and most of them answer with a promise that ends when they do.
import * as THREE from "three";
import { hexRing } from "./board.js";

const SPARKS = 4200;
const PUFFS = 700;
const STONES = 220;

export const smooth = (t) => t * t * (3 - 2 * t);
export const easeIn = (t) => t * t;
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const outBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const spread = () => (Math.random() - 0.5) * 2;
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** The way from one place to another with a bow of that height in it. */
export const arcOf = (from, to, high) => (t, out = vec()) =>
  out.lerpVectors(from, to, t).setY(THREE.MathUtils.lerp(from.y, to.y, t) + Math.sin(t * Math.PI) * high);

const UP = vec(0, 1, 0);
const PASS = "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const END = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";
const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float cloud(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 3.) * .3 + noise(p * 4.3 + 9.) * .15; }`;

/** A veil around something: fire, water, mist, spiralling light. */
const VEIL = /* glsl */ `
  varying vec2 at; uniform vec3 core, rim; uniform float time, power, bands, twist, flow, rough, soft; ${NOISE}
  void main() {
    float turn = at.x * 6.2831853, y = at.y;
    float n = cloud(vec3(cos(turn) * 2.2, sin(turn) * 2.2, 0.) + vec3(0., 0., y * 2.6 - time * flow));
    float band = bands > 0. ? smoothstep(.35, 1., sin((at.x * bands + y * twist - time * flow * .6) * 6.2831853) * .5 + .5) : 1.;
    float torn = smoothstep(y * .95 - .12, y * .95 + .22, n + .12);
    float a = band * mix(1., torn, rough) * pow(1. - y, soft) * smoothstep(0., .05, y) * power;
    gl_FragColor = vec4(mix(rim, core, clamp(a * a, 0., 1.)) * (1. + a), clamp(a, 0., 1.));
    ${END}
  }`;
/** Broken ground: rays that wander outwards, glowing first and dark after. */
const CRACK = /* glsl */ `
  varying vec2 at; uniform vec3 core; uniform float power, grown, seed; ${NOISE}
  void main() {
    vec2 p = at * 2. - 1.; float r = length(p), a = atan(p.y, p.x);
    float bend = (noise(vec3(p * 3.4, seed)) - .5) * 1.5 + (noise(vec3(p * 9., seed + 4.)) - .5) * .5;
    float ray = (a + bend * r) * 9. / 6.2831853 + seed;
    float far = mix(.55, 1., hash(vec3(floor(ray + .5), seed, 2.))) * grown;
    float line = abs(fract(ray + .5) - .5) * r * 5.;
    float width = .1 * smoothstep(far, far * .2, r) + .004;
    float open = smoothstep(width, width * .35, line) * step(r, far) * smoothstep(.0, .06, r);
    float glow = smoothstep(width * 5., 0., line) * smoothstep(far, 0., r);
    gl_FragColor = vec4(core * (open * 2.6 + glow * .8) * power, max(open * .85, glow * power * .5) * smoothstep(0., .12, power + .1));
    ${END}
  }`;
/** A pool that turns: a gate, a shadow, water. */
const POOL = /* glsl */ `
  varying vec2 at; uniform vec3 core, rim; uniform float time, power; ${NOISE}
  void main() {
    vec2 p = at * 2. - 1.; float r = length(p), a = atan(p.y, p.x) + 2.6 * (1. - r) + time * 1.7;
    float n = cloud(vec3(cos(a) * r * 3., sin(a) * r * 3., time * .4));
    float edge = smoothstep(1., .82, r + (n - .5) * .2);
    float shore = smoothstep(.5, .86, r) * edge;
    float arms = smoothstep(.52, .75, n);
    gl_FragColor = vec4(mix(core, rim * 2.2, clamp(shore * .9 + arms * .5, 0., 1.)), edge * power * (.88 + .12 * arms));
    ${END}
  }`;
/** The stroke of a blade: bright at its head, gone at its tail. */
const SLASH = /* glsl */ `
  varying vec2 at; uniform vec3 core, rim; uniform float head, power; ${NOISE}
  void main() {
    float behind = head - at.x;
    float tail = smoothstep(.62, 0., behind) * step(0., behind);
    float blade = smoothstep(0., .5, at.y) * smoothstep(1., .93, at.y);
    float hair = .62 + .38 * noise(vec3(at.y * 24., at.x * 2.5, 1.));
    float a = 1.5 * tail * blade * hair * sin(3.1415927 * clamp(at.x * 1.02, 0., 1.)) ;
    float edge = smoothstep(.74, .92, at.y) * tail;
    gl_FragColor = vec4(mix(rim, core, clamp(edge + tail * tail * .4, 0., 1.)) * (1.2 + edge * 3.), clamp(a * 1.5, 0., 1.) * power);
    ${END}
  }`;
/** The flash of a blow: a hot middle with rays. */
const FLARE = /* glsl */ `
  varying vec2 at; uniform vec3 core; uniform float power, seed;
  void main() {
    vec2 p = at * 2. - 1.; float r = length(p), a = atan(p.y, p.x);
    float rays = pow(abs(sin(a * 3. + seed)), 14.) + .7 * pow(abs(sin(a * 5. + seed * 2.3)), 22.);
    float light = exp(-r * r * 26.) * 2.4 + rays * exp(-r * 4.2) * smoothstep(1., .3, r) + exp(-r * 6.) * .5;
    gl_FragColor = vec4(core * light * power * .5, light * power * smoothstep(1., .8, r));
    ${END}
  }`;
/** A bubble of light that wards off a blow. `facing` is where it was struck. */
const WARD = /* glsl */ `
  varying vec3 n, eye, own; uniform vec3 core, facing; uniform float power;
  float cell(vec2 p) {
    vec2 s = vec2(1., 1.7320508), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5;
    vec2 g = abs(dot(a, a) < dot(b, b) ? a : b);
    return smoothstep(.4, .5, max(g.x, dot(g, s * .5)));
  }
  void main() {
    float rim = pow(1. - abs(dot(normalize(n), normalize(eye))), 2.2);
    vec3 o = normalize(own); float near = smoothstep(-.1, 1., dot(o, facing));
    float net = cell(vec2(atan(o.z, o.x) * 3.2, o.y * 4.4));
    float a = (rim * .6 + net * near * .9 + near * near * .35) * power;
    gl_FragColor = vec4(core * (1. + near * 1.5), a);
    ${END}
  }`;
const WARD_PLACE =
  "varying vec3 n, eye, own; void main() { own = position; n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); eye = -p.xyz; gl_Position = projectionMatrix * p; }";

/** A pillar of light: brightest in its middle, without an edge. */
const PILLAR = /* glsl */ `
  varying vec3 n, eye, own; uniform vec3 core; uniform float power, time; ${NOISE}
  void main() {
    vec3 a = normalize(n), b = normalize(eye);
    float middle = pow(clamp(abs(dot(normalize(a.xz + 1e-5), normalize(b.xz + 1e-5))), 0., 1.), 2.4);
    float motes = .65 + .7 * noise(vec3(own.x * 5., own.y * .55 - time * 2.4, own.z * 5.));
    float high = pow(clamp(1. - own.y / 14., 0., 1.), .7) * smoothstep(0., .25, own.y + .05);
    gl_FragColor = vec4(core * (1. + middle), clamp(middle * motes * high * power, 0., 1.));
    ${END}
  }`;

/** A ball without a hard edge: a small sun, or a piece of the night. */
const GLOBE = /* glsl */ `
  varying vec3 n, eye, own; uniform vec3 core, rim; uniform float power, time, soft; ${NOISE}
  void main() {
    float middle = clamp(dot(normalize(n), normalize(eye)), 0., 1.);
    float boil = cloud(own * 3.2 + vec3(0., time * -1.1, time * .5));
    float a = smoothstep(0., soft, middle * (.75 + boil * .5)) * power;
    gl_FragColor = vec4(mix(rim, core, clamp(middle * .7 + (boil - .5) * 1.5, 0., 1.)), clamp(a, 0., 1.));
    ${END}
  }`;

const color3 = (c) => new THREE.Color(c);

/** The moulds: one material each, copied for every use so that nothing has to be built mid-game. */
const shaded = (fragmentShader, uniforms, more = {}) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: PASS,
    fragmentShader,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([name, value]) => [name, { value }])),
    ...more,
  });
const MOULDS = {
  veil: shaded(VEIL, { core: color3(1), rim: color3(1), time: 0, power: 1, bands: 0, twist: 0, flow: 1, rough: 1, soft: 1 }),
  crack: shaded(CRACK, { core: color3(1), power: 1, grown: 1, seed: 0 }, { blending: THREE.NormalBlending }),
  pool: shaded(POOL, { core: color3(1), rim: color3(1), time: 0, power: 1 }, { blending: THREE.NormalBlending }),
  slash: shaded(SLASH, { core: color3(1), rim: color3(1), head: 0, power: 1 }),
  flare: shaded(FLARE, { core: color3(1), power: 1, seed: 0 }, { depthTest: false }),
  pillar: shaded(PILLAR, { core: color3(1), power: 1, time: 0 }, { vertexShader: WARD_PLACE.replace("normalMatrix * normal", "normalize((modelViewMatrix * vec4(normal, 0.)).xyz)"), side: THREE.FrontSide }),
  globe: shaded(GLOBE, { core: color3(1), rim: color3(1), power: 1, time: 0, soft: 0.6 }, { vertexShader: WARD_PLACE, side: THREE.FrontSide, blending: THREE.NormalBlending }),
  ward: shaded(WARD, { core: color3(1), facing: vec(0, 0, 1), power: 1 }, { vertexShader: WARD_PLACE, side: THREE.FrontSide }),
};
const flat = new THREE.PlaneGeometry(2, 2);
const lying = flat.clone().rotateX(-Math.PI / 2);
const bubble = new THREE.SphereGeometry(1, 40, 28);
const tube = new THREE.CylinderGeometry(1, 1, 1, 48, 12, true).translate(0, 0.5, 0);
const shaft = new THREE.CylinderGeometry(0.62, 0.7, 14, 40, 1, true).translate(0, 7, 0);
const ring = hexRing(1, 0.86);
const plate = hexRing(1, 0.02);

/** A stroke in the plane of x and y, from the angle 0 on, against the clock. */
const strokes = new Map();
function strokeShape(sweep, inner) {
  const key = `${sweep} ${inner}`;
  if (strokes.has(key)) return strokes.get(key);
  const n = 36;
  const place = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * sweep;
    const thin = inner + (1 - inner) * (1 - Math.sin((Math.PI * i) / n)) * 0.8;
    for (const [r, v] of [[thin, 0], [1, 1]]) {
      place.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      uv.push(i / n, v);
    }
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  strokes.set(key, shape);
  return shape;
}

// --- the circles that magic is worked in ----------------------------------------
const RUNES = [
  [[0, 0, 0, 1], [0, 0.9, 0.5, 1], [0, 0.6, 0.5, 0.75]], [[0, 0, 0, 1], [0, 1, 0.5, 0.7], [0.5, 0.7, 0.5, 0]],
  [[0, 0, 0, 1], [0, 0.75, 0.4, 0.5], [0.4, 0.5, 0, 0.25]], [[0, 0, 0, 1], [0, 1, 0.45, 0.75], [0, 0.7, 0.45, 0.45]],
  [[0, 0, 0, 1], [0, 1, 0.4, 0.75], [0.4, 0.75, 0, 0.5], [0, 0.5, 0.45, 0]], [[0.4, 1, 0, 0.5], [0, 0.5, 0.4, 0]],
  [[0, 0, 0.5, 1], [0.5, 0, 0, 1]], [[0, 0, 0, 1], [0.5, 0, 0.5, 1], [0, 0.65, 0.5, 0.35]],
  [[0, 0, 0, 1], [0.5, 0, 0.5, 1], [0, 1, 0.5, 0.6], [0.5, 1, 0, 0.6]], [[0.2, 0, 0.2, 1], [0, 0.35, 0.4, 0.65]],
];
const seals = {};
function sealOf(kind) {
  if (seals[kind]) return seals[kind];
  const size = 512;
  const sheet = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const pen = sheet.getContext("2d");
  pen.translate(size / 2, size / 2);
  pen.strokeStyle = "#fff";
  pen.lineCap = pen.lineJoin = "round";
  const circle = (r, wide) => {
    pen.lineWidth = wide;
    pen.beginPath();
    pen.arc(0, 0, r, 0, 7);
    pen.stroke();
  };
  circle(246, 5);
  circle(182, 4);
  pen.lineWidth = 6;
  if (kind === "norse") {
    for (let i = 0; i < 20; i++) {
      pen.save();
      pen.rotate((i / 20) * Math.PI * 2);
      pen.translate(-10, -196);
      pen.beginPath();
      for (const [x, y, X, Y] of RUNES[(i * 3) % RUNES.length]) {
        pen.moveTo(x * 40, -y * 38);
        pen.lineTo(X * 40, -Y * 38);
      }
      pen.stroke();
      pen.restore();
    }
    // Three loops through each other.
    pen.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      pen.save();
      pen.rotate((i * Math.PI * 2) / 3);
      pen.beginPath();
      pen.ellipse(0, -38, 44, 88, 0, 0, 7);
      pen.stroke();
      pen.restore();
    }
    circle(140, 3);
  } else {
    for (let i = 0; i < 24; i++) {
      pen.save();
      pen.rotate((i / 24) * Math.PI * 2);
      pen.beginPath();
      for (const [k, [x, y]] of [[-26, -194], [-26, -234], [18, -234], [18, -206], [-8, -206], [-8, -220], [4, -220]].entries()) pen[k ? "lineTo" : "moveTo"](x, y);
      pen.stroke();
      pen.restore();
    }
    // The sun with its sixteen rays.
    circle(44, 5);
    for (let i = 0; i < 16; i++) {
      pen.save();
      pen.rotate((i / 16) * Math.PI * 2);
      pen.beginPath();
      pen.moveTo(-13, -58);
      pen.lineTo(0, i % 2 ? -120 : -164);
      pen.lineTo(13, -58);
      pen.stroke();
      pen.restore();
    }
  }
  return (seals[kind] = Object.assign(new THREE.CanvasTexture(sheet), { anisotropy: 4 }));
}

export function createEffects(stage) {
  const { scene, camera, onTick } = stage;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- time ------------------------------------------------------------------
  const running = new Set();
  let speed = 1;
  let rush = 1;
  let held = 0; // a blow that lands stops time for a moment
  let clock = 0;
  /** Runs `step(0 to 1)` over some seconds. Waits like a promise. */
  function run(seconds, step = () => {}, ease = (t) => t) {
    return new Promise((done) => {
      running.add({ seconds, step, ease, at: 0, done });
    });
  }
  const pace = (dt) => (held > 0 ? dt * 0.06 : dt);
  onTick((dt) => {
    held = Math.max(0, held - dt * speed);
    const now = pace(dt) * speed * rush;
    clock += now;
    for (const job of [...running]) {
      job.at = Math.min(1, job.at + now / Math.max(0.001, job.seconds));
      job.step(job.ease(job.at), job.at);
      if (job.at < 1) continue;
      running.delete(job);
      job.done();
    }
  });

  // --- sparks and smoke ----------------------------------------------------------
  function dots(most, blending, fragment, order) {
    const cloud = new THREE.BufferGeometry();
    const place = new Float32Array(most * 3);
    const tint = new Float32Array(most * 4);
    const size = new Float32Array(most);
    cloud.setAttribute("position", new THREE.BufferAttribute(place, 3));
    cloud.setAttribute("tint", new THREE.BufferAttribute(tint, 4));
    cloud.setAttribute("size", new THREE.BufferAttribute(size, 1));
    const points = new THREE.Points(
      cloud,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending,
        uniforms: { tall: { value: 900 } },
        vertexShader: /* glsl */ `
          attribute vec4 tint; attribute float size; varying vec4 c; uniform float tall;
          void main() {
            c = tint; vec4 p = modelViewMatrix * vec4(position, 1.);
            gl_Position = size > 0. ? projectionMatrix * p : vec4(2., 2., 2., 1.);
            gl_PointSize = size * projectionMatrix[1][1] * tall / -p.z;
          }`,
        fragmentShader: fragment,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = order;
    scene.add(points);
    const list = Array.from({ length: most }, () => ({ life: 0, v: vec() }));
    let next = 0;
    let alive = 0;
    onTick((passed) => {
      const dt = pace(passed);
      points.material.uniforms.tall.value = stage.renderer.domElement.height * 1.1;
      if (!alive) return;
      alive = 0;
      for (let i = 0; i < most; i++) {
        const s = list[i];
        if (s.life <= 0) continue;
        s.life -= dt;
        alive++;
        s.v.y -= s.fall * dt;
        s.v.multiplyScalar(Math.max(0, 1 - dt * s.drag));
        place[i * 3] += s.v.x * dt;
        place[i * 3 + 1] += s.v.y * dt;
        place[i * 3 + 2] += s.v.z * dt;
        if (s.fall > 0 && place[i * 3 + 1] < 0.03 && s.v.y < 0) s.v.y *= -0.35;
        const left = Math.max(0, s.life / s.full);
        s.age(i, left, s, tint, size);
        if (s.life <= 0) size[i] = 0;
      }
      for (const name of ["position", "tint", "size"]) cloud.attributes[name].needsUpdate = true;
    });
    return (at, v, how, age) => {
      const i = next;
      next = (next + 1) % most;
      alive++;
      Object.assign(list[i], { life: how.life, full: how.life, big: how.big, fall: how.fall, glow: how.glow, drag: how.drag, age });
      list[i].v.copy(v);
      place.set([at.x, at.y, at.z], i * 3);
      c.set(how.color);
      tint.set([c.r, c.g, c.b, how.glow], i * 4);
      size[i] = 0;
    };
  }
  const c = new THREE.Color();
  const addSpark = dots(SPARKS, THREE.AdditiveBlending, /* glsl */ `
    varying vec4 c;
    void main() {
      float d = length(gl_PointCoord - .5) * 2.;
      gl_FragColor = vec4(c.rgb * c.a * pow(max(0., 1. - d), 2.2), 1.);
    }`, 6);
  const addPuff = dots(PUFFS, THREE.NormalBlending, /* glsl */ `
    varying vec4 c;
    void main() {
      vec2 p = gl_PointCoord - .5; float d = length(p) * 2.;
      float a = c.a * smoothstep(1., .1, d) * (.8 + .2 * sin(p.x * 17. + c.r * 40.) * sin(p.y * 13. + c.g * 31.));
      gl_FragColor = vec4(c.rgb * (1.1 - p.y * .7), a);
      ${END}
    }`, 3);
  const dying = (i, left, s, tint, size) => {
    tint[i * 4 + 3] = s.glow * left;
    size[i] = s.big * (0.4 + 0.6 * left);
  };
  const growing = (i, left, s, tint, size) => {
    tint[i * 4 + 3] = s.glow * Math.min(1, (1 - left) * 8) * left ** 1.4;
    size[i] = s.big * (1.6 - left);
  };
  const still = vec();
  function spark(at, velocity = still, { color = 0xffffff, life = 0.8, big = 0.07, fall = 0, glow = 2, drag = 1.3 } = {}) {
    addSpark(at, velocity, { color, life, big, fall, glow, drag }, dying);
  }
  function puff(at, velocity = still, { color = 0x8f8ba0, life = 1, big = 0.6, fall = -0.1, thick = 0.4, drag = 2.2 } = {}) {
    addPuff(at, velocity, { color, life, big, fall, glow: thick, drag }, growing);
  }
  const v = vec();
  const p = vec();
  /** Sparks to all sides, or mostly along `dir`. */
  function burst(at, { count = 40, force = 2.4, up = 1.6, dir = null, wide = 1, from = 0, ...how } = {}) {
    for (let i = 0; i < count; i++) {
      v.set(spread(), spread(), spread()).normalize();
      if (dir) v.multiplyScalar(wide * 0.6).add(dir).normalize();
      p.copy(at).addScaledVector(v, from);
      v.multiplyScalar(force * (0.3 + Math.random()));
      v.y += up * Math.random();
      spark(p, v, { fall: 4, ...how, life: (how.life ?? 0.8) * (0.5 + Math.random() * 0.8), big: (how.big ?? 0.07) * (0.6 + Math.random() * 0.8) });
    }
  }
  /** Dust or smoke that rolls outwards over the ground. */
  function dust(at, { count = 14, force = 1.6, up = 0.4, from = 0.35, ...how } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      v.set(Math.cos(a), 0, Math.sin(a));
      p.copy(at).addScaledVector(v, from);
      p.y += 0.05 + Math.random() * 0.15;
      v.multiplyScalar(force * (0.5 + Math.random() * 0.7)).setY(up * Math.random());
      puff(p, v, { ...how, life: (how.life ?? 0.9) * (0.6 + Math.random() * 0.7), big: (how.big ?? 0.55) * (0.6 + Math.random() * 0.8) });
    }
  }
  /** Light that gathers into a point. */
  function gather(at, { count = 30, reach = 1.4, seconds = 0.4, ...how } = {}) {
    for (let i = 0; i < count; i++) {
      v.set(spread(), spread(), spread()).normalize().multiplyScalar(reach * (0.5 + Math.random() * 0.5));
      p.copy(at).add(v);
      const life = seconds * (0.7 + Math.random() * 0.3);
      v.multiplyScalar(-1 / life);
      spark(p, v, { drag: 0, big: 0.06, ...how, life });
    }
  }
  /** Sparks that rise around something. */
  function rise(at, { count = 26, wide = 0.5, tall = 0.4, up = 1.6, ...how } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = wide * Math.sqrt(Math.random());
      p.set(at.x + Math.cos(a) * r, at.y + Math.random() * tall, at.z + Math.sin(a) * r);
      v.set(spread() * 0.15, up * (0.4 + Math.random()), spread() * 0.15);
      spark(p, v, { fall: 0, drag: 0.6, ...how, life: (how.life ?? 1) * (0.5 + Math.random() * 0.7) });
    }
  }

  // --- rubble ----------------------------------------------------------------------
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0).scale(1, 0.72, 0.86),
    new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }),
    STONES,
  );
  rocks.castShadow = true;
  rocks.frustumCulled = false;
  rocks.setColorAt(0, new THREE.Color()); // or the first rubble would need another shader
  rocks.count = 0;
  scene.add(rocks);
  const pieces = [];
  const body = new THREE.Object3D();
  function rubble(at, { count = 12, force = 2.6, up = 3, color = 0x6c6680, big = 0.09, from = 0.3, dir = null } = {}) {
    for (let i = 0; i < count && pieces.length < STONES; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = vec(Math.cos(a), 0, Math.sin(a));
      const at0 = at.clone().addScaledVector(out, from * Math.random());
      if (dir) out.multiplyScalar(0.6).add(dir);
      pieces.push({
        at: at0,
        v: out.multiplyScalar(force * (0.3 + Math.random() * 0.8)).setY(up * (0.4 + Math.random() * 0.7)),
        turn: vec(spread() * 3, spread() * 3, spread() * 3),
        spin: vec(spread() * 11, spread() * 11, spread() * 11),
        big: big * (0.4 + Math.random() * 0.9),
        life: 1.1 + Math.random() * 0.7,
        color: new THREE.Color(color).offsetHSL(0, 0, spread() * 0.06),
      });
    }
  }
  onTick((passed) => {
    if (!pieces.length && !rocks.count) return;
    const dt = pace(passed);
    for (let i = pieces.length - 1; i >= 0; i--) {
      const one = pieces[i];
      one.life -= dt;
      if (one.life <= 0) {
        pieces.splice(i, 1);
        continue;
      }
      one.v.y -= 11 * dt;
      one.at.addScaledVector(one.v, dt);
      one.turn.addScaledVector(one.spin, dt);
      // The table ends at its rim, and what goes over it falls into the clouds.
      const onTable = Math.abs(one.at.x) + Math.abs(one.at.z) * 0.58 < 9.2 && Math.abs(one.at.z) < 4.1;
      if (onTable && one.at.y < one.big * 0.6 && one.at.y > -0.4 && one.v.y < 0) {
        one.at.y = one.big * 0.6;
        one.v.set(one.v.x * 0.5, -one.v.y * 0.32, one.v.z * 0.5);
        one.spin.multiplyScalar(0.45);
      }
    }
    pieces.forEach((one, i) => {
      body.position.copy(one.at);
      body.rotation.set(one.turn.x, one.turn.y, one.turn.z);
      body.scale.setScalar(one.big * Math.min(1, one.life * 3));
      body.updateMatrix();
      rocks.setMatrixAt(i, body.matrix);
      rocks.setColorAt(i, one.color);
    });
    rocks.count = pieces.length;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  });

  // --- light -------------------------------------------------------------------
  const shining = (color, opacity = 1) =>
    new THREE.MeshBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true, // light adds up in any order
      blending: THREE.AdditiveBlending,
    });
  /** Puts something into the world; the answer takes it out again. */
  function show(mesh, { shape = false, order = 4 } = {}) {
    mesh.renderOrder = order;
    scene.add(mesh);
    return () => {
      scene.remove(mesh);
      if (shape) mesh.geometry.dispose();
      mesh.material?.dispose();
    };
  }
  const colored = new Set(["core", "rim"]);
  function mesh(shape, mould, values, order) {
    const made = new THREE.Mesh(shape, MOULDS[mould].clone());
    const { uniforms } = made.material;
    for (const [name, value] of Object.entries(values))
      if (colored.has(name)) uniforms[name].value.set(value);
      else uniforms[name].value = value;
    made.userData.end = show(made, { order });
    return made;
  }
  // Three lamps, so that a blow does not put out the light of the one before.
  const lamps = Array.from({ length: 3 }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 9);
    light.userData.fade = 0;
    scene.add(light);
    return light;
  });
  onTick((dt) => {
    for (const light of lamps) {
      light.userData.fade = Math.max(0, light.userData.fade - pace(dt) * 3);
      light.intensity = light.userData.fade ** 2 * 9;
    }
  });
  function shine(at, color, strength = 1) {
    const light = lamps.reduce((a, b) => (b.userData.fade < a.userData.fade ? b : a));
    light.position.copy(at).setY(at.y + 0.8);
    light.color.set(color);
    light.userData.fade = strength;
  }

  /** The flash where a blow lands. */
  function flare(at, color = 0xffffff, big = 1.4, seconds = 0.26) {
    const made = mesh(flat, "flare", { core: color, seed: Math.random() * 9 }, 7);
    made.position.copy(at);
    return run(seconds, (t) => {
      made.quaternion.copy(camera.quaternion);
      made.scale.setScalar(big * (0.5 + 0.6 * easeOut(t)));
      made.material.uniforms.power.value = (1 - t) ** 1.6;
    }).then(made.userData.end);
  }

  /** A ring of light that runs outwards over the stones. */
  function wave(at, color, reach = 2.2, seconds = 0.7) {
    const made = new THREE.Mesh(ring, shining(color));
    // Above the carved border and the highest floating stone.
    made.position.copy(at).setY(at.y + 0.13);
    const end = show(made);
    return run(seconds, (t) => {
      made.scale.setScalar(0.2 + reach * easeOut(t));
      made.material.opacity = (1 - t) ** 1.5 * Math.min(1, 2.6 / reach);
    }).then(end);
  }

  /** A hex lights up where a god sets foot, and goes out again. */
  function tread(at, color, seconds = 0.9) {
    const made = [new THREE.Mesh(plate, shining(color)), new THREE.Mesh(ring, shining(color))];
    const ends = made.map((one) => (one.position.set(at.x, at.y + 0.045, at.z), show(one, { order: 2 })));
    made[0].scale.setScalar(0.9);
    return run(seconds, (t) => {
      const light = Math.min(1, t * 9) * (1 - t) ** 1.7;
      made[0].material.opacity = light * 0.17;
      made[1].material.opacity = light * 0.65;
      made[1].scale.setScalar(0.92 + 0.05 * easeOut(t));
    }).then(() => ends.forEach((end) => end()));
  }

  /** A veil around a place. `wide` and `tall` may be [from, to]. */
  function veil(at, { color = 0xffa040, rim = color, wide = 0.6, tall = 1.8, top = 1, seconds = 0.9, bands = 0, twist = 0, flow = 1.2, rough = 1, soft = 1, power = 1, dark = false, follow = null, inside = 0.12 } = {}) {
    const made = mesh(tube, "veil", { core: color, rim, bands, twist, flow, rough, soft }, 4);
    if (dark) made.material.blending = THREE.NormalBlending;
    if (top !== 1) made.geometry = topped(top);
    const [w0, w1] = [wide].flat().concat(wide);
    const [h0, h1] = [tall].flat().concat(tall);
    const { uniforms } = made.material;
    made.position.copy(at);
    made.rotation.y = Math.random() * 6;
    return run(seconds, (t) => {
      if (follow) made.position.copy(follow());
      const e = easeOut(t);
      made.scale.set(w0 + (w1 - w0) * e, h0 + (h1 - h0) * e, w0 + (w1 - w0) * e);
      uniforms.time.value = clock + 3;
      uniforms.power.value = power * Math.min(1, t / inside) * Math.min(1, (1 - t) * 2.2);
    }).then(made.userData.end);
  }
  const tops = new Map();
  function topped(top) {
    if (!tops.has(top)) tops.set(top, new THREE.CylinderGeometry(top, 1, 1, 48, 12, true).translate(0, 0.5, 0));
    return tops.get(top);
  }

  /** Ground that breaks open. */
  function crack(at, { color = 0xff7a2a, big = 1.6, seconds = 1.7 } = {}) {
    const made = mesh(lying, "crack", { core: color, seed: Math.random() * 50 }, 2);
    made.position.copy(at).setY(at.y + 0.02);
    made.scale.setScalar(big);
    const { uniforms } = made.material;
    return run(seconds, (t) => {
      uniforms.grown.value = easeOut(Math.min(1, t * 5));
      uniforms.power.value = (1 - t) ** 1.5 * 1.4;
    }).then(made.userData.end);
  }

  /** A turning pool on the ground: a gate, a shadow, water. */
  function pool(at, { color = 0x05010a, rim = 0x8a3bff, big = 0.95, seconds = 0.9, follow = null } = {}) {
    const made = mesh(lying, "pool", { core: color, rim }, 2);
    made.position.copy(at).setY(at.y + 0.025);
    return run(seconds, (t) => {
      if (follow) made.position.copy(follow()).setY(0.025);
      made.material.uniforms.time.value = clock;
      made.material.uniforms.power.value = Math.min(1, t * 6, (1 - t) * 5);
      made.scale.setScalar(big * (0.4 + 0.6 * easeOut(Math.min(1, t * 4))));
    }).then(made.userData.end);
  }

  /** A circle of runes or a Greek sun, drawn on the ground in light. */
  function seal(at, kind, color, { big = 1.05, seconds = 1.1, turn = 1.2 } = {}) {
    const material = shining(color);
    material.map = sealOf(kind);
    const made = new THREE.Mesh(lying, material);
    made.position.copy(at).setY(at.y + 0.03);
    const end = show(made);
    return run(seconds, (t) => {
      made.rotation.y = turn * t * (kind === "norse" ? -1 : 1);
      made.scale.setScalar(big * (0.6 + 0.4 * easeOut(Math.min(1, t * 3))));
      material.opacity = Math.min(1, t * 6) * Math.min(1, (1 - t) * 2.5);
      material.color.set(color).multiplyScalar(1 + 2.5 * Math.max(0, 1 - t * 4));
    }).then(end);
  }

  /** The stroke of a blade around `at`, in the plane of `along` and `over`. */
  function slash(at, along, over, { color = 0xffffff, rim = color, big = 1.1, sweep = 3.4, start = -sweep / 2, inner = 0.25, seconds = 0.24 } = {}) {
    const made = mesh(strokeShape(sweep, inner), "slash", { core: color, rim }, 5);
    const x = along.clone().normalize();
    const z = x.clone().cross(over).normalize();
    made.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
    made.rotateZ(start);
    made.position.copy(at);
    made.scale.setScalar(big);
    const { uniforms } = made.material;
    return run(seconds, (t) => {
      uniforms.head.value = easeOut(Math.min(1, t * 1.5)) * 1.55;
      uniforms.power.value = Math.min(1, (1 - t) * 2.4);
      made.scale.setScalar(big * (0.92 + 0.12 * t));
    }).then(made.userData.end);
  }

  /** A bubble that stops a blow coming along `dir`. */
  function ward(at, color, { big = 0.95, seconds = 0.55, dir = vec(0, 0, -1) } = {}) {
    const made = mesh(bubble, "ward", { core: color, facing: dir.clone().negate().normalize() }, 5);
    made.position.copy(at);
    return run(seconds, (t) => {
      made.scale.set(big, big * 1.15, big).multiplyScalar(0.92 + 0.08 * easeOut(Math.min(1, t * 5)));
      made.material.uniforms.power.value = Math.min(1, t * 14) * (1 - t) ** 1.3 * 0.9;
    }).then(made.userData.end);
  }

  /** A ball of fire or of darkness. `size(0 to 1)` says how big it is, `where()` where. */
  function globe(where, { color = 0xffffff, rim = color, seconds = 0.8, size = () => 1, power = (t) => Math.min(1, t * 8, (1 - t) * 6), soft = 0.6, light = true } = {}) {
    const made = mesh(bubble, "globe", { core: color, rim, soft }, 4);
    if (light) made.material.blending = THREE.AdditiveBlending;
    const { uniforms } = made.material;
    return run(seconds, (t) => {
      made.position.copy(typeof where === "function" ? where(t) : where);
      made.scale.setScalar(Math.max(0.001, size(t)));
      uniforms.power.value = power(t);
      uniforms.time.value = clock;
    }).then(made.userData.end);
  }

  /** A pillar of light from the sky. */
  function beam(at, color, seconds = 0.9, wide = 1) {
    const made = mesh(shaft, "pillar", { core: color }, 4);
    made.position.copy(at);
    shine(at, color, 1);
    const { uniforms } = made.material;
    return run(seconds, (t) => {
      uniforms.power.value = Math.min(1, t * 8) * (1 - t) * 0.95;
      uniforms.time.value = clock;
      made.scale.set((1.15 - t * 0.5) * wide, 1, (1.15 - t * 0.5) * wide);
      if (Math.random() < 0.7) spark(p.set(at.x + spread() * 0.45, at.y + Math.random() * 1.5, at.z + spread() * 0.45), v.set(0, 1.4, 0), { color, life: 0.7, big: 0.05 });
    }).then(made.userData.end);
  }
  const RAINBOW = [0xff3b30, 0xff9f1a, 0xffe14d, 0x4be36b, 0x35b8ff, 0x7a5cff];
  /** The bridge of Heimdallr comes down from the side of Asgard. */
  function bifrost(at, seconds = 0.8, side = -1) {
    const from = vec(at.x + side * 9, 11, at.z - 3);
    const mid = vec(at.x + side * 2.4, 9.5, at.z - 1.2);
    // It turns its broad side to whoever is looking.
    const across = at.clone().sub(mid).cross(camera.position.clone().sub(at)).normalize();
    const line = new THREE.QuadraticBezierCurve3(from, mid, at);
    return rainbow((n) => line.getPoint(n), () => across, seconds, { gap: 0.2, wide: 0.11, dim: 0.25 });
  }
  /**
   * A band of all colours along `line(0 to 1)`, as broad as `across(0 to 1)`
   * says. It is drawn from its start on, and goes the same way.
   */
  function rainbow(line, across, seconds, { gap = 0.13, wide = 0.068, dim = 1, quick = 3.2, late = 0.62, bright = 0.4 } = {}) {
    const n = 26;
    const strips = RAINBOW.map((color, i) => {
      const off = (i - 2.5) * gap;
      const place = [];
      const shade = [];
      const index = [];
      for (let k = 0; k <= n; k++) {
        const spot = line(k / n);
        const seen = dim + (1 - dim) * (k / n);
        for (const half of [-wide, wide]) {
          place.push(...spot.clone().addScaledVector(across(k / n), off + half).toArray());
          shade.push(seen, seen, seen);
        }
        if (k < n) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      }
      const shape = new THREE.BufferGeometry();
      shape.setAttribute("position", new THREE.Float32BufferAttribute(place, 3));
      shape.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
      shape.setIndex(index);
      const made = new THREE.Mesh(shape, shining(color));
      made.material.vertexColors = true;
      made.userData.all = index.length;
      return Object.assign(made, { frustumCulled: false });
    });
    const ends = strips.map((s) => show(s, { shape: true }));
    return run(seconds, (t) => {
      for (const s of strips) {
        const head = Math.round(Math.min(1, t * quick) * (s.userData.all / 6)) * 6;
        const tail = Math.round(Math.max(0, (t - late) / (1 - late)) * (s.userData.all / 6)) * 6;
        s.geometry.setDrawRange(tail, Math.max(0, head - tail));
        s.material.opacity = (bright + 0.1 * Math.sin(clock * 9)) * Math.min(1, (1 - t) * 4);
      }
    }).then(() => ends.forEach((end) => end()));
  }

  /** Lightning between two points, or down from the sky. */
  function bolt(to, { from = null, color = 0xa9d4ff, wide = 0.05, seconds = 0.42, branches = 3, flash = 0.12, lit = true } = {}) {
    const start = from ?? vec(to.x + spread() * 1.5, 13, to.z - 2 + spread());
    const line = (a, b, width, twigs) => {
      const count = Math.max(4, Math.round(a.distanceTo(b) * 2.2));
      const path = Array.from({ length: count + 1 }, (_, i) => {
        const spot = a.clone().lerp(b, i / count);
        const loose = i && i < count ? 0.06 + a.distanceTo(b) * 0.03 : 0;
        return spot.add(vec(spread(), spread(), spread()).multiplyScalar(loose));
      });
      const curve = new THREE.CurvePath();
      for (let i = 0; i < count; i++) curve.add(new THREE.LineCurve3(path[i], path[i + 1]));
      const made = new THREE.Mesh(new THREE.TubeGeometry(curve, count * 2, width, 5), shining(color));
      made.material.color.multiplyScalar(2);
      const list = [made];
      for (let i = 0; i < twigs; i++) {
        const at = path[1 + Math.floor(Math.random() * (count - 1))];
        const end = at.clone().add(vec(spread() * 1.4, -Math.random() * 1.6, spread() * 1.4));
        list.push(...line(at, end, width * 0.45, 0));
      }
      return list;
    };
    const parts = line(start, to, wide, branches);
    const ends = parts.map((one) => show(one, { shape: true, order: 5 }));
    if (lit) shine(to, color, 0.9);
    if (!from && !calm) stage.flash(flash);
    return run(seconds, (t) => {
      for (const one of parts) one.material.opacity = Math.random() < 0.2 ? 0.25 : (1 - t) ** 0.7;
    }).then(() => ends.forEach((end) => end()));
  }

  /** A band of light behind something that moves, until `end` is called. */
  function ribbon(where, { color = 0xffffff, wide = 0.12, long = 14, glow = 1.6 } = {}) {
    const place = new Float32Array(long * 6);
    const shade = new Float32Array(long * 6);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.BufferAttribute(place, 3));
    shape.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    shape.setIndex(Array.from({ length: long - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    const made = new THREE.Mesh(shape, shining(color));
    made.material.vertexColors = true;
    made.material.color.multiplyScalar(glow);
    made.frustumCulled = false;
    const out = show(made, { shape: true, order: 5 });
    const spots = [];
    let over = false;
    const side = vec();
    const eye = vec();
    const stop = onTick(() => {
      if (over) spots.pop(), spots.pop();
      else spots.unshift(where().clone());
      if (spots.length > long) spots.length = long;
      if (over && !spots.length) {
        stop();
        return out();
      }
      for (let i = 0; i < long; i++) {
        const spot = spots[Math.min(i, spots.length - 1)] ?? still;
        const other = spots[Math.min(i + 1, spots.length - 1)] ?? spot;
        const before = spots[Math.max(0, Math.min(i, spots.length - 1) - 1)] ?? spot;
        const left = Math.max(0, 1 - i / Math.max(1, spots.length - 1));
        side.copy(before).sub(other).cross(eye.copy(camera.position).sub(spot)).normalize().multiplyScalar(wide * (0.25 + 0.75 * left));
        place.set([spot.x + side.x, spot.y + side.y, spot.z + side.z, spot.x - side.x, spot.y - side.y, spot.z - side.z], i * 6);
        shade.fill(left * left, i * 6, i * 6 + 6);
      }
      shape.attributes.position.needsUpdate = shape.attributes.color.needsUpdate = true;
    });
    return () => (over = true);
  }

  const ahead = vec();
  /**
   * Something thrown from one place to another, leaving a trail. `thing` is
   * what flies, pointing along its own +z; without one it is a ball of light.
   */
  async function missile(from, to, { color = 0xffd08a, big = 0.13, arc = 0.6, thing = null, spin = null, wide = 0.1, trail = 3, swerve = 0, fast = 1, each = null } = {}) {
    const far = from.distanceTo(to);
    const way = arcOf(from, to, arc * Math.min(1, far / 4));
    const across = to.clone().sub(from).cross(UP).normalize();
    const at = vec();
    const place = (t, out) => way(t, out).addScaledVector(across, Math.sin(t * Math.PI) * swerve);
    let end;
    let made = thing;
    if (thing) {
      scene.add(thing);
      end = () => scene.remove(thing);
    } else {
      made = new THREE.Mesh(new THREE.IcosahedronGeometry(big * 0.55, 2), shining(color));
      made.material.color.multiplyScalar(5);
      end = show(made, { shape: true, order: 5 });
    }
    made.position.copy(from);
    const cut = wide ? ribbon(() => made.position, { color, wide }) : () => {};
    await run((0.16 + far * 0.05) / fast, (t) => {
      place(t, at);
      made.position.copy(at);
      if (thing) {
        made.lookAt(place(Math.min(1, t + 0.02), ahead).addScaledVector(across, 1e-4));
        if (t > 0.98) made.lookAt(ahead.copy(at).add(to).sub(place(0.96)));
        spin?.(made, t);
      }
      for (let i = 0; i < trail; i++) spark(at, v.set(spread() * 0.3, spread() * 0.3, spread() * 0.3), { color, life: 0.45, big: big * 0.8 });
      each?.(at, t);
    });
    cut();
    end();
  }

  // Everything is drawn once, out of sight, so that the first blow of a game does
  // not wait for the graphics card. What a shader is built for depends on whether
  // the shape has normals, so these shapes have what the effects have.
  const shapes = { ward: bubble, globe: bubble, pillar: shaft, slash: strokeShape(3.4, 0.25), veil: tube };
  for (const [name, mould] of Object.entries(MOULDS)) stage.warm(new THREE.Mesh(shapes[name] ?? flat, mould));
  const strips = flat.clone().setAttribute("color", new THREE.BufferAttribute(new Float32Array(12), 3)).deleteAttribute("normal");
  const lined = shining(0);
  lined.vertexColors = true;
  stage.warm(new THREE.Mesh(flat, shining(0)));
  stage.warm(new THREE.Mesh(strips, lined));
  for (const kind of ["norse", "greek"]) {
    const mapped = shining(0);
    mapped.map = sealOf(kind);
    stage.warm(new THREE.Mesh(flat, mapped));
  }

  return {
    calm,
    run,
    wait: run,
    spark,
    puff,
    burst,
    dust,
    gather,
    rise,
    rubble,
    wave,
    tread,
    veil,
    crack,
    pool,
    seal,
    slash,
    flare,
    ward,
    globe,
    beam,
    bifrost,
    rainbow,
    bolt,
    ribbon,
    missile,
    shine,
    show,
    clock: () => clock,
    shake: (n) => !calm && stage.shake(n),
    flash: (n) => !calm && stage.flash(n),
    /** Stops time for a moment, so that a blow is felt. */
    hold: (seconds) => (held = Math.max(held, seconds)),
    /** How fast things happen: 1 is normal. */
    setSpeed: (n) => (speed = n),
    /** Faster for a while, on top of that. */
    hurry: (n) => (rush = n),
  };
}
