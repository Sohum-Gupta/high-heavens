// The animals of the gods, made of light or shadow: ravens, an owl, an eagle
// and a stag. Each is drawn once on a canvas. `beastOf(name)` gives a new one
// that shares its picture. Birds lie in x and z and fly along +z; `flap(n)`
// moves their wings. The stag is a flat picture that looks along +x.
import * as THREE from "three";

const sheet = (width, height, draw) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  draw(canvas.getContext("2d"));
  return Object.assign(new THREE.CanvasTexture(canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
};
const BIRDS = {
  raven: { fill: "#0b1020", vein: "#7fb4ff", rim: "#9fd0ff", slim: 0.86, wide: 0.72, light: false },
  owl: { fill: "#ffdf9a", vein: "#fff6dc", rim: "#fff1c4", slim: 1.25, wide: 0.8, light: true },
  eagle: { fill: "#ffd777", vein: "#fffbe6", rim: "#fff4cc", slim: 1, wide: 1.5, light: true },
};

/** One wing: its root at the left, the feathers fanned out backwards. */
function wing(pen, { fill, vein, rim, slim }) {
  const feather = (x, y, long, turn, wide) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.beginPath();
    pen.moveTo(0, -wide * 0.4);
    pen.quadraticCurveTo(long * 0.6, -wide, long, 0);
    pen.quadraticCurveTo(long * 0.5, wide * 0.9, 0, wide * 0.4);
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
    pen.strokeStyle = rim;
    pen.globalAlpha = 0.75;
    pen.lineWidth = 2;
    pen.stroke();
    pen.globalAlpha = 0.4;
    pen.strokeStyle = vein;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(long * 0.92, 0);
    pen.stroke();
    pen.restore();
  };
  // The arm of the wing goes out and a little forward; long feathers at its end.
  for (let i = 0; i < 11; i++) {
    const n = i / 10;
    feather(20 + n * 230, 92 - Math.sin(n * 2.2) * 44, 110 + n * 120, 1.55 - n * 1.32, 15 * slim);
  }
  for (let i = 0; i < 9; i++) {
    const n = i / 8;
    feather(14 + n * 215, 84 - Math.sin(n * 2.2) * 44, 70 + n * 40, 1.5 - n * 1.1, 13 * slim);
  }
  pen.strokeStyle = rim;
  pen.lineWidth = 7;
  pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(6, 84);
  pen.quadraticCurveTo(130, 10, 262, 62);
  pen.stroke();
}
/** Head at the top, tail below. */
function trunk(kind, pen, { fill, vein, rim }) {
  pen.fillStyle = fill;
  pen.strokeStyle = rim;
  pen.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    pen.save();
    pen.translate(64, 160);
    pen.rotate(i * -0.13);
    pen.beginPath();
    pen.ellipse(0, 52, 8, 44, 0, 0, 7);
    pen.fill();
    pen.globalAlpha = 0.5;
    pen.stroke();
    pen.restore();
  }
  pen.beginPath();
  pen.ellipse(64, 112, 27, 66, 0, 0, 7);
  pen.fill();
  pen.stroke();
  const owl = kind === "owl";
  pen.beginPath();
  pen.arc(64, 46, owl ? 30 : 19, 0, 7);
  pen.fill();
  pen.stroke();
  pen.fillStyle = owl ? "#7a4a10" : rim;
  pen.beginPath();
  pen.moveTo(54, owl ? 26 : 32);
  pen.lineTo(64, owl ? 10 : 4);
  pen.lineTo(74, owl ? 26 : 32);
  pen.fill();
  if (owl)
    for (const x of [51, 77]) {
      pen.fillStyle = "#fffbe8";
      pen.beginPath();
      pen.arc(x, 40, 10, 0, 7);
      pen.fill();
      pen.fillStyle = "#4a2a08";
      pen.beginPath();
      pen.arc(x, 39, 5, 0, 7);
      pen.fill();
    }
  pen.strokeStyle = vein;
  pen.globalAlpha = 0.35;
  for (let y = 80; y < 160; y += 14) {
    pen.beginPath();
    pen.arc(64, y, 16, 0.4, 2.7);
    pen.stroke();
  }
  pen.globalAlpha = 1;
}
/** A stag in full leap, all of light. */
function stag(pen) {
  pen.lineJoin = pen.lineCap = "round";
  pen.shadowColor = "#a9d4ff";
  pen.shadowBlur = 14;
  pen.fillStyle = "rgba(120,170,255,.4)";
  pen.strokeStyle = "#f4faff";
  pen.lineWidth = 4;
  const shape = (points) => {
    pen.beginPath();
    const [first] = points;
    pen.moveTo((first[0] + points.at(-1)[0]) / 2, (first[1] + points.at(-1)[1]) / 2);
    points.forEach(([x, y], i) => {
      const [X, Y] = points[(i + 1) % points.length];
      pen.quadraticCurveTo(x, y, (x + X) / 2, (y + Y) / 2);
    });
    pen.closePath();
    pen.fill();
    pen.stroke();
  };
  // Hind legs stretched back, fore legs drawn up.
  shape([[128, 268], [92, 318], [44, 350], [12, 398], [4, 414], [16, 418], [34, 386], [66, 362], [118, 344], [168, 300]]);
  shape([[142, 276], [122, 334], [78, 376], [54, 426], [48, 442], [62, 444], [80, 402], [112, 380], [156, 344], [188, 300]]);
  shape([[326, 262], [372, 292], [420, 286], [436, 322], [434, 342], [446, 340], [452, 318], [438, 268], [374, 262], [350, 232]]);
  shape([[310, 276], [344, 322], [392, 330], [396, 368], [390, 386], [402, 388], [412, 366], [410, 312], [366, 296], [342, 256]]);
  // Body, neck and head.
  shape([[108, 226], [94, 206], [86, 186], [102, 192], [124, 204], [190, 206], [262, 206], [314, 186], [344, 146], [364, 104], [382, 84], [404, 80], [420, 94], [448, 112], [458, 124], [450, 134], [424, 132], [402, 134], [394, 160], [380, 204], [360, 246], [324, 278], [264, 280], [204, 284], [156, 300], [122, 276]]);
  shape([[376, 90], [350, 82], [340, 90], [356, 100], [376, 102]]);
  // Antlers.
  pen.lineWidth = 7;
  for (const [x, y] of [[0, 0], [16, 4]]) {
    pen.beginPath();
    pen.moveTo(388 + x, 82 + y);
    pen.bezierCurveTo(372 + x, 50 + y, 330 + x, 52 + y, 306 + x, 14 + y);
    pen.moveTo(370 + x, 58 + y);
    pen.quadraticCurveTo(372 + x, 36 + y, 388 + x, 24 + y);
    pen.moveTo(346 + x, 46 + y);
    pen.quadraticCurveTo(344 + x, 24 + y, 356 + x, 8 + y);
    pen.moveTo(324 + x, 34 + y);
    pen.quadraticCurveTo(306 + x, 38 + y, 290 + x, 34 + y);
    pen.stroke();
  }
}

const stuff = new Map();
const flat = (map, light) =>
  new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending });
/** A plate in x and z whose top edge looks along +z. */
const lying = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).rotateY(Math.PI);

const MAKE = {
  bird(name) {
    const look = BIRDS[name];
    const side = flat(sheet(512, 320, (pen) => wing(pen, look)), look.light);
    const body = flat(sheet(128, 256, (pen) => trunk(name, pen, look)), look.light);
    return { side, body, look, wing: new THREE.PlaneGeometry(1, 0.625).translate(0.5, -0.1, 0).rotateX(-Math.PI / 2), trunk: lying(0.3, 0.6) };
  },
  stag() {
    return { body: flat(sheet(512, 460, stag), true), trunk: new THREE.PlaneGeometry(2.1, 1.89) };
  },
};
export const BEASTS = [...Object.keys(BIRDS), "stag"];
export function beastOf(name) {
  if (!stuff.has(name)) stuff.set(name, name === "stag" ? MAKE.stag() : MAKE.bird(name));
  const parts = stuff.get(name);
  const beast = new THREE.Group();
  // Each has its own paint, so that it can fade alone.
  const body = parts.body.clone();
  beast.add(new THREE.Mesh(parts.trunk, body));
  const paints = [body];
  let wings = [];
  if (parts.side) {
    const side = parts.side.clone();
    paints.push(side);
    wings = [1, -1].map((to) => {
      const one = new THREE.Mesh(parts.wing, side);
      one.scale.set(to * parts.look.wide, 1, -1);
      one.position.set(to * 0.05, 0.01, 0.06);
      beast.add(one);
      return one;
    });
  }
  beast.traverse((one) => (one.renderOrder = 6));
  return Object.assign(beast, {
    flap(angle) {
      for (const [i, one] of wings.entries()) one.rotation.z = i ? -angle : angle;
    },
    fade: (n) => paints.forEach((paint) => (paint.opacity = n)),
  });
}
