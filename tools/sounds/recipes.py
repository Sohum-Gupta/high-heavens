"""Every sound of the game: what it is made of. See README.md."""
import numpy as np

from kit import (back, band, drive, even, fade, hall, high, low, mix, noise, notes, pitch, rec, shape, sweep, thump)

ALL = {}


def sound(name, loud=0.6, room=0.2, bend=0.035, wide=False):
    """Takes are what the function returns: one sound or a list of them."""

    def add(make):
        ALL[name] = dict(make=make, loud=loud, room=room, bend=bend, wide=wide)
        return make

    return add


# --- instruments of the two peoples ---------------------------------------------------
HARP, CHOIR, HORN, TROMBONE, TUBA, BRASS = 46, 52, 60, 57, 58, 61
STRINGS, TREMOLO, TIMPANI, TAIKO, BELLS, GLOCK, PANFLUTE, CELESTA = 48, 44, 47, 116, 14, 9, 75, 8


def chord(program, keys, at=0.0, long=1.2, force=100, roll=0.0, total=None):
    return notes(program, [(at + i * roll, k, long, force) for i, k in enumerate(keys)], total or at + long + 0.6)


def run(program, keys, step, long=0.6, force=95, total=None):
    return notes(program, [(i * step, k, long, force) for i, k in enumerate(keys)], total or len(keys) * step + long + 0.5)


def norse(long=1.6, force=105):
    """Horns in the north: an open fifth."""
    return mix((chord(HORN, [50, 57], long=long, force=force), 0, 1), (chord(TROMBONE, [38, 45], long=long, force=force), 0.02, 0.8))


def greek(long=1.6, force=100):
    """A lyre and voices in the south."""
    return mix((run(HARP, [50, 57, 62, 66, 69, 74], 0.045, 1.2), 0, 1), (chord(CHOIR, [62, 66, 69], long=long, force=force), 0, 0.55))


def drum(note=41, force=120, long=1.2):
    return notes(TAIKO, [(0, note, 1, force)], long)


# --- the table --------------------------------------------------------------------------
@sound("tap", 0.3, 0.05)
def _():
    return [rec(i, long=0.14, b=0.08, by=1.15) for i in ("406276", "406277", "406270")]


@sound("card", 0.35, 0.06)
def _():
    return [mix((rec("319154", long=0.22, b=0.1), 0, 0.8), (sweep(0.16, 1500, 5200, peak=0.4), 0, 0.5)),
            mix((rec("389170", long=0.25, b=0.12), 0, 0.7), (sweep(0.18, 1300, 4600, peak=0.4), 0, 0.6))]


@sound("ring", 0.3, 0.12, 0.09)
def _():
    # A ring of glass and stone settles on a stack.
    return [mix((rec(i, long=0.28, b=0.2, by=by, hi=500), 0, 1), (thump(0.08, 260, 160), 0, 0.35))
            for i, by in (("346168", 0.9), ("422670", 0.8), ("259553", 1.0), ("392056", 0.85))]


@sound("take", 0.5, 0.15)
def _():
    return [mix((rec("431156", long=0.5, b=0.25), 0, 0.8), (rec("394338", long=0.6, b=0.3), 0.04, 0.5)),
            mix((rec("211447", long=0.5, b=0.25, by=0.85), 0, 0.7), (rec("319531", long=0.5, b=0.3), 0.05, 0.5))]


@sound("begin", 0.75, 0.5, 0.0, wide=True)
def _():
    # Both armies stand. The theme of the music (music.py), in four notes.
    horns = notes(HORN, [(0, 50, 0.75, 100), (0.75, 57, 0.25, 96), (1.0, 62, 1.8, 112), (1.0, 57, 1.8, 90), (1.0, 50, 1.8, 90)], 3.4)
    drums = notes(TIMPANI, [(0, 38, 0.5, 90), (1.0, 38, 1.5, 112)], 3.4)
    return mix((horns, 0, 1), (drums, 0, 0.6), (run(HARP, [62, 66, 69, 74, 78, 81], 0.06, 1.6), 1.0, 0.5), (chord(CHOIR, [62, 66, 69], long=1.8, force=95), 1.0, 0.45), long=3.4)


@sound("call", 0.55, 0.5, 0.0)
def _():
    # For somebody who is looking elsewhere: it is your move.
    return mix((notes(HORN, [(0, 57, 0.3, 84), (0.3, 62, 1.1, 96)], 2.2), 0, 0.9), (run(CELESTA, [74, 81], 0.3, 1.2, 80), 0.02, 0.5))


@sound("word", 0.32, 0.2, 0.0)
def _():
    return run(CELESTA, [81, 86], 0.09, 0.5, 80)


@sound("unroll", 0.34, 0.12)
def _():
    # The map is rolled out, or up.
    return [mix((rec("319154", long=0.4, b=0.2, by=0.8), 0, 0.8), (sweep(0.42, 500, 2600, peak=p), 0, 0.6), (thump(0.12, 150, 90), 0.34, 0.35)) for p in (0.7, 0.35)]


@sound("no", 0.4, 0.08)
def _():
    return mix((rec("406276", long=0.2, b=0.1, by=0.6), 0, 0.7), (thump(0.16, 130, 80), 0, 0.8), (rec("406277", long=0.2, b=0.1, by=0.55), 0.11, 0.6), (thump(0.16, 110, 70), 0.11, 0.7))


@sound("turn", 0.5, 0.35, 0.0)
def _():
    return mix((drum(41), 0, 0.8), (rec("375532", 0.1, 1.8, b=1.2), 0, 0.35))


@sound("turn-norse", 0.5, 0.35, 0.0)
def _():
    return mix((drum(38), 0, 0.9), (drum(41), 0.2, 0.7), (norse(0.8, 80), 0.18, 0.5))


@sound("turn-greek", 0.5, 0.35, 0.0)
def _():
    return mix((drum(45, 90), 0, 0.5), (run(HARP, [50, 57, 62, 69], 0.06, 1), 0.02, 0.9), (chord(CHOIR, [62, 69], long=0.8, force=80), 0.05, 0.3))


@sound("over", 0.85, 0.4, 0.0, wide=True)
def _():
    horns = notes(BRASS, [(0, 50, 0.3, 105), (0, 57, 0.3, 105), (0.36, 50, 0.16, 105), (0.36, 62, 0.16, 105), (0.54, 57, 0.2, 110), (0.54, 65, 0.2, 110),
                          (0.8, 50, 2.6, 118), (0.8, 57, 2.6, 118), (0.8, 62, 2.6, 118), (0.8, 66, 2.6, 118), (0.8, 69, 2.6, 118)], 4.2)
    drums = notes(TIMPANI, [(0, 38, 0.5, 110), (0.36, 38, 0.3, 100), (0.54, 45, 0.3, 105), (0.8, 38, 1.5, 125)] + [(1 + i * 0.07, 38, 0.2, 60 + i * 3) for i in range(18)], 4.2)
    return mix((horns, 0, 1), (drums, 0, 0.8), (chord(CHOIR, [62, 66, 69, 74], long=2.6, force=115), 0.8, 0.5), (rec("346685", 0.6, 3, a=0.4, b=1.5, hi=200), 0.9, 0.35), long=4.2)


@sound("firework", 0.45, 0.35, 0.12)
def _():
    return [rec(i, long=1.1, b=0.7) for i in ("349804", "349819", "349815", "349827")]


# --- walking ----------------------------------------------------------------------------
@sound("step", 0.3, 0.08, 0.08)
def _():
    # Cloth and leather as somebody jumps.
    return [mix((rec("389170", long=0.3, b=0.15, by=0.85), 0, 0.8), (sweep(0.3, 350, 1200, peak=0.35), 0, 0.5)),
            mix((rec("244976", long=0.35, b=0.2, by=0.9), 0, 0.7), (sweep(0.32, 300, 1000, peak=0.4), 0, 0.5)),
            mix((rec("330967", long=0.3, b=0.18), 0, 0.6), (sweep(0.3, 400, 1400, peak=0.35), 0, 0.5))]


@sound("land", 0.42, 0.14, 0.07)
def _():
    # Sandals and boots on stone, with a little metal on them.
    metal = rec("431156", 0.3, 0.2, b=0.15)
    return [mix((rec(i, long=0.3, b=0.15), 0, 1), (thump(0.2, 130, 55), 0, 0.7), (metal, 0.01, 0.16)) for i in ("422756", "422762", "166509")]


@sound("stomp", 0.7, 0.25, 0.06)
def _():
    return [mix((thump(0.55, 105, 32), 0, 1), (rec(i, long=0.5, b=0.25, by=0.7), 0, 0.8), (rec("132929", 1.0 + k * 0.7, 0.8, a=0.05, b=0.5, hi=300), 0.04, 0.22))
            for k, i in enumerate(("332668", "166509", "338181"))]


@sound("dash", 0.5, 0.15)
def _():
    return [mix((sweep(0.34, 900, 5200, peak=0.25), 0, 0.8), (rec("395266", long=0.4, b=0.2), 0, 0.8), (rec("146328", long=0.45, b=0.2, by=1.35, hi=300), 0, 0.25)),
            mix((rec("394877", long=0.35, b=0.15), 0, 0.8), (sweep(0.34, 900, 5200, peak=0.25), 0, 0.6), (rec("330963", long=0.45, b=0.2, by=1.4, hi=300), 0.02, 0.2))]


@sound("shimmer", 0.45, 0.4)
def _():
    return [mix((rec("360835", 0.2, 1.3, b=0.8), 0, 0.8), (run(GLOCK, [86, 90, 93, 98], 0.05, 0.5, 70), 0, 0.35)),
            mix((rec("145578", 0.4, 1.3, b=0.8), 0, 0.8), (run(CELESTA, [81, 86, 90, 93], 0.06, 0.6, 80), 0, 0.4))]


@sound("zap", 0.6, 0.2)
def _():
    arc = rec("396240", long=0.4, b=0.25, hi=700)
    return [mix((rec("242048", 0.74, 0.5, b=0.35, by=1.5, hi=200), 0, 0.4), (arc, 0, 0.5), (rec(i, long=0.5, b=0.3), 0, 0.9)) for i in ("341609", "341612")]


@sound("shadow", 0.6, 0.45)
def _():
    dark = back(rec("375532", 0.1, 0.9, b=0.7, by=0.8))
    return mix((low(dark, 900), 0, 0.7), (rec("402316", 1, 1.3, a=0.2, b=0.7, hi=400), 0, 0.4), (sweep(1.1, 500, 90, peak=0.35), 0, 0.8), (thump(0.8, 70, 34), 0.1, 0.5))


@sound("ghost", 0.55, 0.55)
def _():
    return [mix((rec("431980", 0.4, 1.5, a=0.05, b=0.7), 0, 0.9), (rec("410369", 0.5, 1.4, a=0.2, b=0.7), 0, 0.5)),
            mix((rec("410369", 2, 1.5, a=0.1, b=0.7, by=1.1), 0, 0.8), (rec("193810", 2, 1.4, a=0.1, b=0.7), 0, 0.5))]


@sound("wave", 0.6, 0.2)
def _():
    return [mix((rec("376799", None, 1.5, a=0.15, b=0.7), 0, 1), (sweep(0.9, 250, 1300, peak=0.55), 0, 0.6)),
            mix((rec("44880", 1, 1.3, a=0.35, b=0.7), 0, 0.8), (rec("192553", None, 1.3, a=0.2, b=0.6), 0, 0.5), (sweep(0.9, 220, 1100, peak=0.5), 0, 0.6))]


@sound("splash", 0.75, 0.2)
def _():
    return [mix((rec("280220", None, 1.5, b=0.8), 0, 1), (thump(0.4, 90, 38), 0, 0.5)),
            mix((rec("269271", None, 1.4, b=0.7), 0, 1), (rec("83740", None, 1, b=0.6, by=0.9), 0, 0.6)),
            mix((rec("280219", None, 1.5, b=0.8), 0, 1), (thump(0.4, 90, 38), 0, 0.5))]


@sound("flame", 0.6, 0.15)
def _():
    return [mix((rec("267887", None, 0.9, b=0.4), 0, 1), (rec("249418", 2, 0.8, a=0.05, b=0.5), 0, 0.3)),
            rec("249809", None, 0.9, b=0.45), mix((rec("244926", 0.4, 0.9, a=0.05, b=0.5), 0, 1), (sweep(0.5, 400, 1200, peak=0.2), 0, 0.3))]


@sound("wind", 0.6, 0.3)
def _():
    return mix((rec("327771", 3, 1.6, a=0.4, b=0.8, hi=180), 0, 0.9), (sweep(1.4, 350, 1100, peak=0.45), 0, 0.5))


# --- weapons swung -----------------------------------------------------------------------
@sound("swing", 0.5, 0.1, 0.08)
def _():
    return [rec(i, long=0.4, b=0.12) for i in ("60013", "420670", "263595")]


@sound("slash", 0.55, 0.14, 0.08)
def _():
    ring = rec("394338", long=0.6, b=0.4, hi=1500)
    return [mix((rec(i, long=0.4, b=0.15), 0, 1), (ring, 0.02, r)) for i, r in (("60030", 0.22), ("60004", 0.3), ("395264", 0.2), ("395265", 0.26))]


@sound("thrust", 0.55, 0.12, 0.08)
def _():
    return [mix((rec(i, long=0.3, b=0.12, by=1.15), 0, 1), (rec("426317", long=0.35, b=0.2, hi=1200), 0, 0.3)) for i in ("60002", "394877")]


@sound("smash", 0.6, 0.15, 0.05)
def _():
    return [mix((rec("60030", long=0.45, b=0.2, by=0.6), 0, 1), (sweep(0.3, 250, 900, peak=0.3), 0, 0.7)),
            mix((rec("420670", long=0.45, b=0.2, by=0.6), 0, 1), (sweep(0.3, 220, 800, peak=0.3), 0, 0.7))]


@sound("punch", 0.6, 0.08, 0.07)
def _():
    return [mix((rec(i, long=0.4, b=0.2), 0, 1), (thump(0.15, 150, 60), 0, 0.5)) for i in ("209627", "209392")]


@sound("reap", 0.65, 0.3)
def _():
    return mix((rec("60030", long=0.6, b=0.25, by=0.5), 0, 1), (rec("245204", 1.5, 1.3, b=0.8, by=0.9), 0.02, 0.6), (sweep(0.5, 300, 2600, peak=0.4), 0, 0.5))


@sound("claw", 0.55, 0.15)
def _():
    cut = [rec(i, long=0.28, b=0.12, by=1.2) for i in ("60013", "60002", "60004")]
    return mix((cut[0], 0, 0.8), (cut[1], 0.04, 0.8), (cut[2], 0.08, 0.9), (rec("221678", None, 0.35, b=0.2), 0.05, 0.4))


# --- weapons that meet somebody --------------------------------------------------------------
def flesh(i="395361"):
    return mix((rec(i, long=0.45, b=0.25), 0, 0.6), (rec(i, long=0.45, b=0.25, hi=250), 0, 0.6), (thump(0.3, 140, 42), 0, 0.8))


@sound("hit", 0.85, 0.2, 0.06)
def _():
    clash = ["326838", "326841", "326800", "326782"]
    body = ["395361", "405705", "348243", "338181"]
    return [mix((flesh(b), 0, 0.85), (rec(c, long=0.7, b=0.5), 0, 0.62), (rec("360942", long=0.35, b=0.2), 0.01, 0.45)) for b, c in zip(body, clash)]


@sound("hit-hammer", 1.0, 0.3, 0.05)
def _():
    return [mix((thump(0.7, 120, 30), 0, 1), (rec(m, long=1.0, b=0.7, by=0.62), 0, 0.7), (rec("405705", long=0.5, b=0.3, by=0.8), 0, 0.7), (rec("132929", 0, 1.1, b=0.8), 0.01, 0.35))
            for m in ("146257", "386111")]


@sound("hit-bolt", 1.0, 0.35, 0.05)
def _():
    return mix((rec("242048", 0.74, 1.5, b=1.1), 0, 1), (rec("396240", long=0.6, b=0.4, hi=700), 0, 0.5), (thump(0.6, 110, 32), 0, 0.8))


@sound("hit-fist", 0.95, 0.15, 0.06)
def _():
    return [mix((rec(i, long=0.5, b=0.3, by=0.85), 0, 1), (thump(0.4, 130, 36), 0, 0.9), (rec("403645", long=0.35, b=0.2), 0.02, 0.4)) for i in ("348243", "210897", "395361")]


@sound("hit-claw", 0.85, 0.25, 0.06)
def _():
    return [mix((rec("221678", None, 0.4, b=0.25), 0, 0.8), (flesh(), 0, 0.7), (rec(i, long=0.4, b=0.25), 0.02, 0.6)) for i in ("360942", "148972")]


@sound("hit-staff", 0.8, 0.15, 0.06)
def _():
    return [mix((rec(i, long=0.35, b=0.2, by=0.8), 0, 0.9), (flesh("348243"), 0, 0.8)) for i in ("406276", "173941")]


@sound("hit-water", 0.95, 0.25, 0.05)
def _():
    return mix((rec("326838", long=0.7, b=0.5, by=0.85), 0, 0.5), (flesh(), 0, 0.8), (rec("316744", None, 1.2, b=0.7), 0.02, 0.8))


@sound("hit-scythe", 0.95, 0.35, 0.04)
def _():
    return mix((flesh(), 0, 0.9), (rec("245204", 1.5, 1.2, b=0.9, by=0.8), 0, 0.5), (rec("375532", 0.1, 1.4, b=1, by=0.7), 0, 0.4), (rec("234235", None, 0.4, b=0.25), 0.03, 0.45))


# --- shots ----------------------------------------------------------------------------------
@sound("draw", 0.4, 0.15)
def _():
    return mix((sweep(0.3, 400, 1900, peak=0.7), 0, 0.8), (rec("389170", long=0.3, b=0.15), 0, 0.5))


@sound("draw-bow", 0.5, 0.08, 0.06)
def _():
    return [mix((rec("164494", None, 0.24, a=0.03, b=0.08, by=1.5, hi=250), 0, 0.9), (rec("389170", long=0.2, b=0.1), 0, 0.3)),
            mix((rec("273059", 0.3, 0.24, a=0.03, b=0.08, by=0.6), 0, 0.6), (rec("389170", long=0.2, b=0.1), 0, 0.3))]


@sound("charge", 0.6, 0.3)
def _():
    rise = back(rec("360835", 0.2, 0.42, b=0.3))
    return mix((sweep(0.42, 300, 3800, peak=0.9), 0, 0.8), (rise, 0, 0.5), (shape(rec("341609", long=0.42, a=0.05, b=0.05), (0, 0.2), (0.4, 1)), 0, 0.5))


@sound("arrow", 0.6, 0.12, 0.06)
def _():
    fly = rec("394004", None, 0.5, b=0.25)
    return [mix((rec(i, long=0.4, b=0.2), 0, 1), (fly, 0.05, 0.6)) for i in ("394185", "394178", "394180")]


@sound("spear", 0.6, 0.14, 0.06)
def _():
    return [mix((rec("60030", long=0.5, b=0.25, by=0.75), 0, 1), (rec("426317", long=0.4, b=0.25, by=0.85, hi=900), 0, 0.25)),
            mix((rec("263595", long=0.5, b=0.25, by=0.8), 0, 1), (rec("426317", long=0.4, b=0.25, by=0.8, hi=900), 0, 0.25))]


@sound("throw", 0.6, 0.14, 0.05)
def _():
    # It turns over and over as it flies.
    return [mix(*[(rec(i, long=0.2, b=0.1, by=0.75), k * 0.095, 1 - k * 0.17) for k in range(4)]) for i in ("60013", "60002")]


@sound("bolt", 0.95, 0.35, 0.05)
def _():
    arc = rec("396240", long=0.35, b=0.25, hi=900)
    return [mix((rec(i, s, 1.9, b=1.4), 0, 1), (arc, 0, 0.45), (thump(0.6, 95, 30), 0.01, 0.6)) for i, s in (("242048", 0.74), ("399656", 0.17), ("397952", 0.62))]


@sound("strike", 0.8, 0.2, 0.05)
def _():
    return [mix((flesh(b), 0, 0.8), (rec(c, long=0.6, b=0.4), 0, 0.55), (rec("196563", None, 0.3, b=0.2), 0, 0.5)) for b, c in (("395361", "326841"), ("405705", "326782"))]


@sound("strike-arrow", 0.8, 0.12, 0.06)
def _():
    return [mix((rec("321129", None, 0.45, b=0.25, hi=160), 0, 1), (flesh("348243"), 0, 0.35)), mix((rec("196563", None, 0.4, b=0.2, hi=160), 0, 1), (flesh(), 0, 0.35))]


@sound("strike-hammer", 1.0, 0.3, 0.05)
def _():
    return mix((ALL["hit-hammer"]["make"]()[0], 0, 1), (rec("386116", 0, 0.8, b=0.6, by=0.8), 0, 0.35))


@sound("strike-bolt", 0.9, 0.3, 0.05)
def _():
    return mix((rec("251759", None, 1.3, b=0.9), 0, 0.9), (rec("396240", long=0.7, b=0.5, hi=700), 0, 0.6))


@sound("strike-fire", 0.9, 0.2, 0.05)
def _():
    return [mix((rec("386163", 0, 1.2, b=0.7), 0, 0.9), (thump(0.5, 110, 36), 0, 0.8), (rec("249418", 3, 1.1, a=0.02, b=0.7), 0.03, 0.4)),
            mix((rec("244926", None, 1.2, b=0.7), 0, 0.9), (thump(0.5, 110, 36), 0, 0.8), (flesh(), 0, 0.4))]


@sound("strike-soul", 0.8, 0.5, 0.05)
def _():
    return mix((rec("431980", 0.4, 1.0, b=0.6, by=1.35), 0, 0.7), (thump(0.6, 90, 32), 0, 0.9), (rec("193811", 1, 1, b=0.6), 0, 0.5), (rec("405705", long=0.4, b=0.25), 0, 0.5))


# --- what it does to them ------------------------------------------------------------------------
@sound("hurt", 0.5, 0.15, 0.05)
def _():
    voices = [("399626", None, 1.0), ("242623", None, 0.92), ("252231", None, 0.9), ("242622", None, 0.9)]
    return [mix((rec(i, s, 0.55, b=0.25, by=by), 0.035, 0.8), (rec("234235", None, 0.25, b=0.15), 0, 0.3)) for i, s, by in voices]


@sound("hurt-her", 0.45, 0.2, 0.05)
def _():
    return [mix((rec(i, long=0.5, b=0.25, by=by), 0.03, 0.8), (rec("234235", None, 0.25, b=0.15), 0, 0.3)) for i, by in (("180005", 1.0), ("180005", 1.1))]


@sound("block", 0.75, 0.25, 0.06)
def _():
    return [mix((rec(i, long=0.9, b=0.7), 0, 0.9), (rec(j, long=0.7, b=0.5), 0, 0.5), (thump(0.2, 180, 80), 0, 0.5))
            for i, j in (("386129", "326838"), ("386111", "326841"), ("340566", "326800"))]


@sound("block-baldr", 0.7, 0.5)
def _():
    return mix((rec("273886", 0, 1.6, b=1.2, by=1.5), 0, 0.8), (rec("386129", 0, 0.7, b=0.5), 0, 0.4), (run(CELESTA, [86, 93], 0.03, 0.8), 0, 0.4))


@sound("fall", 0.6, 0.3, 0.03)
def _():
    return [mix((rec(i, s, 0.9, b=0.5, by=by), 0, 0.9), (sweep(0.5, 700, 160, peak=0.6), 0.05, 0.35)) for i, s, by in (("396799", None, 0.95), ("171758", None, 1.0), ("345450", None, 0.92))]


@sound("fall-her", 0.55, 0.4, 0.03)
def _():
    return mix((rec("377736", None, 0.9, b=0.5), 0, 0.9), (sweep(0.5, 800, 180, peak=0.6), 0.05, 0.35))


@sound("down", 0.95, 0.3, 0.05)
def _():
    # A statue meets the board.
    return [mix((thump(0.8, 90, 28), 0, 1), (rec(i, None, 0.8, b=0.5), 0, 0.7), (rec("132929", 0.6, 1.4, a=0.02, b=1, hi=150), 0.03, 0.45), (rec("431156", 0.3, 0.6, b=0.4), 0.02, 0.2))
            for i in ("346692", "346693")]


@sound("crush", 0.85, 0.25, 0.06)
def _():
    return [mix((rec("132929", 0, 1.3, b=0.9, by=1.15), 0, 0.8), (rec("234235", None, 0.5, b=0.3), 0, 0.5), (rec("263931", None, 0.9, b=0.5, by=0.8), 0.02, 0.6)),
            mix((rec("263920", None, 1.2, b=0.7, by=0.75), 0, 0.9), (rec("403642", None, 0.4, b=0.2, by=0.8), 0, 0.5), (thump(0.4, 110, 40), 0, 0.6))]


@sound("perish", 0.5, 0.6, 0.02)
def _():
    return mix((chord(CHOIR, [62, 69, 74], long=1.1, force=90, roll=0.06), 0, 0.7), (rec("360835", 0.2, 1.8, a=0.1, b=1.2), 0.05, 0.5), (sweep(1.6, 700, 5000, peak=0.4), 0, 0.3))


@sound("heal", 0.55, 0.45, 0.0)
def _():
    return mix((rec("415438", None, 1.2, b=0.6), 0, 0.6), (run(HARP, [62, 66, 69, 74, 78], 0.05, 1), 0, 0.7), (rec("423492", 0.2, 1.8, a=0.1, b=1.2), 0, 0.3))


@sound("rise", 0.6, 0.45, 0.0)
def _():
    return mix((chord(CHOIR, [50, 57, 62, 66], long=1.2, force=105, roll=0.12), 0, 0.8), (chord(HORN, [50, 57], long=1.1, force=80), 0.05, 0.4), (back(rec("375532", 0.1, 0.6, b=0.5)), 0, 0.3))


@sound("poison", 0.6, 0.15, 0.06)
def _():
    return [mix((rec("332658", 2, 0.9, a=0.02, b=0.4), 0, 0.9), (rec("405753", None, 1.0, a=0.05, b=0.6, by=1.1), 0, 0.4)),
            mix((rec("352904", 2, 0.9, a=0.02, b=0.4), 0, 0.9), (rec("406089", None, 1.0, a=0.05, b=0.6), 0, 0.35))]


@sound("chain", 0.65, 0.2, 0.05)
def _():
    return [rec("386213", None, 0.75, b=0.35), mix((rec("386213", None, 0.7, b=0.35, by=0.9), 0, 0.9), (rec("386173", None, 0.6, b=0.3), 0.02, 0.5))]


@sound("chain-hades", 0.75, 0.35, 0.03)
def _():
    return mix((rec("386172", None, 1.1, b=0.5, by=0.85), 0, 0.8), (rec("386213", None, 0.9, b=0.5, by=0.75), 0.08, 0.7), (sweep(0.9, 140, 420, peak=0.5), 0, 0.6))


@sound("snap", 0.8, 0.2, 0.05)
def _():
    return [mix((rec(i, None, 0.6, b=0.4), 0, 0.9), (rec("394099", None, 0.25, b=0.15), 0, 0.4), (thump(0.2, 160, 60), 0, 0.6)) for i in ("340552", "386113")]


@sound("trap", 0.65, 0.2, 0.05)
def _():
    return mix((rec("386173", None, 0.6, b=0.35), 0, 0.7), (rec("340576", None, 0.6, b=0.35), 0, 0.7), (thump(0.3, 100, 48), 0, 0.4))


@sound("ice", 0.75, 0.3, 0.04)
def _():
    return mix((rec("263931", None, 1.1, b=0.6, hi=200), 0, 0.9), (rec("342546", None, 0.9, b=0.5), 0.1, 0.6), (rec("349905", 0.1, 1.2, b=0.8), 0.02, 0.45), (rec("145578", 0.4, 1.2, a=0.05, b=0.8), 0.03, 0.3))


@sound("break", 0.7, 0.2)
def _():
    return ALL["crush"]["make"]()


# --- the world ------------------------------------------------------------------------------------
@sound("crash", 0.85, 0.25, 0.08)
def _():
    return [mix((rec("132929", 0, 1.8, b=1.2, by=0.95), 0, 0.7), (rec("132929", 0.9, 1.5, a=0.02, b=0.9, hi=250), 0.05, 0.8), (thump(0.6, 90, 30), 0, 0.8)),
            mix((rec("263920", None, 1.5, b=0.9, by=0.6), 0, 0.8), (rec("264031", 0, 1.4, b=1), 0, 0.7)),
            mix((rec("263925", None, 1.5, b=0.9, by=0.8), 0, 0.9), (rec("164764", 2, 1.3, a=0.03, b=0.9), 0.05, 0.6), (rec("372086", None, 1.3, b=1), 0, 0.5))]


@sound("base", 0.95, 0.35, 0.05)
def _():
    return [mix((rec(i, None, 1.9, b=1.4), 0, 0.8), (rec("132929", 0.1, 1.9, b=1.3, by=0.8), 0.02, 0.6), (thump(0.8, 85, 27), 0, 0.9)) for i in ("251759", "264031")]


@sound("boom", 0.95, 0.35, 0.05)
def _():
    return [mix((rec("251759", None, 1.6, b=1.1), 0, 1), (thump(0.8, 100, 28), 0, 0.8)), mix((rec("430977", 0, 1.8, b=1.2), 0, 0.9), (rec("386163", 0, 1, b=0.6), 0, 0.5))]


@sound("quake", 0.95, 0.3, 0.0, wide=True)
def _():
    rumble = low(rec("96080", 2, 2.6, a=0.25, b=1.4, by=0.6), 260)
    return mix((even(rumble), 0, 1), (rec("263925", None, 2.4, a=0.2, b=1.2, by=0.45), 0.05, 0.5), (sweep(2.2, 60, 45, peak=0.3), 0, 0.8))


@sound("quake-columns", 0.75, 0.25, 0.04)
def _():
    # A column pushes its way out of the ground.
    return mix((rec("263925", 1, 0.65, a=0.05, b=0.15, by=0.4), 0, 0.9), (low(rec("96080", 2, 0.7, a=0.1, b=0.2, by=0.6), 300), 0, 0.8), (rec("399449", 0.1, 0.6, a=0.05, b=0.2, by=0.5, lo=1500), 0, 0.4))


@sound("fire", 0.7, 0.2)
def _():
    return mix((rec("186374", None, 1.9, a=0.03, b=1), 0, 0.8), (rec("249418", 2, 1.8, a=0.1, b=1), 0, 0.5), (sweep(0.9, 180, 700, peak=0.25), 0, 0.5))


@sound("clang", 0.65, 0.3, 0.05)
def _():
    return [mix((rec(i, 0, 1.1, b=0.9), 0, 0.9), (rec("431156", 0.3, 0.4, b=0.3), 0, 0.25), (thump(0.2, 150, 70), 0, 0.4)) for i in ("386129", "386116")]


@sound("forge", 0.8, 0.25, 0.03)
def _():
    return [mix((rec(i, 0, 1.0, b=0.8), 0, 1), (rec("405753", None, 0.8, a=0.02, b=0.6), 0.04, 0.15)) for i in ("386122", "386119", "386116")]


@sound("growl", 0.75, 0.3, 0.03)
def _():
    return mix((rec("270383", 2.3, 1.0, a=0.03, b=0.5, by=0.75, hi=80), 0, 0.9), (rec("20208", None, 1.0, a=0.1, b=0.5), 0, 0.5))


@sound("gulp", 0.8, 0.3, 0.03)
def _():
    return mix((rec("320139", 1.6, 0.4, b=0.2, by=0.6), 0, 0.9), (thump(0.4, 170, 45), 0.02, 0.6), (rec("345731", None, 0.9, a=0.02, b=0.5, by=0.8), 0.22, 0.6), (rec("234235", None, 0.3, b=0.15), 0, 0.4))


@sound("laugh", 0.65, 0.4, 0.04)
def _():
    return [rec("318838", None, 1.5, b=0.5, by=1.1), rec("332627", None, 1.5, b=0.5, by=1.05)]


@sound("magic", 0.55, 0.45)
def _():
    return mix((rec("349201", 0.1, 1.4, b=0.8), 0, 0.7), (rec("360835", 0.2, 1.4, b=0.9), 0, 0.5))


@sound("magic-asclepius", 0.6, 0.4)
def _():
    # The snakes of his staff.
    return mix((rec("406089", None, 0.9, a=0.05, b=0.5, by=1.1), 0, 0.5), (rec("387215", None, 0.7, a=0.05, b=0.4, by=1.3), 0, 0.25), (run(HARP, [57, 62, 66, 69, 74, 78, 81], 0.07, 0.9), 0.05, 0.8))


# --- cards and the great powers ---------------------------------------------------------------------
@sound("power", 0.7, 0.4, 0.0)
def _():
    return mix((rec("430977", 0, 1.3, b=1), 0, 0.7), (rec("375532", 0.1, 1.6, b=1.2), 0, 0.4))


@sound("power-norse", 0.7, 0.4, 0.0)
def _():
    return mix((drum(36), 0, 1), (drum(38), 0.17, 0.7), (norse(1.0, 100), 0.05, 0.7), (rec("275281", None, 1.1, b=0.5), 0.05, 0.25))


@sound("power-greek", 0.7, 0.4, 0.0)
def _():
    return mix((greek(1.0), 0, 0.9), (chord(TIMPANI, [38], long=1, force=110), 0, 0.6), (rec("375532", 0.1, 1.5, b=1.2), 0, 0.25))


@sound("invoke", 0.7, 0.4, 0.0)
def _():
    return mix((sweep(0.8, 300, 4000, peak=0.9), 0, 0.5), (norse(1.5), 0, 0.7), (chord(CHOIR, [50, 57, 62], long=1.5), 0, 0.5))


@sound("thunderbolt", 1.15, 0.4, 0.0, wide=True)
def _():
    return mix((rec("242048", 0.74, 3.6, b=2.4), 0, 1), (rec("399656", 0.15, 3.4, b=2.2), 0.05, 0.8, -0.4), (rec("397952", 0.62, 3.4, b=2.4), 0.13, 0.6, 0.4), (rec("396240", long=0.7, b=0.5, hi=700), 0, 0.4), (thump(1.1, 90, 25), 0.01, 0.9), long=3.7)


@sound("valkyrie", 0.8, 0.4, 0.0, wide=True)
def _():
    # They ride to Wagner, of course (1870, so it is everybody's now).
    e = 0.115
    bars = [(47, 42), (50, 47), (54, 50)]
    score = []
    for i, (lo, pick) in enumerate(bars[:2]):
        up = {47: 50, 50: 54}[lo]
        at = i * 7.5 * e
        score += [(at, lo, 1.4 * e, 115), (at + 1.5 * e, pick, 0.5 * e, 95), (at + 2 * e, lo, 0.95 * e, 110), (at + 3 * e, up, 2.8 * e, 122), (at + 6 * e, lo, 1.4 * e, 110)]
    score += [(15 * e, 54, 1.4 * e, 118), (16.5 * e, 50, 0.5 * e, 100), (17 * e, 54, 0.95 * e, 112), (18 * e, 57, 8 * e, 127)]
    horns = mix((notes(HORN, [(a, k + 12, d, f) for a, k, d, f in score], 4), 0, 0.8), (notes(TROMBONE, score, 4), 0, 1), (notes(TREMOLO, [(0, 66, 2, 90), (0, 71, 2, 90), (2.07, 69, 1.2, 100), (2.07, 74, 1.2, 100)], 4), 0, 0.35))
    ride = rec("392235", 0.3, 3.2, a=0.3, b=1.4, hi=120)
    wings = rec("280205", None, 2, a=0.05, b=0.8, by=0.8)
    return mix((horns, 0, 1), (ride, 0, 0.4), (wings, 0.05, 0.35), (rec("347036", None, 1.3, b=0.6), 0.15, 0.22, 0.4), long=3.8)


@sound("berserk", 0.8, 0.35, 0.0, wide=True)
def _():
    shouts = [("249807", 0, 0.9, 0), ("104035", 0.06, 0.45, -0.6), ("340363", 0.1, 0.4, 0.6), ("243380", 0.04, 0.4, 0.3)]
    war = notes(TAIKO, [(0, 36, 0.5, 127), (0.25, 38, 0.4, 110), (0.375, 38, 0.4, 110), (0.5, 36, 0.5, 127), (0.75, 38, 0.4, 115), (1, 36, 1, 127)], 2.2)
    return mix((war, 0, 1), *[(rec(i, None, 1.5, a=0.02, b=0.7, by=0.85), at, g, p) for i, at, g, p in shouts], (rec("270383", 2.3, 1.3, b=0.6, by=0.75, hi=80), 0.05, 0.4), (rec("346685", 0.1, 2, a=0.05, b=0.9, by=0.85, hi=200), 0, 0.5), long=2.2)


@sound("pipes", 0.75, 0.45, 0.0)
def _():
    tune = [(0, 74), (0.13, 76), (0.26, 78), (0.39, 81), (0.65, 78), (0.78, 76), (0.91, 78), (1.04, 74)]
    return mix((notes(PANFLUTE, [(a, k, 0.16 if a < 1 else 0.9, 105) for a, k in tune], 2.4), 0, 1), (notes(PANFLUTE, [(a, k - 12, 0.16 if a < 1 else 0.9, 70) for a, k in tune], 2.4), 0.02, 0.35), (sweep(1.6, 600, 1500, peak=0.5), 0, 0.15))


@sound("gjallerhorn", 0.75, 0.6, 0.0, wide=True)
def _():
    call = mix((notes(HORN, [(0, 45, 0.5, 115), (0.45, 52, 2, 127)], 3.2), 0, 1), (notes(TUBA, [(0, 33, 0.5, 115), (0.45, 40, 2, 127)], 3.2), 0, 0.8), (notes(TROMBONE, [(0.02, 45, 0.45, 110), (0.47, 52, 2, 125)], 3.2), 0, 0.8))
    return mix((drive(call, 2.2), 0, 1), (back(call)[:1], 0, 0), long=3.2)


# --- how each god arrives ------------------------------------------------------------------------------
def arrival(name, *extra, base=None, loud=0.75, room=0.35, long=2.7):
    """A god's own sounds over the call of its people. It touches down at 0.76 s."""

    def make():
        parts = [p() if callable(p) else p for p in extra]
        call = {"norse": lambda: mix((norse(1.5, 95), 0, 0.5), (drum(36), 0.74, 0.5)), "greek": lambda: mix((greek(1.4, 90), 0, 0.55), (drum(45, 80), 0.74, 0.25))}[base]()
        return mix((call, 0, 0.26), (sweep(0.76, 350, 3600, peak=0.92), 0, 0.1), *parts, long=long)

    ALL[f"invoke-{name}"] = dict(make=make, loud=loud, room=room, bend=0.0, wide=False)


def of(i, start=None, long=1.6, at=0.0, gain=0.8, **more):
    more.setdefault("b", min(0.8, long / 2))
    return lambda: (rec(i, start, long, **more), at, gain)


# Norse
arrival("thor", of("399656", 0.15, 2, at=0.7, gain=1.0, b=1.4), of("146257", 0, 1.2, at=0.74, by=0.7, gain=0.6), of("96080", 2, 0.9, a=0.3, by=0.8, gain=0.4), base="norse", loud=0.95)
arrival("odin", of("389609", 1.1, 1.9, by=0.9, gain=0.9, hi=300), of("378334", 0.8, 1.7, at=0.7, a=0.1, gain=0.35, hi=200), base="norse")
arrival("loki", of("332627", None, 1.6, at=0.6, by=1.1, gain=0.9), of("267887", None, 0.9, at=0.05, gain=0.7), of("249418", 2, 1.6, at=0.2, a=0.2, gain=0.3), base="norse")
arrival("baldr", of("423491", 0.1, 2.4, a=0.1, b=1.4, gain=0.8), lambda: (chord(CHOIR, [62, 66, 69, 74], long=1.7, force=100, roll=0.1), 0, 0.8), base="norse")
arrival("freyr", of("233178", 2.0, 0.9, by=0.85, gain=0.6), of("388072", 1.0, 1.9, at=0.3, a=0.1, gain=0.5, hi=1200), of("324410", 0.3, 1.3, at=0.62, gain=0.7), base="norse")
arrival("tyr", of("378334", 0.8, 2, a=0.08, b=0.9, gain=0.95, hi=200), of("245204", 1.5, 1.2, at=0.6, gain=0.5), base="norse")
arrival("hel", of("431980", 0.0, 2.2, a=0.05, b=1, by=0.9, gain=0.9), of("327771", 5.4, 2.3, a=0.3, b=1, gain=0.45, hi=180), base="norse", room=0.6)
arrival("heimdallr", lambda: (drive(notes(HORN, [(0, 50, 0.35, 120), (0.35, 57, 1.3, 127)], 2.2), 1.8), 0, 1), of("324410", 0.3, 1, at=0.7, gain=0.5), base="norse", room=0.5)
arrival("hodr", of("327771", 5.4, 2.4, a=0.2, b=1.2, gain=0.9, hi=180), of("342546", 0.8, 1, at=0.6, gain=0.6), base="norse")
arrival("idunn", of("388072", 1.0, 2.3, a=0.05, b=1.1, gain=0.9, hi=1200), lambda: (run(HARP, [62, 65, 69, 74, 77, 81], 0.09, 1.1), 0.1, 0.55), base="norse")
arrival("vidar", of("53760", 0.0, 1.5, by=0.85, gain=0.8), of("332668", None, 0.7, at=0.74, by=0.6, gain=1), of("234235", None, 0.6, at=0.78, gain=0.4), base="norse")
arrival("magni", of("146257", 0, 1.4, at=0.72, by=0.7, gain=0.9), of("132929", 0, 1.8, at=0.74, gain=0.8), of("96080", 2, 1.2, a=0.2, by=0.8, gain=0.5), base="norse", loud=0.9)
# Greek
arrival("zeus", of("242048", 0.74, 2.3, at=0.7, b=1.5, gain=1.1), of("341609", None, 0.7, at=0.3, a=0.2, b=0.2, gain=0.5), of("96078", 4.2, 1.2, a=0.2, gain=0.5), base="greek", loud=1.0)
arrival("ares", lambda: (notes(TAIKO, [(0, 36, 0.4, 120), (0.19, 38, 0.3, 105), (0.38, 36, 0.4, 120), (0.57, 38, 0.3, 110), (0.76, 36, 1, 127)], 1.8), 0, 0.7), of("249807", 0.4, 1.4, at=0.3, by=0.92, gain=0.8), of("346685", 0.1, 2, a=0.2, by=0.9, gain=0.5, hi=200), of("386163", 0, 1.2, at=0.74, gain=0.5), base="greek", loud=0.9)
arrival("asclepius", of("406089", 0.8, 1.7, a=0.1, gain=0.7), of("360835", 0.2, 1.8, at=0.4, gain=0.4), base="greek", loud=0.52)
arrival("athena", of("398734", 0.4, 1.9, gain=0.95, hi=200), of("386129", 0, 1.2, at=0.74, gain=0.5), base="greek")
arrival("kronos", of("323626", 0.1, 1.9, by=0.8, gain=0.9, hi=250), of("76405", 0, 2.1, at=0.7, by=0.7, b=1.4, gain=0.8), base="greek", room=0.5)
arrival("hades", of("326743", 2.6, 1.7, at=0.1, a=0.1, by=0.75, gain=0.8), of("193810", 2, 2.2, a=0.2, b=1, by=0.85, gain=0.5), of("386213", None, 1.1, at=0.6, by=0.8, gain=0.6), base="greek", room=0.6)
arrival("apollo", of("415436", None, 2.2, b=1.2, gain=0.9), of("267887", None, 1, at=0.65, gain=0.5), lambda: (chord(CHOIR, [66, 69, 74, 78], long=1.4), 0.3, 0.4), base="greek")
arrival("hephaestus", of("386122", 0, 1.2, at=0.0, gain=0.9), of("386119", 0, 1.2, at=0.36, gain=0.9), of("386122", 0, 1.4, at=0.74, by=0.92, gain=1.1), of("405753", None, 1.5, at=0.85, gain=0.35), base="greek")
arrival("heracles", of("270383", 2.3, 2.0, by=0.97, a=0.05, b=0.8, gain=1.1, hi=80), of("332668", None, 0.7, at=0.74, by=0.6, gain=0.6), base="greek")
arrival("hermes", of("146328", 0.0, 1.3, gain=1.0, hi=150), lambda: (sweep(0.5, 900, 6000, peak=0.6), 0.3, 0.5), lambda: (run(73, [74, 78, 81, 86, 90], 0.07, 0.25, 100), 0.4, 0.5), base="greek")
arrival("artemis", of("399186", 0.4, 1.6, a=0.08, gain=0.7), of("394178", 0, 0.5, at=0.68, gain=1), of("394004", None, 0.6, at=0.72, gain=0.7), base="greek")
arrival("poseidon", of("376799", None, 2.5, a=0.1, b=1.2, gain=0.7), of("280220", None, 1.7, at=0.72, gain=1), lambda: (sweep(0.9, 180, 1200, peak=0.8), 0, 0.6), base="greek", loud=0.9)
