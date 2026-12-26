// Quick explanations: whatever has a `data-tip` says it when it is pointed at,
// tapped, or, for a button on a touch screen, held for a moment.
const box = document.createElement("div");
box.id = "hint";
box.setAttribute("role", "tooltip");
box.hidden = true;
document.body.append(box);

let timer = null;
let target = null;
let held = false;
const of = (event) => event.target.closest?.("[data-tip]");

function hide() {
  clearTimeout(timer);
  target = null;
  box.hidden = true;
}
function show(node) {
  if (!node.isConnected || !node.dataset.tip) return hide();
  target = node;
  box.textContent = node.dataset.tip;
  box.hidden = false;
  const at = node.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = box;
  const left = Math.max(8, Math.min(at.left + at.width / 2 - w / 2, innerWidth - w - 8));
  const top = at.bottom + h + 14 < innerHeight ? at.bottom + 8 : Math.max(8, at.top - h - 8);
  box.style.transform = `translate(${left}px, ${top}px)`;
}
const soon = (node, ms) => {
  clearTimeout(timer);
  timer = setTimeout(() => show(node), ms);
};

document.addEventListener("pointerover", (event) => {
  if (event.pointerType === "touch") return;
  const node = of(event);
  if (node === target && node) return;
  const quick = target; // from one to the next without waiting again
  hide();
  if (node) soon(node, quick ? 60 : 300);
});
document.addEventListener("pointerdown", (event) => {
  held = false;
  hide();
  const node = of(event);
  if (event.pointerType !== "touch" || !node) return;
  timer = setTimeout(() => {
    held = Boolean(node.closest("button"));
    show(node);
  }, node.closest("button") ? 450 : 0);
});
for (const type of ["pointerup", "pointercancel"])
  document.addEventListener(type, (event) => {
    if (event.pointerType === "touch" && box.hidden && of(event)?.closest("button")) clearTimeout(timer);
  });
// A button that was held to read about it is not pressed as well.
document.addEventListener("click", (event) => {
  if (!held) return;
  held = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);
// Pictures and words are not for dragging about.
document.addEventListener("dragstart", (event) => event.preventDefault());
document.addEventListener("contextmenu", (event) => event.pointerType === "touch" && of(event) && event.preventDefault());
document.documentElement.addEventListener("pointerleave", (event) => event.pointerType === "touch" || hide());
addEventListener("keydown", hide);
addEventListener("blur", hide);
