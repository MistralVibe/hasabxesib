/**
 * Token v2 contract (uiux-plan §c, ticket 21) and the type-role + spacing
 * additions of ticket 42 (values: .scratch/hasabxesib-v1/parity/foundation.md,
 * "Type roles" and "Shared spacing and radii").
 * Locks the contrast-driven value changes + the new shadow/gradient tokens so a
 * future colour tweak cannot silently drop below WCAG contrast again.
 */
import { FontFamily, buildTheme } from '../tokens';
import { fontAssets } from '../fonts';

const INTER_FILE: Record<string, FontFamily> = {
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
};

function channels(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = buildTheme('light');
const dark = buildTheme('dark');

describe('token v2 contrast', () => {
  it('light income meets 4.5:1 on surface (emerald-700)', () => {
    expect(light.colors.income).toBe('#047857');
    expect(contrast(light.colors.income, light.colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('dark income stays legible', () => {
    expect(contrast(dark.colors.income, dark.colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('light inactive tab label meets 3:1 non-text contrast (slate-500)', () => {
    expect(light.colors.tabBarInactive).toBe('#64748B');
    // the floating dock renders on c.surface, not on the legacy tabBarBackground
    expect(contrast(light.colors.tabBarInactive, light.colors.surface)).toBeGreaterThanOrEqual(3);
  });
});

describe('token v2 additions', () => {
  it('exposes the new accent2 violet in both themes', () => {
    expect(light.colors.accent2).toBe('#C084FC');
    expect(dark.colors.accent2).toBe('#7C3AED');
  });

  it('exposes the Dusk sky gradient stops per scheme', () => {
    expect(light.colors.skyGradient).toEqual(['#DAE0FF', '#E9E8FF', '#F6ECFF']);
    expect(dark.colors.skyGradient).toEqual(['#181343', '#2B2770', '#4A2B8F']);
  });

  it('adds a subtle shadows.button next to the FAB glow', () => {
    for (const theme of [light, dark]) {
      expect(theme.shadows.button.shadowOffset).toEqual({ width: 0, height: 2 });
      expect(theme.shadows.button.shadowOpacity).toBe(0.12);
      expect(theme.shadows.button.shadowRadius).toBe(6);
      // the FAB glow must stay heavier than the inline-button shadow
      expect(theme.shadows.fab.shadowOpacity).toBeGreaterThan(theme.shadows.button.shadowOpacity);
      expect(theme.shadows.fab.shadowRadius).toBeGreaterThan(theme.shadows.button.shadowRadius);
    }
    expect(dark.shadows.button.shadowColor).toBe('#000000');
  });
});

describe('type roles: display (Space Grotesk)', () => {
  const { display } = buildTheme('light').type;

  it('sets every display role in Space Grotesk at weight 700 (user decision, 2026-12-04)', () => {
    const roles = Object.keys(display);
    expect(roles.length).toBeGreaterThan(0);
    for (const [role, token] of Object.entries(display)) {
      expect([role, token.fontFamily, token.fontWeight]).toEqual([role, 'SpaceGrotesk_700Bold', '700']);
    }
  });

  it('gives the hero balance a unit line box and eases its tracking to -1.5', () => {
    expect(display.hero).toMatchObject({ fontSize: 52, letterSpacing: -1.5, lineHeight: 52 });
  });

  it('sizes the centered amount inputs 50 / 46 / 44 with a unit line box', () => {
    expect(display.amountInputLg).toMatchObject({ fontSize: 50, letterSpacing: -1.5, lineHeight: 50 });
    expect(display.amountInputMd).toMatchObject({ fontSize: 46, lineHeight: 46 });
    expect(display.amountInputSm).toMatchObject({ fontSize: 44, lineHeight: 44 });
  });

  it('sizes the band title 30/-1 (32 line box), the onboarding headline (35) the sheet title 22/-0.5 and the total balance 36/-1.5', () => {
    expect(display.screenTitle).toMatchObject({ fontSize: 30, letterSpacing: -1, lineHeight: 32 });
    expect(display.headline).toMatchObject({ fontSize: 30, letterSpacing: -1, lineHeight: 35 });
    expect(display.sheetTitle).toMatchObject({ fontSize: 22, letterSpacing: -0.5 });
    expect(display.balance).toMatchObject({ fontSize: 36, letterSpacing: -1.5 });
  });

  it('sizes the summary figures 27 / 26 / 24 / 22 and the ring label 20', () => {
    expect(display.figureLg).toMatchObject({ fontSize: 27, letterSpacing: -1 });
    expect(display.figureMd).toMatchObject({ fontSize: 26, letterSpacing: -0.5 });
    expect(display.figureSm).toMatchObject({ fontSize: 24, letterSpacing: -0.5 });
    expect(display.figureXs).toMatchObject({ fontSize: 22, letterSpacing: -0.5 });
    expect(display.ringLabel).toMatchObject({ fontSize: 20 });
  });

  it('sizes the Accounts total-balance unit prefix 13 with 0.4 tracking (a letter unit: no tabular figures)', () => {
    expect(display.balanceUnit).toMatchObject({ fontSize: 13, fontWeight: '700', letterSpacing: 0.4 });
    expect(display.balanceUnit.fontVariant).toBeUndefined();
  });

  it('keeps tabular numerals on every money figure', () => {
    const money = [
      'hero',
      'amountInputLg',
      'amountInputMd',
      'amountInputSm',
      'balance',
      'figureLg',
      'figureMd',
      'figureSm',
      'figureXs',
      'chipValue',
      'input',
      'percentBadge',
    ] as const;
    for (const role of money) {
      expect([role, display[role].fontVariant]).toEqual([role, ['tabular-nums']]);
    }
  });
});

describe('type roles: body (Inter)', () => {
  const { body } = buildTheme('light').type;

  it('sets every body role in the Inter file that matches its weight', () => {
    const roles = Object.keys(body);
    expect(roles.length).toBeGreaterThan(0);
    for (const [role, token] of Object.entries(body)) {
      expect([role, token.fontFamily]).toEqual([role, INTER_FILE[token.fontWeight]]);
    }
  });

  it('sizes the shared pieces as the prototypes do (section title 15, action and label 13, button 15)', () => {
    expect(body.sectionTitle).toMatchObject({ fontSize: 15, fontWeight: '700' });
    expect(body.label).toMatchObject({ fontSize: 13, fontWeight: '600' });
    expect(body.emptyBody).toMatchObject({ fontSize: 13, fontWeight: '400', lineHeight: 19 });
    expect(body.buttonLabel).toMatchObject({ fontSize: 15, fontWeight: '700' });
    expect(body.buttonGhost).toMatchObject({ fontSize: 15, fontWeight: '600' });
    expect(body.segmentLabel).toMatchObject({ fontSize: 15, fontWeight: '600' });
    expect(body.segmentLabelSelected).toMatchObject({ fontSize: 15, fontWeight: '800' });
    expect(body.fieldInput).toMatchObject({ fontSize: 15, fontWeight: '400' });
    // the date field value (transaction, recurring and accounts prototypes: 15 / 600)
    expect(body.fieldValue).toMatchObject({ fontSize: 15, fontWeight: '600' });
    // the Settings currency-display value (prototype-settings.html `.currline b`: 13 / 700, tabular)
    expect(body.labelBold).toMatchObject({ fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] });
  });

  it('tracks the uppercase captions and chips as the prototypes do', () => {
    expect(body.captionSection).toMatchObject({ fontSize: 12, fontWeight: '700', letterSpacing: 1.1, lineHeight: 16 });
    expect(body.captionDate).toMatchObject({ fontSize: 12, letterSpacing: 0.3 });
    expect(body.captionQueue).toMatchObject({ fontSize: 12, letterSpacing: 0.6 });
    expect(body.captionKicker).toMatchObject({ fontSize: 12, letterSpacing: 1.2 });
    expect(body.captionFilter).toMatchObject({ fontSize: 11, letterSpacing: 1 });
    expect(body.monthChip).toMatchObject({ fontSize: 12, fontWeight: '700', letterSpacing: 0.3 });
    expect(body.currencyChip).toMatchObject({ fontSize: 11, letterSpacing: 0.4 });
    expect(body.deltaChip).toMatchObject({ fontSize: 12.5 });
  });

  it('sets the Reports trend chip in two runs: the month at 700, the figure at 800 with -0.2 and tabular figures', () => {
    expect(body.trendChip).toMatchObject({ fontSize: 11, fontWeight: '700' });
    expect(body.trendChipValue).toMatchObject({ fontSize: 11, fontWeight: '800', letterSpacing: -0.2, fontVariant: ['tabular-nums'] });
  });

  it('sizes the rows 15 / 15.5 / 16, the chip labels 14 / 13 and the small segments 14', () => {
    expect(body.rowTitle).toMatchObject({ fontSize: 15, fontWeight: '600' });
    expect(body.rowTitleMd).toMatchObject({ fontSize: 15.5, fontWeight: '600' });
    expect(body.rowTitleLg).toMatchObject({ fontSize: 16, fontWeight: '600' });
    expect(body.rowSubtitle).toMatchObject({ fontSize: 12, fontWeight: '400' });
    expect(body.rowAmount).toMatchObject({ fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] });
    expect(body.chipLabel).toMatchObject({ fontSize: 14, fontWeight: '600' });
    expect(body.chipLabelSelected).toMatchObject({ fontSize: 14, fontWeight: '700' });
    expect(body.chipLabelSm).toMatchObject({ fontSize: 13, fontWeight: '600' });
    expect(body.segmentLabelSm).toMatchObject({ fontSize: 14, fontWeight: '600' });
    expect(body.segmentLabelSmSelected).toMatchObject({ fontSize: 14, fontWeight: '700' });
  });

  it('sizes the Budgets status and meta lines 12.5 (700 / 600), tabular for the figures they carry', () => {
    expect(body.rowStatus).toMatchObject({ fontSize: 12.5, fontWeight: '700', fontVariant: ['tabular-nums'] });
    expect(body.rowMeta).toMatchObject({ fontSize: 12.5, fontWeight: '600', fontVariant: ['tabular-nums'] });
  });

  it('sizes the amount currency caption (Recurring: 11 / 700 / 1.2)', () => {
    expect(body.amountCurrency).toMatchObject({ fontSize: 11, fontWeight: '700', letterSpacing: 1.2 });
  });

  it('sizes the amount currency caption (Accounts: 12 / 700 / 1, one step above Recurring\'s 11)', () => {
    expect(body.amountCurrencyLg).toMatchObject({ fontSize: 12, fontWeight: '700', letterSpacing: 1 });
  });

  it('keeps tabular numerals on the generic tokens that carry figures (counts, helpers, bar meta)', () => {
    for (const role of ['label', 'small', 'captionBudget'] as const) {
      expect([role, body[role].fontVariant]).toEqual([role, ['tabular-nums']]);
    }
  });

  it('gives the dock labels regular weight when inactive and 700 when active', () => {
    expect(body.tabLabel).toMatchObject({ fontSize: 10, fontWeight: '400' });
    expect(body.tabLabelActive).toMatchObject({ fontSize: 10, fontWeight: '700' });
  });

  it('keeps the ticket-21 size scale for screens not yet on roles', () => {
    expect(buildTheme('light').type.legacy).toEqual({ title: 30, heading: 22, body: 16, caption: 13, amount: 38 });
  });
});

describe('spacing and radii additions (ticket 42)', () => {
  const theme = buildTheme('light');

  it('adds the 18 inset and the 26 section gap next to the existing spacing scale', () => {
    expect(theme.spacing).toEqual({ xs: 4, sm: 8, md: 16, inset: 18, lg: 24, xxl: 26, xl: 36, dock: 14, stack: 14 });
  });

  it('gives the prototype\'s 26 gap a token (form fields, the space under the last card)', () => {
    expect(theme.spacing.xxl).toBe(26);
  });

  it('gives the tab dock its prototype margin (14 on every side, ticket 43)', () => {
    expect(theme.spacing.dock).toBe(14);
  });

  it('gives the gap between stacked rows its own 14, apart from the dock margin (ticket 54)', () => {
    expect(theme.spacing.stack).toBe(14);
  });

  it('adds the prototype radii 18, 24, 26, 28 and 36 next to the existing ones', () => {
    expect(theme.radii).toEqual({
      sm: 10,
      md: 14,
      field: 18,
      lg: 22,
      card: 24,
      dock: 26,
      bandSm: 28,
      xl: 30,
      band: 36,
      full: 9999,
    });
  });

  it('is identical in both schemes (type and metrics do not depend on colour)', () => {
    const dark = buildTheme('dark');
    expect(dark.type).toEqual(theme.type);
    expect(dark.spacing).toEqual(theme.spacing);
    expect(dark.radii).toEqual(theme.radii);
  });
});

describe('font loading', () => {
  it('registers exactly the font families the type tokens name', () => {
    const { display, body } = buildTheme('light').type;
    const used = new Set<FontFamily>();
    for (const token of [...Object.values(display), ...Object.values(body)]) used.add(token.fontFamily);
    expect([...used].sort()).toEqual([
      'Inter_400Regular',
      'Inter_500Medium',
      'Inter_600SemiBold',
      'Inter_700Bold',
      'Inter_800ExtraBold',
      'SpaceGrotesk_700Bold',
    ]);
    // a token family without an asset would silently fall back to the system font;
    // an asset no token names would ride along in the bundle for nothing
    expect(Object.keys(fontAssets).sort()).toEqual([...used].sort());
  });
});
