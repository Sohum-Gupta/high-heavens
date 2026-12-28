import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [-0.05, 1.45, 0.1]),
    bone("chest", "root", [-0.02, 1.72, 0.12]),
    bone("head", "chest", [0.3, 2.4, 0.38]),
    bone("upperR", "chest", [-0.15, 2.52, 0.17], [-0.25, -0.1, -0.17]),
    bone("lowerR", "upperR", [-0.4, 2.42, 0], [0.02, -0.55, 0.17]),
    bone("upperL", "chest", [0.45, 2.5, 0.05]),
    bone("lowerL", "upperL", [0.6, 2.1, 0.4]),
    bone("thighR", "root", [-0.1, 1.35, 0], [-0.1, -0.6, -0.42]),
    bone("shinR", "thighR", [-0.2, 0.75, -0.42], [-0.25, -0.6, -0.2]),
    bone("thighL", "root", [0, 1.35, 0.2], [0.05, -0.65, 0.12]),
    bone("shinL", "thighL", [0.05, 0.7, 0.32], [0.03, -0.6, 0.03]),
    bone("cape1", "chest", [0.15, 2.5, 0]),
    bone("cape2", "cape1", [0.1, 1.3, 0]),
  ],
  // The blade that he makes of green light in his bare hand.
  hits: "lowerR",
  tip: [-0.36, 1.35, 0.34],
  middle: [-0.38, 1.84, 0.19],
  wide: 0.06,
  wind: {
    chest: [4, -34, 0], head: [-6, 28, 0], upperR: [-0.7, 0.35, -0.5], lowerR: [0.1, 0.85, 0.5], upperL: [0, 6, 0],
  },
  strike: {
    chest: [12, 30, 0], head: [-10, -26, 0], upperR: [-0.35, -0.1, 0.9], lowerR: [0.05, -0.2, 0.95],
    thighR: [-0.1, -0.7, -0.6],
  },
  follow: { chest: [18, 40, 0], upperR: [0.05, -0.3, 0.92], lowerR: [0.5, -0.4, 0.75] },
  hurt: { chest: [-18, 10, -4], head: [-12, -12, 0], upperR: [-0.8, 0.1, 0.3], lowerR: [-0.4, 0.6, 0.6], thighR: [-0.1, -0.7, -0.35] },
};
