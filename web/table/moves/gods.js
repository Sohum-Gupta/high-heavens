// How each god moves, strikes and shoots. A god without an entry, such as one of
// a pantheon to come, does what DEFAULT says.
//
//   color, rim   the light of its magic
//   step         leap, heavy, or a way of its own: see step.js
//   strike       slash, thrust, smash, punch, reap, claw, flurry, blade, bash, trick or bite
//   hot, bow     its blade burns, or shines in all colours
//   edge         the light of its blade
//   shot         a prop and how it flies, "bolt", or "souls"
//   aura         sparks around it while nothing happens: how many a second
export const DEFAULT = { color: 0xcfd8ff, step: "leap", strike: "slash", edge: 0xffffff, shot: { color: 0xa9d4ff } };

export const GODS = {
  // --- Norse -----------------------------------------------------------------------
  thor: { color: 0x7fc4ff, step: "hammer", strike: "smash", edge: 0x9fd4ff, storm: true, shot: { prop: "hammer", big: 1.5, color: 0x8fd0ff, tumble: 22, arc: 0.7, back: true, storm: true } },
  odin: { color: 0x9fe0ff, step: "ravens", strike: "thrust", edge: 0xa8e6ff, prop: "gungnir", shot: { prop: "gungnir", big: 1.15, color: 0x9fe0ff, arc: 0.35, roll: 14, wide: 0.13 } },
  loki: { color: 0x5dff7c, rim: 0x0f7a2c, step: "flame", strike: "trick", edge: 0x7dff9a, aura: 5, shot: { color: 0x6dff8a, big: 0.24, arc: 0.4, swerve: 0.7, burn: true } },
  baldr: { color: 0xffe9a8, step: "light", strike: "thrust", edge: 0xffe9a8, prop: "spear", aura: 3, shot: { prop: "spear", color: 0xffe9a8, arc: 0.3 } },
  freyr: { color: 0xa6f08a, step: "bloom", strike: "blade", edge: 0xd9ffd0, shot: { prop: "sword", color: 0xc6ffb0, tumble: 20 } },
  tyr: { color: 0x9fc4ff, step: "charge", strike: "thrust", edge: 0xcfe2ff, prop: "spear", shot: { prop: "spear", big: 1.15, color: 0x9fc9ff, arc: 0.45, roll: 10, blast: true } },
  hel: { color: 0xb98bff, rim: 0x3a1a78, step: "mist", strike: "claw", edge: 0xc9a2ff, aura: 5, shot: { souls: 3, color: 0xc28bff } },
  heimdallr: { color: 0xffd98a, step: "bridge", strike: "slash", edge: 0xffe6b0, big: 1.3, bow: true, shot: { prop: "sword", big: 1.4, color: 0xffd98a, tumble: 18, arc: 0.6, back: true } },
  hodr: { color: 0x7f9cff, step: "night", strike: "slash", edge: 0x8fa8ff, shot: { prop: "arrow", big: 1.1, color: 0x7f9cff, arc: 1, special: { prop: "mistletoe", big: 1.35, color: 0x9dff70, arc: 0.7, wide: 0.12 } } },
  idunn: { color: 0xffd34d, step: "bloom", strike: "bash", edge: 0xffe07a, aura: 2, plant: "flower", shot: { prop: "apple", big: 1.1, color: 0xffc83a, arc: 1.3, tumble: 9 } },
  vidar: { color: 0xd7a06a, step: "heavy", strike: "punch", edge: 0xffc58a, shot: { color: 0xffc58a } },
  magni: { color: 0x9fc4ff, step: "heavy", strike: "smash", edge: 0xbcd8ff, shot: { prop: "hammer", big: 1.3, color: 0xa9c8ff, tumble: 18, arc: 0.8, back: true } },
  // --- Greek -----------------------------------------------------------------------
  ares: { color: 0xff4a2a, rim: 0x8a0d05, step: "war", strike: "slash", edge: 0xff6a3a, hot: true, shot: { prop: "fireSpear", big: 1.2, color: 0xff5a2a, arc: 0.6, roll: 12, wide: 0.15, blast: true } },
  asclepius: { color: 0x5df0d8, step: "serpent", strike: "bite", edge: 0x8affea, aura: 2, shot: { snake: true, color: 0x5df0d8 } },
  athena: { color: 0xffd98a, step: "charge", guard: "shield", strike: "thrust", edge: 0xffe6b0, prop: "spear", shot: { prop: "spear", big: 1.1, color: 0xffdf9a, arc: 0.5, roll: 10 } },
  kronos: { color: 0xd98a4a, rim: 0x6a1a08, step: "time", strike: "reap", edge: 0xffd0a0, big: 1.45, shot: { prop: "scythe", big: 1.1, color: 0xd98a4a, tumble: 16, arc: 0.5, back: true } },
  hades: { color: 0xa44bff, rim: 0x2c0a5c, step: "shadow", strike: "claw", edge: 0xb45cff, aura: 5, shot: { souls: 1, color: 0xa44bff, big: 0.26 } },
  apollo: { color: 0xffc23a, step: "sun", strike: "slash", edge: 0xffc45a, hot: true, aura: 4, shot: { prop: "fireArrow", big: 1.35, color: 0xffb02e, arc: 0.7, wide: 0.12, burn: true } },
  hephaestus: { color: 0xff8a2a, step: "forge", strike: "smash", edge: 0xff9a4a, embers: true, aura: 4, shot: { prop: "hammer", color: 0xff8a2a, tumble: 18 } },
  heracles: { color: 0xffc07a, step: "heavy", strike: "punch", edge: 0xffd8a8, shot: { prop: "boulder", big: 0.34, color: 0xffc07a, tumble: 7, arc: 1.2, breaks: true } },
  hermes: { color: 0xffe28a, step: "dash", strike: "flurry", edge: 0xffeeb0, shot: { prop: "kopis", big: 1.05, color: 0xffe28a, tumble: 26, arc: 0.3, swerve: 1, back: true } },
  artemis: { color: 0xcfe8ff, step: "deer", strike: "slash", edge: 0xdff0ff, shot: { prop: "arrow", big: 1.25, color: 0xcfe8ff, arc: 0.9, wide: 0.09 } },
  poseidon: { color: 0x4fc9ff, rim: 0x0b4a8a, step: "wave", strike: "thrust", edge: 0x8fe4ff, prop: "trident", water: true, aura: 3, shot: { prop: "trident", color: 0x4fc9ff } },
  zeus: { color: 0xbfe0ff, step: "bolt", strike: "smash", edge: 0xcfe8ff, storm: true, aura: 3, shot: "bolt" },
};
export const styleOf = (id) => ({ ...DEFAULT, ...GODS[id] });
