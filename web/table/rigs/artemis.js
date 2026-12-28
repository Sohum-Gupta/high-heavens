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
  // Her arrow points to her left, so the chest lifts and lowers it around this line.
  raise: [0.287, 0, -0.958],
  feet: [[[-0.1, 0, -0.45], "shinR"], [[0.18, 0, 0.42], "shinL"]],
  /** Her arms stay as they aim. The whole of her turns, leans back, and lunges to her left. */
  wind: {
    chest: [2, -6, 7], head: [0, 4, -4], thighL: [0.2, -0.88, 0.3], shinL: [0.1, -0.98, 0.05], thighR: [-0.12, -0.9, -0.25], shinR: [0.02, -0.97, -0.15],
  },
  strike: {
    chest: [2, 4, -9], head: [0, -2, 6], thighL: [0.55, -0.8, 0.28], shinL: [0.08, -0.99, 0.06], thighR: [-0.2, -0.88, -0.28], shinR: [-0.22, -0.95, -0.16],
  },
  follow: { chest: [2, 6, -14], head: [0, -2, 9] },
  draw: { chest: [-3, -5, 0], upperR: [-0.2, -0.04, -0.13], upperL: [0.16, 0.03, 0.08] },
  /** The string is free: the hand flies back a little, the bow kicks. */
  loose: { chest: [2, -8, 2], head: [0, 5, 0], upperR: [-0.2, -0.05, -0.15], lowerR: [0.06, 0.17, 0.2], upperL: [0.16, 0.01, 0.09], lowerL: [0.27, 0.07, 0.15] },
  hurt: { chest: [-12, 10, 4], head: [-10, 8, 4], upperL: [0.16, -0.02, 0.1], lowerL: [0.25, 0, 0.17], thighL: [0.12, -0.85, 0.4] },
};
