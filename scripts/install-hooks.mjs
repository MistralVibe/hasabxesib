// Points git at the versioned hooks in .githooks. `npm install` and `npm ci`
// run it through the `prepare` script, so a fresh clone gets the pre-commit
// checks without a manual step.
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
} catch {
  console.warn('Could not set git core.hooksPath. Run `git config core.hooksPath .githooks` to enable the pre-commit checks.');
}
