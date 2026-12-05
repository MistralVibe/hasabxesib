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

**Status:** code complete for the card (2026-12-05), committed as `1310c5c`
(the six images, the tool, the SVG and this file); the sign's version in
`3ca36b4` is superseded and its Outcome replaced below. Open items: the
`expo export` check (the orchestrator's to run — no expo command is run by the
implementer) and the phone pass.

- [x] The monochrome layer is the ring sector and the credit card in white on transparency, the stripe transparent (the gradient is not kept in that layer). (`assets/android-icon-monochrome.png`, 1024², RGBA; the verifier reads every drawn pixel back and finds #FFFFFF only, alpha 0 with colour 0 in the rest, and 16,218 whole pixels of alpha 0 inside the stripe.)
- [x] Every image the app configuration references is replaced by a rendering of the chosen mark, with the sizes and properties listed above, and the app configuration's references still resolve. (All six names kept; `app.json` untouched. The general icon 1024, the three Android layers 1024, the favicon 48, the splash 1024 — see the table in the Outcome.)
- [x] The Android background layer is the Dusk navy; the monochrome layer is the mark's silhouette in white. (`#0F172A` on all 1,048,576 pixels of the background layer; the monochrome layer is the ring and the card's two pieces, the stripe cut through them.)
- [x] The rendering script is kept with the planning files and uses no new dependency; `package.json` and the lockfile are unchanged. (`.scratch/hasabxesib-v2/tools/app-icon.mts`, node's built-in `fs`, `zlib`, `path`, `url` only; no `node_modules` file is read any more — the font reader went with the sign — and `git status` shows `package.json` and `package-lock.json` clean.)
- [ ] `CI=1 npx expo export --platform android` exits 0 (the configuration's images resolve); committed to main with `SKIP_PRECOMMIT=1`, never pushed. (Not run: an `expo` command is not this agent's to run; the images keep their names and `app.json` is unchanged, so the references resolve. Committed with `SKIP_PRECOMMIT=1`, not pushed — the orchestrator runs the export on the combined tree.)
- [ ] Phone pass (listed in the Outcome for the user): the icon appears on the launcher only in a development build or a release build, never in Expo Go (Expo Go shows its own icon). To see it, run the development build (`npx expo run:android --device`, see the v1 handoff) or open the PNGs on the Mac.

## Outcome

**What was built.** The mark the user picked after seeing the page's candidates
— C3, the pie and a grey credit card — rendered from one definition into the
six images the app uses, with the card's stripe cut out of it as a hole. The
dollar sign is gone from every image; the ring sector, its gradient, the canvas,
the sizes per image and the splash's proportion are unchanged.

- `.scratch/hasabxesib-v2/tools/app-icon.mts` (rewritten, 1,285 lines): the
  drawing defined once — the 108-unit canvas, the ring sector (15°→255°, radii
  16/27, square ends, the prototype's `objectBoundingBox` gradient), the card
  (27 by 17 units, corner radius 3, `#94A3B8`, its centre at radius 22 and
  angle 315°, turned −45° about that centre) and its stripe (4 units tall, from
  5.5 to 1.5 above the centre line) as a second contour wound the other way, the
  Dusk navy, and the per-image scales — then:
  - the rasteriser: the shapes flattened to polygons, filled with the non-zero
    winding rule by scanline at 4×4 sub-samples per pixel (8×8 for the favicon),
    the gradient evaluated per pixel, alpha composited. The stripe is a hole
    because its contour runs against the body's, not a painted band;
  - the PNG writer on `zlib` (RGB for the images that must have no alpha at
    all, RGBA for the layers that need it);
  - the verifier, which decodes the files it just wrote with its own PNG reader
    and reads them back: dimensions and colour type, the ink's box, the ring's
    outer edge along five rays, the ring at seven angles, the gap at four, the
    card's box, the grey's angles and radius, its clearance from the ring, the
    stripe and the card's pieces read as regions of whole pixels, the corners,
    the monochrome layer's white, and a second render compared byte for byte;
  - the SVG writer. The TrueType reader that drew the dollar sign (Inter's `$`,
    its `cmap`/`loca`/`glyf` parsed by hand) went with the sign: the card needs
    no font, and the script now reads nothing from `node_modules`.
  `node .scratch/hasabxesib-v2/tools/app-icon.mts` renders then checks
  (`--render-only` / `--verify-only` split them); it exits 1 if a check fails,
  and the whole run takes about 5.5 s.
- `.scratch/hasabxesib-v2/tools/app-icon.svg` (rewritten, 949 bytes): two
  paths — the sector as two arcs, and the card as one path of two sub-paths
  (the body with its corners as arcs, the stripe the other way round) under
  `transform="translate(38.444 38.444) rotate(-45)"`, the construction the
  prototype page uses, so the stripe is a hole by the non-zero rule. Written by
  the script, so it cannot drift from the PNGs. Ticket 08 (the About card) and
  09 (the splash view) can use it.
- The six images in `assets/`, same names:

  | file | pixels | colour type | mark scale | what it holds | bytes |
  | --- | --- | --- | --- | --- | --- |
  | `icon.png` | 1024² | RGB (no alpha channel) | ×1.32 | the mark on the Dusk navy | 25,733 |
  | `android-icon-foreground.png` | 1024² | RGBA | ×1 | the mark on transparency, inside the safe zone | 20,635 |
  | `android-icon-background.png` | 1024² | RGB | — | solid `#0F172A` | 4,554 |
  | `android-icon-monochrome.png` | 1024² | RGBA | ×1.32 | the ring and the card's pieces in white on transparency | 17,178 |
  | `favicon.png` | 48² | RGB | ×1.32 | the mark on the Dusk navy | 1,219 |
  | `splash-icon.png` | 1024² | RGBA | ×0.4004 | the mark on transparency, the ring's outer diameter 205 px | 11,764 |

**The drawing, as the checks measure it** (last run: 92 of 92 checks pass, exit
0):

- The card's ink reaches 32.44 of the 33-unit safe zone — the rounded
  top-right corner (its centre is at 29.44 and its radius 3; the unrounded
  corner would measure 33.35) — so nothing had to move. Its angular span is
  273.7° to 356.3°, inside the 255°–375° gap, and it keeps 6.04 units of clear
  space to the ring at the drawing's own scale.
- On the icon's pixels: the card's box 139,139..496,496 px against the drawing's
  138.2,138.2..496.4,496.4; the grey 273.9° to 356.1°; its farthest pixel 32.39
  units from the centre; 0 of its 53,140 grey pixels inside the ring's sector
  (15°–255°, radii 16–27); the nearest grey pixel 6.10 units from the ring. The
  same readings on the foreground layer are 273.9°–356.1°, 32.37, 0 and 6.11; on
  the splash 274.2°–355.8°, 32.27, 0 and 6.21; on the 48-pixel favicon
  277.4°–352.6°, 30.89, 0 and 7.10 (the extremes shrink where only whole grey
  pixels are left at that scale).
- The stripe: 16,218 whole pixels inside it are `#0f172a` on the icon (and alpha
  0 on the monochrome layer), 9,206 alpha 0 on the foreground, 1,359 on the
  splash, 11 on the 48-pixel favicon — while the card's pieces are solid grey
  (51,227 whole pixels on the icon, 29,283 on the foreground, 4,526 on the
  splash, 70 on the favicon, white on the monochrome layer). This is what tells
  a hole from a painted band: a painted stripe would be grey, or opaque, in the
  same places.
- The gap at 262°, 268°, 360° and 366° (mid-band radius 21.5) is clear of both
  the ring and the card on every image: navy on the icon and the favicon, alpha
  0 on the layers and the splash.
- The ring still measures 27.05 / 26.95 / 26.90 / 26.95 / 27.05 units at
  45° / 90° / 135° / 180° / 225° on the icon, and gives `#815ff5 #8a5cf6
  #b154d2 #c151c2 #b154d2 #8a5cf6 #815ff5` at 20°…250°.
- The splash's grey ink spans radius 13.8 to 32.3 units at ×0.4004, and the
  ring's outer edge there is 27.00 / 26.95 / 26.60 / 26.95 / 27.00 units, which
  at 3.796 px per unit is an outer diameter of 205 px of the 1024 — the
  ticket's 20 percent — with the canvas centred on the image.
- The monochrome layer: every drawn pixel `#FFFFFF`, alpha 0 with colour 0
  everywhere else, the stripe included.
- `icon.png`, `favicon.png` and the background layer have no alpha channel at
  all (PNG colour type 2), so they cannot carry a transparent pixel.
- `sips -g pixelWidth -g pixelHeight -g hasAlpha` and `file` agree with the
  table above for all six files (macOS ImageIO reads every one of them).
- Determinism: each image's bytes are identical from two renders in the same
  run and on disk (checked per image, 25733 / 20635 / 17178 / 1219 / 11764 and
  the 4554-byte background), and a second full run of the script wrote the same
  bytes — `shasum -a 256 assets/*.png …/app-icon.svg` was unchanged between the
  two runs.

**Cross-check against the prototype.** The prototype's own
`cardMark(id, mono, -45)` — the page's mask construction, copied verbatim out
of `icon-candidates.html` — was written to an SVG and rendered by QuickLook
(WebKit) at 1024, and this script's `app-icon.svg` was rendered the same way.
Calibrated on the ring's own box (27.92…81 of the canvas, the same on both
axes), the prototype's render gives grey radius 13.60…32.40, angles
273.9°…356.1°, nearest grey pixel 6.13 units from the ring and no grey inside
the stripe's band; this drawing's SVG gives 13.66…32.09, 273.8°…356.2°, 6.07 and
none. The two agree within 0.3 units (the renders' own anti-aliasing threshold)
and with the ticket's quoted 13.8…32.4, 274°…356°, 6.2. QuickLook's letterboxing
caveat is real and was handled: a thumbnail request of 1024 put the 108-unit
canvas in a 540-px square of the image (a 432-px request gave 195 px), which is
why the script uses no system renderer at all and its checks read the written
files.

**Checks run.**

- `node .scratch/hasabxesib-v2/tools/app-icon.mts` → 92/92 checks pass, exit 0,
  about 5.5 s.
- `npx tsc --noEmit` → exit 0, no diagnostics (the tree is clean today).
  TypeScript's `include` skips dot-directories, so the tool was also
  type-checked directly: `npx tsc --noEmit --strict --target esnext --module
  preserve --moduleResolution bundler --types node --skipLibCheck --ignoreConfig
  .scratch/hasabxesib-v2/tools/app-icon.mts` → no diagnostics.
- `npx eslint .` → exit 0. The ticket's literal `npx eslint assets
  .scratch/hasabxesib-v2/tools/app-icon.mts` cannot report anything now: ESLint
  9 stops with exit 2 because every path given is ignored ("all of the files
  matching the glob pattern "assets" are ignored"); with `--no-ignore` the tool
  gets 1 warning and 0 errors — "File ignored because no matching configuration
  was supplied", the config having no `.mts` rule.
- `npx jest` → 27 suites, 320 tests, all pass. None of them is this ticket's:
  the ticket's file list has no test file, and the tool's verifier is the proof.

**Rows left open.** Every row of the ticket is built. Two are not this agent's
to close: the `expo export` row (an `expo` command is not the implementer's to
run; the images keep their names and `app.json` is unchanged, so the references
resolve — `app.json` is another lane's file today, and this ticket did not touch
it) and the phone pass below.

**Phone pass for the user.**

1. The launcher icon: a development build (`npx expo run:android --device`, see
   the v1 handoff) or a release build only — Expo Go always shows its own icon.
   Compare it with `assets/icon.png` opened on the Mac: the card's stripe should
   read as a clean cut through the card, not as a painted band.
2. The themed icon on Android 13+ (long-press the icon → themed icon, or a
   launcher that draws monochrome layers): see decision 5 — the ticket draws
   that layer at 1.32, so its ink (35.6 for the ring, 42.8 for the card) reaches
   past the adaptive icon's 33-unit safe zone and a circular mask can clip the
   ring's tips and the card's outer corner.
3. The splash when the app starts (ticket 09 wires the splash view): the mark at
   a fifth of the width, centred, on the navy, with the card in the gap.
4. The favicon in a browser tab, at 48 points: the card is a small grey shape
   there, the stripe reads as a dark line through it.

**Decisions made without the user.**

1. **The gradient is the prototype's, not the canvas's.** `x1="0" y1="0"
   x2="1" y2="1"` with no `gradientUnits` is SVG's default `objectBoundingBox`,
   so the ramp runs across the sector's own 53.08-unit box; that is what the
   user saw and picked, and the WebKit cross-check above matches it. The
   ticket's "from (0,0) to (1,1) of the canvas" would put the sector in the
   middle of the ramp only (violet to pink, no indigo, both tips violet). The
   `GRADIENT_SPACE` constant at the top of the script switches it in one line.
2. **The stripe's hole runs a hair past the card's edges.** The stripe spans the
   card's full width, so its two end borders coincide with the card's own; under
   the non-zero rule two coincident crossings cancel and the rasteriser would
   fill nothing across the band at all. The hole therefore runs 0.02 units
   (a twelfth of a pixel on the icon) beyond each end — invisible, and the same
   in effect as the prototype's mask, whose black rect is exactly the card's
   width because an SVG mask has no such coincidence.
3. **The stripe's hole is proven by its own reading, not by counting pieces.**
   Running the stripe through the full width splits the card into a 3-unit bar
   and the body, as the prototype's mask does. At the pixel level the two are
   not separable: where the stripe meets the card's own edge the anti-aliased
   edge is neither grey nor ground and joins them at every scale. So the
   verifier does not claim three pieces; it reads the stripe's whole pixels back
   (they must be the ground on the icon and the favicon, alpha 0 on the layers)
   and the card's box, which pins the bar's own outer corner.
4. **A region only counts where a whole pixel fits**, so the same reading holds
   from 12.5 pixels per unit (the icon) down to 0.59 (the favicon): a pixel
   belongs to a part only if its centre and the four corners of its square lie
   inside it. The consequence is stated rather than hidden: on the 48-pixel
   favicon the bar above the stripe is 1.8 pixels tall and holds no whole pixel,
   so its grey is read on the larger images; the favicon's card box and its 11
   stripe pixels still prove the geometry.
5. **The monochrome layer is drawn at the general icon's 1.32** because the
   ticket's sizes say so, even though that puts its ring (35.6 of 54) and card
   (42.8) outside the adaptive icon's 33-unit safe zone; a themed launcher with
   a circular mask can clip those tips. The alternative — the foreground's 1.0 —
   is one constant if the user prefers it after the phone pass.
6. **The favicon keeps the Dusk navy ground** like the general icon: a
   transparent favicon would put the grey card on a white tab, where it is a
   faint shape.
7. **The images that must not have transparency are written as RGB PNGs** — no
   alpha channel, not merely an opaque one — which is what the App Store
   inspects; the layers that need transparency are RGBA.
8. **The script is `app-icon.mts`.** Node runs TypeScript directly; `.mts` is
   read as ESM without the "module type … is not specified" warning a `.ts`
   file prints (this repository's `package.json` has no `"type"`). An older
   revision of the file was swept into another agent's planning commit
   (`ccb2f9b`) while the sign's work was in progress; this file keeps the name.
9. **No jest test covers the images**, because the ticket's file list has no
   test file and the tool's own 92 pixel checks are the proof; the rasteriser
   and the drawing are exercised through them, not by a second implementation.
10. **The gap is sampled at 262°, 268°, 360° and 366°** instead of the sign's
    six angles: at mid-band radius the card fills 274°–356° and the ring ends at
    255° and 15°, so those four are the widest clear samples — and the favicon
    needs about 2 px between a sample and either edge, which is what they have.

The sign's decisions 2 and 3 (the sign centred on its ink box; the sign keeping
radius 22 because it measured 32.68 of 33) are replaced by the ticket's own
construction: the card's centre is the same point at radius 22 and angle 315°,
its size and turn are fixed by the ticket, and its 32.44 is the rounded corner's
own measure — so there is no conditional move and no font metrics to argue about.
