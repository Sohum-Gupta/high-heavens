// What lies around and below the table: the dark with its stars, and far down
// the world of the mortals, where it is just about to be day.
import * as THREE from "three";

const PLANET = 52;
const CENTRE = new THREE.Vector3(0, -78, -30);
const SUN = new THREE.Vector3(0.9, 0.24, -0.5).normalize();

const lit = (material) => ({ transparent: true, depthWrite: false, ...material });

export function createSpace({ scene, cloud, fine, calm }) {
  const uniforms = {
    cloud: { value: cloud },
    time: { value: 0 },
    flash: { value: 0 },
    sun: { value: SUN },
  };
  const vertexShader =
    "varying vec3 n, at; void main() { n = normalize(position); at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET, 96, 64),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms,
      vertexShader,
      fragmentShader: /* glsl */ `
        varying vec3 n, at; uniform sampler2D cloud; uniform float time, flash; uniform vec3 sun;
        // Laid on from three sides, so that no pole shows.
        vec2 cloudAt(vec3 p, vec3 w) {
          return texture2D(cloud, p.zy).rg * w.x + texture2D(cloud, p.xz).rg * w.y + texture2D(cloud, p.xy).rg * w.z;
        }
        void main() {
          vec3 m = normalize(n), w = pow(abs(m), vec3(4.));
          w /= w.x + w.y + w.z;
          vec3 eye = normalize(cameraPosition - at);
          float rim = 1. - max(dot(m, eye), 0.);
          vec2 land = cloudAt(m * .62 + .31, w), small = cloudAt(m * 2.3 + .77, w);
          vec2 sky = cloudAt(m * 1.15 + vec3(time * .0009, 0., time * .0005), w), wisp = cloudAt(m * 3.4 - vec3(time * .0016, 0., 0.), w);
          float ground = smoothstep(.27, .36, land.r * .75 + small.r * .25);
          vec3 sea = vec3(.008, .035, .085);
          vec3 earth = mix(vec3(.035, .05, .03), vec3(.12, .085, .045), smoothstep(.3, .55, small.r));
          vec3 c = mix(sea, earth, ground);
          float heap = smoothstep(.3, .62, sky.r * .72 + wisp.r * .28);
          c = mix(c, vec3(.36, .4, .47) * (.45 + sky.g * .9), heap * .85);
          // Day comes from the east; the west still lies in the light of the moon.
          float day = smoothstep(-.12, .75, dot(m, sun));
          float dusk = smoothstep(-.2, .05, dot(m, sun)) * smoothstep(.4, .05, dot(m, sun));
          c *= vec3(.2, .29, .48) + vec3(1.5, 1.15, .85) * day + vec3(.9, .32, .1) * dusk;
          // Lightning far below.
          float spark = pow(max(0., sin(time * .83) * sin(time * 1.31 + 2.) * sin(time * 7.)), 6.);
          vec3 where = normalize(vec3(sin(floor(time * .4) * 5.3) * .5, 1., .1 + sin(floor(time * .4) * 3.1) * .35));
          c += vec3(.45, .6, 1.) * (spark * exp(-distance(m, where) * 16.) * 1.2 + flash * .12) * (.3 + sky.g);
          // The thin line of air at the edge.
          float air = pow(rim, 3.2);
          vec3 glow = mix(vec3(.12, .38, .95), vec3(1., .5, .2), smoothstep(-.25, .7, dot(m, sun) + m.x * .25));
          c += glow * air * .95;
          gl_FragColor = vec4(c, smoothstep(1., .93, rim));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
    }),
  );
  planet.position.copy(CENTRE);
  planet.renderOrder = -6;

  // Air that shines beyond the edge.
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET * 1.075, 96, 64),
    new THREE.ShaderMaterial(lit({
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader,
      fragmentShader: /* glsl */ `
        varying vec3 n, at; uniform vec3 sun;
        void main() {
          vec3 m = normalize(n), eye = normalize(at - cameraPosition);
          float deep = max(dot(m, eye), 0.);
          float halo = pow(smoothstep(0., .38, deep), 2.6) * .75;
          float day = smoothstep(-.25, .7, dot(m, sun) + m.x * .25);
          gl_FragColor = vec4(mix(vec3(.08, .3, .85), vec3(1., .46, .16), day) * halo, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })),
  );
  air.position.copy(CENTRE);
  air.renderOrder = -7;
  scene.add(air, planet);

  // Dust close by. It moves against the stars when the view turns.
  const count = fine ? 900 : 300;
  const at = new Float32Array(count * 3);
  const own = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 7;
    const far = 4 + Math.random() ** 0.7 * 34;
    at.set([Math.cos(a) * far * 1.25, -26 * Math.random() ** 1.4 - 1 + (far > 12 ? Math.random() * 14 : 0), Math.sin(a) * far], i * 3);
    own[i] = Math.random();
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.BufferAttribute(at, 3));
  shape.setAttribute("own", new THREE.BufferAttribute(own, 1));
  const dust = new THREE.Points(
    shape,
    new THREE.ShaderMaterial(lit({
      blending: THREE.AdditiveBlending,
      uniforms: { time: uniforms.time, high: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float own; uniform float time, high; varying float shine; varying float east;
        void main() {
          vec3 p = position + vec3(sin(time * .05 + own * 40.), sin(time * .07 + own * 70.), cos(time * .06 + own * 50.)) * .6;
          vec4 seen = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = clamp((.02 + own * own * .055) * high / -seen.z, 1., 9.);
          shine = (.35 + .65 * sin(time * (.4 + own) + own * 90.) * .5 + .3);
          east = smoothstep(-14., 14., p.x);
        }`,
      fragmentShader: /* glsl */ `
        varying float shine, east;
        void main() {
          float far = length(gl_PointCoord - .5) * 2.;
          gl_FragColor = vec4(mix(vec3(.55, .75, 1.), vec3(1., .8, .55), east) * shine * pow(max(0., 1. - far), 1.6) * .8, 1.);
        }`,
    })),
  );
  dust.frustumCulled = false;
  dust.renderOrder = -4;
  scene.add(dust);

  return {
    /** `high` is the height of the picture in dots, for the size of the dust. */
    tick(time, flash, high) {
      if (!calm) uniforms.time.value = time;
      uniforms.flash.value = flash;
      dust.material.uniforms.high.value = high * 1.7;
    },
  };
}
