# 00: Every v2 string, in both dictionaries

**What to build:** All the user-facing text of v2 exists in the English source
dictionary and the Russian dictionary before any other v2 ticket starts, so no
later ticket edits the dictionaries. The app shows nothing new yet: this ticket
adds keys and nothing else. After it, the Russian dictionary still satisfies
the English `Dictionary` type and the i18n smoke test passes.

Add these keys exactly (the Russian column is the Russian dictionary's value).
Where a block named below does not exist yet, create it at the end of the
dictionary, before the closing brace, in the same style as the other blocks.

`common` (add):

| key | en | ru |
| --- | --- | --- |
| and | and | и |

`categoryManager` (new block):

| key | en | ru |
| --- | --- | --- |
| title | Categories | Категории |
| add | Add category | Добавить категорию |
| edit | Edit category | Изменить категорию |
| expenses | Expenses | Расходы |
| income | Income | Доходы |
| name | Name | Название |
| namePlaceholder | e.g. Groceries | Например, продукты |
| icon | Icon | Значок |
| color | Color | Цвет |
| typeHint | The type cannot be changed later. | Тип нельзя изменить позже. |
| moveTitle | Move to another category | Перенести в другую категорию |
| usedByTransactions | {count} transactions | {count} операций |
| usedByTransactionsOne | 1 transaction | 1 операция |
| usedByRules | {count} recurring rules | {count} повторяющихся платежей |
| usedByRulesOne | 1 recurring rule | 1 повторяющийся платёж |
| moveBody | Choose the category that {items} move to. The budget of "{name}" is deleted with it. | Выберите категорию, в которую перенести: {items}. Бюджет категории «{name}» будет удалён вместе с ней. |
| confirmMove | Move and delete | Перенести и удалить |
| deleteTitle | Delete "{name}"? | Удалить «{name}»? |
| deleteBody | Nothing uses this category. | Эта категория нигде не используется. |
| deleteBodyBudget | Its budget is deleted with it. | Её бюджет будет удалён вместе с ней. |
| lastOfType | The last {type} category cannot be deleted. | Последнюю категорию в разделе «{type}» удалить нельзя. |

`reports` (add):

| key | en | ru |
| --- | --- | --- |
| other | Other | Другое |
| a11ySlice | {category}: {amount}, {percent}% of total | {category}: {amount}, {percent}% от общего |
| a11yBar | {month}, {series}: {amount} | {month}, {series}: {amount} |
| a11yTrendSelected | Selected month: {month}, {amount} | Выбранный месяц: {month}, {amount} |

`settings` (add):

| key | en | ru |
| --- | --- | --- |
| categories | Categories | Категории |
| removeAll | Remove all transactions | Удалить все операции |
| removeAllTitle | Remove all transactions? | Удалить все операции? |
| removeAllBody | {transactions} and {transfers} will be removed. A backup is saved first as {file}. Accounts, categories, budgets and recurring rules stay. | Будут удалены {transactions} и {transfers}. Сначала будет сохранена резервная копия {file}. Счета, категории, бюджеты и повторяющиеся платежи останутся. |
| removeAllConfirm | Remove | Удалить |
| removeAllDoneTitle | Backup saved, transactions removed | Копия сохранена, операции удалены |
| removeAllDoneBody | {transactions} and {transfers} were removed. The backup is saved in the app as {file}. | Удалены {transactions} и {transfers}. Резервная копия сохранена в приложении: {file}. |
| removeAllFailed | The backup could not be saved. Nothing was removed. | Не удалось сохранить резервную копию. Ничего не удалено. |
| transferCount | {count} transfers | {count} переводов |
| transferCountOne | 1 transfer | 1 перевод |
| shareCopy | Share a copy | Поделиться копией |
| restoreBackup | Restore last backup | Восстановить из копии |
| restoreBackupBody | Backup from {date} | Копия от {date} |
| restoreConfirmTitle | Restore the backup? | Восстановить копию? |
| restoreConfirmBody | Everything in the app is replaced by the backup from {date}. | Все данные приложения будут заменены копией от {date}. |

The placeholders (`{count}`, `{items}`, `{name}`, `{type}`, `{category}`,
`{amount}`, `{percent}`, `{month}`, `{series}`, `{transactions}`, `{transfers}`,
`{file}`, `{date}`) are the same in both languages. The app's `t` function is
not changed.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Every key above exists in `src/i18n/en.ts` with the English text and in `src/i18n/ru.ts` with the Russian text, spelled exactly as in the tables.
- [ ] `npx tsc --noEmit` passes (the Russian dictionary satisfies the `Dictionary` type), `npx eslint src/i18n` has no problems, and `npx jest src/domain/__tests__/i18n.smoke.test.ts` passes.
- [ ] No other file is changed.
- [ ] Committed to main with `SKIP_PRECOMMIT=1`, never pushed.

## Outcome

**Status:** done — strings only, no app behaviour changed. 2026-12-05.

**What was built**
- `src/i18n/en.ts` and `src/i18n/ru.ts`, +43 lines each, only additions:
  - `common.and` appended to the existing `common` block.
  - `reports`: `other`, `a11ySlice`, `a11yBar`, `a11yTrendSelected` appended to the
    existing `reports` block.
  - `settings`: `categories`, `removeAll`, `removeAllTitle`, `removeAllBody`,
    `removeAllConfirm`, `removeAllDoneTitle`, `removeAllDoneBody`,
    `removeAllFailed`, `transferCount`, `transferCountOne`, `shareCopy`,
    `restoreBackup`, `restoreBackupBody`, `restoreConfirmTitle`,
    `restoreConfirmBody` appended to the existing `settings` block.
  - new `categoryManager` block (21 keys) created at the end of each dictionary,
    after `categories`, before the closing brace.
- 41 keys per file; both dictionaries are at 331 keys and full block/key parity.
- Placeholders are copied verbatim and identical in both languages; `t` in
  `src/i18n/index.tsx` was not touched, no component uses the new keys yet.

**Checks run**
- Every row of the four ticket tables was compared programmatically against the
  parsed dictionaries (all 41 rows, both languages, placeholders included) and
  matched exactly; the block/key sets of the two files are equal.
- `npx tsc --noEmit` — exit 0.
- `npx eslint src/i18n` — exit 0, no output.
- `npx jest src/domain/__tests__/i18n.smoke.test.ts` — 2 passed.
- Re-ran all three after the commit: same results (tsc 0, eslint 0, 2 tests
  passed), the table comparison still clean.
- `git status` when the checks ran showed only the two dictionaries modified.
  The parallel subagent's new `src/domain` files (`categories.ts`,
  `categoryStyle.ts`, `categories.test.ts`) appeared in the tree just before the
  commit; they were left untracked and unstaged, committed nothing of them, and
  `npx tsc --noEmit` still exits 0 with them present, so nothing here depends on
  a file this ticket does not own.

**Rows left open**
- Nothing on this ticket's checklist. The first three boxes hold; the fourth is
  the commit below.
- Note for the orchestrator: the checkbox list above was left unticked on
  purpose — this section is the record.

**What the user has to check on the phone**
- Nothing new is visible: this ticket only adds strings. One smoke pass is
  enough — open Settings → Language, switch to Русский and back, and confirm
  the app renders unchanged. The new texts appear in the tickets that use them
  (categories manager, reports, remove-all / restore).

**Decisions made**
- New keys were appended at the end of their existing blocks rather than
  inserted alphabetically or by theme, so later tickets diff cleanly and no
  existing line moves.
- `categoryManager` sits last in both files (after `categories`) in both
  dictionaries, so the block order still matches between `en` and `ru`.
- Each string stays on one source line, as in the rest of both dictionaries; the
  longer `removeAll*` and `moveBody` lines (~170-190 chars) are accepted rather
  than wrapped, since the files already carry lines of that length and no lint
  rule caps width.
- Russian keeps the ticket's own quoting: «…» inside `moveBody`, `deleteTitle`
  and `lastOfType`, plain `"…"` in English.
