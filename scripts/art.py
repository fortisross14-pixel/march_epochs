"""Cuts the painted grids in art-src/ into even sprite sheets in public/art/ (needs Pillow).
Every output is a plain grid: no gutters, so the game can address tiles by column and row."""
from PIL import Image, ImageDraw, ImageFilter
def patch(t, box, src, blur=5):
    """Covers a small area of a 700-unit tile with another area of the same tile, with soft edges."""
    k = t.width / 700; b = [round(v * k) for v in box]; w, h = b[2] - b[0], b[3] - b[1]; x, y = (round(v * k) for v in src)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).ellipse((2, 2, w - 3, h - 3), fill=255); t.paste(t.crop((x, y, x + w, y + h)), (b[0], b[1]), m.filter(ImageFilter.GaussianBlur(blur * k)))
def cut(src, cols, rows, size, out, inset=0.012, q=84, fix={}):
    im = Image.open(f'art-src/{src}.jpg').convert('RGB'); W, H = im.size; w, h = W / cols, H / rows
    sheet = Image.new('RGB', (cols * size, rows * size))
    for r in range(rows):
        for c in range(cols):
            k = inset * w; t = im.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))
            for f in fix.get(r * cols + c, []): patch(t, *f)
            t = t.crop((round(k), round(k), round(w - k), round(h - k))).resize((size, size), Image.LANCZOS)
            sheet.paste(t, (c * size, r * size))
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
