#!/usr/bin/env python3
"""Procedural illustration: a cat working the 3 a.m. convenience-store shift.

Draws a bold, flat-shape scene with PIL at 2x and downscales to 1024x1024:
big tired tabby behind the counter in a tiny uniform + name tag, one paw
on the scanner beeping a tuna can, till screen, snack shelves, wall clock
at 3:00, hanging OPEN sign. Writes entry.png to MAKEFUN_OUTPUT_DIR or /output.
"""
import os
from PIL import Image, ImageDraw, ImageFont

S = 2                      # supersample factor
W = H = 1024 * S


def font(size):
    for name in ("DejaVuSans-Bold.ttf", "DejaVuSans.ttf", "Arial.ttf"):
        try:
            return ImageFont.truetype(name, size * S)
        except Exception:
            pass
    try:
        return ImageFont.load_default(size=size * S)
    except Exception:
        return ImageFont.load_default()


def sc(box):
    return [v * S for v in box]


img = Image.new("RGB", (W, H), (18, 38, 52))
d = ImageDraw.Draw(img, "RGBA")

# ---------- background: night-store wall + floor ----------
for y in range(0, 780 * S, 4):
    t = y / (780 * S)
    d.rectangle([0, y, W, y + 4],
                fill=(int(22 + 14 * t), int(52 + 20 * t), int(72 + 22 * t)))
d.rectangle(sc([0, 780, 1024, 1024]), fill=(38, 44, 54))          # floor
for x in range(-200, 1200, 128):                                   # floor tiles
    d.line(sc([x, 1024, x + 90, 780]), fill=(52, 60, 72), width=3 * S)
d.line(sc([0, 780, 1024, 780]), fill=(70, 84, 98), width=4 * S)

# fluorescent ceiling light + glow
d.rounded_rectangle(sc([262, 26, 762, 58]), 16 * S, fill=(240, 248, 235))
d.rounded_rectangle(sc([282, 36, 742, 48]), 6 * S, fill=(255, 255, 250))
for i, a in enumerate((46, 30, 18)):
    d.polygon(sc([300 - i * 60, 58, 724 + i * 60, 58,
                  880 + i * 40, 620, 144 - i * 40, 620]), fill=(255, 246, 200, a))

# ---------- snack shelves (left + right, behind cat) ----------
SNACK = [(232, 84, 84), (245, 166, 35), (80, 190, 120), (70, 140, 230),
         (200, 110, 220), (240, 220, 90), (240, 120, 160), (90, 200, 210)]


def shelf(x0, x1, seed):
    d.rounded_rectangle(sc([x0, 150, x1, 700]), 10 * S, fill=(28, 58, 76))
    for row in range(4):
        y = 196 + row * 128
        d.rectangle(sc([x0 + 8, y + 78, x1 - 8, y + 90]), fill=(150, 170, 185))
        n = 5
        bw = (x1 - x0 - 36) / n
        for i in range(n):
            c = SNACK[(seed + row * 3 + i * 2) % len(SNACK)]
            bx = x0 + 18 + i * bw
            d.rounded_rectangle(sc([bx, y, bx + bw - 10, y + 78]), 6 * S, fill=c)
            d.rectangle(sc([bx, y + 26, bx + bw - 10, y + 44]),
                        fill=(255, 255, 255, 120))
            d.ellipse(sc([bx + bw / 2 - 16, y + 50, bx + bw / 2 + 6, y + 70]),
                      fill=(255, 255, 255, 170))


shelf(28, 252, 0)
shelf(772, 996, 3)

# ---------- hanging OPEN sign + wall clock at 3:00 ----------
d.line(sc([512, 58, 512, 96]), fill=(160, 175, 190), width=4 * S)
d.rounded_rectangle(sc([412, 96, 612, 152]), 14 * S, fill=(16, 34, 48),
                    outline=(255, 196, 64), width=4 * S)
d.text((512 * S, 124 * S), "OPEN 24 H", font=font(34), anchor="mm",
       fill=(255, 214, 110))

cx, cy, r = 512, 232, 52
d.ellipse(sc([cx - r, cy - r, cx + r, cy + r]), fill=(245, 247, 240),
          outline=(40, 52, 66), width=6 * S)
for ang in range(12):
    import math
    a = ang * math.pi / 6
    d.line(sc([cx + 40 * math.sin(a), cy - 40 * math.cos(a),
               cx + 46 * math.sin(a), cy - 46 * math.cos(a)]),
           fill=(90, 105, 120), width=3 * S)
d.line(sc([cx, cy, cx + 34, cy]), fill=(30, 40, 54), width=7 * S)   # hour -> 3
d.line(sc([cx, cy, cx, cy - 42]), fill=(30, 40, 54), width=5 * S)   # minute -> 12
d.ellipse(sc([cx - 6, cy - 6, cx + 6, cy + 6]), fill=(220, 70, 70))

# ---------- the cat (center, big) ----------
FUR, FUR_D, CREAM = (242, 150, 64), (206, 112, 40), (255, 238, 214)
# tail curling up beside the counter
d.arc(sc([688, 470, 842, 700]), start=300, end=150, fill=FUR, width=44 * S)
d.arc(sc([688, 470, 842, 700]), start=320, end=345, fill=FUR_D, width=44 * S)

# body in uniform vest
d.ellipse(sc([352, 520, 672, 820]), fill=FUR)
d.pieslice(sc([352, 520, 672, 820]), start=25, end=155, fill=(20, 128, 128))
d.polygon(sc([458, 596, 566, 596, 512, 706]), fill=CREAM)           # shirt V
d.polygon(sc([490, 602, 534, 602, 512, 676]), fill=(214, 64, 84))   # tiny tie
# name tag on the left chest, clear of the scanning arm
d.rounded_rectangle(sc([386, 636, 472, 680]), 8 * S, fill=(255, 252, 240),
                    outline=(20, 100, 100), width=3 * S)
d.text((429 * S, 652 * S), "MOCHI", font=font(19), anchor="mm", fill=(24, 70, 80))
d.text((429 * S, 670 * S), "STAFF", font=font(11), anchor="mm", fill=(150, 90, 40))

# ears, tall enough to clear the cap on both sides
for ex, flip in ((380, 1), (644, -1)):
    d.polygon(sc([ex - 62, 398, ex + 22 * flip, 246, ex + 72 * flip, 406]), fill=FUR)
    d.polygon(sc([ex - 36, 388, ex + 20 * flip, 282, ex + 52 * flip, 392]),
              fill=(250, 178, 178))
# head
d.ellipse(sc([342, 330, 682, 640]), fill=FUR)
# tabby stripes on forehead + cheeks
for i, dx in enumerate((-52, 0, 52)):
    d.line(sc([512 + dx, 344, 512 + dx * 0.8, 396]), fill=FUR_D, width=13 * S)
for sx, sgn in ((356, 1), (668, -1)):
    d.line(sc([sx, 470, sx + 44 * sgn, 486]), fill=FUR_D, width=10 * S)
    d.line(sc([sx, 512, sx + 40 * sgn, 518]), fill=FUR_D, width=10 * S)
# muzzle
d.ellipse(sc([428, 500, 596, 618]), fill=CREAM)
# tired half-lidded eyes looking sideways at the customer
for ex in (446, 578):
    d.ellipse(sc([ex - 34, 448, ex + 34, 500]), fill=(255, 255, 255))
    d.ellipse(sc([ex - 6, 458, ex + 26, 496]), fill=(46, 34, 28))   # pupil, side glance
    d.ellipse(sc([ex + 12, 462, ex + 22, 474]), fill=(255, 255, 255))
    d.pieslice(sc([ex - 36, 436, ex + 36, 502]), start=180, end=360, fill=FUR)
    d.arc(sc([ex - 36, 436, ex + 36, 502]), start=180, end=360,
          fill=FUR_D, width=5 * S)
    d.line(sc([ex - 36, 470, ex + 36, 470]), fill=FUR_D, width=5 * S)  # heavy lid line
# eye bags (the night shift!)
for ex in (446, 578):
    d.arc(sc([ex - 30, 492, ex + 30, 528]), start=20, end=160,
          fill=(190, 120, 70), width=5 * S)
# nose + flat unimpressed mouth
d.polygon(sc([494, 528, 530, 528, 512, 548]), fill=(232, 110, 130))
d.line(sc([512, 548, 512, 560]), fill=(150, 90, 60), width=5 * S)
d.line(sc([478, 572, 546, 572]), fill=(150, 90, 60), width=6 * S)
# whiskers, drooping
for sgn in (-1, 1):
    for i, dy in enumerate((-8, 12, 32)):
        d.line(sc([512 + 62 * sgn, 540 + dy, 512 + 178 * sgn, 528 + dy * 2]),
               fill=(255, 244, 224, 200), width=4 * S)
# little uniform cap
d.pieslice(sc([424, 268, 600, 408]), start=180, end=360, fill=(20, 128, 128))
d.rounded_rectangle(sc([408, 330, 616, 362]), 14 * S, fill=(16, 104, 104))
d.ellipse(sc([488, 286, 536, 330]), fill=(255, 214, 110))
d.text((512 * S, 308 * S), "24", font=font(24), anchor="mm", fill=(120, 70, 10))

# ---------- counter ----------
d.rectangle(sc([96, 742, 928, 1024]), fill=(24, 96, 110))
d.rectangle(sc([72, 706, 952, 756]), fill=(238, 226, 205))          # counter top
d.rectangle(sc([72, 742, 952, 756]), fill=(206, 190, 160))
for x in range(150, 920, 128):                                       # front panels
    d.rounded_rectangle(sc([x, 800, x + 96, 960]), 10 * S,
                        outline=(16, 74, 88), width=5 * S)
d.text((512 * S, 888 * S), "THANK YOU · COME AGAIN", font=font(26),
       anchor="mm", fill=(190, 228, 228))

# till with glowing screen (left of cat)
d.rounded_rectangle(sc([150, 600, 330, 716]), 12 * S, fill=(52, 62, 76))
d.rounded_rectangle(sc([158, 516, 322, 624]), 10 * S, fill=(40, 50, 64))
d.rounded_rectangle(sc([172, 530, 308, 610]), 6 * S, fill=(150, 240, 190))
d.text((240 * S, 556 * S), "TUNA  x1", font=font(19), anchor="mm", fill=(16, 70, 44))
d.text((240 * S, 590 * S), "TOTAL 3.00", font=font(20), anchor="mm", fill=(16, 70, 44))
for r_ in range(2):
    for c_ in range(5):
        d.rounded_rectangle(sc([172 + c_ * 30, 648 + r_ * 30,
                                194 + c_ * 30, 668 + r_ * 30]), 4 * S,
                            fill=(210, 220, 230))

# scanner + tuna can under the paw (right of cat) — the comic detail
d.rounded_rectangle(sc([648, 690, 812, 722]), 8 * S, fill=(52, 62, 76))
d.rounded_rectangle(sc([664, 696, 796, 714]), 6 * S, fill=(255, 90, 90))
for i, a in enumerate((120, 70, 36)):                                # red beam fan
    d.polygon(sc([730, 700, 688 - i * 16, 606, 772 + i * 16, 606]),
              fill=(255, 70, 70, a))
# tuna can being scanned, held at a sleepy angle
d.rounded_rectangle(sc([676, 596, 788, 668]), 10 * S, fill=(120, 190, 225))
d.ellipse(sc([676, 584, 788, 616]), fill=(214, 228, 236), outline=(150, 170, 185),
          width=4 * S)
d.rectangle(sc([676, 626, 788, 652]), fill=(255, 255, 255))
for i in range(9):                                                   # barcode
    bx = 692 + i * 10
    d.rectangle(sc([bx, 630, bx + (3 if i % 2 else 5), 648]), fill=(30, 34, 40))
d.text((732 * S, 612 * S), "TUNA", font=font(17), anchor="mm", fill=(24, 80, 110))
# beam glow spilling around the can so the scan reads at a glance
for i, a in enumerate((90, 50)):
    d.polygon(sc([730, 706, 664 - i * 22, 600, 700, 600]), fill=(255, 70, 70, a))
    d.polygon(sc([730, 706, 796 + i * 22, 600, 764, 600]), fill=(255, 70, 70, a))
d.line(sc([676, 668, 788, 668]), fill=(255, 80, 80), width=5 * S)

# paws: left resting on counter, right ON the scanner can
d.ellipse(sc([356, 668, 452, 736]), fill=FUR)                        # left paw
for i in range(3):
    d.line(sc([382 + i * 24, 700, 382 + i * 24, 724]), fill=FUR_D, width=5 * S)
d.line(sc([606, 640, 700, 622]), fill=FUR, width=64 * S)             # right arm
d.ellipse(sc([668, 578, 762, 646]), fill=FUR)                        # right paw on can
for i in range(3):
    d.line(sc([692 + i * 24, 616, 692 + i * 24, 640]), fill=FUR_D, width=5 * S)

# steaming coffee cup (survival) + service bell
d.polygon(sc([846, 648, 906, 648, 896, 720, 856, 720]), fill=(255, 252, 246))
d.rectangle(sc([848, 662, 904, 686]), fill=(214, 64, 84))
d.rounded_rectangle(sc([842, 638, 910, 652]), 6 * S, fill=(120, 84, 60))
for dx in (-14, 14):
    d.arc(sc([876 + dx - 12, 584, 876 + dx + 12, 636]), start=270, end=90,
          fill=(255, 255, 255, 160), width=6 * S)
d.pieslice(sc([108, 668, 168, 716]), start=180, end=360, fill=(255, 204, 92))
d.ellipse(sc([130, 656, 146, 672]), fill=(255, 204, 92))
d.rectangle(sc([102, 706, 174, 716]), fill=(180, 140, 60))

# sleepy "zzz" drifting from one ear
for i, (zx, zy, zs) in enumerate(((692, 318, 28), (726, 272, 38), (756, 222, 48))):
    d.text((zx * S, zy * S), "z", font=font(zs), anchor="mm",
           fill=(190, 220, 245, 235))

out_dir = os.environ.get("MAKEFUN_OUTPUT_DIR") or "/output"
os.makedirs(out_dir, exist_ok=True)
img.resize((1024, 1024), Image.LANCZOS).save(
    os.path.join(out_dir, "entry.png"), optimize=True)
print("wrote", os.path.join(out_dir, "entry.png"))
