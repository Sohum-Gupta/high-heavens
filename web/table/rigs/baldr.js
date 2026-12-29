import { bone } from "../bone.js";

export default {
  bones: [
    bone("root", null, [0, 1.5, 0]),
    bone("chest", "root", [0, 1.72, 0]),
    bone("head", "chest", [0.02, 2.45, 0]),
    bone("upperL", "chest", [0.32, 2.24, -0.05], [0.11, -0.42, -0.19]),
    bone("lowerL", "upperL", [0.43, 1.82, -0.23], [-0.03, 0.17, 0.41]),
    bone("weapon", "lowerL", [0.4, 1.99, 0.17], [0.1, 1, 0]),
    bone("upperR", "chest", [-0.29, 2.24, 0], [-0.03, -0.44, 0]),
    bone("lowerR", "upperR", [-0.32, 1.8, 0], [0.07, -0.55, 0.14]),
    bone("shield", "lowerR", [-0.25, 1.24, 0.14], [-0.95, 0.15, 0.26]),
    bone("thighR", "root", [-0.1, 1.42, 0], [0.04, -0.67, 0]),
    bone("shinR", "thighR", [-0.06, 0.75, 0], [-0.03, -0.65, -0.02]),
    bone("thighL", "root", [0.17, 1.42, 0.05], [0.24, -0.6, 0.14]),
    bone("shinL", "thighL", [0.41, 0.82, 0.19], [0.02, -0.7, -0.13]),
    bone("cape1", "chest", [0, 2.35, -0.2]),
    bone("cape2", "cape1", [0, 1.2, -0.36]),
  ],
  tip: [0.5, 3, 0.165],
  middle: [0.34, 1.5, 0.17],
  throws: true,
  wide: 0.05,
  // The spear goes up over his shoulder, the shield comes up before him.
  wind: {
    chest: [-8, 34, 0], head: [4, -30, 0], upperL: [0.8, 0.25, -0.45], lowerL: [-0.05, 0.98, 0.1], weapon: [-0.5, -0.1, 0.86],
    upperR: [-0.4, -0.75, 0.5], lowerR: [0.2, 0.35, 0.9], shield: [-0.45, 0.1, 0.88], thighL: [0.35, -0.85, -0.05], shinL: [0, -0.95, -0.3],
  },
  strike: {
    chest: [16, -32, 0], head: [-10, 28, 0], upperL: [0.5, 0.42, 0.76], lowerL: [0.25, 0.4, 0.88], weapon: [0.5, -0.3, 0.8],
    upperR: [-0.6, -0.75, 0.1], lowerR: [-0.3, -0.5, 0.75], shield: [-0.9, 0.1, 0.4], thighL: [0.25, -0.75, 0.6], shinL: [0, -0.97, -0.2], thighR: [0, -0.92, -0.35], shinR: [0, -0.92, -0.38],
  },
  follow: { chest: [24, -38, 0], upperL: [0.45, 0.3, 0.84], lowerL: [0.25, 0.2, 0.95], weapon: [0.55, -0.36, 0.75] },
  draw: {
    chest: [-12, 40, 0], head: [6, -36, 0], upperL: [0.78, 0.35, -0.5], lowerL: [0, 0.97, -0.1], weapon: [-0.58, 0.14, 0.8],
    upperR: [-0.35, -0.5, 0.75], lowerR: [0.1, 0.1, 0.95], shield: [-0.6, 0.2, 0.75],
  },
  loose: {
    chest: [16, -34, 0], head: [-6, 28, 0], upperL: [0.4, 0.5, 0.78], lowerL: [0.2, 0.35, 0.92], weapon: [0.52, -0.05, 0.84],
    upperR: [-0.6, -0.78, 0], lowerR: [-0.3, -0.7, 0.6],
  },
  hurt: { chest: [-16, -14, 4], head: [-14, -10, -6], upperL: [0.55, -0.7, 0.1], upperR: [-0.7, -0.6, 0.3], lowerR: [-0.4, -0.3, 0.8], thighL: [0.45, -0.8, 0.3] },
  call: { head: [-8, 0, 0], upperL: [0.5, -0.1, 0.8], lowerL: [0.1, 0.8, 0.55], weapon: [0.02, 0.99, 0.1] },
};
