# Asset consolidation and campaign presentation

The asset directory now has exactly three roots: `ages`, `shared`, and `retired`. The migration moves 59 active age-specific files into age directories, 60 shared assets/metadata into `shared`, and 57 unused or superseded files into `retired`. The source/destination list is `ASSET-MIGRATION.json`.

Artifacts now live under their canonical historical ages, including cutouts, SVG icons, relics, and card sources that the renderer still uses. Terrain textures, soldier sprite sheets and frame JSON, command cards, technology SVGs and stat icons are also filed by age. Existing approved People and unit directories stay in place.

Shared UI, branding and the reusable collectible frame are grouped under `shared`. Unused source folders and the earlier `art-source/retired` archive are consolidated under `src/assets/retired`. Empty legacy folders were removed; no source artwork was discarded.

Runtime imports, CSS URLs, the favicon and the People packaging script use the new paths. Save IDs and game rules are unchanged. People packages are rebuilt with the shared frame in its new location.

## Campaign style

First Wars and Bronze & Iron Empires have new panoramic chibi covers matching the approved Warrior and Sargon illustrations: large expressive heads, compact bodies, clean outlines and bright historical landscapes. Built-in image_gen produced both replacements; full prompts are beside each cover in its campaign manifest. Original covers are preserved in `retired/ages`.

The heading now has a laurel chapter seal, warmer title lettering and a matching achievement control. The showcase has a double gold rim and an integrated illustrated caption. Campaign navigation, start action, statistics and progression are preserved.

## Checks

- `npm.cmd test` checks progression and asset dependencies: referenced files exist, runtime art never points to retired files, and only the three approved asset roots exist.
- `npm.cmd run build` verifies all bundled imports and stylesheet URLs.
- `scripts/campaign-browser.mjs` checks both covers, heading bounds, loaded art and navigation at 320, 393, 480, 600 and 844px.
- Existing collection and full menu/battle browser checks exercise migrated artifacts, People, technology and battlefield assets.

Screenshots/reports are in `.artifacts/campaigns`, `.artifacts/collections` and `.artifacts/phase-b`. `src/assets/ages/README.md` documents the convention for future ages and campaigns.
