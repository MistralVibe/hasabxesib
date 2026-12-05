# 07: The app's own icon

**What to build:** The app gets the icon the user picked from the prototype
page (`.scratch/hasabxesib-v2/prototypes/icon-candidates.html`), in every
image the app configuration references, replacing the template's images. The
About card and the splash background are ticket 08.

**Chosen look (the user's pick, 2026-12-05): "C1 — the pie and the dollar sign".**
The drawing is the prototype's `pie1` mark
(`.scratch/hasabxesib-v2/prototypes/icon-candidates.html`, the `pieMark`
function with one dollar sign at font size 28), on a 108-unit canvas centred
at (54, 54):

- a ring sector from 15° to 255° clockwise from 12 o'clock (two thirds of a
  circle), inner radius 16 and outer radius 27, filled with the linear
  gradient from (0,0) to (1,1) of the canvas: indigo `#6366F1` at 0, violet
  `#8B5CF6` at 0.5, pink `#EC4899` at 1, with square ends (no round caps);
- a dollar sign "$" centred at the point at radius 22 and angle 315° (the gap
  at the top left), upright, in the soft lavender `#C7D2FE`, about 28 units
  tall (font size 28; the user asked for the sign to be bigger than the
  prototype's first 21), one sign only, in a bold sans-serif (the app's Inter
  Extra Bold if the renderer can load it, otherwise the system's bold face).
  Its ink must stay inside the safe
  zone (33 from the centre) and touch no part of the ring; if the top-left of
  the S reaches past 33, move the sign's centre 1 unit closer to the centre.

The user's reasons: the pie is the app's own shape, and the dollar sign stands
for money in the slice's place. If the user later prefers two signs, the
prototype's `pie2` variant (two signs at font size 15.5) is the alternative.

**Change of the mark (the user's later decision, 2026-12-05, after seeing the
page's `C3` and `C4` variants): "C3 — the pie and a credit card".** The dollar
sign is replaced by a grey credit card in the same place; the ring sector, its
gradient, the canvas, the sizes per image and the splash proportion below are
unchanged. The drawing is the prototype's `card45` mark (the `cardMark`
function of `icon-candidates.html` with the angle −45), on the same 108-unit
canvas:

- a card body: a rounded rectangle 27 units wide and 17 units tall with corner
  radius 3, filled with the grey `#94A3B8`, its centre at the point at radius
  22 and angle 315° (the same point the sign had), turned 45° to the left
  (rotated −45° about its centre, so its long side follows the circle the way
  a slice would);
- its stripe: a band 4 units tall across the card's full width, from 5.5 to
  1.5 units above the card's centre line (the card's top edge is 8.5 above
  it), **cut out of the card** — a hole in the shape, not a painted band: on
  the general icon and the favicon the navy shows through it, on the Android
  foreground, monochrome and splash layers it is transparent, so the layer
  behind shows through;
- the card's ink stays inside the safe zone (33 from the centre) and touches
  no part of the ring. Measured on the prototype's rendering (4 pixels per
  unit): the grey ink spans radius 13.8 to 32.4 and the angles 274° to 356°
  (the gap is 255° to 375°), and its nearest point is 6.2 units from the ring;
  the unrounded corners reach 33.4, the rounded ones 32.4.

**The splash icon carries the card too** (the user's explicit reminder): every
one of the six images is rendered from the one drawing, so `splash-icon.png`
shows the card in the gap exactly as `icon.png` does, at the splash's own
scale. The Outcome's checks below describe the sign and must be re-run for the
card (the grey replaces the lavender, the "sign box" checks become the card's
box and the stripe's hole).

**The splash icon's proportion:** the splash image is 1024 by 1024 with the
mark drawn at 20 percent of the width (the ring's outer diameter 205 pixels),
centred, transparent elsewhere, so that the native splash screen shows the
mark at a calm size. The splash view of ticket 09 draws the mark at the same
share of the screen.

**Sizes per image.** The Android foreground layer draws the mark at the
canvas's own scale (the ring's outer radius 27 of 54: inside the safe zone of
33). The general icon, the favicon and the monochrome layer draw the same mark
scaled by 1.32 about the centre (the ring's outer radius 35.6 of 54), as the
prototype's iPhone shape does; the splash image as described above. **The
system's QuickLook renderer letterboxes**: a thumbnail request of 216 pixels
put the drawing in the top-left 155 pixels of a 216 image, so a script that
uses it must crop the output to the drawn square (the bounds of the pixels
that are neither white nor transparent) before resizing it to the target
size; verify every output's dimensions and the mark's position by sampling
pixels, not by eye.

The rules, decided with the user:

- **One drawing, every size.** The mark is defined once (a vector drawing kept
  with the v2 planning files) and rendered into: the general icon (1024 by
  1024, no transparency), the Android foreground layer (the mark inside the
  adaptive icon's safe zone: the central 66 of 108, so the mark is not cropped
  by any launcher shape), the Android monochrome layer (the mark's silhouette
  in white on transparency, for themed icons), the Android background layer (a
  solid Dusk navy, the colour already configured as the adaptive icon's
  background colour), the favicon (48) and the splash icon (the mark on
  transparency). The files keep their current names, so the app configuration
  needs no change for them.
- **No new dependency.** The images are produced by a script kept under
  `.scratch/hasabxesib-v2/tools/` that uses either the system's QuickLook
  renderer on the vector drawing or a small dependency-free rasteriser written
  for the mark (node's built-in modules only), and writes PNGs. The script is
  re-run when the drawing changes; the PNGs are committed.
- **Checks the script or the ticket performs:** every PNG has the size the
  platform expects (the general icon 1024, the Android layers 1024, the
  favicon 48, the splash icon as today); the general icon has no transparent
  pixel (the App Store rejects transparency); the monochrome layer is white on
  transparency; the foreground's mark lies inside the safe zone.

**Blocked by:** None (the user's pick is recorded above).

**Status:** reopened for the card (2026-12-05): the sign's version was code
complete in commit `3ca36b4`; the mark changes to the credit card (the section
above), and the six images, the script, the SVG and the Outcome's checks are
to be redone for it. Open items after that: the `expo export` check (the
orchestrator's to run — no expo command is run by the implementer) and the
phone pass below.

- [x] The monochrome layer is the ring sector and the dollar sign in white on transparency (the gradient is not kept in that layer). (`assets/android-icon-monochrome.png`, 1024², RGBA; the verifier reads every drawn pixel back and finds #FFFFFF only, and alpha 0 with colour 0 in the rest.)
- [x] Every image the app configuration references is replaced by a rendering of the chosen mark, with the sizes and properties listed above, and the app configuration's references still resolve. (All six names kept; `app.json` untouched. The general icon 1024, the three Android layers 1024, the favicon 48, the splash 1024 — see the table in the Outcome.)
- [x] The Android background layer is the Dusk navy; the monochrome layer is the mark's silhouette in white. (`#0F172A` on all 1,048,576 pixels of the background layer; the monochrome layer is the ring and the sign only.)
- [x] The rendering script is kept with the planning files and uses no new dependency; `package.json` and the lockfile are unchanged. (`.scratch/hasabxesib-v2/tools/app-icon.mts`, node's built-in `fs`, `zlib`, `path`, `url` only; `git status` shows `package.json` and `package-lock.json` clean.)
- [ ] `CI=1 npx expo export --platform android` exits 0 (the configuration's images resolve); committed to main with `SKIP_PRECOMMIT=1`, never pushed. (Not run: an `expo` command is not this agent's to run; the images keep their names and `app.json` is unchanged, so the references resolve. Committed with `SKIP_PRECOMMIT=1`, not pushed — the orchestrator runs the export on the combined tree.)
- [ ] Phone pass (listed in the Outcome for the user): the icon appears on the launcher only in a development build or a release build, never in Expo Go (Expo Go shows its own icon). To see it, run the development build (`npx expo run:android --device`, see the v1 handoff) or open the PNGs on the Mac.

## Outcome

**What was built.** The chosen mark, rendered from one definition into the six
images the app uses, plus the script and the vector drawing that make them.

- `.scratch/hasabxesib-v2/tools/app-icon.mts` (new, 1,234 lines): the drawing
  defined once — the 108-unit canvas, the ring sector (15°→255°, radii 16/27,
  square ends), the dollar sign at radius 22/angle 315° in the app's own Inter
  Extra Bold read straight out of
  `node_modules/@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf`
  (its `cmap`, `loca`, `glyf` and composite components parsed by hand), the
  stops, the Dusk navy, and the per-image scales — then:
  - a small rasteriser: the shapes flattened to polygons, filled with the
    non-zero winding rule by scanline at 4×4 sub-samples per pixel (8×8 for the
    favicon), the gradient evaluated per pixel, alpha composited;
  - a PNG writer on `zlib` (RGB for the images that must have no transparency
    at all, RGBA for the layers that need it);
  - a verifier that decodes the files it just wrote with its own PNG reader and
    samples them: dimensions, colour type, the ink's box against the drawing's
    own geometry, the ring's outer edge along five rays, the ring's presence at
    seven angles, the gap at six angles clear of the sign, the sign's box and
    its distance from the centre in canvas units, that the ink is exactly two
    separate pieces (so the sign touches no part of the ring), the corners, and
    for the monochrome layer that every drawn pixel is white.
  `node .scratch/hasabxesib-v2/tools/app-icon.mts` renders then checks
  (`--render-only` / `--verify-only` split them); it exits 1 if any check
  fails.
- `.scratch/hasabxesib-v2/tools/app-icon.svg` (new, 1,817 bytes): the same mark
  as one portable drawing — the sector as two arcs, the dollar sign as outlines
  (quadratic curves, no font needed), the prototype's own `objectBoundingBox`
  gradient. Written by the script, so it cannot drift from the PNGs. Ticket 08
  (the About card) and 09 (the splash view) can use it.
- The six images in `assets/`, same names:

  | file | pixels | colour type | mark scale | what it holds | bytes |
  | --- | --- | --- | --- | --- | --- |
  | `icon.png` | 1024² | RGB (no alpha channel) | ×1.32 | the mark on the Dusk navy | 28,342 |
  | `android-icon-foreground.png` | 1024² | RGBA | ×1 | the mark on transparency, inside the safe zone | 22,201 |
  | `android-icon-background.png` | 1024² | RGB | — | solid `#0F172A` | 4,554 |
  | `android-icon-monochrome.png` | 1024² | RGBA | ×1.32 | the ring and the sign in white on transparency | 18,317 |
  | `favicon.png` | 48² | RGB | ×1.32 | the mark on the Dusk navy | 1,406 |
  | `splash-icon.png` | 1024² | RGBA | ×0.4004 | the mark on transparency, the ring's outer diameter 205 px | 12,620 |

**The drawing, as the checks measure it** (last run: 73 of 73 checks pass, exit
0):

- The sign's ink reaches 32.68 of the 33-unit safe zone, so the ticket's rule
  did not apply and its centre stays at radius 22. That farthest point is the
  top-left corner of the vertical bar, at (37.8, 25.6) on the canvas; the rest
  of the letter is nearer the centre (the top-left corner of the S's own box
  would measure 35.27, but no ink sits there). It keeps 6.86 units of clear
  space to the ring, and every image's ink comes out as exactly two separate
  pieces.
- The ring's outer edge measures 27.05 / 26.95 / 26.90 / 26.95 / 27.05 units at
  45° / 90° / 135° / 180° / 225°. Its colours at 20°…250° are
  `#815ff5 #8a5cf6 #b154d2 #c151c2 #b154d2 #8a5cf6 #815ff5`; the gap at 262°,
  270°, 278°, 352°, 360° and 368° is the ground (navy on the icon and the
  favicon, alpha 0 on the layers); the sign sits at 214,157..420,478 px of the
  icon (its ink 32.58 units from the centre), and both the sign and the ring
  are white on the monochrome layer.
- The splash's ring measures 27.00 / 26.95 / 26.60 / 26.95 / 27.00 units, which
  at 3.796 px per unit is an outer diameter of 205 px of the 1024 — the
  ticket's 20 percent — with the canvas centred on the image.
- `icon.png` has no alpha channel at all (colour type 2), so it cannot carry a
  transparent pixel; the same is true of `favicon.png` and the background
  layer.
- `sips -g pixelWidth -g pixelHeight -g hasAlpha` and `file` agree with the
  table above for all six files (macOS ImageIO reads every one of them).

**Cross-check against the prototype.** The prototype's own
`pieMark('pie1', …, 28)` was written to an SVG, rendered by QuickLook (WebKit)
at 1024 and sampled at the same canvas points: the ring gave
`#815ff5 #8a5cf6 #b154d2 #c050c2 #b154d2 #8b5df6 #815ff5` against this
script's `#815ff5 #8a5cf6 #b154d2 #c151c2 #b154d2 #8a5cf6 #815ff5` — one step in
one channel at worst — the sign `#c7d2fe` at 315° in both, and the gap empty in
both. The letterboxing caveat is real and, with the bigger sign, worse: at a
1024-pixel request QuickLook put the 108-unit drawing in a 504×510 block at
(264, 258), not even a square, because the sign now stands above the ring's
box. The script therefore uses no system renderer at all (the ticket allows the
dependency-free rasteriser) and its checks sample the written files.

**Checks run.**

- `node .scratch/hasabxesib-v2/tools/app-icon.mts` → 73/73 checks pass, exit 0.
- `npx tsc --noEmit` → fails, on another lane's work in progress in this same
  tree (`app/(tabs)/reports.tsx`, `src/domain/pie.ts`,
  `src/domain/__tests__/pie.test.ts`); none of this ticket's files appear in it.
  TypeScript's `include` skips dot-directories, so the tool was type-checked
  directly: `npx tsc --noEmit --strict --target esnext --module preserve
  --moduleResolution bundler --types node --skipLibCheck --ignoreConfig
  .scratch/hasabxesib-v2/tools/app-icon.mts` → no diagnostics.
- `npx eslint assets .scratch/hasabxesib-v2/tools/app-icon.mts` → no findings
  (the repository's config ignores `.scratch/**` and `assets/**`).
- `npx jest` — no test file of this ticket's: its files are the six PNGs, the
  tool and the SVG (the ticket's list), and the tool's verifier is the proof.

**Rows left open.** Every row of the ticket is built. Two are not this agent's
to close: the `expo export` row (an `expo` command is not the implementer's to
run; the images keep their names and `app.json` is unchanged, so the references
resolve) and the phone pass below.

**Phone pass for the user.**

1. The launcher icon: a development build (`npx expo run:android --device`, see
   the v1 handoff) or a release build only — Expo Go always shows its own icon.
   Compare it with `assets/icon.png` opened on the Mac.
2. The themed icon on Android 13+ (long-press the icon → themed icon, or a
   launcher that draws monochrome layers): see item 4 of the decisions — the
   ticket draws that layer at 1.32, so its ink reaches past the safe zone and a
   circular mask can clip the tips of the ring and the top-left of the sign.
3. The splash when the app starts (ticket 09 wires the splash view): the mark
   at a fifth of the width, centred, on the navy.
4. The favicon in a browser tab, at 48 points.

**Decisions made without the user.**

1. **The gradient is the prototype's, not the canvas's.** `x1="0" y1="0"
   x2="1" y2="1"` with no `gradientUnits` is SVG's default `objectBoundingBox`,
   so the ramp runs across the sector's own 53.08-unit box; that is what the
   user saw and picked, and the WebKit cross-check above matches it. The
   ticket's "from (0,0) to (1,1) of the canvas" would put the sector in the
   middle of the ramp only (violet to pink, no indigo, both tips violet). The
   `GRADIENT_SPACE` constant at the top of the script switches it in one line.
2. **The sign is centred on its ink box**, which for Inter's `$` is exactly the
   em box's centre (font units 745 of 2048) and exactly the advance width's
   centre — the same point `text-anchor: middle` + `dominant-baseline: central`
   gives. The prototype's `letter-spacing: -1` is not applied: it would shift a
   single glyph half a unit, and only the two-sign variant uses it.
3. **The sign keeps radius 22**, because the ticket's move-to-21 rule is
   conditional on reaching past 33 units and the ink reaches 32.68.
4. **The monochrome layer is drawn at the general icon's 1.32** because the
   ticket's sizes say so, even though that puts its ring (35.6 of 54) and sign
   (43.1 of 54) outside the adaptive icon's 33-unit safe zone; a themed
   launcher with a circular mask can clip those tips. The alternative — the
   foreground's 1.0 — is one constant if the user prefers it after the phone
   pass.
5. **The favicon keeps the Dusk navy ground** like the general icon: a
   transparent favicon would show the pale lavender sign on a white tab, where
   it nearly disappears.
6. **The images that must not have transparency are written as RGB PNGs** — no
   alpha channel, not merely an opaque one — which is what the App Store
   inspects; the layers that need transparency are RGBA.
7. **The script is `app-icon.mts`.** Node runs TypeScript directly; `.mts` is
   read as ESM without the "module type … is not specified" warning a `.ts`
   file prints (this repository's `package.json` has no `"type"`). An older
   revision of the file was swept into another agent's planning commit
   (`ccb2f9b`) while this work was in progress; this commit renames it.
8. **No jest test covers the images**, because the ticket's file list has no
   test file and the tool's own 73 pixel checks are the proof; the rasteriser
   and the drawing are exercised through them, not by a second implementation.
