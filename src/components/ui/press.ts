/**
 * Shared touch-target constants for the accessibility pass (ticket 26).
 *
 * Visual sizes stay as designed (~28-36px); the touch area is grown with
 * `hitSlop` so every control clears the 44pt minimum. Horizontal slop stays
 * below half the 6-8px chip gap so neighbouring targets never overlap.
 */
export const CHIP_HIT_SLOP = { top: 10, bottom: 10, left: 3, right: 3 };

/** Icon-only controls (24-36px glyphs) that sit on their own. */
export const ICON_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

/** Text-only buttons (section action, "See all", skip links) — caption-size text (~16px) needs 14+14 to clear 44pt. */
export const TEXT_HIT_SLOP = { top: 14, bottom: 14, left: 8, right: 8 };

/** Full-width rows whose own padding does not reach 44pt vertically. */
export const ROW_HIT_SLOP = { top: 12, bottom: 12 };

/** Small round targets (28px color dots): horizontal slop stays within the 8px gap. */
export const DOT_HIT_SLOP = { top: 10, bottom: 10, left: 8, right: 8 };

/** Opacity for pressed feedback, applied through a Pressable style callback. */
export const PRESSED_OPACITY = 0.85;
