/**
 * The splash screen's hand-over (v2 ticket 09), pure: when the app's content
 * may replace the splash view.
 *
 * The rule is the only decision the splash makes; the view, the fades and the
 * timer that asks are in `app/_layout.tsx`, which owns the rendering. Keeping
 * the rule here lets it be checked off-device, with no layout, router or
 * notification module in the way.
 */

/** The font state the splash waits for: `useAppFonts`'s pair, named. */
export interface FontState {
  loaded: boolean;
  error: Error | null;
}

/** How long the splash stays up, after its first frame, for the phrase to be read. */
export const SPLASH_HOLD_MS = 1200;

/**
 * The splash's hand-over rule: the app's content may render once the fonts are
 * ready — loaded, or failed and falling back to the system font — and the
 * splash has had `holdMs` to be read.
 */
export function splashHandedOver(
  fonts: FontState,
  elapsedMs: number,
  holdMs: number = SPLASH_HOLD_MS,
): boolean {
  return (fonts.loaded || fonts.error !== null) && elapsedMs >= holdMs;
}
