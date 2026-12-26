// The rings that count health, poison, attack and armor under a god: enamel
// with a line of metal around the edge and a pattern inlaid on top.
import * as THREE from "three";
import { calmShine } from "./carvings.js";

/** How high one ring is in a stack. */
export const RING = 0.092;
const LOOKS = {
  poison: { color: 0x2f8f22, trim: 0x9be86a, light: 0x2c7a10 },
  health: { color: 0x64040b, trim: 0xe0a95a, light: 0x000000 },
  attack: { color: 0xb1440a, trim: 0xffd27a, light: 0xc24a08 },
  armor: { color: 0x8fa0b8, trim: 0xffffff, light: 0x1c2c44, metalness: 0.85, roughness: 0.26 },
  black: { color: 0x17131f, trim: 0x8d78c8, light: 0x2a1650 },
};
export const KINDS = Object.keys(LOOKS);

const IN = 0.33;
const OUT = 0.57;
/** The cut through a ring: flat on top, round at the edges. */
function shapeOf() {
  const high = RING * 0.49;
  const soft = 0.026;
  const corners = [[OUT - soft, high - soft, 0], [IN + soft, high - soft, 1], [IN + soft, soft - high, 2], [OUT - soft, soft - high, 3]];
  const profile = corners.flatMap(([x, y, quarter]) =>
    [0, 1, 2, 3].map((i) => {
      const a = ((quarter + i / 3) * Math.PI) / 2;
      return new THREE.Vector2(x + Math.cos(a) * soft, y + Math.sin(a) * soft);
    }),
  );
  return new THREE.LatheGeometry([...profile, profile[0]], 48);
}

function enamel({ trim, light, ...look }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.24, metalness: 0.1, ...look });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.trim = { value: new THREE.Color(trim) };
    shader.uniforms.light = { value: new THREE.Color(light) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOwn; uniform vec3 trim, light;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float far = length(vOwn.xz), round = atan(vOwn.z, vOwn.x);
        // Smooth from afar, where a line is thinner than a dot of the screen.
        float thin = fwidth(far) + .002, fine = fwidth(vOwn.y) + .002;
        float side = smoothstep(${(OUT - 0.012).toFixed(3)}, ${(OUT - 0.004).toFixed(3)}, far);
        float line = side * smoothstep(.006 + fine, .006, abs(vOwn.y)) * min(1., .009 / fine);
        float flat_ = step(${(RING * 0.44).toFixed(4)}, abs(vOwn.y));
        float edges = smoothstep(.007 + thin, .007, abs(far - .385)) + smoothstep(.007 + thin, .007, abs(far - .515));
        float teeth = abs(fract(round * 16. / 6.2831853) - .5) * 2.;
        float inlay = smoothstep(.028 + thin, .028, abs(far - .45) + teeth * .022) * smoothstep(.62, .5, teeth);
        float metal = clamp(line * .7 + flat_ * (edges + inlay), 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., .55, flat_ * smoothstep(.07, .05, abs(far - .45))), trim, metal);`,
      )
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(metalness, .8, metal);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, .3, metal);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += light * (.35 + 1.4 * flat_ * inlay);");
    calmShine(shader, 0.7);
  };
  return material;
}

/** The rings of the whole table: `most` of each kind. */
export function createRings(scene, most) {
  const shape = shapeOf();
  return Object.fromEntries(
    KINDS.map((kind) => {
      const mesh = new THREE.InstancedMesh(shape, enamel(LOOKS[kind]), most);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return [kind, mesh];
    }),
  );
}
