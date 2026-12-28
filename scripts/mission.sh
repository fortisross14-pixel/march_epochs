#!/bin/bash
# scripts/mission.sh play stone-1,stone-2 medium 60 [log] [seeds]   |   scripts/mission.sh maps outdir stone-1 stone-2
set -e; T=$(mktemp -d); trap 'rm -rf $T' EXIT; cd "$(dirname "$0")/.."
if [ "$1" = maps ]; then shift; npx esbuild scripts/maps.ts --bundle --platform=node --format=esm --outfile=$T/m.mjs --log-level=error; node $T/m.mjs "$@"; O=$1; shift; python3 - "$O" "$@" <<'P'
import sys, json
from PIL import Image, ImageDraw
o, *ids = sys.argv[1:]; ims = []
for i in ids:
    j = json.load(open(f'{o}/{i}.json')); im = Image.frombytes('RGB', (j['W'], j['H']), open(f'{o}/{i}.rgb', 'rb').read()); d = ImageDraw.Draw(im); d.text((6, 4), j['title'], fill='white')
    for n, x, y in j['marks']: d.ellipse((x - 2, y - 2, x + 2, y + 2), fill='red'); d.text((x + 4, y - 6), n, fill='white', stroke_width=1, stroke_fill='black')
    ims.append(im)
w, h = ims[0].size; c = 2 if len(ims) > 1 else 1; r = (len(ims) + c - 1) // c; S = Image.new('RGB', (w * c, h * r))
for k, im in enumerate(ims): S.paste(im, (k % c * w, k // c * h))
S.save(f'{o}/sheet.png')
P
else shift; npx esbuild scripts/mission.ts --bundle --platform=node --format=esm --outfile=$T/p.mjs --log-level=error; node $T/p.mjs "$@"; fi
