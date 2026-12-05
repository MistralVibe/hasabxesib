import type { FontVariant, TextStyle } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedScheme = 'light' | 'dark';

/**
 * PostScript names of the font files the app loads (src/theme/fonts.ts maps each
 * one to its asset). A type token can only name one of these, so a typo is a
 * type error instead of a silent fallback to the system font.
 */
export type FontFamily =
  | 'Inter_400Regular'
  | 'Inter_500Medium'
  | 'Inter_600SemiBold'
  | 'Inter_700Bold'
  | 'Inter_800ExtraBold'
  | 'SpaceGrotesk_700Bold';

/** A complete text role: family, size and weight always; tracking, line-height and tabular figures when the role has them. */
export interface TypeToken extends TextStyle {
  fontFamily: FontFamily;
  fontSize: number;
  fontWeight: NonNullable<TextStyle['fontWeight']>;
}

interface Shadow {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
}

export interface ThemeTokens {
  scheme: ResolvedScheme;
  colors: {
    background: string;
    surface: string;
    surfaceElevated: string;
    border: string;
    text: string;
    textSecondary: string;
    accent: string;
    accentDeep: string;
    accentSoft: string;
    accentText: string;
    accent2: string;
    skyGradient: readonly [string, string, string];
    income: string;
    expense: string;
    warning: string;
    danger: string;
    tabBarBackground: string;
    tabBarActive: string;
    tabBarInactive: string;
    overlay: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    /** 18: the prototypes' page inset (--gutter), also card padding and chip width. */
    inset: number;
    /** 14: the floating tab dock's margin on every side. */
    dock: number;
    /** 14: the gap between a screen's stacked rows (Transactions: search, chip groups, Filters row, then the list). */
    stack: number;
    lg: number;
    /** 26: the gap above a form field and under a screen's last card. */
    xxl: number;
    xl: number;
  };
  radii: {
    sm: number;
    md: number;
    /** 18: fields, dock items and disclosures. */
    field: number;
    /** 22: grouped list surfaces. */
    lg: number;
    /** 24: cards. */
    card: number;
    /** 26: the floating tab dock. */
    dock: number;
    /** 28: the Transactions sky band. */
    bandSm: number;
    xl: number;
    /** 36: the sky band bottom edge and sheet tops. */
    band: number;
    full: number;
  };
  type: {
    /** Space Grotesk: band and sheet titles, hero and summary figures, centered amount inputs. */
    display: typeof displayTokens;
    /** Inter: everything else. */
    body: typeof bodyTokens;
    /**
     * Ticket-21 size scale, kept only for screens that are not on roles yet.
     * Do not add usages; the per-screen parity tickets (44-52) remove them.
     */
    legacy: {
      title: number;
      heading: number;
      body: number;
      caption: number;
      amount: number;
    };
  };
  shadows: {
    card: Shadow;
    fab: Shadow;
    button: Shadow;
    /** Cross-platform boxShadow string (RN 0.76+) — shadow* props need elevation on Android. */
    dock: string;
  };
}

/**
 * The icon's own Dusk navy — the colour of `assets/android-icon-background.png`
 * and of the expo-splash-screen plugin's `backgroundColor` in app.json, which
 * cannot import it. The splash screen paints it and `appConfig.test.ts`
 * asserts app.json still agrees, so the icon, the launch frame and the app's
 * first view are the same colour. It is not a theme colour: the dark theme's
 * background (#0A0E17) is darker than the mark's.
 */
export const ICON_NAVY = '#0F172A';

const lightColors: ThemeTokens['colors'] = {
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border: '#E7EAF3',
  text: '#0F172A',
  textSecondary: '#64748B',
  accent: '#6366F1',
  accentDeep: '#4F46E5',
  accentSoft: '#EEF0FF',
  accentText: '#FFFFFF',
  accent2: '#C084FC',
  skyGradient: ['#DAE0FF', '#E9E8FF', '#F6ECFF'],
  income: '#047857',
  expense: '#E11D48',
  warning: '#D97706',
  danger: '#E11D48',
  tabBarBackground: '#FFFFFF',
  tabBarActive: '#6366F1',
  tabBarInactive: '#64748B',
  overlay: 'rgba(15, 23, 42, 0.45)',
};

const darkColors: ThemeTokens['colors'] = {
  background: '#0A0E17',
  surface: '#121828',
  surfaceElevated: '#1A2133',
  border: '#232B40',
  text: '#F1F5F9',
  textSecondary: '#94A3B8',
  accent: '#818CF8',
  accentDeep: '#6366F1',
  accentSoft: '#232A4D',
  accentText: '#0A0E17',
  accent2: '#7C3AED',
  skyGradient: ['#181343', '#2B2770', '#4A2B8F'],
  income: '#34D399',
  expense: '#FB7185',
  warning: '#FBBF24',
  danger: '#FB7185',
  tabBarBackground: '#0D1220',
  tabBarActive: '#818CF8',
  tabBarInactive: '#64748B',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

/*
 * Type roles. Values are the "Type roles" table of
 * .scratch/hasabxesib-v1/parity/foundation.md: line-height is set only where the
 * full-screen prototype sets it (the specimen's looser leading is not carried),
 * and tracking below -1 is eased to -1.5 as the type direction requires.
 */
const TABULAR: FontVariant[] = ['tabular-nums'];

/** Every display role is Space Grotesk 700 (the family is not published at 800). */
const display = (fontSize: number, extra: Partial<TypeToken> = {}): TypeToken => ({
  fontFamily: 'SpaceGrotesk_700Bold',
  fontSize,
  fontWeight: '700',
  ...extra,
});

const INTER: Record<'400' | '500' | '600' | '700' | '800', FontFamily> = {
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
};

const body = (fontWeight: keyof typeof INTER, fontSize: number, extra: Partial<TypeToken> = {}): TypeToken => ({
  fontFamily: INTER[fontWeight],
  fontSize,
  fontWeight,
  ...extra,
});

const displayTokens = {
  /** Home hero balance. */
  hero: display(52, { letterSpacing: -1.5, lineHeight: 52, fontVariant: TABULAR }),
  /** Centered amount inputs: Transaction 50, Accounts 46, Recurring 44. */
  amountInputLg: display(50, { letterSpacing: -1.5, lineHeight: 50, fontVariant: TABULAR }),
  amountInputMd: display(46, { letterSpacing: -1.5, lineHeight: 46, fontVariant: TABULAR }),
  amountInputSm: display(44, { letterSpacing: -1.5, lineHeight: 44, fontVariant: TABULAR }),
  /** Accounts total balance. */
  balance: display(36, { letterSpacing: -1.5, fontVariant: TABULAR }),
  /** Accounts: the "TMT" unit in front of the total balance figure (the prototype's span keeps the figure's family and weight). */
  balanceUnit: display(13, { letterSpacing: 0.4 }),
  /** Sky-band screen titles and the Recurring header; 32 is the Transactions prototype's 1.05 (the other band prototypes leave the natural leading). */
  screenTitle: display(30, { letterSpacing: -1, lineHeight: 32 }),
  /** Onboarding welcome headline (1.15 leading). */
  headline: display(30, { letterSpacing: -1, lineHeight: 35 }),
  /** Budgets summary figure. */
  figureLg: display(27, { letterSpacing: -1, fontVariant: TABULAR }),
  /** Reports donut centre. */
  figureMd: display(26, { letterSpacing: -0.5, fontVariant: TABULAR }),
  /** Home budget card amount. */
  figureSm: display(24, { letterSpacing: -0.5, fontVariant: TABULAR }),
  /** Home spent-this-month figure. */
  figureXs: display(22, { letterSpacing: -0.5, fontVariant: TABULAR }),
  /** Transaction and Accounts screen titles, the Onboarding step-2 band title. */
  sheetTitle: display(22, { letterSpacing: -0.5 }),
  /** Home ring percent. */
  ringLabel: display(20),
  /** Budgets "of X" qualifier inside the summary. */
  qualifier: display(17, { letterSpacing: -0.3 }),
  /** Reports cashflow chip value. */
  chipValue: display(15, { letterSpacing: -0.3, fontVariant: TABULAR }),
  /** Onboarding budget cap input. */
  input: display(15, { letterSpacing: 0.2, fontVariant: TABULAR }),
  /** Budgets percent badge. */
  percentBadge: display(13, { fontVariant: TABULAR }),
} satisfies Record<string, TypeToken>;

const bodyTokens = {
  // Headings
  /** Section headings, the empty-state title and the Recurring form title. */
  sectionTitle: body('700', 15),
  /** Accounts form card title. */
  formTitle: body('800', 17, { letterSpacing: -0.3 }),
  /** Onboarding currency group heads ("Popular", "All currencies"). */
  groupTitle: body('700', 13, { letterSpacing: 0.3 }),
  /** Reports month card label. */
  monthLabel: body('700', 16, { letterSpacing: -0.2 }),

  // Rows
  /** Transaction, Home, Reports and Budgets row titles. */
  rowTitle: body('600', 15),
  /** Budgets row names (the one screen that sets 15.5). */
  rowTitleMd: body('600', 15.5),
  /** Budgets row status label ("On track"); tabular for the amounts the unbudgeted rows show in its place. */
  rowStatus: body('700', 12.5, { fontVariant: TABULAR }),
  /** Budgets row and summary meta lines and section action (the screen that sets 12.5 / 600). */
  rowMeta: body('600', 12.5, { fontVariant: TABULAR }),
  /** Settings and Recurring rule row titles. */
  rowTitleLg: body('600', 16),
  /** Accounts row names and the Settings About title. */
  rowTitleBold: body('700', 16),
  /** Transaction, Home and Reports row subtitles. */
  rowSubtitle: body('400', 12),
  /** Recurring rule subtitles and queue dates, the Onboarding currency name. */
  rowSubtitleMd: body('500', 13),
  /** Settings row subtitles. */
  rowSubtitleLg: body('400', 13, { lineHeight: 18 }),
  /** Row amounts: 15 (Home, Transactions, Reports), 16 (Recurring), 16/800 (Accounts). */
  rowAmount: body('700', 15, { fontVariant: TABULAR }),
  rowAmountLg: body('700', 16, { fontVariant: TABULAR }),
  rowAmountBold: body('800', 16, { fontVariant: TABULAR }),

  // Captions and labels
  /**
   * Small semibold label: greeting, count under a band title, section action, field
   * captions, account type. Tabular so the figures that use it stay aligned.
   */
  label: body('600', 13, { fontVariant: TABULAR }),
  /** `label` at 700, still tabular: the Settings currency-display value ("TMT (0.00)"), selected 13px chips and Recurring's Skip link. */
  labelBold: body('700', 13, { fontVariant: TABULAR }),
  /** Settings section captions (outside the cards). */
  captionSection: body('700', 12, { letterSpacing: 1.1, lineHeight: 16 }),
  /** Transactions date headers, Onboarding step labels and Recurring field labels. */
  captionDate: body('700', 12, { letterSpacing: 0.3 }),
  /** Recurring queue caption. */
  captionQueue: body('700', 12, { letterSpacing: 0.6 }),
  /** Onboarding kicker and Home hero captions. */
  captionKicker: body('700', 12, { letterSpacing: 1.2 }),
  /** Transactions filter group labels. */
  captionFilter: body('700', 11, { letterSpacing: 1 }),
  /** Home budget card caption and Reports donut caption (tabular for the bar meta). */
  captionBudget: body('600', 12, { fontVariant: TABULAR }),
  /** Home ring "of budget". */
  ringCaption: body('600', 10),

  // Chips
  /** Filter, language, type and account chips; 700 when selected. */
  chipLabel: body('600', 14),
  chipLabelSelected: body('700', 14),
  /** Budget and Recurring chips. */
  chipLabelSm: body('600', 13),
  /** Transactions month chip (Budgets tracks its own at 0.4). */
  monthChip: body('700', 12, { letterSpacing: 0.3, fontVariant: TABULAR }),
  /** Home and Reports currency chips. */
  currencyChip: body('700', 11, { letterSpacing: 0.4 }),
  /** Currency code under the Recurring centered amount (`.amount .cur`). */
  amountCurrency: body('700', 11, { letterSpacing: 1.2 }),
  /** Currency code under the Accounts centered amount (`.amount .cur`); Recurring's `amountCurrency` is one step smaller. */
  amountCurrencyLg: body('700', 12, { letterSpacing: 1 }),
  /** Home "+X this month". */
  deltaChip: body('700', 12.5, { fontVariant: TABULAR }),
  /** Reports legend percent. */
  percentChip: body('600', 11),
  /** Reports trend chip: the month run. */
  trendChip: body('700', 11),
  /** Reports trend chip: the figure run (the prototype's `b`, 800 with -0.2). */
  trendChipValue: body('800', 11, { letterSpacing: -0.2, fontVariant: TABULAR }),
  /** Reports cashflow chip label. */
  cashLabel: body('700', 10, { letterSpacing: 0.8 }),

  // Buttons
  /** Accounts and Settings primary pills (the shared Button). */
  buttonLabel: body('700', 15),
  /** Transaction and Recurring cancel buttons. */
  buttonGhost: body('600', 15),
  /** Recurring save (the Onboarding call to action tracks 0.1: override there). */
  buttonLg: body('700', 16, { letterSpacing: 0.2 }),
  /** Transaction save. */
  buttonXl: body('800', 17, { letterSpacing: 0.2 }),

  // Fields
  /** Text inputs, search fields and field values. */
  fieldInput: body('400', 15),
  /** Recurring and Accounts field values. */
  fieldValue: body('600', 15),
  /** Onboarding currency code. */
  fieldCurrency: body('700', 16, { letterSpacing: 0.2 }),

  // Paragraphs and helper text
  /** Onboarding welcome body. */
  welcome: body('400', 16, { lineHeight: 23 }),
  /** 16px regular text with no tighter role: the error-screen body. */
  bodyLg: body('400', 16),
  /** Empty-state body. */
  emptyBody: body('400', 13, { lineHeight: 19 }),
  /** Legends, "of X budget" helpers and About lines; tabular for the amounts they carry. */
  small: body('400', 13, { fontVariant: TABULAR }),
  /** Onboarding budget note. */
  note: body('400', 12, { lineHeight: 18 }),
  /** Budgets hint. */
  helper: body('500', 12),
  /** Settings warning. */
  warning: body('600', 12.5, { lineHeight: 17 }),

  // Charts
  chartLabel: body('600', 9, { lineHeight: 9 }),
  chartValue: body('700', 9, { lineHeight: 9 }),
  chartLabelBold: body('800', 9, { lineHeight: 9 }),

  // Tab dock
  tabLabel: body('400', 10),
  tabLabelActive: body('700', 10),

  // Segmented control
  segmentLabel: body('600', 15),
  segmentLabelSelected: body('800', 15),
  /** The Settings and Recurring segmented controls, one step smaller. */
  segmentLabelSm: body('600', 14),
  segmentLabelSmSelected: body('700', 14),
} satisfies Record<string, TypeToken>;

export function buildTheme(scheme: ResolvedScheme): ThemeTokens {
  return {
    scheme,
    colors: scheme === 'light' ? lightColors : darkColors,
    spacing: { xs: 4, sm: 8, md: 16, inset: 18, dock: 14, stack: 14, lg: 24, xxl: 26, xl: 36 },
    radii: { sm: 10, md: 14, field: 18, lg: 22, card: 24, dock: 26, bandSm: 28, xl: 30, band: 36, full: 9999 },
    type: { display: displayTokens, body: bodyTokens, legacy: { title: 30, heading: 22, body: 16, caption: 13, amount: 38 } },
    shadows: {
      card: {
        shadowColor: scheme === 'light' ? '#0F172A' : '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: scheme === 'light' ? 0.05 : 0.35,
        shadowRadius: 10,
      },
      fab: {
        shadowColor: scheme === 'light' ? '#4F46E5' : '#818CF8',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 14,
      },
      button: {
        shadowColor: scheme === 'light' ? '#0F172A' : '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      },
      dock: '0px 6px 18px rgba(15, 23, 42, 0.10)',
    },
  };
}
