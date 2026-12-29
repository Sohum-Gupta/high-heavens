import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0.03, 1.6, 0.15]),
    bone("chest", "root", [0.02, 1.9, 0.15]),
    bone("head", "chest", [0.03, 2.48, 0.22]),
    bone("upperR", "chest", [-0.21, 2.44, 0.2], [0.05, -0.49, 0.1]),
    bone("lowerR", "upperR", [-0.16, 1.95, 0.3], [0.3, -0.1, 0.2]),
    bone("upperL", "chest", [0.29, 2.44, 0.1], [0.41, -0.33, 0.01]),
    bone("lowerL", "upperL", [0.7, 2.11, 0.11], [-0.28, 0.33, 0.43]),
    bone("cloth1", "lowerL", [0.42, 2.42, 0.5]),
    bone("cape1", "chest", [0.02, 2.4, -0.02]),
    bone("cape2", "cape1", [0, 1.15, -0.1]),
  ],
  // The hand that holds the shroud.
  hits: "lowerL",
  tip: [0.42, 2.42, 0.62],
  middle: [0.42, 2.2, 0.5],
  wide: 0.12,
  wind: {
    chest: [-10, 22, 0], head: [4, -18, 0], upperL: [0.8, 0.1, -0.1], lowerL: [-0.4, 0.8, 0.3], upperR: [0.05, -0.6, 0.75], lowerR: [0.5, 0.7, 0.1],
  },
  strike: {
    chest: [16, -14, 0], head: [-10, 12, 0], upperL: [0.25, 0, 0.95], lowerL: [-0.1, 0.1, 0.98], upperR: [0.1, -0.45, 0.85], lowerR: [0.3, -0.3, 0.9],
  },
  draw: { chest: [-8, 14, 0], head: [4, -12, 0], upperL: [0.85, 0, 0.1], lowerL: [-0.45, 0.7, 0.4], upperR: [0.05, -0.7, 0.6], lowerR: [0.55, 0.5, 0.3] },
  loose: { chest: [10, -10, 0], head: [-6, 8, 0], upperL: [0.4, 0, 0.85], lowerL: [-0.2, 0.1, 0.95], upperR: [0.1, -0.5, 0.8], lowerR: [0.35, -0.2, 0.85] },
  hurt: { chest: [-16, -10, 4], head: [-14, 10, 5], upperL: [0.8, -0.2, 0.2], lowerL: [-0.2, 0.8, 0.45], upperR: [-0.1, -0.75, 0.45], lowerR: [0.5, 0.3, 0.6] },
};
