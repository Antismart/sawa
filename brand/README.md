# Sawa brand

| File | Use |
| --- | --- |
| `sawa-mark.svg` | The mark on its own: app header, avatars, anywhere square |
| `sawa-logo.svg`, `sawa-logo.png` | Mark and wordmark, for light backgrounds |
| `sawa-logo-dark.svg`, `sawa-logo-dark.png` | Mark and wordmark, for dark backgrounds |
| `sawa-mark-512.png` | Raster mark for places that don't take SVG |

**The mark.** A jade ticket with a notch on each side, and two equal bars offset like two sides of a
trade passing each other. The notches sit level with the gap between the bars: the seam between the
two people. The bars are white and marigold, one for each person; together they read as "=", which is
what *sawa* means.

**Colours.** Jade `#0B7A55`, marigold `#F0B429`, ink `#10231C`, paper `#E9EEEA`.
**Wordmark.** "sawa" in lowercase, Bricolage Grotesque ExtraBold, outlined in the SVGs so no font is needed.

**App icon.** Launchers crop icons to their own shape, so the app icon drops the notches and keeps the
bars on full-bleed jade. Android's themed icons use a single-colour version of the bars.

`generate.mjs` builds every file here and the icons in `app/assets/images/` from one definition.
