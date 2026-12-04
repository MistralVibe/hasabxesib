import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import type { FontFamily } from './tokens';

/**
 * One asset per family a type token can name. The Record type makes a family
 * without an asset (or a misspelled key) a compile error instead of a silent
 * fallback to the system font. Each weight is imported on its own so the
 * bundle carries only the six files the app loads, not the whole family.
 */
export const fontAssets: Record<FontFamily, number> = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  SpaceGrotesk_700Bold,
};

/** Loads every app font; the first screen may render only once `loaded` is true. */
export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(fontAssets);
  return { loaded, error };
}
