"""Cuts the rattle of the side quests' chains in src/assets/sounds from a recording of a real chain (InspectorJ,
Essentials 04 Chains, in the Sonniss GDC 2023 bundle, royalty-free).

    python art/tools/make_chain_sound.py "<folder with the recordings>"
"""
import pathlib, sys, wave
import numpy as np

SRC = pathlib.Path(sys.argv[1]) / 'CHAINMvmt_InsJ_Chains_Metal_Movement_Distant_Very-Short_03-01.wav'
OUT = pathlib.Path(__file__).resolve().parents[2] / 'src' / 'assets' / 'sounds' / 'chains.wav'

with wave.open(str(SRC)) as w:
    rate, n = w.getframerate(), w.getsampwidth()
    b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, n).astype(np.int32)
    a = (sum(b[:, i] << (32 - 8 * (n - i)) for i in range(n)) / 2 ** 31).reshape(-1, w.getnchannels()).mean(1)

# The shake itself, without the quiet before and after it, at half the rate it was recorded at.
a = a[int(0.29 * rate):int(0.86 * rate)]
a = a[:len(a) // 2 * 2].reshape(-1, 2).mean(1)
rate //= 2
a[:int(0.004 * rate)] *= np.linspace(0, 1, int(0.004 * rate))
fade = int(0.16 * rate)
a[-fade:] *= np.linspace(1, 0, fade) ** 2
a *= 0.8 / np.abs(a).max()
with wave.open(str(OUT), 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(rate)
    w.writeframes((a * 32767).astype('<i2').tobytes())
print(f'{len(a) / rate:.2f}s at {rate} Hz, loudness {np.sqrt((a ** 2).mean()):.3f}')
