import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0.2, 1.42, 0.05]),
    bone("chest", "root", [0.21, 1.55, 0.04]),
    bone("head", "chest", [0.23, 1.88, 0.12]),
    bone("upperR", "chest", [0.09, 1.95, 0], [-0.11, 0.47, 0]),
    bone("lowerR", "upperR", [-0.02, 2.42, 0], [-0.24, 0.33, 0.04]),
    bone("weapon", "lowerR", [-0.26, 2.76, 0.04], [-0.42, -0.34, 0.09]),
    bone("upperL", "chest", [0.42, 1.95, 0], [0.2, 0.43, 0]),
    bone("lowerL", "upperL", [0.62, 2.38, 0], [0.36, 0.27, 0.04]),
    bone("thighR", "root", [0.08, 1.38, 0.04], [-0.04, -0.58, 0]),
    bone("shinR", "thighR", [0.04, 0.8, 0.04], [-0.12, -0.52, -0.19]),
    bone("thighL", "root", [0.22, 1.38, 0.15], [0, 0.04, 0.45]),
    bone("shinL", "thighL", [0.22, 1.42, 0.6], [-0.07, -0.6, 0.28]),
    bone("cape1", "chest", [0.28, 1.95, -0.13]),
    bone("cape2", "cape1", [0.35, 2.35, -0.2]),
  ],
  swing: { cape1: -0.12, cape2: -0.2 },
  /** The knob of his staff, between the wings. */
  tip: [-0.7, 2.41, 0.14],
  wide: 0.12,
  wind: {
    cape1: [-6, 0, 0], cape2: [-8, 0, 0],
    chest: [-10, -30, 0], head: [6, 26, 0], upperR: [-0.7, 0.65, -0.35], lowerR: [-0.1, 0.8, -0.55], weapon: [-0.1, 0.35, -0.93],
    upperL: [0.3, 0.36, 0.06], lowerL: [0.4, 0.2, 0.05], thighR: [-0.05, -0.95, -0.3], shinR: [-0.05, -0.75, -0.65], thighL: [0.1, -0.35, 0.9], shinL: [0, -0.95, -0.2],
  },
  strike: {
    cape1: [-6, 0, 0], cape2: [-8, 0, 0],
    chest: [18, 32, 0], head: [-10, -24, 0], upperR: [-0.45, 0.1, 0.88], lowerR: [-0.35, 0.05, 0.93], weapon: [-0.4, 0.1, 0.9],
    upperL: [0.3, 0.36, 0.06], lowerL: [0.4, 0.2, 0.05], thighR: [-0.05, -0.8, -0.6], shinR: [-0.05, -0.55, -0.83], thighL: [0.05, -0.65, 0.75], shinL: [0, -0.98, -0.15],
  },
  more: {
    /** The same from the other side, with the back of the hand. */
    back: {
      cape1: [-6, 0, 0], cape2: [-8, 0, 0],
      chest: [12, 50, 0], head: [-6, -40, 0], upperR: [0.2, 0.05, 0.95], lowerR: [0.65, 0.2, 0.7], weapon: [0.9, 0.35, 0.2],
      upperL: [0.3, 0.36, 0.06], lowerL: [0.4, 0.2, 0.05], thighR: [-0.05, -0.85, -0.5], shinR: [-0.05, -0.65, -0.75], thighL: [0.05, -0.55, 0.82], shinL: [0, -0.95, -0.3],
    },
  },
  follow: { cape1: [-6, 0, 0], cape2: [-8, 0, 0], chest: [22, 44, 0], upperR: [-0.3, -0.1, 0.93], lowerR: [-0.05, -0.2, 0.96], weapon: [0.1, -0.2, 0.95] },
  draw: {
    cape1: [-6, 0, 0], cape2: [-8, 0, 0],
    chest: [-12, -34, 0], head: [6, 28, 0], upperR: [-0.7, 0.65, -0.35], lowerR: [-0.1, 0.85, -0.45], weapon: [-0.1, 0.5, -0.85],
    upperL: [0.3, 0.36, 0.06], lowerL: [0.4, 0.2, 0.05],
  },
  loose: { cape1: [-6, 0, 0], cape2: [-8, 0, 0], chest: [16, 34, 0], head: [-8, -26, 0], upperR: [-0.45, 0.2, 0.86], lowerR: [-0.4, 0.15, 0.9], weapon: [-0.45, 0.15, 0.88], upperL: [0.3, 0.36, 0.06] },
  hurt: { chest: [-18, 10, 5], head: [-12, 8, 6], upperR: [-0.5, 0.75, -0.1], upperL: [0.3, 0.36, 0.06], thighL: [0.1, -0.4, 0.9], shinL: [0, -0.9, 0.3] },
};
