// The Heavens: five rows of hexes, 8, 9, 10, 9 and 8 long. A hex is named
// "row,column". Its x is counted in half hexes, so touching hexes in one row
// are two apart and touching hexes in neighbouring rows are one apart.
const ROWS = [8, 9, 10, 9, 8];

export const HEXES = ROWS.flatMap((length, r) =>
  Array.from({ length }, (_, c) => ({
    id: `${r},${c}`,
    r,
    c,
    x: 10 - length + 2 * c,
  })),
);

const byId = new Map(HEXES.map((h) => [h.id, h]));
export const hexAt = (id) => byId.get(id);

/** Seat 0 is Norse, on the left; seat 1 is Greek, on the right. */
export const BASES = ["2,1", "2,8"];
export const INVOKING = [
  ["1,0", "2,0", "3,0"],
  ["1,8", "2,9", "3,8"],
];
export const CENTRAL = ["1,4", "2,4", "2,5", "3,4"];

const touching = (a, b) =>
  a.r === b.r
    ? Math.abs(a.x - b.x) === 2
    : Math.abs(a.r - b.r) === 1 && Math.abs(a.x - b.x) === 1;

export const NEIGHBOURS = Object.fromEntries(
  HEXES.map((a) => [
    a.id,
    HEXES.filter((b) => touching(a, b)).map((b) => b.id),
  ]),
);

export const adjacent = (a, b) => NEIGHBOURS[a].includes(b);
