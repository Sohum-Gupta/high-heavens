// The two homes, larger than life: Asgard's hall on a cluster of basalt, with
// the rainbow bridge that leads away from it, and the temple of Olympus on a
// drum of marble, crowned by the sun.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BASES } from "../../game/board.js";
import { placeOf } from "./board.js";
import { outline } from "./edge.js";
import { createBuilding } from "./figures.js";
import { createPeek } from "./peek.js";
import { weather } from "./weather.js";

const random = (n) => {
  const x = Math.sin(n * 311.7 + 1.3) * 24634.6345;
  return x - Math.floor(x);
};
const join = (parts, material) => new THREE.Mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), material);
const drum = (low, top, high, y, sides = 48) => new THREE.CylinderGeometry(top, low, high, sides).translate(0, y + high / 2, 0);

/** Six-sided columns of basalt, highest in the middle. */
function basalt(stone) {
  const parts = [];
  const r = 0.17;
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++) {
      const x = (i + j / 2) * r * 1.76;
      const z = j * r * 1.525;
      const far = Math.hypot(x, z);
      if (far > 0.77) continue;
      const n = (i + 7) * 13 + j;
      const high = far < 0.42 ? 0.74 : 0.84 - far * 0.72 - random(n) * 0.24;
      parts.push(
        new THREE.CylinderGeometry(r * 0.9, r * 0.985, 0.035, 6).translate(x, high + 0.0175, z),
        new THREE.CylinderGeometry(r * 0.985, r * 1.01, high, 6).translate(x, high / 2, z),
      );
    }
  for (const part of parts) part.computeVertexNormals();
  return join(parts, weather(new THREE.MeshStandardMaterial({ color: 0x4a5a72, metalness: 0.12, flatShading: true }), "basalt", stone));
}

/** A drum with a ring of columns before it, between two broad steps. */
function rotunda(stone) {
  const marble = [drum(0.84, 0.84, 0.09, 0), drum(0.8, 0.8, 0.08, 0.09), drum(0.62, 0.6, 0.68, 0.17), drum(0.78, 0.8, 0.09, 0.82), drum(0.82, 0.82, 0.07, 0.91)];
  const gold = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * 0.7, Math.sin(a) * 0.7];
    marble.push(drum(0.05, 0.043, 0.57, 0.21, 10).translate(x, 0, z), drum(0.066, 0.066, 0.04, 0.17, 10).translate(x, 0, z));
    gold.push(drum(0.045, 0.066, 0.045, 0.775, 10).translate(x, 0, z));
  }
  for (const [r, y] of [[0.823, 0.945], [0.843, 0.05]]) gold.push(new THREE.TorusGeometry(r, 0.012, 6, 64).rotateX(Math.PI / 2).translate(0, y, 0));
  const podium = new THREE.Group();
  podium.add(join(marble, weather(new THREE.MeshStandardMaterial({ color: 0xb5a58c }), "marble", stone)));
  podium.add(join(gold, new THREE.MeshStandardMaterial({ color: 0xffbe55, roughness: 0.28, metalness: 0.95 })));
  return podium;
}

/** Places outside the border, behind and beside a home: how far out, and how near the home. */
function around(seat, steps) {
  const home = placeOf(BASES[seat]);
  const places = [];
  outline().forEach(({ at, way }, i) => {
    for (let k = 0; k < steps; k++) {
      const n = i * 7 + k * 3.1 + seat * 50;
      const out = 0.85 + k * 0.62 + random(n) * 0.25;
      const x = at[0] + way[0] * out + (random(n + 1) - 0.5) * 0.4;
      const z = at[1] + way[1] * out + (random(n + 2) - 0.5) * 0.4;
      const near = 1 - Math.hypot((x - home.x) / 5.2, (z - home.z) / 5.6);
      // Only on the far side, so that nothing stands before a hex.
      if (near > 0 && z < home.z + 1.6 && Math.abs(x) > 4) places.push({ x, z, near, out, k, n });
    }
  });
  return places;
}

/** Cliffs of basalt that rise behind Asgard like the pipes of an organ. */
function cliffs(stone) {
  const parts = [];
  for (const { x, z, near, k, n } of around(0, 3))
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09 + n;
      const r = 0.24 + random(n + i) * 0.1;
      const back = THREE.MathUtils.clamp(0.75 - (z - placeOf(BASES[0]).z) * 0.3, 0.3, 1.25);
      const high = 0.2 + near * back * (3.6 + k * 1.7) * (0.45 + random(n + i * 5) * 0.75);
      const deep = 1.4 + random(n + i * 9) * 1.8;
      parts.push(
        new THREE.CylinderGeometry(r * 0.88, r, 0.05, 6).translate(x + Math.cos(a) * 0.3, high + 0.025, z + Math.sin(a) * 0.3),
        new THREE.CylinderGeometry(r, r * 0.7, high + deep, 6).translate(x + Math.cos(a) * 0.3, (high - deep) / 2, z + Math.sin(a) * 0.3),
      );
    }
  return [join(parts, weather(new THREE.MeshStandardMaterial({ color: 0x52688a, metalness: 0.15, flatShading: true }), "basalt", stone))];
}

/** A colonnade of giants behind Olympus. Some of it has fallen in old wars. */
function colonnade(stone) {
  const marble = [];
  const gold = [];
  const home = placeOf(BASES[1]);
  const count = 9;
  const tops = [];
  for (let i = 0; i < count; i++) {
    const a = -2.25 + (i / (count - 1)) * 2.75;
    const x = Math.max(home.x + Math.cos(a) * 3.9, home.x - 2.2) + 0.7;
    const z = home.z + Math.sin(a) * 5.3;
    const whole = i !== 1 && i !== 5;
    const high = whole ? 3.4 : 1.5 + random(i + 60);
    marble.push(
      new THREE.CylinderGeometry(0.62, 0.3, 1.7, 32).translate(x, -0.95, z),
      drum(0.52, 0.52, 0.14, -0.1, 24).translate(x, 0, z),
      drum(0.44, 0.44, 0.12, 0.04, 24).translate(x, 0, z),
    );
    // Fluted: every second point of the ring lies deeper.
    const shaft = drum(0.34, 0.28, high, 0.16, 32);
    const at = shaft.attributes.position;
    for (let k = 0; k < at.count; k++) {
      const turn = Math.round((Math.atan2(at.getX(k), at.getZ(k)) / Math.PI) * 16);
      if (turn % 2) at.setXYZ(k, at.getX(k) * 0.88, at.getY(k) + (whole ? 0 : random(turn + i) * 0.2), at.getZ(k) * 0.88);
    }
    shaft.computeVertexNormals();
    marble.push(shaft.translate(x, 0, z));
    gold.push(drum(0.36, 0.36, 0.05, 0.16, 32).translate(x, 0, z));
    if (!whole) continue;
    gold.push(drum(0.3, 0.4, 0.13, high + 0.1, 24).translate(x, 0, z));
    marble.push(drum(0.45, 0.45, 0.12, high + 0.23, 24).translate(x, 0, z));
    tops.push({ i, x, z, y: high + 0.35 });
  }
  tops.forEach((a, i) => {
    const b = tops[i + 1];
    if (!b || b.i !== a.i + 1) return;
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const beam = (wide, high, y) =>
      new THREE.BoxGeometry(long + 0.5, high, wide).rotateY(Math.atan2(a.z - b.z, b.x - a.x)).translate((a.x + b.x) / 2, a.y + y, (a.z + b.z) / 2);
    marble.push(beam(0.6, 0.26, 0.13), beam(0.74, 0.12, 0.37));
    gold.push(beam(0.64, 0.05, 0.285));
  });
  return [
    join(marble, weather(new THREE.MeshStandardMaterial({ color: 0xb3a187 }), "marble", stone)),
    join(gold, new THREE.MeshStandardMaterial({ color: 0xffbe55, roughness: 0.28, metalness: 0.95 })),
  ];
}

const light = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, power: { value: 1 }, ...uniforms },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 at; uniform float time, power; void main() { ${fragmentShader} gl_FragColor.rgb *= power; }`,
  });

/** Bifrost: from the gable of the hall up and away into the dark. */
function bifrost(high) {
  const steps = 60;
  const path = new THREE.CubicBezierCurve3(new THREE.Vector3(-0.1, high * 0.8, -0.1), new THREE.Vector3(-2.2, high + 1.6, -0.9), new THREE.Vector3(-6.5, high + 1.6, -3.4), new THREE.Vector3(-13, -3, -8));
  const at = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = path.getPoint(t);
    const side = path.getTangent(t).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const wide = 0.16 + t * 0.75;
    for (const k of [-1, 1]) {
      at.push(p.x + side.x * wide * k, p.y, p.z + side.z * wide * k);
      uv.push(k / 2 + 0.5, t);
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  ribbon.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  ribbon.setIndex(index);
  return new THREE.Mesh(
    ribbon,
    light({}, `
      vec3 c = clamp(abs(fract(at.x * .8 + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.);
      float flow = .72 + .28 * sin(at.y * 46. - time * 2.2 + sin(at.x * 9.) * 1.2);
      float edge = smoothstep(0., .12, at.x) * smoothstep(1., .88, at.x);
      gl_FragColor = vec4((c * .85 + .1) * edge * flow * smoothstep(.01, .13, at.y) * smoothstep(1., .35, at.y) * .3, 1.);`),
  );
}

/** A crown of sunlight that turns above the temple. */
function crown(high) {
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2),
    light({}, `
      vec2 p = at * 2. - 1.;
      float far = length(p), a = atan(p.y, p.x);
      float ring = smoothstep(.022, .0, abs(far - .52)) + .6 * smoothstep(.012, .0, abs(far - .58));
      float beam = .5 + .5 * cos(a * 12.), ray = pow(beam, 9.) * smoothstep(.6, .64, far) * smoothstep(.98, .62, far);
      float between = pow(.5 - .5 * cos(a * 12.), 24.) * smoothstep(.6, .64, far) * smoothstep(.76, .62, far);
      gl_FragColor = vec4(vec3(1., .66, .24) * (ring * .8 + ray * .55 + between * .4) * (.85 + .15 * sin(time * 1.3)), 1.);`),
  );
  disc.position.y = high + 0.3;
  return disc;
}

/**
 * Both homes, in the order of the seats, and the windows through them. `userData.high`
 * is how high they are, `stone` the picture of stone and the time for its light.
 */
export function createHomes(stage, group, stone) {
  const { camera, calm, onTick } = stage;
  const realms = [cliffs(stone), colonnade(stone)].map((parts) => new THREE.Group().add(...parts));
  for (const realm of realms) realm.userData.down = 0;
  const peek = createPeek(stage, () => homes);
  for (const realm of realms)
    realm.traverse((part) => {
      if (part.isMesh) peek.wear(part.material);
      part.castShadow = part.receiveShadow = part.isMesh;
    });
  group.add(...realms);
  const homes = BASES.map((hex, seat) => {
    const home = new THREE.Group();
    const body = new THREE.Group();
    home.add(body);
    home.position.copy(placeOf(hex));
    const [id, turn, big, tall, foot, high, fire, spot] = [
      ["asgard", 2.356, 0.84, 1.04, 0.74, 3.35, 0x7fc4ff, 1.0],
      ["olympus", 0.6, 0.54, 1.28, 0.98, 3.05, 0xffa040, -1.0],
    ][seat];
    const podium = (seat ? rotunda : basalt)(stone);
    podium.traverse((part) => {
      if (part.isMesh) peek.wear(part.material);
      part.castShadow = part.receiveShadow = part.isMesh;
    });
    body.add(podium);
    // Its fire casts no shadow: that would cost six pictures.
    const lamp = new THREE.PointLight(fire, 3.4, 4.2);
    lamp.position.set(spot, 0.75, 0.25);
    const sign = seat ? crown(high) : bifrost(high);
    sign.renderOrder = 4;
    peek.thin(sign.material);
    home.add(lamp, sign);
    home.userData = { high, body, sign, sunk: -high * 0.62 };
    createBuilding(id, peek.wear).then((building) => {
      building.scale.set(big, big * tall, big);
      building.rotation.y = turn;
      building.position.y = foot;
      building.children[0].castShadow = building.children[0].receiveShadow = true;
      body.add(building);
    }, () => {});
    group.add(home);
    return home;
  });
  onTick((dt, time) => {
    // To a player who looks from close behind a home, it would hide the middle of
    // the board. There it makes itself small, and what towers around it sinks away.
    // From further off nothing has to go. In between, all stays as it is.
    const away = stage.away();
    const side = camera.position.x / camera.position.length();
    homes.forEach((home, seat) => {
      const { position, userData } = home;
      const { body, sign } = userData;
      const from = side * (seat ? 1 : -1);
      if (from < 0.4 || away > 1.16) userData.low = false;
      else if (from > 0.46 && away < 1.1) userData.low = true;
      const behind = userData.low;
      const realm = realms[seat];
      realm.userData.down += ((behind ? 1 : 0) - realm.userData.down) * (calm ? 1 : Math.min(1, dt * 4));
      const { down } = realm.userData;
      realm.visible = down < 0.985;
      // Seen from further off it stays, but stands back and lower, so that it
      // rises beside the board and not before it.
      const before = THREE.MathUtils.smoothstep(from, 0.05, 0.6);
      userData.before = before > 0.1 && realm.visible;
      const [aside, deep] = seat ? [1.9, 1.9] : [-1.5, 2.3];
      realm.position.set(before * aside, -before * deep - down * down * 11, 0);
      sign.visible = realm.visible && position.y > -0.4;
      sign.material.uniforms.power.value = (1 - down) * (1 - 0.7 * before);
      body.scale.setScalar(body.scale.x + ((behind ? 0.6 : 1) - body.scale.x) * Math.min(1, dt * 5));
    });
    if (calm) return;
    for (const { userData } of homes) userData.sign.material.uniforms.time.value = time;
    homes[1].userData.sign.rotation.y = time * 0.09;
  });
  return { homes, peek };
}
