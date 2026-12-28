# Real coastlines, cut into small squares for the campaign maps.
# Input: Natural Earth land at 1:50m (public domain) as a JSON list of polygons, from the npm package world-atlas.
# Usage: python3 scripts/coasts.py land.json
import sys, json, math, base64
from PIL import Image, ImageDraw
K = 16; N = 120  # pixels per degree of the working picture; bits along the side of a square
R = { # name: longitude, latitude, half width in degrees
 'eafrica': (38, 3, 13), 'sinai': (34, 29.5, 6.5), 'levant': (37.5, 34.5, 7), 'aegean': (25, 39.5, 6.5), 'gaul': (2.5, 46.6, 6.5), 'albion': (-3, 52.8, 5.2),
 'egypt': (31.6, 27.4, 5.6), 'redsea': (39.5, 20.5, 11.5), 'neareast': (34, 32.8, 8),
 'latium': (12.9, 41.8, 2.6), 'italy': (12.8, 41.6, 5.4), 'sicily': (12.2, 37.6, 4.4), 'midsea': (17, 38.5, 16),
 'northsea': (1, 55.5, 9), 'england': (-1.5, 52.8, 4.6), 'neustria': (1.5, 48.6, 4.2), 'iceland': (-18.6, 64.9, 5), 'greenland': (-46, 62, 5.5), 'vinland': (-57, 50, 6.5), 'rus': (30, 53, 11), 'norway': (8, 61, 6),
 'granada': (-4.3, 37.4, 2.7), 'iberia': (-4.2, 39.6, 6), 'antilles': (-72.5, 20.5, 7.5), 'hispaniola': (-71.4, 19, 3.4), 'mexico': (-97, 19.3, 4.4), 'peru': (-75, -10, 9), 'westsea': (0, 45, 15),
 'eastusa': (-78, 39.5, 8.5), 'usa': (-97, 39.5, 24), 'virginia': (-77.4, 38, 2.6), 'front': (4, 49.6, 3.2), 'mississippi': (-88, 33.5, 6),
 'channel': (0.6, 50.6, 3.2), 'desert': (28.5, 30.4, 3.4), 'normandy': (-0.6, 49.3, 2.2), 'reich': (10, 51, 6.2), 'france': (2.5, 46.8, 5.8), 'maine': (-66, 44.5, 6),
 'deltaland': (5.2, 52.2, 2.6), 'japan': (137, 36.5, 6.5), 'korea': (127.5, 36.5, 4) }
land = json.load(open(sys.argv[1])); im = Image.new('1', (360 * K, 180 * K)); d = ImageDraw.Draw(im); at = lambda p: ((p[0] + 180) * K, (90 - p[1]) * K)
def unwrap(ring): # rings that cross the date line are drawn on both sides of the picture
    o = [ring[0]]
    for x, y in ring[1:]:
        while x - o[-1][0] > 180: x -= 360
        while x - o[-1][0] < -180: x += 360
        o.append((x, y))
    return o
for poly in land:
    for shift in (-360, 0, 360):
        d.polygon([at((x + shift, y)) for x, y in unwrap(poly[0])], fill=1)
        for hole in poly[1:]: d.polygon([at((x + shift, y)) for x, y in unwrap(hole)], fill=0)
px = im.load(); out = {}
for name, (lo, la, w) in R.items():
    W = math.radians(w); s0, c0 = math.sin(math.radians(la)), math.cos(math.radians(la)); bits = bytearray(N * N // 8)
    for j in range(N):
        for i in range(N):
            hit = 0
            for a in (0.17, 0.5, 0.83):
                for b in (0.17, 0.5, 0.83):
                    x = ((i + a) / N * 2 - 1) * W; y = (1 - (j + b) / N * 2) * W; r = math.hypot(x, y); c = 2 * math.asin(min(1, r / 2)); s, k = math.sin(c), math.cos(c)
                    f = math.asin(k * s0 + (y * s * c0 / r if r else 0)); l = math.radians(lo) + math.atan2(x * s, r * c0 * k - y * s0 * s)
                    hit += px[int((math.degrees(l) + 180) % 360 * K), min(180 * K - 1, int((90 - math.degrees(f)) * K))] != 0
            if hit >= 5: q = j * N + i; bits[q >> 3] |= 1 << (q & 7)
    out[name] = base64.b64encode(bytes(bits)).decode()
with open('src/data/campaign/coasts.gen.ts', 'w') as f:
    f.write('// Made by scripts/coasts.py from Natural Earth (public domain). One bit per spot, north on top.\nexport const COAST_N = %d;\nexport const COASTS = {\n' % N)
    for k, v in out.items(): f.write(f"  {k}: {{ at: [{R[k][0]}, {R[k][1]}], w: {R[k][2]}, bits: '{v}' }},\n")
    f.write('} as const satisfies Record<string, { at: readonly [number, number]; w: number; bits: string }>;\n')
# a contact sheet to look at
S = Image.new('L', (8 * (N + 6), 6 * (N + 6)), 90)
for n, (k, v) in enumerate(out.items()):
    b = base64.b64decode(v); t = Image.new('L', (N, N)); t.putdata([210 if b[q >> 3] >> (q & 7) & 1 else 20 for q in range(N * N)]); S.paste(t, (n % 8 * (N + 6), n // 8 * (N + 6)))
if len(sys.argv) > 2: S.resize((S.width * 1, S.height * 1)).save(sys.argv[2])
