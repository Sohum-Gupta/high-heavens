// Sparks, bolts, beams and waves. Each effect cleans up after itself.
import * as THREE from "three";
import { hexRing } from "./board.js";

const MOST = 2400;

export function createEffects(stage) {
  const { scene, onTick } = stage;

  // --- time ------------------------------------------------------------------
  const running = new Set();
  let speed = 1;
  /** Runs `step(0 to 1)` over some seconds. Waits like a promise. */
  function run(seconds, step = () => {}, ease = (t) => t) {
    return new Promise((done) => {
      running.add({ seconds, step, ease, at: 0, done });
    });
  }
  onTick((dt) => {
    for (const job of [...running]) {
      job.at = Math.min(1, job.at + (dt * speed) / Math.max(0.001, job.seconds));
      job.step(job.ease(job.at));
      if (job.at < 1) continue;
      running.delete(job);
      job.done();
    }
  });

  // --- sparks ------------------------------------------------------------------
  const place = new Float32Array(MOST * 3);
  const tint = new Float32Array(MOST * 4);
  const size = new Float32Array(MOST);
  const sparks = Array.from({ length: MOST }, () => ({ life: 0, v: new THREE.Vector3() }));
  let next = 0;
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.BufferAttribute(place, 3));
  cloud.setAttribute("tint", new THREE.BufferAttribute(tint, 4));
  cloud.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(
    cloud,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 tint; attribute float size; varying vec4 c;
        void main() {
          c = tint; vec4 p = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * p;
          gl_PointSize = size * projectionMatrix[1][1] * 900. / -p.z;
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 c;
        void main() {
          float d = length(gl_PointCoord - .5) * 2.;
          gl_FragColor = vec4(c.rgb * c.a * pow(max(0., 1. - d), 2.2), 1.);
        }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);

  const c = new THREE.Color();
  function spark(at, velocity, { color = 0xffffff, life = 0.8, big = 0.07, fall = 0, glow = 2 } = {}) {
    const i = next;
    next = (next + 1) % MOST;
    const s = sparks[i];
    Object.assign(s, { life, full: life, big, fall, glow });
    s.v.copy(velocity);
    place.set([at.x, at.y, at.z], i * 3);
    c.set(color);
    tint.set([c.r, c.g, c.b, glow], i * 4);
  }
  onTick((dt) => {
    for (let i = 0; i < MOST; i++) {
      const s = sparks[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      s.v.y -= s.fall * dt;
      s.v.multiplyScalar(1 - dt * 1.3);
      place[i * 3] += s.v.x * dt;
      place[i * 3 + 1] += s.v.y * dt;
      place[i * 3 + 2] += s.v.z * dt;
      const left = Math.max(0, s.life / s.full);
      tint[i * 4 + 3] = s.glow * left;
      size[i] = s.life > 0 ? s.big * (0.4 + 0.6 * left) : 0;
    }
    for (const name of ["position", "tint", "size"]) cloud.attributes[name].needsUpdate = true;
  });

  const spread = () => (Math.random() - 0.5) * 2;
  function burst(at, { count = 40, force = 2.4, up = 1.6, ...how } = {}) {
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.set(spread(), spread(), spread()).normalize().multiplyScalar(force * (0.3 + Math.random()));
      v.y += up * Math.random();
      spark(at, v, { fall: 4, ...how, life: (how.life ?? 0.8) * (0.5 + Math.random() * 0.8) });
    }
  }

  // --- light -------------------------------------------------------------------
  const shining = (color, opacity = 1) =>
    new THREE.MeshBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  function show(mesh) {
    mesh.renderOrder = 4;
    scene.add(mesh);
    return () => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    };
  }
  const lamp = new THREE.PointLight(0xffffff, 0, 9);
  scene.add(lamp);
  let lampFade = 0;
  onTick((dt) => {
    lampFade = Math.max(0, lampFade - dt * 3);
    lamp.intensity = lampFade * lampFade * 40;
  });
  function shine(at, color, strength = 1) {
    lamp.position.copy(at).setY(at.y + 0.8);
    lamp.color.set(color);
    lampFade = strength;
  }

  /** A ring of light that runs outwards over the stones. */
  function wave(at, color, reach = 2.2, seconds = 0.7) {
    const mesh = new THREE.Mesh(hexRing(1, 0.86), shining(color));
    mesh.position.copy(at).setY(0.04);
    const end = show(mesh);
    return run(seconds, (t) => {
      mesh.scale.setScalar(0.2 + reach * (1 - (1 - t) ** 3));
      mesh.material.opacity = (1 - t) ** 1.5;
    }).then(end);
  }

  /** A pillar of light from the sky. */
  function beam(at, color, seconds = 0.9) {
    const shape = new THREE.CylinderGeometry(0.5, 0.62, 14, 32, 1, true).translate(0, 7, 0);
    const fade = new Float32Array(shape.attributes.position.count * 3);
    for (let i = 0; i < fade.length; i++)
      fade[i] = shape.attributes.position.getY(Math.floor(i / 3)) > 1 ? 0 : 1;
    shape.setAttribute("color", new THREE.BufferAttribute(fade, 3));
    const mesh = new THREE.Mesh(shape, shining(color));
    mesh.material.vertexColors = true;
    mesh.position.copy(at);
    const end = show(mesh);
    shine(at, color, 1);
    return run(seconds, (t) => {
      mesh.material.opacity = Math.min(1, t * 8) * (1 - t) * 0.85;
      mesh.scale.set(1 - t * 0.5, 1, 1 - t * 0.5);
      if (Math.random() < 0.7)
        spark(
          new THREE.Vector3(at.x + spread() * 0.45, at.y + Math.random() * 1.5, at.z + spread() * 0.45),
          new THREE.Vector3(0, 1.4, 0),
          { color, life: 0.7, big: 0.05 },
        );
    }).then(end);
  }

  /** Lightning between two points, or down from the sky. */
  function bolt(to, { from = null, color = 0xa9d4ff, wide = 0.05, seconds = 0.42 } = {}) {
    const start = from ?? new THREE.Vector3(to.x + spread() * 1.5, 13, to.z - 2 + spread());
    const line = (a, b, width, depth) => {
      const count = Math.max(4, Math.round(a.distanceTo(b) * 2.2));
      const path = Array.from({ length: count + 1 }, (_, i) => {
        const p = a.clone().lerp(b, i / count);
        const loose = i && i < count ? a.distanceTo(b) * 0.035 : 0;
        return p.add(new THREE.Vector3(spread(), spread(), spread()).multiplyScalar(loose));
      });
      const curve = new THREE.CurvePath();
      for (let i = 0; i < count; i++) curve.add(new THREE.LineCurve3(path[i], path[i + 1]));
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, count * 2, width, 5), shining(color));
      mesh.material.color.multiplyScalar(4);
      const meshes = [mesh];
      if (depth)
        for (let i = 0; i < 3; i++) {
          const at = path[1 + Math.floor(Math.random() * (count - 1))];
          const end = at.clone().add(new THREE.Vector3(spread() * 1.4, -Math.random() * 1.6, spread() * 1.4));
          meshes.push(...line(at, end, width * 0.45, 0));
        }
      return meshes;
    };
    const meshes = line(start, to, wide, 1);
    const ends = meshes.map(show);
    shine(to, color, 1.3);
    if (!from) stage.flash(1);
    return run(seconds, (t) => {
      for (const mesh of meshes) mesh.material.opacity = Math.random() < 0.2 ? 0.25 : (1 - t) ** 0.7;
    }).then(() => ends.forEach((end) => end()));
  }

  /** Something thrown from one place to another, leaving a trail. */
  async function missile(from, to, { color = 0xffd08a, big = 0.13, arc = 0.6 } = {}) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(big * 0.55, 2), shining(color));
    mesh.material.color.multiplyScalar(5);
    const end = show(mesh);
    const far = from.distanceTo(to);
    const still = new THREE.Vector3();
    await run(0.16 + far * 0.05, (t) => {
      mesh.position.lerpVectors(from, to, t).setY(
        THREE.MathUtils.lerp(from.y, to.y, t) + Math.sin(t * Math.PI) * arc * Math.min(1, far / 4),
      );
      for (let i = 0; i < 4; i++)
        spark(mesh.position, still.set(spread() * 0.2, spread() * 0.2, spread() * 0.2), { color, life: 0.45, big });
    });
    end();
  }

  return {
    run,
    spark,
    burst,
    wave,
    beam,
    bolt,
    missile,
    shine,
    /** How fast things happen: 1 is normal. */
    setSpeed: (n) => (speed = n),
  };
}

export const smooth = (t) => t * t * (3 - 2 * t);
export const outBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
