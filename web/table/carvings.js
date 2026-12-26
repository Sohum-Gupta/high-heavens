// What is cut into the stone of the board: knots and runes on the side of
// Asgard, keys and laurels on the side of Olympus, the bolt of the Heavens in
// the middle. Drawn once on a canvas, white where the chisel went.
import * as THREE from "three";

const CELL = 512;
const COLS = 4;
/** The number of each carving on the sheet. */
export const MARKS = { plain: 0, knot: 1, runes: 2, stave: 3, key: 4, laurel: 5, waves: 6, bolt: 7 };
/** How much of the sheet's cell a hex of radius 1 fills. */
export const REACH = 2.1;

const TURN = Math.PI * 2;
const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];

function pen(ctx) {
  const line = (points, close = false) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
    ctx.stroke();
  };
  const ring = (r, width = 5) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TURN);
    ctx.stroke();
  };
  /** Draws the same thing n times around the middle; up is outwards. */
  const around = (n, draw, from = 0) => {
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.rotate(from + (i / n) * TURN);
      draw(i);
      ctx.restore();
    }
  };
  const hex = (r, width) => {
    ctx.lineWidth = width;
    line(Array.from({ length: 6 }, (_, i) => at(r, (i * TURN) / 6 + TURN / 12)), true);
  };
  return { line, ring, around, hex };
}

// Strokes of the younger runes, on a stave from 0 to 1.
const RUNES = [
  [[0, 0, 0, 1], [0, 0.35, 0.45, 0], [0, 0.65, 0.45, 0.3]], // f
  [[0, 0, 0, 1], [0, 0, 0.45, 0.4], [0.45, 0.4, 0.45, 1]], // u
  [[0, 0, 0, 1], [0, 0.25, 0.4, 0.5], [0.4, 0.5, 0, 0.75]], // th
  [[0, 0, 0, 1], [0, 0, 0.4, 0.25], [0, 0.3, 0.4, 0.55]], // a
  [[0, 0, 0, 1], [0, 0, 0.4, 0.25], [0.4, 0.25, 0, 0.5], [0, 0.5, 0.45, 1]], // r
  [[0.2, 0, 0.2, 1], [0, 0.35, 0.2, 0], [0.4, 0.35, 0.2, 0]], // t
  [[0, 0, 0, 1], [0.45, 0, 0.45, 1], [0, 0.35, 0.45, 0.65]], // h
];
function rune(ctx, i, high) {
  for (const [a, b, c, d] of RUNES[i % RUNES.length]) {
    ctx.beginPath();
    ctx.moveTo((a - 0.2) * high, (b - 0.5) * high);
    ctx.lineTo((c - 0.2) * high, (d - 0.5) * high);
    ctx.stroke();
  }
}

const DRAW = {
  plain() {},
  /** Three loops that hold each other. */
  knot(ctx, { ring, around }) {
    ring(150, 4);
    ring(166, 4);
    const loops = (width, color) => {
      Object.assign(ctx, { lineWidth: width, strokeStyle: color });
      around(3, () => {
        ctx.beginPath();
        ctx.arc(0, -46, 80, TURN * 0.095, TURN * 0.405, true);
        ctx.stroke();
      });
    };
    loops(24, "#fff");
    loops(11, "#000");
    Object.assign(ctx, { strokeStyle: "#fff" });
    ring(52, 13);
  },
  runes(ctx, { ring, around }) {
    ring(118, 5);
    ring(172, 5);
    ctx.lineWidth = 6;
    around(12, (i) => {
      ctx.translate(0, -145);
      rune(ctx, i * 3 + 1, 36);
    });
    // Mjolnir, hanging head down.
    ctx.beginPath();
    [[-9, -84], [9, -84], [11, 8], [66, 14], [72, 40], [54, 62], [14, 66], [0, 82], [-14, 66], [-54, 62], [-72, 40], [-66, 14], [-11, 8]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
  },
  /** A stave to find the way in rough weather. */
  stave(ctx, { line, ring, around }) {
    ring(30, 5);
    around(8, (i) => {
      ctx.lineWidth = 7;
      line([[0, -30], [0, -168]]);
      ctx.lineWidth = 6;
      if (i % 2) {
        line([[-24, -120], [24, -120]]);
        line([[-17, -98], [17, -98]]);
        ctx.beginPath();
        ctx.arc(0, -168, 19, 0, Math.PI);
        ctx.stroke();
      } else {
        line([[-26, -168], [0, -134], [26, -168]]);
        line([[-26, -138], [0, -104], [26, -138]]);
      }
    });
  },
  key(ctx, { line, ring, around }) {
    ring(176, 5);
    ring(116, 5);
    ctx.lineWidth = 7;
    around(14, () => line([[-31, -127], [-31, -164], [19, -164], [19, -139], [-8, -139], [-8, -151]]));
    around(8, () => {
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.quadraticCurveTo(20, -48, 0, 0);
      ctx.quadraticCurveTo(-20, -48, 0, -96);
      ctx.fill();
    });
  },
  laurel(ctx, { line, ring }) {
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.arc(0, 0, 138, -TURN * 0.21, TURN * 0.235);
      ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const a = TURN * (0.215 - i * 0.05);
        for (const out of [-1, 1]) {
          ctx.save();
          ctx.translate(...at(138, a));
          ctx.rotate(a - TURN / 4 + out * 0.75);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(15, -20, 0, -43);
          ctx.quadraticCurveTo(-15, -20, 0, 0);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }
    ring(76, 5);
    ctx.lineWidth = 7;
    // A sun of sixteen rays.
    for (let i = 0; i < 16; i++) line([at(18, (i * TURN) / 16), at(i % 2 ? 46 : 66, (i * TURN) / 16)]);
  },
  waves(ctx, { ring, around }) {
    ring(172, 5);
    ring(104, 5);
    ctx.lineWidth = 8;
    around(10, () => {
      ctx.beginPath();
      ctx.moveTo(-44, -114);
      ctx.bezierCurveTo(-30, -176, 28, -172, 22, -138);
      ctx.bezierCurveTo(18, -120, -8, -126, -4, -142);
      ctx.stroke();
    });
    ring(54, 5);
    around(6, () => {
      ctx.beginPath();
      ctx.arc(0, -54, 54, TURN * 0.085, TURN * 0.415);
      ctx.stroke();
    });
  },
  bolt(ctx, { line, ring, around }) {
    ring(128, 7);
    ring(178, 6);
    around(24, (i) => {
      ctx.lineWidth = i % 2 ? 5 : 9;
      line([[0, -138], [0, i % 2 ? -156 : -169]]);
    });
    ctx.beginPath();
    [[26, -112], [-52, 14], [-6, 14], [-30, 112], [54, -26], [6, -26]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.fill();
  },
};

const sheet = (canvas, repeat) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = THREE.RepeatWrapping;
  return texture;
};
function board(width, height) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  Object.assign(ctx, { strokeStyle: "#fff", fillStyle: "#fff", lineCap: "round", lineJoin: "round" });
  return [canvas, ctx];
}

/** One picture with all carvings, `COLS` in a row. */
export function carvings() {
  const [canvas, ctx] = board(CELL * COLS, CELL * 2);
  for (const [name, i] of Object.entries(MARKS)) {
    const [own, on] = board(CELL, CELL);
    on.clearRect(0, 0, CELL, CELL);
    on.translate(CELL / 2, CELL / 2);
    const tools = pen(on);
    DRAW[name](on, tools);
    tools.hex(208, name === "bolt" ? 9 : 5);
    // Notches in the six corners.
    tools.around(6, () => tools.line([[0, -196], [0, -181]]));
    ctx.drawImage(own, (i % COLS) * CELL, Math.floor(i / COLS) * CELL);
  }
  return sheet(canvas);
}
/** Reads a carving in a shader: `carved(place on the hex, number)`. */
export const CARVED = /* glsl */ `
  uniform sampler2D carving;
  float carved(vec2 p, float mark) {
    vec2 cell = clamp(p / ${REACH.toFixed(2)} + .5, .01, .99);
    vec2 at = (vec2(mod(mark, ${COLS}.), floor(mark / ${COLS}. + .01)) + cell) / vec2(${COLS}., 2.);
    return texture2D(carving, vec2(at.x, 1. - at.y)).r;
  }`;

/** The band around the board: a plait below, a key pattern above. Both repeat. */
export function bands() {
  const [canvas, ctx] = board(512, 256);
  const { line } = pen(ctx);
  // The plait: two waves that go over and under each other.
  const wave = (x, phase) => 192 + Math.sin((x / 256) * TURN + phase) * 34;
  const strand = (phase, from, to) => {
    const points = [];
    for (let x = from; x <= to; x += 4) points.push([x, wave(x, phase)]);
    for (const [width, color] of [[30, "#000"], [22, "#fff"], [10, "#000"]]) {
      Object.assign(ctx, { lineWidth: width, strokeStyle: color, lineCap: "butt" });
      line(points);
    }
  };
  strand(0, -20, 532);
  strand(Math.PI, -20, 532);
  for (let x = 0; x <= 512; x += 256) strand(0, x - 40, x + 40);
  Object.assign(ctx, { strokeStyle: "#fff", lineWidth: 6 });
  for (const y of [137, 247]) line([[0, y], [512, y]]);
  // The key.
  ctx.lineWidth = 9;
  ctx.lineCap = "square";
  for (let x = 0; x < 512; x += 128)
    line([[x, 98], [x + 104, 98], [x + 104, 32], [x + 36, 32], [x + 36, 70], [x + 74, 70], [x + 74, 56]]);
  for (let x = 0; x < 512; x += 128) line([[x, 98], [x + 128, 98]]);
  ctx.lineWidth = 6;
  for (const y of [10, 118]) line([[0, y], [512, y]]);
  return sheet(canvas, true);
}

/**
 * Whoever looks towards the sun would be dazzled by the polished stone. The more
 * light it throws back, the less of it is let through, up to `most`.
 */
export const calmShine = (shader, most) =>
  (shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_end>",
    `#include <lights_fragment_end>
    vec3 shine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
    float calm = 1. / (1. + max(shine.r, max(shine.g, shine.b)) / ${most.toFixed(2)});
    reflectedLight.directSpecular *= calm;
    reflectedLight.indirectSpecular *= calm;`,
  ));
