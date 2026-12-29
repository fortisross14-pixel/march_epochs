"""Cuts the painted grids in art-src/ into even sprite sheets in public/art/ (needs Pillow).
Every output is a plain grid: no gutters, so the game can address tiles by column and row."""
from PIL import Image, ImageDraw, ImageFilter
def patch(t, box, src, blur=5):
    """Covers a small area of a 700-unit tile with another area of the same tile, with soft edges."""
    k = t.width / 700; b = [round(v * k) for v in box]; w, h = b[2] - b[0], b[3] - b[1]; x, y = (round(v * k) for v in src)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).ellipse((2, 2, w - 3, h - 3), fill=255); t.paste(t.crop((x, y, x + w, y + h)), (b[0], b[1]), m.filter(ImageFilter.GaussianBlur(blur * k)))
def wipe(t, box):
    """Paints a small area of a 700-unit tile over with the background found at its left and right."""
    k = t.width / 700; x0, y0, x1, y1 = (round(v * k) for v in box); px = t.load()
    row = lambda x, y: [sum(px[x + i, min(y1 + 9, y + j)][c] for i in range(-3, 4) for j in range(0, 9, 4)) / 21 for c in range(3)]
    for y in range(y0, y1):
        a, b = row(x0 - 4, y), row(x1 + 4, y)
        for x in range(x0, x1): f = (x - x0) / (x1 - x0); px[x, y] = tuple(round(a[c] + (b[c] - a[c]) * f) for c in range(3))
def cut(src, cols, rows, size, out, inset=0.012, q=84, fix={}, tall=0):
    im = Image.open(f'art-src/{src}.jpg').convert('RGB'); W, H = im.size; w, h = W / cols, H / rows
    tall = tall or size; sheet = Image.new('RGB', (cols * size, rows * tall))
    for r in range(rows):
        for c in range(cols):
            k = inset * w; t = im.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))
            for f in fix.get(r * cols + c, []): patch(t, *f) if len(f) == 2 else wipe(t, f)
            t = t.crop((round(k), round(k), round(w - k), round(h - k))).resize((size, tall), Image.LANCZOS)
            sheet.paste(t, (c * size, r * tall))
    sheet.save(f'public/art/{out}.webp', quality=q, method=6)
cut('ages', 4, 2, 512, 'ages', 0.006)
cut('resources', 5, 4, 160, 'resources', 0.05)
cut('orders', 4, 4, 144, 'orders', 0.045)
for i in range(1, 5): cut(f'tech-{i}', 4, 4, 224, f'tech-{i}')
cut('emblems', 5, 4, 160, 'emblems', 0.02)
cut('leaders', 5, 4, 320, 'leaders', 0.006)
cut('homelands', 5, 4, 440, 'homelands', 0.006, 80)
# a plain cap badge, and no lost tent in orbit
cut('power', 5, 4, 192, 'power', 0.03, fix={12: [((372, 152, 462, 214), (285, 160))]})
for i in (1, 2): cut(f'studies-{i}', 4, 4, 200, f'studies-{i}', 0.03)
cut('worlds', 4, 4, 360, 'worlds', 0.01, 82, fix={7: [((556, 494, 652, 590), (20, 580))]})
# the fleece hangs on its branch without the hooves
cut('objects', 5, 4, 224, 'objects', 0.02, fix={10: [(182, 495, 226, 564), (262, 527, 318, 606), (350, 494, 400, 548), (430, 495, 480, 568)]})
for i in (1, 2, 3): cut(f'commanders-{i}', 5, 4, 256, f'commanders-{i}', 0.008)
cut('war', 4, 4, 240, 'war', 0.012)
cut('ways', 4, 4, 240, 'ways', 0.012)
# a fifth row: the tank traps on their own, without the bunker behind them
im = Image.open('art-src/ways.jpg').convert('RGB'); k = im.width / 2048; w = Image.open('public/art/ways.webp').convert('RGB'); o = Image.new('RGB', (960, 1200)); o.paste(w, (0, 0))
o.paste(im.crop(tuple(round(v * k) for v in (30, 1690, 330, 1990))).resize((240, 240), Image.LANCZOS), (0, 960)); o.save('public/art/ways.webp', quality=84, method=6)
# the campaigns: wide scenes, and the people in them. The golden spike does not float
for i in (1, 2, 3, 4): cut(f'story-{i}', 4, 4, 640, f'story-{i}', 0.006, 80, tall=360, fix={10: [(326, 166, 366, 236)]} if i == 3 else {})
for i in (1, 2): cut(f'cast-{i}', 5, 4, 256, f'cast-{i}', 0.008)
# the app icon: the small planet with its first fire
import os; os.makedirs('public/icons', exist_ok=True); im = Image.open('art-src/worlds.jpg').convert('RGB'); T = im.width // 4; cx, cy = T + T * 0.5, T + T * 0.5
def icon(name, size, span, round_):
    h = T * span / 2; t = im.crop((round(cx - h), round(cy - h), round(cx + h), round(cy + h))).resize((size, size), Image.LANCZOS)
    if round_: m = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), size * 0.88, fill=255); t = t.convert('RGBA'); t.putalpha(m.resize((size, size), Image.LANCZOS))
    t.save(f'public/icons/{name}.png', optimize=True)
icon('icon-192', 192, 0.56, True); icon('icon-512', 512, 0.56, True); icon('mask-512', 512, 0.68, False); icon('apple-180', 180, 0.6, False)
