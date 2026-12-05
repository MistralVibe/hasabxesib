# 01: Categories: renaming, restyling and deleting in the data layer

**What to build:** The data layer can do to a category what the Categories
screen (ticket 05) will need, with no screen yet. Every category, predefined
or custom, can be renamed, given another icon and another colour; its type
never changes. A category can be deleted when nothing uses it, or after its
transactions and recurring rules have moved to another category of the same
type, chosen by the caller; its budget is deleted with it. The last category of
a type can never be deleted.

The rules, decided with the user:

- **Renaming a predefined category makes it a custom one.** A category has a
  translated-name key (predefined) or none (custom). When the name changes,
  the key is cleared, so the typed name is shown as typed in every language
  (the app's rule: user text is never translated). Changing only the icon or
  the colour keeps the key. Renaming a custom category changes its name only.
- **A name is required and at most 40 characters.** Two categories may share a
  name; there is no uniqueness rule.
- **Deletion plan.** A pure function returns one of three outcomes for a
  category and the user's data: `unused` (no transaction and no recurring rule
  uses it; it may still have a budget, reported), `move` (the counts of the
  transactions and recurring rules that use it, whether it has a budget, and
  the candidate categories: every other category of the same type), or
  `lastOfType` (no other category of the same type exists; this wins over
  `move`).
- **Moving and deleting** happens in one database transaction: the category's
  transactions and recurring rules point at the chosen category, the
  category's budget (if any) is deleted, and the category is deleted. The
  chosen category must exist, have the same type and not be the category
  itself; otherwise nothing changes and the reason is returned. The moved
  transactions count against the chosen category's budget if it has one; the
  chosen category's cap is not changed. A scheduled budget alert of the
  deleted budget is cancelled the same way the Budgets screen cancels one when
  it removes a budget.
- **No schema change.** The migration count stays at 1; every column needed
  already exists.
- **Icon set and palette.** A fixed list of 24 glyph names from the icon font
  the app already uses (`@expo/vector-icons` Ionicons), containing every glyph
  a predefined category uses, and the palette of the predefined categories'
  colours (distinct values, in their existing order). A test checks that every
  glyph in the set exists in the font's glyph map (the Ionicons glyph map file
  inside `@expo/vector-icons` in `node_modules`) and that every predefined
  category's glyph and colour are in the set.

Build it in the layers the app already has:

- A new pure domain module for categories (rules and the deletion plan), with
  tests covering: a rename clears the translated-name key of a predefined
  category and of a custom one alike; an icon-only or colour-only change keeps
  the key; every outcome of the deletion plan, including `lastOfType` winning
  over `move`, candidates excluding the category itself and the other type,
  and the counts; the icon set and palette checks.
- The repository: update a category's name, key, icon and colour; delete a
  category; move a category's activity to another and delete it, in one
  transaction.
- The store: actions that call them and refresh the affected lists
  (categories, transactions, budgets, recurring rules), returning the outcome
  so a screen can show the reason when nothing changed. The alert of a deleted
  budget is cancelled as the existing budget-removal action does.

Keep the glossary's words in names and comments: category, transaction,
recurring rule, budget.

**Blocked by:** None (can start immediately).

**Status:** code complete (2026-12-05). Open items: the three database
behaviours below are exercised on the phone only (no database seam in jest, as
the spec's testing section decides); the three new `errors.*` machine reasons
need no dictionary row yet, see "Decisions" 5 and 6.

- [x] A predefined category that is renamed has no translated-name key and shows the typed name; an icon-only or colour-only change keeps the key (tested).
- [x] The deletion plan returns `unused`, `move` with counts and candidates of the same type, or `lastOfType`, as defined above (tested).
- [x] Moving and deleting runs in one transaction; an unknown, same-type-mismatched or identical target changes nothing and reports why.
- [x] The deleted category's budget is deleted and its scheduled alert cancelled; transactions and recurring rules point at the chosen category afterwards.
- [x] The icon set has 24 glyphs that all exist in the font, includes every predefined category's glyph, and the palette includes every predefined colour (tested).
- [x] No screen and no dictionary is changed. `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest <new test file>` pass.
  tsc and eslint clean; the new suite passes (23 tests), as do the whole suite
  (22 suites, 229 tests) and the architecture tripwires.
- [x] Committed to main with `SKIP_PRECOMMIT=1` (only the files of this ticket), never pushed.

## Outcome

**What was built.** The data layer can rename, restyle and delete a category;
no screen and no dictionary was touched.

- `src/domain/categories.ts` (new, pure): `CATEGORY_NAME_MAX_LENGTH` (40),
  `validateCategoryName` (trim, then required and at most 40), `applyCategoryEdit`
  (name/icon/colour patch; a supplied name that differs clears `nameKey`),
  `planCategoryDeletion` (`lastOfType` | `unused` | `move`, with the category's
  budget, the transaction and recurring-rule counts, and the candidates of the
  same type), and the result types the store and the screen share
  (`CategoryEditResult`, `CategoryMoveOutcome`, `CategoryMoveRefusal`,
  `CategoryDeleteOutcome`).
- `src/domain/categoryStyle.ts` (new): `CATEGORY_ICONS` (24 Ionicons glyphs: the
  fourteen the predefined categories use, in seed order, then ten extra choices)
  and `CATEGORY_COLORS` (the predefined colours, distinct, in their existing
  order — 14 values).
- `src/db/repositories.ts`: `updateCategory` (writes only `nameKey`, `name`,
  `icon`, `color`; its `CategoryPatch` type cannot express a type change),
  `deleteCategory` (budget and category deleted in one transaction, returns the
  deleted budget's id), `moveCategoryActivityAndDelete` (validates the target,
  then moves transactions and recurring rules, deletes the budget and the
  category, all in one `withTransactionSync`; returns the reason when it
  refuses).
- `src/stores/useDataStore.ts`: `updateCategory` (domain edit, then the row and
  the categories list), `deleteCategory` (plans, deletes only an `unused`
  category, reloads the lists, cancels the deleted budget's alert exactly as
  `removeBudget` does) and `moveCategoryAndDelete` (moves, reloads, cancels the
  deleted budget's alert). Both returning the outcome/reason.
- `src/domain/__tests__/categories.test.ts` (new): 23 tests — the name rule, the
  rename/restyle key rule on predefined and custom categories, purity and type
  immutability, every deletion-plan outcome and its precedence, the candidate
  rule, and the icon set and palette against the Ionicons glyph map in
  `node_modules` and against `PREDEFINED_CATEGORIES`.
- No schema change: the migration count stays at 1.

**Rows left open.** Every data-layer row is built. What is not proven by a test
(the jest suite has no database seam, per the spec's testing decisions):
1. That the moved rows really point at the chosen category and that the deleted
   budget row is gone (phone check 2).
2. That the scheduled alert of the deleted budget is cancelled (phone check 3).
3. That a reload after a rename shows the typed name in both languages
   (phone check 4).
4. The move refusals (`notFound`, `typeMismatch`, `sameCategory`) are code
   paths only a bug can reach; they were reviewed, not exercised.

**Phone check.**
1. Delete an unused category that has a budget: the Budgets screen no longer
   lists it, and re-opening the app does not bring it back.
2. Move a used category's activity to another category of the same type: the
   Transactions list shows the moved transactions under the chosen category,
   the chosen category's budget counts them (if it has one) and its cap is
   unchanged, and the Scheduled screen shows the moved recurring rules.
3. After step 1, no alert for the deleted budget fires (set its cap low, spend
   over it, wait for the alert window).
4. Rename a predefined category in one language, switch the language: the typed
   name stays as typed. Restart the app: still the typed name. Then change only
   its icon: the translated name comes back unless it was renamed.
5. Try to delete the last category of a type: the screen must show the
   `lastOfType` caption and cannot delete (this ticket supplies the reason).

**Decisions made without the user.**
1. `CategoryEdit`'s fields are all optional, and only a supplied `name` that
   differs from the stored one clears `nameKey`. This is what lets ticket 05
   submit "icon only" safely: if the editor always re-submits the name field, a
   Russian user who only picks an icon would send the translated label and lose
   the translated name. Ticket 05 must send `name` only when the user edited the
   field (or compare the field text with the displayed label first).
2. `isPredefined` is left as seeded; the repository cannot write it. The
   glossary defines a custom category by its missing `nameKey`, which is what
   `useCategoryLabel` reads, so a renamed predefined category shows the typed
   name while keeping its seeded position in the list ordering. The alternative
   (also clearing `is_predefined`) was not asked for and would have changed the
   list order of renamed categories.
3. `lastOfType` wins over `unused` as well as over `move`: a type always keeps
   one category, used or not. The ticket names only `move`; the spec's sentence
   ("the last category of a type can never be deleted") is absolute.
4. The recurring-rule count includes inactive rules: they still point at the
   category and move with it, so they must be counted and moved.
5. The name rule lives in the domain (`validateCategoryName`) and returns the
   machine reasons `required` and `tooLong`. `required` is the existing
   `errors.required`; `tooLong` has no dictionary row in ticket 00, and the
   field's `maxLength` makes it unreachable — it is a guard, not a message. The
   length is measured after trimming, in UTF-16 units, which is what the field's
   `maxLength` counts.
6. The move refusals are machine reasons (`notFound`, `typeMismatch`,
   `sameCategory`), not dictionary keys: ticket 00 adds no `errors.*` row for
   them and the screen only offers candidates the plan produced. If a screen
   ever shows one, it needs a dictionary row and a mapping in that ticket.
7. `deleteCategory` in the repository deletes the budget before the category,
   in one transaction, and returns the deleted budget's id so the store can
   cancel the alert without re-reading state. Its precondition (the caller
   planned `unused`) is documented on the function; the store is the only
   caller and it plans first.
8. Moving bumps `updated_at` on the moved transactions and recurring rules: the
   row changed, and every other update path in the repository does the same.
9. The store reloads after a delete or a move (categories, transactions,
   budgets and recurring rules all change) and patches the categories list after
   an edit (nothing else can change).
10. The icons and palette are literals in `categoryStyle.ts`, not derived from
    `src/db/seed.ts` at runtime: a domain module importing the database's seed
    would invert the layering. The test pins the correspondence instead (glyph
    map, predefined glyphs, palette order).
