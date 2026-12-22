"""Cuts the painted grids in art-src/ into even sprite sheets in public/art/ (needs Pillow).
Every output is a plain grid: no gutters, so the game can address tiles by column and row."""
from PIL import Image
def cut(src, cols, rows, size, out, inset=0.012, q=84):
    im = Image.open(f'art-src/{src}.jpg').convert('RGB'); W, H = im.size; w, h = W / cols, H / rows
    sheet = Image.new('RGB', (cols * size, rows * size))
    for r in range(rows):
        for c in range(cols):
            k = inset * w
            t = im.crop((round(c * w + k), round(r * h + k), round((c + 1) * w - k), round((r + 1) * h - k))).resize((size, size), Image.LANCZOS)
            sheet.paste(t, (c * size, r * size))
    sheet.save(f'public/art/{out}.webp', quality=q, method=6)
cut('ages', 4, 2, 512, 'ages', 0.006)
cut('resources', 5, 4, 160, 'resources', 0.05)
cut('orders', 4, 4, 144, 'orders', 0.045)
for i in range(1, 5): cut(f'tech-{i}', 4, 4, 224, f'tech-{i}')
