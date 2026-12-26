# How the sounds are made

Each sound in `web/sounds/` is mixed from public-domain recordings and a few played notes.
`recipes.py` says what goes into each, `kit.py` has the tools (cutting, bending, echo, notes) and
`make.py` puts them out as MP3 together with `list.js` and `CREDITS.md`.

```sh
apt install fluidsynth fluid-soundfont-gm ffmpeg
pip install numpy scipy soundfile
python tools/sounds/fetch.py                       # the recordings, once
python tools/sounds/make.py web/sounds             # everything
python tools/sounds/make.py web/sounds hit bolt    # only these (list.js and CREDITS.md stay as they are)
```

The page asks for a sound by the moment (`hit`), a kind of it (`slash`) and whose it is (`thor`), and
plays the most particular one there is: see the top of `web/sound.js`. So a god of a new pantheon
works at once with the general sounds, and gets its own entrance with one `arrival(...)` line in
`recipes.py`.

## The music

`music.py` holds seven tunes as notes and plays them into `web/music/`:

```sh
python tools/sounds/music.py            # all of them, about two minutes
python tools/sounds/music.py embers     # only this one
OUT=/tmp python tools/sounds/music.py   # somewhere else
```

`web/music.js` plays them one after the other with silence in between, and `twilight` when a home
is about to fall. A tune is about 1.6 MB and is fetched when its turn comes. `web/mixer.js` is the
panel with the two sliders.
