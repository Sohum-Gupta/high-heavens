// Old stone around the board: basalt with frost and cold light in its cracks,
// drifting rocks, and marble with veins, stains and worn edges. It is drawn onto plain shapes
// by the graphics card, so there is nothing to download.
import { calmShine } from "./carvings.js";

const LOOKS = {
  basalt: {
    color: /* glsl */ `
      // Columns of basalt break across, each at its own heights.
      float cell = dot(floor(vStone.xz * 3.1), vec2(1.7, 3.3));
      float at = vStone.y * 1.55 + sin(cell * 12.9) * 3. + (g.r - .5) * .22;
      float crack = side * (1. - smoothstep(.0, .035, abs(fract(at) - .5)));
      float chip = side * smoothstep(.62, .8, g2.r);
      diffuseColor.rgb *= .42 + g.r * .75 + (g2.r - .5) * .9;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(.01, .015, .025), chip * .5);
      diffuseColor.rgb *= 1. - crack * .75;
      // Frost lies on top and runs a little over the edge.
      float frost = smoothstep(.42, .62, up * .62 + g2.r * .35 + (g.r - .5) * .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .56, .74) * (.7 + g2.r * .5), frost * .62);
      // Deep down it fades into the dark.
      diffuseColor.rgb *= mix(.3, 1., smoothstep(-2.2, .4, vStone.y));`,
    rough: "clamp(.62 + (g2.r - .5) * .7 - frost * .12, .2, 1.)",
    light: "vec3(.12, .5, 1.) * crack * smoothstep(.45, .75, g.r) * (.55 + .45 * sin(time * .8 + cell)) * smoothstep(3.6, .4, vStone.y) * .9",
    bump: "3.",
  },
  rock: {
    color: /* glsl */ `
      diffuseColor.rgb *= .35 + g.r * .9 + (g2.r - .5) * 1.2;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 2.1, smoothstep(.6, .85, g2.r) * .6);`,
    rough: "clamp(.7 + (g2.r - .5) * .6, .25, 1.)",
    light: "vec3(0.)",
    bump: "3.4",
  },
  marble: {
    color: /* glsl */ `
      float vein = smoothstep(.3, .9, g.g) * .8 + smoothstep(.35, .95, g2.g) * .45;
      diffuseColor.rgb *= .8 + g.r * .42 + (g2.r - .5) * .35;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .15, .13), vein * .5);
      // Rain has left streaks on it, and dust of ages lies low.
      float streak = texture2D(grain, vec2(atan(vNormalOwn.x, vNormalOwn.z) * .35 + vStone.x * .5, vStone.y * .045)).r;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.52, .44, .37), side * smoothstep(.5, .78, streak) * .75);
      diffuseColor.rgb *= mix(vec3(.3, .22, .2), vec3(1.), smoothstep(-1.7, .3, vStone.y));`,
    rough: "clamp(.44 + (g2.r - .5) * .55 + vein * .1, .16, 1.)",
    light: "vec3(0.)",
    bump: "1.6",
  },
};

/** Lets a plain material look like old stone. `grain` is the picture of stone that the board uses. */
export function weather(material, kind, { grain, time }) {
  const look = LOOKS[kind];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { grain: { value: grain }, time });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vStone, vNormalOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStone = position; vNormalOwn = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vStone, vNormalOwn; uniform sampler2D grain; uniform float time;
        // From three sides, so that nothing is smeared on the steep faces.
        vec3 stoneAt(vec3 p, vec3 w) {
          return texture2D(grain, p.zy).rgb * w.x + texture2D(grain, p.xz).rgb * w.y + texture2D(grain, p.xy).rgb * w.z;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 w = pow(abs(normalize(vNormalOwn)), vec3(4.));
        w /= w.x + w.y + w.z;
        vec3 g = stoneAt(vStone * .17, w), g2 = stoneAt(vStone * .61 + 3., w);
        float up = max(0., normalize(vNormalOwn).y), side = 1. - smoothstep(.3, .7, abs(vNormalOwn.y));
        ${look.color}`,
      )
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = ${look.rough};`)
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 lean = vec3(
          stoneAt((vStone + vec3(.025, 0., 0.)) * .61 + 3., w).r,
          stoneAt((vStone + vec3(0., .025, 0.)) * .61 + 3., w).r,
          stoneAt((vStone + vec3(0., 0., .025)) * .61 + 3., w).r) - g2.r;
        normal = normalize(normal - (viewMatrix * vec4(lean, 0.)).xyz * ${look.bump});`,
      )
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${look.light};`)
      // Pale stone right beside a fire keeps its colour instead of turning white.
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        vec3 bright = reflectedLight.directDiffuse;
        reflectedLight.directDiffuse /= 1. + 1.3 * max(0., max(bright.r, max(bright.g, bright.b)) - .45);`,
      );
    calmShine(shader, 0.5);
  };
  material.customProgramCacheKey = () => `old ${kind}`;
  return material;
}
