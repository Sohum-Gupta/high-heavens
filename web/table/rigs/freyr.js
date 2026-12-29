import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0, 1.4, 0]),
    bone("chest", "root", [0, 1.6, 0]),
    bone("head", "chest", [0, 2.36, 0.1]),
    bone("upperR", "chest", [-0.34, 2.26, 0.08], [0.28, -0.4, 0.38]),
    bone("lowerR", "upperR", [-0.06, 1.87, 0.46], [0.42, 0.38, 0.04]),
    bone("upperL", "chest", [0.33, 2.26, -0.06], [0.1, -0.44, -0.27]),
    bone("lowerL", "upperL", [0.42, 1.82, -0.32], [-0.12, -0.11, 0.57]),
    // The sword that fights by itself: it floats beside him, in no hand.
    bone("weapon", "root", [-0.6, 2, 0.21], [0.29, 1.55, -0.01]),
    bone("thighR", "root", [-0.13, 1.25, 0], [0, -0.68, -0.02]),
    bone("shinR", "thighR", [-0.14, 0.56, -0.02], [-0.12, -0.45, -0.3]),
    bone("thighL", "root", [0.2, 1.25, 0.08], [0.16, -0.58, 0.22]),
    bone("shinL", "thighL", [0.36, 0.66, 0.24], [0.02, -0.5, -0.18]),
  ],
  tip: [-0.41, 3, 0.21],
  middle: [-0.6, 2, 0.21],
  throws: true,
  both: true, // the sword goes on to a second enemy
  wide: 0.05,
  // He calls the sword with a raised hand, and sends it.
  wind: {
    chest: [-8, 24, 0], head: [-4, -18, 0], upperL: [0.72, -0.1, 0.35], lowerL: [0.05, 0.95, 0.25],
    upperR: [0.05, -0.7, 0.7], lowerR: [0.6, 0.72, 0.3], weapon: [0.1, 1, 0.1],
  },
  strike: {
    chest: [12, -30, 0], head: [-4, 26, 0], upperL: [0.42, 0.02, 0.9], lowerL: [0.42, 0.12, 0.9],
    upperR: [0.05, -0.85, 0.5], lowerR: [0.5, 0.75, 0.4],
  },
  draw: {
    chest: [-10, 26, 0], head: [2, -20, 0], upperL: [0.72, -0.05, 0.35], lowerL: [0.05, 0.95, 0.2],
    upperR: [0.05, -0.7, 0.7], lowerR: [0.6, 0.72, 0.3], weapon: [0.1, 0.85, -0.5],
  },
  loose: {
    chest: [14, -32, 0], head: [-4, 26, 0], upperL: [0.42, 0.1, 0.9], lowerL: [0.42, 0.15, 0.9], upperR: [0.05, -0.85, 0.5], lowerR: [0.5, 0.75, 0.4], weapon: [0.05, 0.6, 0.8],
  },
  hurt: { chest: [-18, -14, 4], head: [-14, -10, -6], upperL: [0.6, -0.6, 0.2], lowerL: [0.1, -0.1, 0.98], upperR: [-0.1, -0.6, 0.75] },
  call: { head: [-8, -10, 0], upperL: [0.6, -0.2, 0.6], lowerL: [-0.1, 0.85, 0.45] },
};
