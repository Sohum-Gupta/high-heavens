// Pictures made of noise, drawn once by the graphics card and then reused: the
// sky all around the table, the clouds under it, and the grain of its stone.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const NOISE = /* glsl */ `
  varying vec2 vUv;
  uniform float seed;
  float hash(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973) + seed);
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6. - 15.) + 10.);
    #define H(x, y, z) hash(i + vec3(x, y, z))
    return mix(mix(mix(H(0,0,0), H(1,0,0), f.x), mix(H(0,1,0), H(1,1,0), f.x), f.y),
               mix(mix(H(0,0,1), H(1,0,1), f.x), mix(H(0,1,1), H(1,1,1), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float v = 0., a = .5;
    for (int i = 0; i < 7; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= .5; }
    return v;
  }
`;

/** Runs a piece of shader over a texture of the given size. */
function paint(renderer, width, height, body, options = {}) {
  const target = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.UnsignedByteType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    depthBuffer: false,
    ...options,
  });
  const material = new THREE.ShaderMaterial({
    uniforms: { seed: { value: 0.37 } },
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `${NOISE}\nvoid main() {\n${body}\n}`,
  });
  const quad = new FullScreenQuad(material);
  const before = renderer.getRenderTarget();
  // In strips, each sent off by itself: one long job could look like a crash to a
  // slow graphics card's driver.
  const mips = target.texture.generateMipmaps;
  target.scissorTest = true;
  const strip = height / 8;
  for (let y = 0; y < height; y += strip) {
    target.scissor.set(0, y, width, strip);
    target.texture.generateMipmaps = mips && y + strip >= height;
    renderer.setRenderTarget(target);
    quad.render(renderer);
    renderer.getContext().flush();
  }
  target.scissorTest = false;
  renderer.setRenderTarget(before);
  quad.dispose();
  material.dispose();
  return target.texture;
}

/**
 * The sky: a cold night with northern lights over Asgard in the west, a golden
 * dawn over Olympus in the east, and a storm where they meet.
 */
export function paintSky(renderer, width) {
  const sky = paint(
    renderer,
    width,
    width / 2,
    /* glsl */ `
    float lon = vUv.x * 6.2831853, lat = (vUv.y - .5) * 3.1415927;
    vec3 d = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
    // East is +x. The two sides mix slowly through the storm.
    float east = smoothstep(-.75, .75, d.x + (fbm(d * 1.4) - .5) * .9);
    float up = clamp(d.y, 0., 1.);
    vec3 night = mix(vec3(.035, .075, .15), vec3(.006, .012, .04), pow(up, .5));
    vec3 dawn = mix(vec3(.85, .36, .13), vec3(.07, .05, .17), pow(up, .42));
    vec3 c = mix(night, dawn, east);

    float stars = pow(noise(d * 210.), 34.) * 26. + pow(noise(d * 90. + 5.), 40.) * 30.;
    c += stars * vec3(.8, .9, 1.) * smoothstep(.05, .5, d.y) * (1. - east * .85);

    // Northern lights hang in curtains on the west side.
    float curtain = 0.;
    for (int i = 0; i < 3; i++) {
      float n = float(i), wave = fbm(vec3(d.z * 2.2 + n * 3.1, d.x * 1.3, n)) - .5;
      float height = .34 + n * .13 + wave * .55;
      curtain += exp(-pow((d.y - height) * (d.y > height ? 5. : 22.), 2.))
        * (.45 + .55 * noise(vec3(d.z * 34. + wave * 20., n, 1.)));
    }
    c += mix(vec3(.05, .75, .45), vec3(.25, .3, .95), clamp(d.y * 1.5 - .2, 0., 1.))
      * curtain * .55 * (1. - smoothstep(.0, .55, east));

    vec3 sun = normalize(vec3(.93, .1, -.36));
    float s = max(dot(d, sun), 0.);
    c += vec3(1., .55, .2) * (pow(s, 9.) * .75 + pow(s, 90.) * 1.6);

    // Clouds, lit from the dawn side.
    vec3 q = d / (abs(d.y) * .8 + .32);
    float thick = fbm(q * 1.7 + 3.), lit = fbm(q * 1.7 + 3. + vec3(.22, .1, -.1));
    float cloud = smoothstep(.46, .78, thick) * smoothstep(1., .15, abs(d.y));
    vec3 shade = mix(vec3(.05, .075, .13), vec3(.34, .17, .19), east);
    vec3 shine = mix(vec3(.2, .3, .46), vec3(1.15, .62, .34), east);
    c = mix(c, mix(shade, shine, clamp((thick - lit) * 4.5 + .38, 0., 1.)), cloud * .88);

    // Below the table there is only cloud.
    float low = smoothstep(.02, -.22, d.y);
    vec3 deep = mix(vec3(.03, .05, .1), vec3(.2, .1, .13), east);
    c = mix(c, deep * (.5 + fbm(q * 2.6) * 1.1), low);
    // Stored as a square root, so that the dark parts keep their steps.
    gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);`,
    { wrapS: THREE.RepeatWrapping },
  );
  return sky;
}

/** The dark around the table: stars everywhere, cold mist in the west and embers in the east. */
export const paintDark = (renderer, width) =>
  paint(
    renderer,
    width,
    width / 2,
    /* glsl */ `
    float lon = vUv.x * 6.2831853, lat = (vUv.y - .5) * 3.1415927;
    vec3 d = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
    float east = smoothstep(-.7, .7, d.x + (fbm(d * 1.4) - .5) * 1.1);
    vec3 c = mix(vec3(.005, .011, .03), vec3(.02, .009, .02), east);

    // Folded veils of light, thick along a band that runs from one home to the other.
    vec3 bend = vec3(fbm(d * 2.1 + 4.), fbm(d * 2.1 + 17.), fbm(d * 2.1 + 31.)) - .5;
    float veil = fbm(d * 2.4 + bend * 2.6), thread = 1. - abs(fbm(d * 3.6 + bend * 3.2 + 8.) * 2. - 1.);
    float band = exp(-pow((d.y + d.z * .35 - .08) * 1.9, 2.));
    float mist = smoothstep(.36, .8, veil) * (.35 + band);
    vec3 cold = mix(vec3(.02, .09, .26), vec3(.05, .42, .46), smoothstep(.45, .75, thread));
    vec3 warm = mix(vec3(.24, .05, .07), vec3(.95, .42, .13), smoothstep(.45, .8, thread));
    c += mix(cold, warm, east) * mist * (.35 + pow(thread, 5.) * 1.1);
    c += mix(vec3(.12, .06, .3), vec3(.3, .05, .16), east) * smoothstep(.4, .75, fbm(d * 1.9 - bend + 40.)) * .4;
    c *= .45 + .75 * smoothstep(.3, .6, fbm(d * 5. + bend * 4. + 60.));

    // Northern lights hang in curtains over Asgard.
    float curtain = 0.;
    for (int i = 0; i < 3; i++) {
      float n = float(i), wave = fbm(vec3(d.z * 2.2 + n * 3.1, d.x * 1.3, n)) - .5;
      float height = .3 + n * .13 + wave * .55;
      curtain += exp(-pow((d.y - height) * (d.y > height ? 5. : 22.), 2.))
        * (.45 + .55 * noise(vec3(d.z * 34. + wave * 20., n, 1.)));
    }
    c += mix(vec3(.05, .75, .45), vec3(.25, .3, .95), clamp(d.y * 1.5 - .2, 0., 1.))
      * curtain * .5 * (1. - smoothstep(.0, .55, east));

    vec3 sun = normalize(vec3(.93, .1, -.36));
    float s = max(dot(d, sun), 0.);
    c += vec3(1., .5, .18) * (pow(s, 10.) * .5 + pow(s, 110.) * 1.5);

    // Stars: one here and there in a fine grid, each a sharp point.
    for (int i = 0; i < 3; i++) {
      vec3 q = d * (i == 0 ? 95. : i == 1 ? 58. : 26.) + float(i) * 7.;
      vec3 cell = floor(q);
      float lot = hash(cell), size = i == 2 ? .055 : .075;
      vec3 spot = .5 + (vec3(hash(cell + 3.3), hash(cell + 7.7), hash(cell + 11.1)) - .5) * .7;
      float near = length(fract(q) - spot);
      float bright = smoothstep(size, 0., near) * step(i == 0 ? .8 : .9, lot);
      c += bright * mix(vec3(.6, .78, 1.), vec3(1., .82, .6), hash(cell + 5.)) * (.3 + hash(cell + 9.) * (i == 2 ? 1.6 : .8)) * (1. - .5 * mist);
    }
    // Stored as a square root, so that the dark parts keep their steps.
    gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);`,
    { wrapS: THREE.RepeatWrapping },
  );

/** For pictures that are laid side by side. */
const TILED = {
  wrapS: THREE.MirroredRepeatWrapping,
  wrapT: THREE.MirroredRepeatWrapping,
  anisotropy: 8,
};

/** Heaps of cloud: red is how thick, green is how much light they catch. */
export const paintClouds = (renderer, size) =>
  paint(
    renderer,
    size,
    size,
    /* glsl */ `
    vec3 p = vec3(vUv * 4., 2.);
    vec3 bend = vec3(fbm(p * 1.2), fbm(p * 1.2 + 9.), 0.) * 1.5;
    // Sharp folds between round heaps.
    float n = 0., a = .5, m = 0.;
    vec3 q = p + bend, l = q + vec3(.1, .07, 0.);
    for (int i = 0; i < 7; i++) {
      n += a * abs(noise(q) * 2. - 1.); m += a * abs(noise(l) * 2. - 1.);
      q = q * 2.07 + 3.1; l = l * 2.07 + 3.1; a *= .52;
    }
    gl_FragColor = vec4(n, clamp(.5 + (m - n) * 3.2, 0., 1.), 0., 1.);`,
    TILED,
  );

/** The grain of the stone: red is height, green is veins, blue is speckle. */
export const paintStone = (renderer, size) =>
  paint(
      renderer,
      size,
      size,
      /* glsl */ `
      vec3 p = vec3(vUv * 5., 1.);
      float warp = fbm(p * 1.3);
      float height = fbm(p * 1.8 + warp * 1.7);
      float veins = pow(1. - abs(fbm(p * 1.1 + warp * 2.4) * 2. - 1.), 13.);
      float speckle = noise(p * 46.) * .6 + noise(p * 95.) * .4;
      gl_FragColor = vec4(height, veins, speckle, 1.);`,
    TILED,
  );
