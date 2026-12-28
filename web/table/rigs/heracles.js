import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0, 1.5, 0]),
    bone("chest", "root", [0, 1.62, 0]),
    bone("head", "chest", [0.03, 2.28, 0]),
    bone("upperR", "chest", [-0.36, 2.2, -0.2], [-0.17, -0.42, -0.16]),
    bone("lowerR", "upperR", [-0.53, 1.78, -0.35], [-0.35, 0.09, 0.46]),
    bone("upperL", "chest", [0.42, 2.2, 0.1], [0.2, -0.42, 0.06]),
    bone("lowerL", "upperL", [0.62, 1.78, 0.16], [0.01, -0.33, 0.49]),
    bone("thighR", "root", [-0.24, 1.45, -0.02], [-0.19, -0.63, 0.1]),
    bone("shinR", "thighR", [-0.43, 0.82, 0.05], [0.01, -0.7, -0.3]),
    bone("thighL", "root", [0.15, 1.45, 0.12], [0.11, -0.63, 0.24]),
    bone("shinL", "thighL", [0.26, 0.82, 0.33], [0.24, -0.7, -0.28]),
    bone("cloth1", "root", [-0.12, 1.5, 0.28]),
    bone("cape1", "chest", [0.1, 2.35, -0.35]),
    bone("cape2", "cape1", [0.15, 1.25, -0.4]),
  ],
  feet: [[[-0.5, 0, -0.15], "shinR"], [[0.55, 0, 0.2], "shinL"]],
  /** The knuckles of his right fist. */
  tip: [-0.92, 1.87, 0.17],
  hits: "lowerR",
  wide: 0.11,
  bends: 1.2,
  wind: {
    chest: [-6, -42, 0], head: [4, 34, 0], upperR: [-0.8, -0.05, -0.6], lowerR: [0.05, 0.5, 0.86],
    upperL: [0.4, -0.45, 0.8], lowerL: [-0.35, 0.65, 0.68], thighR: [-0.3, -0.9, -0.15], shinR: [0, -0.85, -0.5], thighL: [0.2, -0.82, 0.55], shinL: [0.1, -0.95, -0.3],
  },
  strike: {
    chest: [12, 46, 0], head: [-8, -36, 0], upperR: [-0.55, 0.02, 0.83], lowerR: [-0.6, 0.02, 0.8],
    upperL: [0.55, -0.75, -0.1], lowerL: [-0.1, 0.05, 1], thighR: [-0.2, -0.82, -0.52], shinR: [0, -0.7, -0.7], thighL: [0.2, -0.72, 0.66], shinL: [0.05, -0.98, -0.1],
  },
  follow: { chest: [16, 60, 0], head: [-8, -46, 0], upperR: [-0.42, -0.02, 0.9], lowerR: [-0.35, 0.05, 0.93] },
  draw: { chest: [-10, -36, 0], head: [4, 30, 0], upperR: [-0.75, 0.1, -0.55], lowerR: [0, 0.6, 0.75], upperL: [0.4, -0.35, 0.85], lowerL: [-0.2, 0.4, 0.9] },
  loose: { chest: [14, 40, 0], head: [-6, -30, 0], upperR: [-0.5, 0.05, 0.86], lowerR: [-0.5, 0.05, 0.86], upperL: [0.55, -0.75, -0.1], lowerL: [-0.1, 0.05, 1] },
  hurt: { chest: [-18, 12, -4], head: [-14, 8, 4], upperR: [-0.75, -0.45, 0.2], lowerR: [-0.2, 0.5, 0.8], upperL: [0.7, -0.6, 0.3], thighR: [-0.35, -0.85, -0.3] },
};
