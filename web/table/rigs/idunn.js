import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0.02, 1.5, 0]),
    bone("chest", "root", [0.02, 1.75, 0]),
    bone("head", "chest", [-0.01, 2.58, -0.02]),
    // Both hands hold the basket: the two arms swing as one, from the shoulders and the elbows.
    bone("upperBoth", "chest", [0, 2.44, -0.02]),
    bone("lowerBoth", "upperBoth", [0.03, 2.03, 0]),
    bone("thighR", "root", [-0.08, 1.35, 0.02], [0, -0.75, 0]),
    bone("shinR", "thighR", [-0.07, 0.6, 0.02], [0, -0.5, 0]),
    bone("thighL", "root", [0.1, 1.35, 0], [0, -0.75, 0]),
    bone("shinL", "thighL", [0.09, 0.6, -0.03], [0, -0.5, 0]),
    bone("hair1", "chest", [0, 2.6, -0.12]),
    bone("hair2", "hair1", [0, 1.65, -0.28]),
  ],
  hits: "lowerBoth",
  /** The front of the basket. */
  tip: [0.12, 1.76, 0.47],
  wide: 0.2,
  // She draws the basket to her side, and swings it up and out with both arms.
  wind: { root: [0, -8, 0], chest: [-10, -50, 0], head: [4, 46, 0], upperBoth: [-22, 0, 0], lowerBoth: [-26, 0, 0], thighL: [0.02, -0.99, 0.1] },
  strike: { chest: [16, 22, 0], head: [-10, -14, 0], upperBoth: [-62, 0, 0], lowerBoth: [18, 0, 0], thighL: [0, -0.96, 0.25], thighR: [0, -0.97, -0.22] },
  follow: { chest: [22, 32, 0], upperBoth: [-74, 0, 0], lowerBoth: [8, 0, 0] },
  hurt: { chest: [-16, 12, -4], head: [-14, 10, 6], upperBoth: [-22, 0, 0], lowerBoth: [-14, 0, 0] },
  call: { head: [-8, 0, 0], upperBoth: [-26, 0, 0], lowerBoth: [-14, 0, 0] },
};
