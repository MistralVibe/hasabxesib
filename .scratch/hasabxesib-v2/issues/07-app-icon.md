# 07: The app's own icon

**What to build:** The app gets the icon the user picked from the prototype
page (`.scratch/hasabxesib-v2/prototypes/icon-candidates.html`), in every
image the app configuration references, replacing the template's images. The
About card and the splash background are ticket 08.

**Chosen look:** _(the user's pick is recorded here before this ticket starts;
until then the ticket waits.)_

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

**Blocked by:** the user's choice of the look (recorded above).

**Status:** waiting for the user's pick

- [ ] Every image the app configuration references is replaced by a rendering of the chosen mark, with the sizes and properties listed above, and the app configuration's references still resolve.
- [ ] The Android background layer is the Dusk navy; the monochrome layer is the mark's silhouette in white.
- [ ] The rendering script is kept with the planning files and uses no new dependency; `package.json` and the lockfile are unchanged.
- [ ] `CI=1 npx expo export --platform android` exits 0 (the configuration's images resolve); committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): the icon appears on the launcher only in a development build or a release build, never in Expo Go (Expo Go shows its own icon). To see it, run the development build (`npx expo run:android --device`, see the v1 handoff) or open the PNGs on the Mac.

## Outcome

_(filled in by the implementer)_
