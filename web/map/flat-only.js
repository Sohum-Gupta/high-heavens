// What stands in for the table where the browser cannot draw in 3D. The page
// may call it as usual; only the strategic map shows anything.
import * as THREE from "three";

export function flatOnly() {
  const nothing = () => {};
  const gone = async () => {};
  const scene = { THREE, camera: new THREE.PerspectiveCamera(), onTick: nothing, look: nothing, lean: nothing, start: gone, stop: nothing, step: nothing };
  const stage = {
    board: { light: nothing, area: nothing, hover: nothing, hexAt: () => null, ground: new THREE.Object3D() },
    aim: { walk: nothing, strike: nothing, clear: nothing },
    effects: { setSpeed: nothing },
    gods: new Map(),
    homes: () => [30, 30],
    isBusy: () => false,
    show: gone, jump: gone, pick: () => null,
    choose: nothing, clear: nothing, depart: nothing, onCard: nothing, onEventStart: nothing,
  };
  return { scene, stage };
}
