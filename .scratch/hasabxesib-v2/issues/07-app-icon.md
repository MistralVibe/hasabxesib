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

**Status:** ready-for-agent

- [ ] The monochrome layer is the ring sector and the dollar sign in white on transparency (the gradient is not kept in that layer).
- [ ] Every image the app configuration references is replaced by a rendering of the chosen mark, with the sizes and properties listed above, and the app configuration's references still resolve.
- [ ] The Android background layer is the Dusk navy; the monochrome layer is the mark's silhouette in white.
- [ ] The rendering script is kept with the planning files and uses no new dependency; `package.json` and the lockfile are unchanged.
- [ ] `CI=1 npx expo export --platform android` exits 0 (the configuration's images resolve); committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): the icon appears on the launcher only in a development build or a release build, never in Expo Go (Expo Go shows its own icon). To see it, run the development build (`npx expo run:android --device`, see the v1 handoff) or open the PNGs on the Mac.

## Outcome

_(filled in by the implementer)_
