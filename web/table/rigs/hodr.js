import { bone } from "../bone.js";

// The string hangs between the ends of the bow and "nock", which carries its middle
// from where he holds it to where it comes to rest.
const LOOSE = [48.4, -6.55, -14.52];

export default {
  bones: [
    bone("root", null, [0, 1.45, 0]),
    bone("chest", "root", [0.05, 1.62, 0]),
    bone("head", "chest", [0.13, 2.14, -0.02]),
    bone("upperR", "chest", [0.03, 2.08, 0.12], [-0.16, 0.14, 0.21]),
    bone("lowerR", "upperR", [-0.13, 2.22, 0.33], [-0.16, 0.19, 0.21]),
    bone("bow", "lowerR", [-0.28, 2.38, 0.54], [0.1, 0.99, 0]),
    bone("nock", "bow", [-0.1461, 1.7536, 0.0596]),
    bone("upperL", "chest", [0.3, 2.06, -0.1], [0.29, -0.16, -0.28]),
    bone("lowerL", "upperL", [0.59, 1.9, -0.38], [-0.795, 0.435, 0.175]),
    bone("weapon", "lowerL", [-0.205, 2.335, -0.205], [-0.2, 0.18, 0.945]),
    bone("shinR", "root", [0.05, 1.05, 0.1], [-0.05, -0.9, 0.2]),
    bone("shinL", "root", [0.15, 1.05, -0.15], [0.1, -0.85, -0.3]),
    bone("cloth1", "root", [0.02, 1.35, 0]),
    bone("cloth2", "cloth1", [0, 0.85, 0]),
  ],
  tip: [-0.47, 2.58, 1.14],
  middle: [-0.34, 2.46, 0.45],
  wide: 0.08,
  // The arrow leaves the string and becomes a dagger: back over the ear, then in.
  wind: {
    chest: [-6, 30, 0], head: [2, -26, 0], nock: LOOSE, upperR: [-0.62, -0.25, 0.6], lowerR: [-0.4, 0.3, 0.85],
    upperL: [0.8, 0.2, -0.45], lowerL: [-0.62, 0.72, 0.3], weapon: [-0.15, 0.0, 1],
  },
  strike: {
    chest: [14, -34, 0], head: [-8, 28, 0], nock: LOOSE, upperR: [-0.9, -0.35, 0.05], lowerR: [-0.75, 0.2, 0.6],
    upperL: [0.85, -0.2, 0.5], lowerL: [-0.35, 0.2, 0.92], weapon: [0.42, -0.12, 0.9], shinR: [-0.05, -0.9, 0.42], shinL: [0.1, -0.8, -0.5],
  },
  draw: { chest: [-7, 8, 0], head: [5, -6, 0] },
  loose: { chest: [3, -5, 0], nock: LOOSE, upperL: [0.66, -0.25, -0.7], lowerL: [-0.78, 0.52, 0.1] },
  call: { chest: [4, -4, 0], nock: LOOSE, upperL: [0.46, -0.847, 0.267], lowerL: [-0.636, 0.696, 0.334], weapon: [-0.2, 0.18, 0.945] },
  hurt: { chest: [-16, 12, 4], head: [-14, -10, 6], nock: LOOSE, upperR: [-0.7, -0.1, 0.5], lowerR: [-0.4, 0.5, 0.7], upperL: [0.75, -0.6, -0.2], lowerL: [-0.2, 0.5, 0.85], shinL: [0.1, -0.8, -0.45] },
};
