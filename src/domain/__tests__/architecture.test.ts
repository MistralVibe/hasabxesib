/**
 * Architecture tripwires (retro output, see .scratch/hasabxesib-v1/RETRO.md).
 * Mechanical rules that code-review kept catching by hand. These tests make
 * them deterministic: a violation fails `npx jest` instead of a review.
 */
import * as fs from 'fs';
import * as path from 'path';

const ROOT = process.cwd();

function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectSourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.test.tsx')) out.push(full);
  }
  return out;
}

const sourceFiles = [...collectSourceFiles(path.join(ROOT, 'app')), ...collectSourceFiles(path.join(ROOT, 'src'))];

describe('architecture tripwires', () => {
  it('never imports chart libraries that require react-native-skia (ADR-0005)', () => {
    const forbidden = ['victory-native', 'react-native-svg', 'react-native-skia'];
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      const text = fs.readFileSync(file, 'utf8');
      for (const line of text.split('\n')) {
        if (/^\s*import\s/.test(line) && forbidden.some((dep) => line.includes(`'${dep}'`) || line.includes(`"${dep}"`))) {
          offenders.push(`${path.relative(ROOT, file)}: ${line.trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('money *100//100 conversion lives only in src/domain/money.ts (ADR-0003)', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      if (file.endsWith(path.join('src', 'domain', 'money.ts'))) continue;
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (/([*/])\s*100\b/.test(line) && /minor|amount/i.test(line)) {
          offenders.push(`${path.relative(ROOT, file)}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it('every borderRadius in UI code sets borderCurve alongside (iOS corner clipping)', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      if (!file.endsWith('.tsx')) continue;
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (/borderRadius\s*:/.test(line)) {
          const window = lines.slice(i, i + 4).join('\n');
          if (!/borderCurve\s*:/.test(window)) {
            offenders.push(`${path.relative(ROOT, file)}:${i + 1}: ${line.trim()}`);
          }
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it('the FAB glow (shadows.fab) is reserved for floating elements, inline CTAs use shadows.button', () => {
    const button = fs.readFileSync(path.join(ROOT, 'src', 'components', 'ui', 'Button.tsx'), 'utf8');
    expect(button).toContain('theme.shadows.button');
    expect(button).not.toContain('theme.shadows.fab');

    const fabOwners = sourceFiles.filter((file) => fs.readFileSync(file, 'utf8').includes('theme.shadows.fab'));
    expect(fabOwners.map((file) => path.relative(ROOT, file))).toEqual([
      path.join('src', 'components', 'ui', 'FloatingAddButton.tsx'),
    ]);
    // Every floating add button goes through that one component.
    const fabUsers = sourceFiles.filter((file) => /FloatingAddButton\b/.test(fs.readFileSync(file, 'utf8')) && !file.endsWith('FloatingAddButton.tsx'));
    expect(fabUsers.map((file) => path.relative(ROOT, file)).sort()).toEqual([
      path.join('app', '(tabs)', 'home.tsx'),
      path.join('app', '(tabs)', 'transactions.tsx'),
    ]);
  });

  it('names font families only through the type tokens (a literal elsewhere silently falls back to the system font)', () => {
    const themeDir = path.join(ROOT, 'src', 'theme') + path.sep;
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      if (file.startsWith(themeDir)) continue;
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        if (/fontFamily\s*:/.test(line)) {
          offenders.push(`${path.relative(ROOT, file)}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it('draws edges 1px thick as every prototype does: no hairline borders outside the three shared pieces still to convert', () => {
    const notYetConverted = [
      path.join('src', 'components', 'ui', 'Card.tsx'),
      path.join('src', 'components', 'ui', 'DateField.tsx'),
      path.join('src', 'components', 'ui', 'SegmentedControl.tsx'),
    ];
    const offenders = sourceFiles
      .filter((file) => fs.readFileSync(file, 'utf8').includes('StyleSheet.hairlineWidth'))
      .map((file) => path.relative(ROOT, file))
      .filter((file) => !notYetConverted.includes(file));
    expect(offenders).toEqual([]);
  });

  it('takes radii from theme.radii: a literal equal to a token value only gets rarer', () => {
    const tokenValues = [10, 14, 18, 22, 24, 26, 28, 30, 36, 9999];
    const literal = new RegExp(`border(Top|Bottom|Left|Right)?Radius:\\s*(${tokenValues.join('|')})\\b`);
    const counts: Record<string, number> = {};
    for (const file of sourceFiles) {
      const count = fs.readFileSync(file, 'utf8').split('\n').filter((line) => literal.test(line)).length;
      if (count > 0) counts[path.relative(ROOT, file)] = count;
    }
    // Lower a number as its literals move to tokens; never raise one.
    expect(counts).toEqual({
      [path.join('app', '(tabs)', 'reports.tsx')]: 12,
      [path.join('app', '(tabs)', 'budgets.tsx')]: 9,
      [path.join('app', 'accounts.tsx')]: 4,
      [path.join('app', '(tabs)', 'transactions.tsx')]: 4,
      [path.join('src', 'components', 'ui', 'Toggle.tsx')]: 2,
      [path.join('src', 'components', 'ui', 'BudgetRing.tsx')]: 1,
    });
  });

  it('paints the status-bar strip with the page colour: a Screen background is always c.background', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles) {
      if (!file.endsWith('.tsx')) continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const tag of text.match(/<Screen\b[\s\S]*?>/g) ?? []) {
        if (/background=/.test(tag) && !/background=\{c\.background\}/.test(tag)) {
          const line = text.slice(0, text.indexOf(tag)).split('\n').length;
          offenders.push(`${path.relative(ROOT, file)}:${line}: ${tag.replace(/\s+/g, ' ').trim()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
