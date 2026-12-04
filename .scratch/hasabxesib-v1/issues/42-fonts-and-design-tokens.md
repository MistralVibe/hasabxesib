# 42: Fonts and design tokens

**What to build:** load the Inter and Space Grotesk fonts in the app, and define the shared design values that the later parity tickets use. Inter becomes the font for all body and UI text. Space Grotesk becomes the font for the display roles named in the type verdict of the UI/UX plan (dusk-band screen titles, hero and summary figures, the ring percent label, screen and sheet titles, centered amount inputs), at weight 700. Type is expressed as tokens split into display and body roles (family, size, weight, tracking, line-height), with the values of the type-roles table in `.scratch/hasabxesib-v1/parity/foundation.md`. The spacing and corner-radius values that the prototypes reuse but the app has no token for are added as tokens: the 18 inset and the radii 18, 24, 26, 28 and 36. The shared text components (button label, section title, empty state and the other shared pieces named in the foundation report) use the type tokens. This ticket does not restyle whole screens: each screen ticket applies the roles to its own screen.

**Blocked by:** none (can start immediately).

**Status:** ready-for-agent

- [ ] `@expo-google-fonts/inter` and `@expo-google-fonts/space-grotesk` are added at exact pinned versions with the install steps in AGENTS.md, and the Android export smoke test passes
- [ ] Both fonts are loaded before the first screen draws; the app starts in Expo Go on Android with no error in the logs
- [ ] Type tokens exist for the display and body roles with the sizes, weights, tracking and line-heights of the foundation report; every display role is weight 700; money figures keep tabular numerals
- [ ] Tokens exist for the 18 inset and for the radii 18, 24, 26, 28 and 36; existing screens and tokens keep working
- [ ] Shared text components render in Inter or Space Grotesk as their role requires; a device screenshot shows it
- [ ] Existing behavior and tests are preserved; gates green (`npx tsc --noEmit && npx eslint . && npx jest`, then `CI=1 npx expo export --platform android`); committed to main, never pushed
