"""Builds an optimised GIF from PNG frames: one shared palette, duplicate frames merged.

Usage: python3 make_gif.py <frames-dir> <out.gif> <fps> [width]
Needs Pillow (pip install pillow).
"""

import sys
from pathlib import Path

from PIL import Image, ImageChops

src, out, fps = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])
width = int(sys.argv[4]) if len(sys.argv) > 4 else 960

paths = sorted(src.glob("*.png"))
if not paths:
    sys.exit(f"no frames in {src}")

frames = []
for p in paths:
    im = Image.open(p).convert("RGB")
    h = round(im.height * width / im.width)
    frames.append(im.resize((width, h), Image.LANCZOS))

# One palette for the whole clip, built from evenly spaced frames, avoids flicker between frames.
sample = frames[:: max(1, len(frames) // 12)]
sheet = Image.new("RGB", (width, frames[0].height * len(sample)))
for i, f in enumerate(sample):
    sheet.paste(f, (0, i * f.height))
palette = sheet.quantize(colors=128, method=Image.Quantize.MEDIANCUT)

quantized, durations = [], []
step = round(1000 / fps)
for f in frames:
    q = f.quantize(palette=palette, dither=Image.Dither.NONE)
    if quantized and not ImageChops.difference(q.convert("RGB"), quantized[-1].convert("RGB")).getbbox():
        durations[-1] += step
        continue
    quantized.append(q)
    durations.append(step)
durations[-1] += 800  # short pause before the loop restarts

out.parent.mkdir(parents=True, exist_ok=True)
quantized[0].save(
    out,
    save_all=True,
    append_images=quantized[1:],
    duration=durations,
    loop=0,
    optimize=True,
    disposal=1,
)
total = sum(durations) / 1000
print(f"{out}: {len(quantized)} frames, {total:.1f} s, {out.stat().st_size / 1e6:.2f} MB")
