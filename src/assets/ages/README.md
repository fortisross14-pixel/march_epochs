# Active age-specific artwork

All age-related runtime art belongs here. Use canonical AGES IDs, not display numbers or another parallel *_age1 folder.

- ages/<ageId>/people: portraits, card variants, registry, prompts and previews.
- ages/<ageId>/units: approved unit miniatures.
- ages/<ageId>/artifacts/illustrations: equipment cutouts.
- ages/<ageId>/artifacts/icons: SVG fallbacks and relic icons.
- ages/<ageId>/artifacts/cards: card/atlas sources still used by the renderer.
- ages/<ageId>/technology: icons, atlas and manifest.
- ages/<ageId>/battle: terrain/soldier sheets and frame metadata.
- ages/<ageId>/commands: age-specific command artwork.
- ages/<ageId>/ui: age-specific stat artwork.
- ages/<ageId>/campaigns/<campaignId>: cover and generation manifest.

Shared branding, controls, textures and collectible frames live in ../shared. Unused sources live in ../retired and are never imported at runtime.

Artifact age follows the collection's historical age, independently of pack availability. Bronze equipment belongs to bronzeIron even when available during Origins. Technology art follows the content catalogue's age families. Reused art remains at its original age rather than being duplicated.

src/assets.js remains the public asset interface; people.js assembles the age registries. Add new People with their canonical ageId and an illustration import in that age's registry. Campaign illustrations belong under the campaign ID, allowing several campaigns per age.

See docs/ASSET-ORGANIZATION.md and docs/ASSET-MIGRATION.json for the migration record. Runtime asset tests check missing references, retired imports and the three-root convention. Rebuild People ZIPs with scripts/package-people.ps1 after changing their artwork or shared frame paths.
