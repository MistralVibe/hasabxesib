/**
 * What the shipped app says about itself (ticket 08): the version the About
 * card shows and the navy the splash screen shares with the adaptive icon.
 * app.json is read as data — no expo runtime, no build, no device.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = process.cwd();

interface AppConfig {
  expo: {
    version: string;
    android?: { adaptiveIcon?: { backgroundColor?: string } };
    plugins?: (string | [string, Record<string, unknown>])[];
  };
}

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')) as AppConfig;
const expo = config.expo;

/** The props of the splash config plugin entry, or undefined when it is not listed. */
function splashProps(): Record<string, unknown> | undefined {
  const entry = (expo.plugins ?? []).find(
    (plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === 'expo-splash-screen',
  );
  return Array.isArray(entry) ? entry[1] : undefined;
}

describe('app config', () => {
  it('ships version 2.0.0', () => {
    expect(expo.version).toBe('2.0.0');
  });

  it('paints the splash screen the adaptive icon\'s navy', () => {
    // The native splash is configured by the expo-splash-screen plugin (SDK 58 no
    // longer reads a top-level `splash` key); its background is the same #0F172A
    // as android-icon-background.png, so the launch frame and the icon agree.
    expect(expo.android?.adaptiveIcon?.backgroundColor).toBe('#0F172A');
    expect(splashProps()?.backgroundColor).toBe('#0F172A');
  });

  it('changes no splash setting besides the background colour', () => {
    // No image, no resize mode, no width: the splash view draws the mark itself.
    expect(Object.keys(splashProps() ?? {})).toEqual(['backgroundColor']);
  });
});
