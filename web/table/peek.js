// A window through the big homes and what towers around them. A god who stands behind one, or a hex there
// that can be chosen, would be hidden from the player. The stone between it and
// the camera turns to a fine mist, only where it is in the way.
import * as THREE from "three";

const MOST = 16;
/** How wide a home is at most, from its middle. */
const WIDE = 1.02;

const WINDOWS = /* glsl */ `
  varying vec3 vPeek;
  uniform vec3 peekAt[${MOST}];
  uniform vec3 peekSize[${MOST}];
  /** How far the stone has gone here, from 0 to almost 1. */
  float peekMist() {
    float mist = 0.;
    for (int i = 0; i < ${MOST}; i++) {
      if (peekSize[i].z <= 0. || vPeek.z > peekAt[i].z - .25) continue;
      float far = length((vPeek.xy / vPeek.z - peekAt[i].xy) / peekSize[i].xy);
      mist = max(mist, (1. - smoothstep(.72, 1.15, far)) * peekSize[i].z);
    }
    return mist * .74;
  }`;

export function createPeek(stage, homes) {
  const { camera, calm, onTick } = stage;
  const smooth = { value: 0 };
  // Where each window is in the picture and how far away, and how big and open it is.
  const at = { value: Array.from({ length: MOST }, () => new THREE.Vector3()) };
  const size = { value: Array.from({ length: MOST }, () => new THREE.Vector3(1, 1, 0)) };
  const windows = new Map(); // key -> { slot, open, want, x, y, z, wide, tall }
  const free = Array.from({ length: MOST }, (_, i) => i);
  const point = new THREE.Vector3();

  /** Whether a home is between the camera and this point. */
  function covered(x, y, z) {
    const c = camera.position;
    const [dx, dy, dz] = [x - c.x, y - c.y, z - c.z];
    return homes().some(({ position, userData: { body, high, before } }) => {
      // Cliffs or columns may stand between, near their own end of the board.
      if (before && x * Math.sign(position.x) > 3) return true;
      const t = ((position.x - c.x) * dx + (position.z - c.z) * dz) / (dx * dx + dz * dz);
      if (t <= 0 || t >= 0.995) return false;
      const wide = WIDE * body.scale.x;
      const far = Math.hypot(c.x + dx * t - position.x, c.z + dz * t - position.z);
      // Where the line enters the home it is higher than in the middle.
      return far < wide && c.y + dy * t < position.y + high * body.scale.x + 0.2;
    });
  }

  /** What must be seen: a list of { key, x, y, z, wide, tall }, `y` its middle. */
  let wanted = () => [];
  onTick((dt) => {
    smooth.value = stage.smooth ? 1 : 0;
    for (const one of windows.values()) one.want = 0;
    for (const { key, x, y, z, wide, tall } of wanted()) {
      const hidden = [0, -0.6, 0.6].some((k) => covered(x, y + tall * k, z));
      let one = windows.get(key);
      if (!one) {
        if (!hidden || !free.length) continue;
        windows.set(key, (one = { slot: free.pop(), open: 0 }));
      }
      Object.assign(one, { x, y, z, wide, tall, want: hidden ? 1 : 0 });
    }
    for (const [key, one] of windows) {
      one.open += (one.want - one.open) * (calm ? 1 : Math.min(1, dt * 7));
      if (!one.want && one.open < 0.01) {
        one.open = 0;
        windows.delete(key);
        free.push(one.slot);
      }
      point.set(one.x, one.y, one.z).applyMatrix4(camera.matrixWorldInverse);
      const far = -point.z;
      const scale = camera.projectionMatrix.elements[5] / far;
      point.applyMatrix4(camera.projectionMatrix);
      at.value[one.slot].set(point.x, point.y, far);
      size.value[one.slot].set(one.wide * scale * (camera.projectionMatrix.elements[0] / camera.projectionMatrix.elements[5]), one.tall * scale, one.open);
    }
  });

  return {
    follow(list) {
      wanted = list;
    },
    /** The same for what is only light: a shader of its own that ends in gl_FragColor. */
    thin(material) {
      Object.assign(material.uniforms, { peekAt: at, peekSize: size });
      material.vertexShader = `varying vec3 vPeek; ${material.vertexShader.replace(/\}\s*$/, "vPeek = gl_Position.xyw; }")}`;
      material.fragmentShader = `${WINDOWS}\n${material.fragmentShader.replace(/\}\s*$/, "gl_FragColor.rgb *= 1. - peekMist(); }")}`;
    },
    /** Lets a material of a home open up. Call it before the material is first drawn. */
    wear(material) {
      const before = material.onBeforeCompile;
      const key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        Object.assign(shader.uniforms, { peekAt: at, peekSize: size, peekSmooth: smooth });
        shader.vertexShader = shader.vertexShader
          .replace("void main() {", "varying vec3 vPeek;\nvoid main() {")
          .replace("#include <project_vertex>", "#include <project_vertex>\nvPeek = gl_Position.xyw;");
        shader.fragmentShader = shader.fragmentShader
          .replace("void main() {", `${WINDOWS}
            uniform float peekSmooth;
            void main() {
              float mist = peekMist();
              float grit = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
              if (mist > 0. && peekSmooth < .5 && grit < mist) discard;`)
          // With several samples for each dot, only some of them are left out.
          .replace("#include <dithering_fragment>", `#include <dithering_fragment>
              gl_FragColor.a = mist > 0. ? clamp(1. - mist + (grit - .5) * .25, 0., 1.) : 1.;`);
      };
      material.alphaToCoverage = true;
      material.customProgramCacheKey = () => `${key} peek`;
      return material;
    },
  };
}
