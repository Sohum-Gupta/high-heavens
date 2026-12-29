# Making the figures

Each god is a painted 3D figure made from its card painting. A figure is two files
in `web/figures/`: `ID.glb` (the shape) and `ID.webp` (its painting). Add the id to
`web/figures/list.js`, or the game shows the flat picture instead.

## Steps

```sh
bash tools/figures/setup.sh                 # once, about 10 minutes
P=~/ml/bin/python; T=tools/figures
$P $T/mask.py zeus                          # picture on white, and its cut-out
$P $T/generate.py zeus-art                  # shape, about 5 minutes on 4 cores
$P $T/bake.py web/figures zeus              # figure, about 1 minute
PORT=3111 node server/index.js              # then look at
# /web/figures.html?zeus&turn=0,0.8,1.57,3.14   (title turns to "ready")
```

Folders come from `HH_WORK` (~/hh-work), `HH_TRIPOSG` (~/TripoSG), `HH_ML` (~/ml) and
`HH_ART` (/mnt/project-files/high-heavens/art, the upscaled cut-out paintings).
`SEED=7 TAG=-s7 generate.py zeus-art` makes another try, `bake.py web/figures
zeus=zeus-art-s7` uses it. `SEE=448` lets the generator look at the picture sharper.

Three things are set by hand per god in `edits.json`, in pixels of the painting:

- `keep`: an outline of what belongs to the figure. Some paintings are cut off by the
  card's edge (Thor's fur). Everything with a straight, cut edge turns into a box, so leave
  it out or round it off. Follow hair and weapons closely; dark wedges become lumps.
- `face`: a circle [x, y, radius] on the face, so that no face colours reach the back
  of the head.
- `rods`: spears and staffs as [x1, y1, x2, y2, half their width]. The generator often
  breaks them; this puts one straight round shaft through the pieces.

Check the camera line that bake.py prints: an overlap above 0.85 is good, and
above 0.93 after settling (the painting is slid a little to meet the model's outline). The painting
only lands right when the model was made from the same picture as the bake uses.

The card fades some paintings out, mostly at the feet, but the paint is still there
under a low alpha. If boots or hems look missing, let more of it through first
(alpha from about 0.06 in the lower 40 %; found by the Odin and Loki thread, whose
script is figures/recipe-norse/cut.py in the project folder).

## Shared rules, so that all figures fit together

- y is up, the front looks to +z, the lowest point is at y = 0, the figure is
  3.0 high (bake.py does this). The game adds the round foot with its clouds, so there is NO base in the model.
- About 60,000 triangles, gltfpack compression, at most 450 KB for both files together.
- Corner colours are sRGB without any light. Their alpha is how much of the painting
  shows there: 1 on the front, 0 at the sides and back.
- `ID.webp` is 1024 x 1024: the painting, its colours spread past its edges.
- Original paintings only: no names, photos or text in the files.

## Light copies

`small.py` makes a copy of every figure in `web/figures/small/`, with fewer triangles
and a painting half as wide. Slow lines get it first and weak computers keep it.
`collect.js` runs it; run it by hand after changing a figure another way.

## Bones

There are two sets of figures, and the menu of the game switches between them: the still
ones in `web/figures/`, each one solid piece, and in `web/figures/moving/` those of the gods
that can move their limbs. `rig/make.py ID` makes the second from the first: `rig/ID.py`
marks sure places of every part by hand, the rest finds itself. What only touches the body
(a weapon, a cape) is cut free and the holes are closed. A god's file with `apart` (pairs of
bones whose skins only touch, or an empty list) gets smooth cuts, and caps that go on where
the skin around them ends, in its colour; `make.py` prints which bones still touch. Then `small.py moving/ID`.
For a body whose arms lie against it or are grown to a cloak, a god's file has `grown` instead
(pairs of bones that are one flesh, see `rig/hodr.py`): then `rig/flesh.py` cuts wherever two
other bones meet, rounds the inside of the limbs and gives both sides their own colour again.

For the game `web/table/rigs/ID.js` has the same bones in the same order, with their joints
and stances (`web/table/rigs.js` explains them), and `web/table/moves/blows/ID.js` how the
god strikes. See a stance at `/web/figures.html?thor&turn=0,1.57&stance=wind`.
A still figure that is painted or shaped anew needs `make.py` again.

## Looking at the result

Look at front, both sides, back and from high up. Wrong are: a missing or doubled limb
or weapon, a weapon melted into the body, a face that does not sit on the head, skin or
face colours on the back of the head, a flat slab where the painting was cut off, and
crumbs that float. Try other seeds (3 or so), fix the input picture, or paint and
sculpt by hand in a script. The photos of the real miniatures (reference only) show what
the back looks like: /mnt/project-files/high-heavens/figures/photos.
