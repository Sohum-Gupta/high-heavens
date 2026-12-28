import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [-0.17, 1.6, -0.1]),
    bone("chest", "root", [-0.17, 1.72, -0.1]),
    bone("head", "chest", [-0.17, 2.15, -0.13]),
    bone("upperL", "chest", [-0.1, 2.08, -0.05], [0.16, 0.02, 0.08]),
    bone("lowerL", "upperL", [0.06, 2.1, 0.03], [0.27, 0.1, 0.14]),
    // It points up; its face is where the arrow goes.
    bone("bow", "lowerL", [0.31, 2.2, 0.165], [0, 1, 0], [1.1, 0.115, 0.33]),
    bone("bowU", "bow", [0.22, 2.6, 0.13]),
    bone("bowD", "bow", [0.22, 1.75, 0.13]),
    bone("string1", "bowU", [-0.205, 3.15, -0.03]),
    bone("string", "bow", [-0.315, 2.15, -0.06]),
    bone("string2", "bowD", [-0.195, 1.24, -0.03]),
    bone("upperR", "chest", [-0.25, 2.05, -0.2], [-0.2, -0.05, -0.1]),
    bone("lowerR", "upperR", [-0.45, 2, -0.3], [0.13, 0.15, 0.23]),
    bone("weapon", "lowerR", [-0.31, 2.15, -0.055], [1.1, 0.115, 0.33]),
    bone("thighR", "root", [-0.2, 1.35, -0.2], [0.08, -0.7, -0.22]),
    bone("shinR", "thighR", [-0.12, 0.65, -0.42], [0.05, -0.55, -0.07]),
    bone("thighL", "root", [0, 1.35, 0.03], [0.08, -0.65, 0.23]),
    bone("shinL", "thighL", [0.08, 0.7, 0.26], [0.1, -0.6, 0.07]),
    bone("cloth1", "root", [-0.15, 1.5, -0.1]),
    bone("quiver", "root", [-0.3, 1.45, -0.35]),
    bone("hair1", "head", [-0.17, 2.35, -0.2]),
    bone("hair2", "hair1", [0.05, 2.25, -0.5]),
  ],
  string: { ends: [[[-0.205, 3.15, -0.03], "bowU"], [[-0.195, 1.24, -0.03], "bowD"]], nock: [[-0.315, 2.15, -0.06], "lowerR"], flex: 0.2 },
  /** The point of her arrow. */
  tip: [0.82, 2.265, 0.28],
  middle: [0.25, 2.207, 0.11],
  muzzle: [[0.82, 2.265, 0.28], "weapon"],
  wide: 0.04,
  slip: -0.5,
  feet: [[[-0.1, 0, -0.45], "shinR"], [[0.18, 0, 0.42], "shinL"]],
  /** The arrow comes off the string, and becomes a lance. */
  wind: {
    chest: [-4, -30, 0], head: [2, 24, 0], upperR: [-0.8, 0.1, -0.6], lowerR: [-0.25, 0.75, 0.55], weapon: [0.35, -0.1, 0.93],
    upperL: [0.75, -0.3, 0.6], lowerL: [0.75, -0.1, 0.65], bow: [-0.2, 0.95, -0.25, 0.7, 0.2, 0.7], thighR: [-0.05, -0.93, -0.36], shinR: [0, -0.85, -0.5], thighL: [0.1, -0.85, 0.5], shinL: [0.05, -0.98, -0.1],
  },
  strike: {
    chest: [14, 42, 0], head: [-8, -34, 0], upperR: [-0.5, -0.02, 0.86], lowerR: [-0.6, 0.1, 0.8], weapon: [-0.67, -0.03, 0.74],
    upperL: [0.95, -0.3, 0], lowerL: [0.9, -0.35, 0.2], bow: [-0.25, 0.9, 0.35, 0.9, 0.3, 0], thighR: [0, -0.82, -0.57], shinR: [0, -0.7, -0.72], thighL: [0.1, -0.75, 0.65], shinL: [0.05, -0.99, -0.05],
  },
  draw: { chest: [-3, -5, 0], upperR: [-0.2, -0.04, -0.13], upperL: [0.16, 0.03, 0.08] },
  loose: { chest: [2, -7, 0], head: [0, 4, 0], upperR: [-0.2, -0.06, -0.16], lowerR: [-0.12, 0.25, 0.1], upperL: [0.16, 0.01, 0.09], lowerL: [0.27, 0.07, 0.15] },
  /** Another arrow out of the quiver. */
  call: {
    chest: [2, -8, -4], head: [6, -14, 0], upperR: [-0.2, -0.2, -0.16], lowerR: [-0.06, -0.3, -0.05], weapon: [0.6, -0.78, -0.02],
    upperL: [0.16, -0.08, 0.1], lowerL: [0.25, -0.1, 0.18], bow: [-0.25, 0.95, -0.1, 1, 0.25, 0.4],
  },
  hurt: { chest: [-12, 10, 4], head: [-10, 8, 4], upperL: [0.16, -0.06, 0.1], lowerL: [0.25, -0.08, 0.17], thighL: [0.1, -0.85, 0.4] },
};
