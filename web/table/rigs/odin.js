import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0, 1.5, 0]),
    bone("chest", "root", [0, 1.72, -0.03]),
    bone("head", "chest", [0, 2.48, 0.08]),
    bone("upperR", "chest", [-0.22, 2.24, -0.3], [-0.18, -0.33, -0.24]),
    bone("lowerR", "upperR", [-0.4, 1.91, -0.54], [-0.27, -0.26, -0.24]),
    bone("upperL", "chest", [0.27, 2.17, 0.12], [0.19, -0.29, 0.15]),
    bone("lowerL", "upperL", [0.46, 1.88, 0.27], [0.04, -0.58, 0.03]),
    bone("weapon", "lowerL", [0.5, 1.3, 0.27], [-1.17, -1.02, 1.13]),
    bone("thighR", "root", [-0.14, 1.4, -0.12], [-0.04, -0.68, -0.13]),
    bone("shinR", "thighR", [-0.18, 0.72, -0.25], [0, -0.7, -0.05]),
    bone("thighL", "root", [0.14, 1.4, 0.05], [0.05, -0.68, 0.06]),
    bone("shinL", "thighL", [0.19, 0.72, 0.11], [0, -0.7, 0]),
    bone("cape1", "root", [0, 1.35, -0.2]),
    bone("cape2", "cape1", [0, 0.75, -0.32]),
  ],
  tip: [-0.665, 0.28, 1.4],
  middle: [0.25, 1.1, 0.53],
  throws: true, // what it shoots is what it holds
  wide: 0.05,
  wind: {
    chest: [-6, 40, 0], head: [2, -34, 0], upperL: [0.5, -0.1, -0.86], lowerL: [0.1, -0.35, 0.93], weapon: [-0.55, 0.02, 0.83],
    upperR: [-0.35, -0.1, 0.93], lowerR: [0, 0.1, 0.99], thighL: [0.1, -0.9, -0.3], shinL: [0, -0.96, -0.25],
  },
  strike: {
    chest: [16, -36, 0], head: [-8, 30, 0], upperL: [0.32, 0.08, 0.94], lowerL: [0.25, 0.02, 0.97], weapon: [0.55, 0.02, 0.83],
    upperR: [-0.62, -0.72, -0.1], lowerR: [-0.05, -0.45, 0.88], thighL: [0.05, -0.8, 0.6], shinL: [0, -0.97, -0.2], thighR: [-0.08, -0.9, -0.4], shinR: [0, -0.93, -0.36],
  },
  follow: { chest: [20, -44, 0], upperL: [0.3, 0.05, 0.95], lowerL: [0.3, 0, 0.95], weapon: [0.65, 0.02, 0.76] },
  draw: {
    chest: [-12, 44, 0], head: [4, -36, 0], upperL: [0.72, 0.35, -0.6], lowerL: [0.1, 0.92, 0.1], weapon: [-0.6, 0.12, 0.79],
    upperR: [-0.3, 0.15, 0.94], lowerR: [0.05, 0.25, 0.96],
  },
  loose: {
    chest: [18, -38, 0], head: [-6, 28, 0], upperL: [0.3, 0.3, 0.9], lowerL: [0.2, 0.1, 0.97], weapon: [0.55, 0.05, 0.83],
    upperR: [-0.62, -0.72, -0.1], lowerR: [-0.05, -0.45, 0.88],
  },
  hurt: { chest: [-18, -12, 4], head: [-14, -10, -6], upperR: [-0.8, -0.1, 0.35], lowerR: [-0.4, 0.3, 0.8], upperL: [0.75, -0.4, 0.3], thighL: [0.1, -0.9, -0.25] },
  call: { head: [-6, 0, 0], upperL: [0.6, 0.3, 0.6], lowerL: [0.1, 0.9, 0.3], weapon: [-0.1, 0.95, 0.2] },
};
