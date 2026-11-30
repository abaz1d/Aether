"""Score + procedural foley + Kokoro voiceover -> mix.wav"""
import json
import os
import sys
import numpy as np
import soundfile as sf
import soxr

LIB = os.environ.get("LIB", "/Users/traspac/lemo-opuscar")
sys.path.insert(0, LIB)
from core.audio.sfx import SR, add, bp, click as sclick, compress, hp, limit, lp, noise, whoosh

HERE = os.path.dirname(os.path.abspath(__file__))
EVJ = json.load(open(os.path.join(HERE, "events.json")))
E = EVJ["ev"]
DUR = EVJ["dur"]
rng = np.random.default_rng(42)
NS = int((DUR + 1.5) * SR)
B = 60.0 / 104.0


def tt(d):
    return np.arange(int(round(d * SR))) / SR


def hz(midi):
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def pulse(f, d, duty=0.25, vol=1.0, att=0.004, rel=0.05):
    t = tt(d)
    if len(t) == 0:
        return np.zeros(0, np.float32)
    ph = np.cumsum(np.full(len(t), float(f))) / SR
    x = np.zeros(len(t))
    for k in range(1, 18):
        if f * k >= 15000:
            break
        x += (np.sin(np.pi * k * duty) / k) * np.cos(2 * np.pi * k * (ph - duty / 2))
    e = np.minimum(1, t / att) * np.minimum(1, (d - t) / rel).clip(0)
    return (x * e * vol * 0.45).astype(np.float32)


def epiano(f, d, vol=0.4):
    t = tt(d)
    if len(t) == 0:
        return np.zeros(0, np.float32)
    x = (
        np.sin(2 * np.pi * f * t) * 0.65
        + np.sin(2 * np.pi * f * 2 * t) * 0.25 * np.exp(-t / 0.25)
        + np.sin(2 * np.pi * f * 3 * t) * 0.1 * np.exp(-t / 0.12)
    )
    e = np.minimum(1, t / 0.008) * np.exp(-t / max(0.15, d * 0.55))
    return (x * e * vol).astype(np.float32)


def bass_note(f, d, vol=0.55):
    t = tt(d)
    if len(t) == 0:
        return np.zeros(0, np.float32)
    # Include 2nd & 3rd harmonics so low end speaks cleanly on small speakers
    x = (
        np.sin(2 * np.pi * f * t) * 0.6
        + np.sin(2 * np.pi * f * 2 * t) * 0.28
        + np.sin(2 * np.pi * f * 3 * t) * 0.12
    )
    e = np.minimum(1, t / 0.01) * np.exp(-t / max(0.12, d * 0.6))
    return (x * e * vol).astype(np.float32)


def hat(v=0.22):
    d = 0.07
    x = hp(rng.standard_normal(int(d * SR)), 6500)
    t = tt(d)[: len(x)]
    return (x * np.exp(-t / 0.015) * v).astype(np.float32)


def kick(v=0.7):
    d = 0.22
    t = tt(d)
    f = 135 * np.exp(-t * 22) + 46
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.07) * v).astype(np.float32)


def pop_fx(v=0.5, f0=520, f1=980):
    d = 0.11
    t = tt(d)
    f = f0 * (f1 / f0) ** np.minimum(1, t / 0.05)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.035) * v).astype(np.float32)


# Music score (two resolutions: warm Rhodes/bass + Lumi's 8-bit chiptune motif)
band = np.zeros((NS, 2), np.float32)
chip = np.zeros((NS, 2), np.float32)

# Cmaj9 -> Am9 -> Fmaj9 -> G6 progression
CHORDS = [
    (48, [60, 64, 67, 71, 74]),
    (45, [57, 60, 64, 67, 71]),
    (41, [57, 60, 64, 67]),
    (43, [59, 62, 64, 67]),
]

n_beats = int(DUR / B)
for n in range(n_beats):
    t = n * B
    # Silence pocket right before "Keep it" click (32.3 - 34.8s)
    if 32.3 <= t < 34.8:
        continue
    bar = (n // 4) % 4
    bi = n % 4
    root, notes = CHORDS[bar]

    if bi == 0:
        for idx, m in enumerate(notes):
            add(band, epiano(hz(m), B * 3.4, 0.24), t + idx * 0.02, 1.0, -0.25 + idx * 0.1)
    if t >= 11.5:
        if bi in (0, 2):
            add(band, bass_note(hz(root), B * 0.9, 0.48), t, 1.0, 0.0)
            add(band, kick(0.65), t, 1.0, 0.0)
        add(band, hat(0.18), t, 1.0, 0.25)
        add(band, hat(0.12), t + B * 0.5, 1.0, 0.25)

    # Chiptune arpeggio sparkles in Chapters 1 & 3
    if (t < 11.0 or t >= 35.2) and bi in (1, 3):
        m = notes[(n + 1) % len(notes)] + 12
        add(chip, pulse(hz(m), B * 0.35, 0.25, 0.16), t, 1.0, 0.3)

# Warm shimmer chord on Keep-it dark reveal (t = 35.1)
for idx, m in enumerate([48, 60, 64, 67, 71, 74, 79]):
    add(band, epiano(hz(m), 3.6, 0.3), 35.08 + idx * 0.03, 1.0, -0.3 + idx * 0.1)

music = band + chip

# Foley from events.json
fx = np.zeros((NS, 2), np.float32)
for e in E:
    t0 = e["t"]
    tp = e["type"]
    if tp == "click":
        add(fx, sclick(1.0, 0.8), t0, 0.55, 0.05)
    elif tp == "pop":
        add(fx, pop_fx(0.4), t0, 1.0, 0.15)
    elif tp == "jump":
        add(fx, pulse(340, 0.12, 0.25, 0.18), t0, 1.0, 0.1)
    elif tp == "land":
        add(fx, pulse(120, 0.06, 0.5, 0.22 * e.get("v", 0.6)), t0, 1.0, 0.0)
    elif tp == "wipe":
        add(fx, whoosh(0.45, 0.32), max(0.0, t0 - 0.05), 1.0, 0.0)
    elif tp == "enter":
        add(fx, sclick(1.2, 0.9), t0, 0.55, 0.0)
    elif tp == "hit":
        add(fx, kick(0.85), t0, 1.0, 0.0)
    elif tp == "darkon":
        add(fx, whoosh(0.9, 0.28), t0, 1.0, 0.0)
    elif tp == "merge":
        for k, m in enumerate([72, 76, 79, 84]):
            add(fx, epiano(hz(m), 0.7, 0.28), t0 + k * 0.06, 1.0, -0.2 + k * 0.12)

# Voiceover + sidechain ducking
vo = np.zeros((NS, 2), np.float32)
for e in E:
    if e["type"] != "vo":
        continue
    wav_path = os.path.join(HERE, "voices", f"{e['id']}.wav")
    if not os.path.exists(wav_path):
        continue
    y, sr = sf.read(wav_path, dtype="float32")
    if y.ndim > 1:
        y = y.mean(1)
    y = soxr.resample(y, sr, SR).astype(np.float32)
    y = compress(y, 0.3, 3.0)
    add(vo, y, e["t"], 1.0, 0.0)

env = np.abs(vo[:, 0])
k_len = int(0.14 * SR)
env = np.convolve(env, np.ones(k_len) / k_len, "same")
if env.max() > 0:
    env = np.clip(env / (env.max() * 0.25), 0, 1)
music *= (1 - 0.62 * env)[:, None]

music = music / (np.abs(music).max() + 1e-9) * 0.38
fx = fx / (np.abs(fx).max() + 1e-9) * 0.40
vo = vo / (np.abs(vo).max() + 1e-9) * 0.92

mix = music + fx + vo
fade = np.ones(NS)
fo = int(1.0 * SR)
end = int(DUR * SR)
fade[end - fo : end] = np.linspace(1, 0, fo)
fade[end:] = 0
mix = limit(mix * fade[:, None], 0.95)
sf.write(os.path.join(HERE, "mix.wav"), mix[: int((DUR + 0.1) * SR)], SR)
print("mix.wav written:", round(DUR, 2), "s")
