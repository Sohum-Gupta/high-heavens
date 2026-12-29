import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0.02, 1.55, -0.05]),
    bone("chest", "root", [0.03, 1.66, -0.1]),
    bone("head", "chest", [0.15, 2.28, -0.3]),
    bone("upperL", "chest", [0.35, 2.15, -0.02], [-0.06, 0, 0.3]),
    bone("lowerL", "upperL", [0.29, 2.15, 0.28], [-0.42, 0.27, 0.26]),
    bone("weapon", "lowerL", [-0.14, 2.42, 0.545], [0.37, 0.56, -0.25]),
    bone("upperR", "chest", [-0.2, 2.12, -0.35], [-0.2, -0.4, -0.12]),
    bone("lowerR", "upperR", [-0.4, 1.72, -0.47], [-0.1, -0.39, 0.1]),
    // It points at its end; its face is where an arrow goes.
    bone("bow", "lowerR", [-0.5, 1.33, -0.36], [-1.75, -0.705, 0.515], [-0.27, -0.2, -0.3]),
    bone("string1", "bow", [-1.1, 1.18, 0.19]),
    bone("string", "bow", [-0.225, 1.5325, -0.0675]),
    bone("string2", "bow", [0.65, 1.885, -0.325]),
    bone("thighR", "root", [-0.13, 1.3, -0.12], [-0.17, -0.6, -0.08]),
    bone("shinR", "thighR", [-0.3, 0.7, -0.2], [0, -0.6, -0.27]),
    bone("thighL", "root", [0.12, 1.3, 0.1], [0.12, -0.55, 0.3]),
    bone("shinL", "thighL", [0.24, 0.75, 0.4], [0.01, -0.65, 0.03]),
    bone("cloth1", "root", [0, 1.5, -0.1]),
  ],
  string: { ends: [[[-1.1, 1.18, 0.19], "bow"], [[0.65, 1.885, -0.325], "bow"]], nock: [[-0.225, 1.5325, -0.0675], "lowerL"], slack: true },
  tip: [0.23, 2.98, 0.29],
  middle: [-0.02, 2.6, 0.45],
  wide: 0.06,
  swing: { cloth1: 0.15 },
  feet: [[[-0.3, 0, -0.4], "shinR"], [[0.28, 0, 0.5], "shinL"]],
  /** He strikes with the burning arrow. */
  wind: {
    chest: [-10, 36, 0], head: [4, -28, 0], upperL: [0.8, 0.3, -0.5], lowerL: [0.1, 0.9, -0.35], weapon: [0.2, 0.45, -0.87],
    thighL: [0.18, -0.75, 0.64], shinL: [0.02, -0.98, -0.2], thighR: [-0.2, -0.95, -0.2],
  },
  strike: {
    chest: [16, -36, 0], head: [-8, 28, 0], upperL: [0.5, 0.05, 0.86], lowerL: [0.42, 0.05, 0.9], weapon: [0.5, 0.2, 0.84],
    thighL: [0.15, -0.68, 0.72], shinL: [0.02, -0.99, -0.1], thighR: [-0.15, -0.85, -0.5], shinR: [0, -0.72, -0.7],
  },
  follow: { chest: [22, -50, 0], head: [-8, 38, 0], upperL: [0.2, -0.25, 0.95], lowerL: [-0.2, -0.2, 0.95], weapon: [-0.6, -0.15, 0.78] },
  /** The bow comes up from his side, and the arrow is on its string. */
  draw: {
    chest: [-4, 38, 0], head: [2, -66, 0], upperR: [-1, 0.05, 0.3], lowerR: [-1, 0.05, 0.3], bow: [0.05, 1, 0.08, -1, 0.05, 0],
    upperL: [0.9, 0.05, -0.25], lowerL: [-0.95, 0.2, 0.2], weapon: [-1, -0.1, -0.12],
  },
  loose: {
    chest: [-2, 42, 0], head: [2, -68, 0], upperR: [-1, 0.03, 0.3], lowerR: [-1, 0.03, 0.3], bow: [0.05, 1, 0.08, -1, 0.05, 0],
    upperL: [0.9, 0.05, -0.4], lowerL: [0.1, 0.55, 0.6], weapon: [-0.3, 0.9, 0.2],
  },
  hurt: { chest: [-16, -10, 4], head: [-12, -8, -4], upperL: [0.3, -0.2, 0.9], lowerL: [-0.2, 0.7, 0.6], thighL: [0.18, -0.85, 0.45] },
};
