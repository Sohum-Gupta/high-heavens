import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [-0.03, 1.6, 0.03]),
    bone("chest", "root", [-0.03, 1.74, 0.03]),
    bone("head", "chest", [-0.05, 2.5, 0.02]),
    bone("upperR", "chest", [-0.3, 2.36, 0.13], [0.27, -0.14, 0.34]),
    bone("lowerR", "upperR", [-0.03, 2.22, 0.47], [0.17, 0.4, -0.13]),
    bone("weapon", "lowerR", [0.14, 2.62, 0.34], [0.86, 0.12, -0.5]),
    bone("upperL", "chest", [0.27, 2.38, -0.08], [0.23, -0.12, 0.09]),
    bone("lowerL", "upperL", [0.5, 2.26, 0.01], [-0.06, 0.44, 0.14]),
    bone("thighR", "root", [-0.24, 1.35, 0.1], [-0.03, -0.72, 0.06]),
    bone("shinR", "thighR", [-0.27, 0.63, 0.16], [-0.03, -0.6, 0]),
    bone("thighL", "root", [0.16, 1.35, -0.08], [0.08, -0.72, -0.07]),
    bone("shinL", "thighL", [0.24, 0.63, -0.15], [0.04, -0.6, -0.03]),
    bone("cape1", "chest", [0, 2.3, -0.25]),
    bone("cape2", "cape1", [0.05, 1.45, -0.3]),
    bone("hilt", "root", [-0.155, 1.43, 0.41]),
  ],
  // The sword sleeps at his belt while he blows the horn.
  sheathed: "hilt",
  tip: [1.1, 2.755, -0.22],
  middle: [0.7, 2.7, 0.02],
  muzzle: [[0.42, 2.9, 0.22], "lowerL"],
  wide: 0.05,
  more: {
    // His hand goes to the belt.
    grasp: {
      chest: [6, 8, 0], head: [10, 0, 0], upperR: [-0.45, -0.6, 0.55], lowerR: [0.55, -0.35, 0.6], weapon: [-0.5, -0.8, 0.1],
      upperL: [0.55, -0.55, 0.45], lowerL: [0.1, 0.55, 0.8],
    },
  },
  wind: {
    chest: [-10, -34, 0], head: [4, 26, 0], upperR: [-0.72, 0.4, -0.25], lowerR: [0.05, 0.9, -0.2], weapon: [-0.3, 0.6, -0.75],
    upperL: [0.55, -0.6, 0.5], lowerL: [0.1, 0.4, 0.9], thighL: [0.12, -0.78, 0.55], shinL: [0.04, -0.98, -0.12],
  },
  strike: {
    chest: [16, 24, 0], head: [-8, -18, 0], upperR: [-0.3, 0, 0.95], lowerR: [0.1, 0.08, 0.98], weapon: [0.3, 0.32, 0.9],
    upperL: [0.6, -0.75, 0.1], lowerL: [0.2, 0.1, 0.95],
    thighL: [0.12, -0.78, 0.6], shinL: [0, -0.98, -0.15], thighR: [-0.12, -0.9, -0.4], shinR: [0, -0.9, -0.42],
  },
  follow: { chest: [20, 44, 0], upperR: [0.1, -0.3, 0.92], lowerR: [0.45, -0.25, 0.85], weapon: [0.85, -0.15, 0.5] },
  // He takes a deep breath, and blows.
  draw: { chest: [-10, -8, 0], head: [-8, 0, 0] },
  loose: { chest: [10, 6, 0], head: [2, 0, 0] },
  hurt: { chest: [-16, -10, 4], head: [-10, -8, -6], thighL: [0.1, -0.9, 0.2] },
  call: { chest: [-8, 0, 0], head: [-6, 0, 0] },
};
