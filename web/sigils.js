// Our own emblem for every god, drawn on a 48 by 48 square.
const DRAWN = {
  thor: '<path d="M10 9h28l3 7-3 7H28v18l-4 4-4-4V23H10l-3-7z"/>',
  vidar:
    '<path d="M24 45c-7 0-11-6-11-13 0-5 3-8 3-8h16s3 3 3 8c0 7-4 13-11 13z"/><path d="M16 22C8 21 4 14 5 5c2 4 4 6 7 7-1-3-1-5 0-8 2 6 6 10 9 18zM32 22c8-1 12-8 11-17-2 4-4 6-7 7 1-3 1-5 0-8-2 6-6 10-9 18z"/>',
  athena:
    '<path fill-rule="evenodd" d="M24 4c11 3 16 2 16 2s4 26-16 38C4 32 8 6 8 6s5 1 16-2zM17 17a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm14 0a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm-7 9-3 5 3 5 3-5z"/>',
  apollo:
    '<circle cx="24" cy="24" r="9"/><path d="m24 2 4 10h-8zm0 44-4-10h8zM2 24l10-4v8zm44 0-10 4v-8zM8.500 8.500l10 4.200-5.800 5.800zm31 31-10-4.200 5.800-5.800zm-31 0 4.200-10 5.800 5.800zm31-31-4.200 10-5.800-5.800z"/>',
  ares: '<path d="M24 2l5 7v20h-10V9zM12 30h24v5H12zM21 36h6v7l-3 3-3-3z"/>',
};

export const sigil = (id, name) =>
  DRAWN[id] ??
  `<text x="24" y="34" text-anchor="middle" class="letter">${name[0]}</text>`;

export const CHIP_ICONS = {
  attack: '<path d="M8 1l3 4v6H5V5zM3 11h10v2H3zM7 13h2v3H7z"/>',
  armor: '<path d="M8 1l6 2c0 6-1 10-6 12C3 13 2 9 2 3z"/>',
  poison: '<path d="M8 1c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10z"/>',
  health: '<path d="M8 15C2 10 1 7 2 4c1-3 5-3 6 0 1-3 5-3 6 0 1 3 0 6-6 11z"/>',
};
