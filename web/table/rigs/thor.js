import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0, 1.65, 0]),
    bone("chest", "root", [0, 1.85, -0.05]),
    bone("head", "chest", [0.02, 2.42, -0.05]),
    bone("upperR", "chest", [-0.32, 2.24, -0.22], [-0.24, -0.08, 0.17]),
    bone("lowerR", "upperR", [-0.56, 2.16, -0.05], [-0.05, 0.31, 0.29]),
    bone("weapon", "lowerR", [-0.6, 2.47, 0.24], [0.14, 0.3, -0.47]),
    bone("upperL", "chest", [0.27, 2.25, -0.08], [0.17, -0.26, 0]),
    bone("lowerL", "upperL", [0.44, 1.99, -0.08], [-0.1, -0.46, 0.27]),
    bone("thighR", "root", [-0.16, 1.62, -0.02], [-0.38, -0.26, 0.12]),
    bone("shinR", "thighR", [-0.54, 1.36, 0.1], [0.12, -0.5, -0.45]),
    bone("thighL", "root", [0.06, 1.55, 0.02], [-0.05, -0.6, 0.08]),
    bone("shinL", "thighL", [0.01, 0.95, 0.1], [0, -0.7, -0.05]),
    bone("cape1", "chest", [0, 2.12, -0.38]),
    bone("cape2", "cape1", [0, 1.4, -0.42]),
    bone("collar", "chest", [0, 2.2, -0.3]),
  ],
  /** The middle of the hammer's face that strikes, and how wide the face is. */
  tip: [-0.455, 2.895, -0.1],
  /** What the weapon turns around in the air. */
  middle: [-0.5, 2.68, -0.08],
  throws: true, // what it shoots is what it holds
  wide: 0.1,
  wind: {
    chest: [-14, -38, 0], head: [6, 30, 0], upperR: [-0.62, 0.66, -0.42], lowerR: [0.15, 0.85, -0.5], weapon: [0.35, -0.1, -0.93],
    upperL: [0.42, -0.78, 0.42], lowerL: [-0.25, -0.12, 0.95], thighR: [-0.5, -0.6, 0.45], shinR: [0.05, -0.75, -0.65], thighL: [0, -0.95, -0.25], shinL: [0, -0.9, -0.42],
  },
  strike: {
    chest: [24, 34, 0], head: [-10, -22, 0], upperR: [-0.3, 0.12, 0.95], lowerR: [0.12, 0.05, 0.99], weapon: [0.05, 0.62, 0.78],
    upperL: [0.42, -0.86, 0.12], lowerL: [-0.3, -0.35, 0.88], thighR: [-0.3, -0.72, 0.62], shinR: [0, -0.98, -0.15], thighL: [0.1, -0.88, -0.45], shinL: [0, -0.8, -0.6],
  },
  follow: { chest: [34, 46, 0], upperR: [-0.12, -0.35, 0.93], lowerR: [0.3, -0.4, 0.86], weapon: [0.2, 0.15, 0.97] },
  /** The hammer leaves the hand between these two. */
  draw: {
    chest: [-16, -46, 0], head: [8, 40, 0], upperR: [-0.7, 0.4, -0.6], lowerR: [-0.1, 0.8, -0.6], weapon: [0.2, 0.1, -0.97],
    upperL: [0.42, -0.72, 0.5], lowerL: [-0.25, -0.05, 0.96],
  },
  loose: {
    chest: [22, 40, 0], head: [-8, -26, 0], upperR: [-0.25, 0.2, 0.95], lowerR: [0.05, 0.1, 0.99], weapon: [0, 0.5, 0.86],
    upperL: [0.42, -0.86, 0.12], lowerL: [-0.3, -0.35, 0.88],
  },
  /** Struck. */
  hurt: { chest: [-20, 14, -4], head: [-18, 8, 6], upperR: [-0.85, 0.1, 0.3], upperL: [0.8, -0.35, 0.4], lowerL: [0.35, -0.1, 0.9], thighR: [-0.5, -0.45, 0.6] },
  call: { head: [-6, 0, 0], upperR: [-0.6, 0.55, 0.55], lowerR: [-0.15, 0.95, 0.25] },
};
