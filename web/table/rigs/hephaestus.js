import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [-0.35, 1.62, 0.08]),
    bone("chest", "root", [-0.38, 1.76, 0.06]),
    bone("head", "chest", [-0.36, 2.5, 0.08]),
    bone("upperL", "chest", [-0.24, 2.33, -0.27], [0.2, -0.25, -0.35]),
    bone("lowerL", "upperL", [-0.04, 2.08, -0.62], [0.12, -0.23, -0.24]),
    // Its face is the broad end of the hammer's head.
    bone("weapon", "lowerL", [0.08, 1.85, -0.82], [0.34, 0.54, -0.11], [0.86, -0.5, 0]),
    bone("upperR", "chest", [-0.88, 2.38, 0.15], [-0.22, -0.26, 0.11]),
    bone("lowerR", "upperR", [-1.1, 2.12, 0.27], [0.35, -0.25, 0.38]),
    bone("tongs", "lowerR", [-0.75, 1.9, 0.67]),
    bone("thighR", "root", [-0.45, 1.48, 0.15], [0.2, -0.5, 0.36]),
    bone("shinR", "thighR", [-0.25, 0.97, 0.5], [0, -0.78, -0.4]),
    bone("thighL", "root", [-0.03, 1.5, -0.05], [0.31, -0.65, -0.1]),
    bone("shinL", "thighL", [0.28, 0.85, -0.15], [0.24, -0.65, -0.17]),
    bone("cloth1", "root", [-0.2, 1.45, -0.3]),
  ],
  feet: [[[-0.2, 0, 0.2], "shinR"], [[0.65, 0, -0.2], "shinL"]],
  slip: 0.2,
  tip: [0.262, 1.99, -0.86],
  middle: [0.12, 1.92, -0.835],
  throws: true,
  wide: 0.08,
  wind: {
    chest: [-10, 26, 0], head: [4, -20, 0], upperL: [0.75, 0.62, -0.25], lowerL: [0.05, 0.92, -0.4], weapon: [0, 0.45, -0.9, 0, 0.9, 0.45],
  },
  strike: {
    chest: [22, -34, 0], head: [-10, 26, 0], upperL: [0.5, 0.2, 0.85], lowerL: [0.45, 0.0, 0.9], weapon: [0.35, 0.6, 0.7, 0.45, -0.7, 0.55],
  },
  follow: { chest: [30, -42, 0], upperL: [0.45, -0.15, 0.9], lowerL: [0.4, -0.3, 0.85], weapon: [0.4, 0.3, 0.85, 0.3, -0.9, 0.2] },
  draw: { chest: [-12, 34, 0], head: [6, -28, 0], upperL: [0.8, 0.45, -0.4], lowerL: [0.1, 0.85, -0.5], weapon: [0, 0.3, -0.95, 0, 0.95, 0.3] },
  loose: { chest: [18, -34, 0], head: [-6, 26, 0], upperL: [0.45, 0.25, 0.86], lowerL: [0.45, 0.15, 0.88], weapon: [0.4, 0.45, 0.8, 0.4, -0.8, 0.4] },
  hurt: { chest: [-14, -10, 4], head: [-14, -8, -4], upperL: [0.6, -0.3, -0.5] },
  call: { head: [-4, 0, 0], upperL: [0.8, 0.1, 0.5], lowerL: [0.1, 0.7, 0.7] },
};
