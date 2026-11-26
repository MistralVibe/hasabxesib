import { StyleSheet, TextStyle } from 'react-native';

/**
 * Tabular figures for money amounts: every digit gets the same advance width,
 * so an amount column keeps its alignment when the value changes (no jitter
 * while data loads or count-ups animate). Spread it into a StyleSheet entry
 * when the amount owns the style, append it to the style array when the Text
 * also carries inline tokens (color, fontSize from the theme).
 */
export const tabularNums: TextStyle = StyleSheet.create({
  tabularNums: { fontVariant: ['tabular-nums'] },
}).tabularNums;
