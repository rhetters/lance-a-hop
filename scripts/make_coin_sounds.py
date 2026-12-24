"""Cuts the coin sounds in src/sounds from four recordings of real coins (CB Sound Design, Essential
Sounds Vol.01 Coins, in the Sonniss GDC 2023 bundle, royalty-free).

    python scripts/make_coin_sounds.py "<folder with the four recordings>"

Everything plays a little slower than recorded, which makes small change sound like heavy gold.
"""
import pathlib, sys, wave
import numpy as np

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'sounds'
R = 48000


def read(name):
    w = wave.open(str(SRC / name))
    n = w.getsampwidth()
    b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, n).astype(np.int32)
    a = sum(b[:, i] << (32 - 8 * (n - i)) for i in range(n)) / 2 ** 31
    return a.reshape(-1, w.getnchannels()).mean(1)


def part(a, start, end, fade, speed=1.0):
    """From start to end in seconds, faded out, at the given speed."""
    x = a[int(start * R):int(end * R)]
    x = np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)
    k, f = int(0.0008 * R), int(fade * R)
    x[:k] *= np.linspace(0, 1, k)
    x[-f:] *= np.linspace(1, 0, f) ** 2
    return x / np.abs(x).max()


def hit(a, near):
    """Where the coin struck nearest to `near` begins."""
    i = int((near - 0.02) * R)
    x = np.abs(a[i:i + int(0.05 * R)])
    return (i + np.argmax(x > x.max() * 0.25)) / R - 0.001


def mix(*parts):
    out = np.zeros(max(int(t * R) + len(x) for t, x, _ in parts))
    for t, x, gain in parts:
        out[int(t * R):int(t * R) + len(x)] += x * gain
    return out


def save(name, x, drive=2.6):
    # The rattle after each strike is brought up toward the strike itself.
    x = np.tanh(x / np.abs(x).max() * drive)
    x = x / np.abs(x).max() * 0.88
    with wave.open(str(OUT / f'{name}.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(R)
        w.writeframes((x * 32767).astype('<i2').tobytes())
    s, f = np.abs(np.fft.rfft(x)) ** 2, np.fft.rfftfreq(len(x), 1 / R)
    print(f'{name}: {len(x) / R:.2f}s, centre {int((s * f).sum() / s.sum())} Hz, loudness {np.sqrt((x ** 2).mean()):.3f}')


loose, spin, hand, many = map(read, ('coins_9.wav', 'falling_coins_rotation_1.wav', 'handling_coins_7.wav', 'many_coins_12.wav'))

# One coin on the counter.
a = hit(spin, 0.03)
save('coin-1', part(spin, a, a + 0.36, 0.28, 0.92))
for name, near, long, speed in (('coin-2', 0.48, 0.17, 0.92), ('coin-3', 0.24, 0.24, 0.88)):
    a = hit(loose, near)
    save(name, part(loose, a, a + long, 0.13, speed))
a = hit(hand, 0.12)
save('coin-4', part(hand, a, a + 0.2, 0.15, 0.72))

heap = lambda speed: part(many, 0, 0.5, 0.15, speed)
palm = lambda speed: part(hand, 0.02, 0.51, 0.15, speed)
# A few in the palm, a handful set down on the counter, and a purse shaken out.
save('coins-few', mix((0, palm(0.76), 0.9), (0.08, part(many, 0.1, 0.5, 0.2, 0.72), 0.6)))
save('coins-spend', mix((0, heap(0.74), 1), (0.11, palm(0.7), 0.9), (0.2, part(loose, 0.03, 0.85, 0.4, 0.9), 0.8)))
save('coins-bag', mix((0, heap(0.72), 0.8), (0.12, palm(0.74), 0.8), (0.26, part(loose, 0.03, 1.7, 0.7, 0.9), 0.9), (0.38, heap(0.78), 0.6), (0.62, palm(0.8), 0.45)))
