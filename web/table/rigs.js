// The gods whose bodies can move. Their models know which bone holds every
// corner (tools/figures/rig.py); here are the joints and the stances. A god
// that is not here is one solid piece, and moves as before.
//
// Everything is in the model's own measure: 3 high, the feet at 0, x to the
// god's left, y up, z to the front. The order of the bones is that of the model.
//
//   joint   what the bone turns around
//   way     which way an arm, a leg or a weapon points when it is at rest
//
// A stance names bones. An arm, a leg or a weapon gets the direction it points
// in, as the chest (or the hips) sees it; the others get angles in degrees:
// around x (positive nods forward), y (positive turns to the god's left), z.
const bone = (name, on, joint, way) => ({ name, on, joint, way });

export const RIGS = {
  thor: {
    bones: [
      bone("root", null, [0, 1.65, 0]),
      bone("chest", "root", [0, 1.85, -0.05]),
      bone("head", "chest", [0.02, 2.42, -0.05]),
      bone("upperR", "chest", [-0.32, 2.24, -0.22], [-0.24, -0.08, 0.17]),
      bone("lowerR", "upperR", [-0.56, 2.16, -0.05], [-0.05, 0.31, 0.29]),
      bone("weapon", "lowerR", [-0.6, 2.47, 0.24], [0.14, 0.3, -0.47]),
      bone("upperL", "chest", [0.27, 2.25, -0.08], [0.17, -0.26, 0]),
      bone("lowerL", "upperL", [0.44, 1.99, -0.08], [-0.1, -0.46, 0.27]),
      bone("thighR", "root", [-0.16, 1.62, -0.02], [-0.38, -0.26, 0.12]),
      bone("shinR", "thighR", [-0.54, 1.36, 0.1], [0.12, -0.5, -0.45]),
      bone("thighL", "root", [0.06, 1.55, 0.02], [-0.05, -0.6, 0.08]),
      bone("shinL", "thighL", [0.01, 0.95, 0.1], [0, -0.7, -0.05]),
      bone("cape1", "chest", [0, 2.12, -0.38]),
      bone("cape2", "cape1", [0, 1.4, -0.42]),
      bone("collar", "chest", [0, 2.2, -0.3]),
    ],
    /** The middle of the hammer's face that strikes, and how wide the face is. */
    tip: [-0.455, 2.895, -0.1],
    /** What the weapon turns around in the air. */
    middle: [-0.5, 2.68, -0.08],
    wide: 0.1,
    wind: {
      chest: [-14, -38, 0], head: [6, 30, 0], upperR: [-0.62, 0.66, -0.42], lowerR: [0.15, 0.85, -0.5], weapon: [0.35, -0.1, -0.93],
      upperL: [0.5, -0.5, 0.7], lowerL: [-0.15, 0.05, 0.98], thighR: [-0.5, -0.6, 0.45], shinR: [0.05, -0.75, -0.65], thighL: [0, -0.95, -0.25], shinL: [0, -0.9, -0.42],
    },
    strike: {
      chest: [24, 34, 0], head: [-10, -22, 0], upperR: [-0.3, 0.12, 0.95], lowerR: [0.12, 0.05, 0.99], weapon: [0.05, 0.62, 0.78],
      upperL: [0.62, -0.5, -0.6], lowerL: [0.25, -0.75, -0.3], thighR: [-0.3, -0.72, 0.62], shinR: [0, -0.98, -0.15], thighL: [0.1, -0.88, -0.45], shinL: [0, -0.8, -0.6],
    },
    follow: { chest: [34, 46, 0], upperR: [-0.12, -0.35, 0.93], lowerR: [0.3, -0.4, 0.86], weapon: [0.2, 0.15, 0.97] },
    /** The hammer leaves the hand between these two. */
    draw: {
      chest: [-16, -46, 0], head: [8, 40, 0], upperR: [-0.7, 0.4, -0.6], lowerR: [-0.1, 0.8, -0.6], weapon: [0.2, 0.1, -0.97],
      upperL: [0.35, -0.3, 0.88], lowerL: [0, 0, 1],
    },
    loose: {
      chest: [22, 40, 0], head: [-8, -26, 0], upperR: [-0.25, 0.2, 0.95], lowerR: [0.05, 0.1, 0.99], weapon: [0, 0.5, 0.86],
      upperL: [0.6, -0.55, -0.55], lowerL: [0.3, -0.75, -0.2],
    },
    /** Struck. */
    hurt: { chest: [-20, 14, -4], head: [-18, 8, 6], upperR: [-0.85, 0.1, 0.3], upperL: [0.8, -0.35, 0.4], lowerL: [0.35, -0.1, 0.9], thighR: [-0.5, -0.45, 0.6] },
    call: { head: [-6, 0, 0], upperR: [-0.6, 0.55, 0.55], lowerR: [-0.15, 0.95, 0.25] },
  },

  odin: {
    bones: [
      bone("root", null, [0, 1.5, 0]),
      bone("chest", "root", [0, 1.72, -0.03]),
      bone("head", "chest", [0, 2.48, 0.08]),
      bone("upperR", "chest", [-0.22, 2.24, -0.3], [-0.18, -0.33, -0.24]),
      bone("lowerR", "upperR", [-0.4, 1.91, -0.54], [-0.27, -0.26, -0.24]),
      bone("upperL", "chest", [0.27, 2.17, 0.12], [0.19, -0.29, 0.15]),
      bone("lowerL", "upperL", [0.46, 1.88, 0.27], [0.04, -0.58, 0.03]),
      bone("weapon", "lowerL", [0.5, 1.3, 0.27], [-1.17, -1.02, 1.13]),
      bone("thighR", "root", [-0.14, 1.4, -0.12], [-0.04, -0.68, -0.13]),
      bone("shinR", "thighR", [-0.18, 0.72, -0.25], [0, -0.7, -0.05]),
      bone("thighL", "root", [0.14, 1.4, 0.05], [0.05, -0.68, 0.06]),
      bone("shinL", "thighL", [0.19, 0.72, 0.11], [0, -0.7, 0]),
      bone("cape1", "root", [0, 1.35, -0.2]),
      bone("cape2", "cape1", [0, 0.75, -0.32]),
    ],
    tip: [-0.665, 0.28, 1.4],
    middle: [0.25, 1.1, 0.53],
    wide: 0.05,
    wind: {
      chest: [-6, 40, 0], head: [2, -34, 0], upperL: [0.5, -0.1, -0.86], lowerL: [0.1, -0.35, 0.93], weapon: [-0.55, 0.02, 0.83],
      upperR: [-0.35, -0.1, 0.93], lowerR: [0, 0.1, 0.99], thighL: [0.1, -0.9, -0.3], shinL: [0, -0.96, -0.25],
    },
    strike: {
      chest: [16, -36, 0], head: [-8, 30, 0], upperL: [0.32, 0.08, 0.94], lowerL: [0.25, 0.02, 0.97], weapon: [0.55, 0.02, 0.83],
      upperR: [-0.6, -0.5, -0.6], lowerR: [-0.4, -0.6, -0.6], thighL: [0.05, -0.8, 0.6], shinL: [0, -0.97, -0.2], thighR: [-0.08, -0.9, -0.4], shinR: [0, -0.93, -0.36],
    },
    follow: { chest: [20, -44, 0], upperL: [0.3, 0.05, 0.95], lowerL: [0.3, 0, 0.95], weapon: [0.65, 0.02, 0.76] },
    draw: {
      chest: [-12, 44, 0], head: [4, -36, 0], upperL: [0.72, 0.35, -0.6], lowerL: [0.1, 0.92, 0.1], weapon: [-0.6, 0.12, 0.79],
      upperR: [-0.3, 0.15, 0.94], lowerR: [0.05, 0.25, 0.96],
    },
    loose: {
      chest: [18, -38, 0], head: [-6, 28, 0], upperL: [0.3, 0.3, 0.9], lowerL: [0.2, 0.1, 0.97], weapon: [0.55, 0.05, 0.83],
      upperR: [-0.6, -0.5, -0.6], lowerR: [-0.4, -0.6, -0.6],
    },
    hurt: { chest: [-18, -12, 4], head: [-14, -10, -6], upperR: [-0.8, -0.1, 0.35], lowerR: [-0.4, 0.3, 0.8], upperL: [0.75, -0.4, 0.3], thighL: [0.1, -0.9, -0.25] },
    call: { head: [-6, 0, 0], upperL: [0.6, 0.3, 0.6], lowerL: [0.1, 0.9, 0.3], weapon: [-0.1, 0.95, 0.2] },
  },
};
