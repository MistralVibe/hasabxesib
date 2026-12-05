// The fixed choices the category editor offers (ticket 01 of v2): 24 glyphs of
// Ionicons, the icon font the app already uses, and the predefined categories'
// colours. Tests check every glyph against the font's glyph map and the palette
// against the seeded predefined categories.

/**
 * Icon choices. The first fourteen are the glyphs the predefined categories use,
 * in seed order; the rest widen the set for custom categories.
 */
export const CATEGORY_ICONS: readonly string[] = [
  // predefined (src/db/seed.ts)
  'fast-food', 'car', 'home', 'cart', 'film', 'medkit', 'repeat', 'school',
  'airplane', 'ellipsis-horizontal', 'briefcase', 'laptop', 'trending-up', 'gift',
  // extra choices for custom categories
  'cafe', 'pizza', 'shirt', 'bus', 'game-controller', 'fitness', 'book', 'paw',
  'cash', 'pricetag',
];

/** Colour choices: the predefined categories' colours, distinct, in their existing order. */
export const CATEGORY_COLORS: readonly string[] = [
  '#F59E0B', '#3B82F6', '#8B5CF6', '#EC4899', '#F43F5E', '#10B981', '#6366F1',
  '#0EA5E9', '#14B8A6', '#6B7280', '#15803D', '#65A30D', '#0D9488', '#D946EF',
];
