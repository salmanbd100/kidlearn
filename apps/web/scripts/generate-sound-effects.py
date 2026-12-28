#!/usr/bin/env python3
"""Synthesises the Student Portal's wordless sound effects (FR-ACT-05).

Every note is drawn here, so there is no third-party recording to license. Needs only Python and
ffmpeg. Run from anywhere:

    python3 apps/web/scripts/generate-sound-effects.py

All the tuned sounds share C major, because an effect may overlap the cheer before it.
"""

import math
import random
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

RATE = 44100
AUDIO = Path(__file__).resolve().parent.parent / "public" / "audio"

NOTES = {name: 60 + i for i, name in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(note: str) -> float:
    midi = NOTES[note[:-1]] + 12 * (int(note[-1]) - 4)
    return 440.0 * 2 ** ((midi - 69) / 12)


# (frequency ratio, level, decay speed) per partial.
BELL = [(1, 1.0, 1.0), (2, 0.35, 1.6), (3.01, 0.18, 2.4), (5.4, 0.06, 4.0)]
MARIMBA = [(1, 1.0, 1.0), (3.9, 0.22, 4.0), (9.2, 0.05, 8.0)]
HORN = [(1, 1.0, 1.0), (2, 0.55, 1.1), (3, 0.32, 1.3), (4, 0.16, 1.6), (5, 0.08, 2.0)]


class Clip:
    def __init__(self, seconds: float):
        self.samples = [0.0] * int(seconds * RATE)
        self.random = random.Random(7)

    def note(self, at, note, length=0.5, level=0.5, voice=BELL, glide=0.0, attack=0.004):
        """`glide` is how many semitones the pitch has moved by the end of the note."""
        base = hz(note) if isinstance(note, str) else note
        start, count = int(at * RATE), int(length * RATE)
        phase = 0.0
        for i in range(min(count, len(self.samples) - start)):
            t = i / RATE
            phase += 2 * math.pi * base * 2 ** (glide * i / count / 12) / RATE
            envelope = min(1.0, t / attack) * min(1.0, (count - i) / (0.02 * RATE))
            value = sum(a * math.exp(-5 * d * t / length) * math.sin(r * phase) for r, a, d in voice)
            self.samples[start + i] += level * envelope * value
        return self

    def swish(self, at, length, level, low, high):
        """Band-limited noise whose brightness sweeps from `low` to `high` Hz: a page, a sparkle tail."""
        start, count = int(at * RATE), int(length * RATE)
        slow = fast = 0.0
        for i in range(min(count, len(self.samples) - start)):
            cutoff = low + (high - low) * i / count
            k = 1 - math.exp(-2 * math.pi * cutoff / RATE)
            noise = self.random.uniform(-1, 1)
            fast += k * (noise - fast)
            slow += 0.25 * k * (fast - slow)
            self.samples[start + i] += level * math.sin(math.pi * i / count) ** 2 * (fast - slow)
        return self

    def save(self, name: str, peak: float):
        top = max(abs(s) for s in self.samples)
        data = b"".join(struct.pack("<h", int(32767 * peak * s / top)) for s in self.samples)
        out = AUDIO / f"{name}.mp3"
        out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix=".wav") as raw:
            with wave.open(raw.name, "wb") as wav:
                wav.setparams((1, 2, RATE, 0, "NONE", ""))
                wav.writeframes(data)
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-i", raw.name, "-map_metadata", "-1",
                 "-fflags", "+bitexact", "-b:a", "64k", str(out)],
                check=True,
            )


def run(clip, start, step, notes, **options):
    for i, note in enumerate(notes):
        clip.note(start + i * step, note, **options)
    return clip


def fanfare(seconds: float) -> Clip:
    """Ta-da-da-DAAA, then a sparkle."""
    clip = run(Clip(seconds), 0, 0.13, ["G4", "G4", "G4"], length=0.16, level=0.4, voice=HORN, attack=0.012)
    for note in ("C4", "E4", "G4", "C5"):
        clip.note(0.4, note, length=1.3, level=0.3, voice=HORN, attack=0.015)
    return run(clip, 0.55, 0.07, ["C6", "E6", "G6", "C7", "G6", "C7", "E7"], length=0.6, level=0.16)


def main():
    # Correct answer: bright and short, three so none is heard six times running.
    run(Clip(0.8), 0, 0.08, ["C5", "E5", "G5", "C6"], length=0.5).save("feedback/cheer-1", 0.5)
    run(Clip(0.8), 0, 0.12, ["G5", "C6"], length=0.6).save("feedback/cheer-2", 0.5)
    run(Clip(0.8), 0, 0.07, ["E5", "G5", "C6", "E6"], length=0.45).save("feedback/cheer-3", 0.5)

    # Wrong answer: soft wooden notes, never a buzzer. Nothing here should sound like failing.
    retries = [
        run(Clip(0.6), 0, 0.15, ["E4", "D4"], length=0.4, voice=MARIMBA),
        Clip(0.6).note(0, "G4", length=0.45, voice=MARIMBA, glide=-4),
        run(Clip(0.6), 0, 0.12, ["D4", "C4", "D4"], length=0.3, voice=MARIMBA),
    ]
    for locale in ("en", "bn"):
        for number, clip in enumerate(retries, 1):
            clip.save(f"feedback/retry-{locale}-{number}", 0.35)

        fanfare(2.0).save(f"feedback/celebration-{locale}", 0.6)

        streak = run(Clip(1.6), 0, 0.12, ["C5", "D5", "E5", "G5", "C6"], length=0.4, voice=MARIMBA)
        for note in ("C5", "E5", "G5", "C6"):
            streak.note(0.65, note, length=0.9, level=0.35)
        streak.save(f"feedback/streak-{locale}", 0.5)

        # Rises like a question: a locked friend is something to look forward to.
        run(Clip(0.7), 0, 0.16, ["G4", "B4"], length=0.45, voice=MARIMBA).save(f"feedback/locked-{locale}", 0.35)
        run(Clip(0.8), 0, 0.18, ["E5", "C5", "G4"], length=0.4, voice=MARIMBA).save(f"feedback/oops-{locale}", 0.35)

    # Spread across the coin count-up's 1.2 seconds.
    coins = Clip(1.4)
    for i in range(7):
        coins.note(i * 0.15, "B5", length=0.09, level=0.3)
        coins.note(i * 0.15 + 0.05, "E6", length=0.35, level=0.4)
    coins.save("feedback/coin-1", 0.4)

    unlock = run(Clip(1.6), 0, 0.055, ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6"], length=0.6, level=0.35)
    unlock.swish(0.3, 1.0, 0.25, 4000, 11000)
    for note in ("C6", "E6", "G6"):
        unlock.note(0.55, note, length=1.0, level=0.3)
    unlock.save("feedback/unlock-1", 0.5)

    # Effects that play over narration, so they stay quiet.
    Clip(0.12).note(0, 520.0, length=0.09, voice=[(1, 1.0, 1.0)], glide=9).save("sfx/tap", 0.2)
    Clip(0.3).swish(0, 0.26, 1.0, 900, 5000).save("sfx/page", 0.25)
    for number, note in enumerate(("C6", "E6", "G6"), 1):
        Clip(0.6).note(0, note, length=0.5).note(0.03, note[0] + "7", length=0.3, level=0.15).save(f"sfx/star-{number}", 0.4)

    win = run(Clip(1.4), 0, 0.1, ["C5", "E5", "G5"], length=0.4)
    for note in ("C5", "E5", "G5", "C6"):
        win.note(0.32, note, length=1.0, level=0.35)
    win.save("sfx/win", 0.5)
    fanfare(2.0).save("sfx/celebrate", 0.55)


if __name__ == "__main__":
    main()
