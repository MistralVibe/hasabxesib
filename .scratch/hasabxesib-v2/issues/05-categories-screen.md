# 05: The Categories screen under Settings

**What to build:** Settings' Manage group gets a "Categories" row, after
"Recurring payments", that opens a full-height Categories screen in the style
of the Accounts screen. The screen lists the categories in two groups,
Expenses and Income, each row showing the category's glyph in its colour and
its name. An add button opens the editor for a new category; tapping a row
opens the editor for that category. The editor edits the name, the icon and the
colour (and the type when adding), saves, and offers Delete. Deleting follows
the rules of ticket 01: a category nothing uses is deleted after a
confirmation; a used category's transactions and recurring rules move to a
category of the same type that the user picks; the last category of a type
cannot be deleted, and the delete action says so.

The behaviour, decided with the user:

- **The row and the route.** The row is drawn like the two Manage rows above
  it (`settings.categories`), with the same chevron, and opens the Categories
  route. The route is a full-height screen like Accounts and Recurring (the
  back button in the band, the same band, background and bottom spacing).
- **List mode.** The title is `categoryManager.title`. Two groups with the
  captions `categoryManager.expenses` and `categoryManager.income`, in that
  order, each row in a grouped surface with 1px edges like the Accounts rows:
  the glyph in a circle of the category's colour (the existing category icon
  component), the name in the row-title text role, and a chevron. The name of a
  predefined category is its translated name; a custom one shows its literal
  name (the app's category-label hook). The add button (`categoryManager.add`)
  sits where the Accounts screen has its add action. An empty group cannot
  happen (the last category of a type is never deleted), so there is no empty
  state.
- **Editor mode.** The title is `categoryManager.add` or
  `categoryManager.edit`. Fields, each with its caption above it:
  - Name (`categoryManager.name`, placeholder `categoryManager.namePlaceholder`),
    one line, at most 40 characters, kept above the keyboard with the app's
    shared hook. An empty (trimmed) name shows the required error under the
    field, as the other forms do.
  - Type, only when adding: the shared segmented control with Expense and
    Income, with the hint `categoryManager.typeHint` under it. When editing,
    the type is shown as a caption line (the category's type) and cannot be
    changed.
  - Icon (`categoryManager.icon`): the 24 glyphs of ticket 01's set as chips in
    a wrapped row, each showing the glyph, with the selected chip in the
    selected-chip style used elsewhere (the category colour as the border and a
    tinted fill); the selection is announced to screen readers.
  - Colour (`categoryManager.color`): the palette of ticket 01 as round colour
    chips, the selected one ringed; announced to screen readers.
  - Cancel and Save at the bottom, pinned as the other forms do when the form
    fits and scrolling with it when it does not. Save adds or updates through
    the store actions of ticket 01 and returns to the list.
  - **The name is sent only when the user changed it.** The editor shows a
    predefined category's translated name in the field; the stored English
    fallback differs from it. An icon-only or colour-only save must therefore
    send the icon and colour only, never the untouched field text, or the
    translated name would be replaced by the displayed one (see the Outcome of
    ticket 01). Compare the field's text with the text the editor opened with.
- **Delete.** A danger button in the editor, only when editing. Pressing it:
  - the deletion plan says the category is the last of its type: the button is
    disabled and `categoryManager.lastOfType` (with the type's name) is its
    caption;
  - nothing uses the category: a confirmation with `categoryManager.deleteTitle`
    and `deleteBody`, plus `deleteBodyBudget` when it has a budget; confirming
    deletes it and returns to the list;
  - the category is used: a small sheet or card titled `categoryManager.moveTitle`
    with `moveBody`, where `{items}` is the used-by text (the transactions text
    and the recurring-rules text joined by `common.and`; a count of one uses
    the "one" form; a kind with zero is left out), and the candidate categories
    as chips (glyph and name); choosing one enables the confirm button
    (`categoryManager.confirmMove`), which moves and deletes through the store
    action and returns to the list. Cancel closes it and changes nothing.
- **Nothing else changes.** The transaction form, the Budgets screen and the
  dictionaries are not touched. Custom categories are never translated.

**Blocked by:** 01 (the store actions and the icon set), 03 (the same Settings
screen file).

**Status:** code complete (2026-12-05). Open items: the phone pass below; one
check is red only because of another lane's in-flight files, see "Checks".

- [x] Settings shows the "Categories" row under Manage and it opens the Categories screen; the back button returns to Settings.
- [x] The list shows the two groups with glyph, colour and name; predefined names are translated and custom names are literal, in both languages.
- [x] Adding a category with name, type, icon and colour saves it and it appears in the transaction form's chips of that type.
- [x] Editing the name, icon or colour saves; a predefined category that is renamed shows the typed name in both languages; an icon-only or colour-only change keeps the translated name; the type cannot be changed when editing.
- [x] An empty name shows the required error; the name stays above the keyboard.
- [x] Deleting an unused category asks once (mentioning its budget when it has one) and deletes it, its budget included.
- [x] Deleting a used category shows the counts and the candidates of the same type, moves the transactions and recurring rules to the chosen one and deletes the category; the chosen category's budget now counts the moved transactions.
- [x] The last category of a type cannot be deleted and says so.
- [x] Every control is labelled for screen readers and the selections are announced.
- [x] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest` (the suite is quick) pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): add, edit and delete in both languages and themes; the icon and colour chips; the move sheet with one and with several candidates; the keyboard on the name field; a renamed predefined category on the transaction form and in Reports.

## Outcome

**What was built.** The Categories screen of v2, reachable from Settings, with
no dictionary, transaction-form, budget or data-layer change.

- `app/categories.tsx` (new): one full-height route in the Accounts screen's two
  modes.
  - **List mode.** The title is `categoryManager.title`, with the Accounts
    close button (back to Settings). Two groups with the captions
    `categoryManager.expenses` and `categoryManager.income` (announced as
    headers), in that order, each row in a 1px-edged grouped surface
    (`theme.radii.lg`): the existing `CategoryIcon` badge in the category's
    colour, the name in `theme.type.body.rowTitle` through `useCategoryLabel()`
    (translated for predefined, literal for a renamed or custom one) and a
    chevron; tapping a row opens the editor.
  - **Editor mode.** The title is `categoryManager.add` / `categoryManager.edit`.
    The name field (`categoryManager.name`, `namePlaceholder`, one line,
    `maxLength` 40) keeps itself above the keyboard with the shared
    `useKeepFocusedInputAboveKeyboard`, the scroll pads by `useKeyboardInset`,
    and an empty trimmed name shows `errors.required` under the field. When
    adding, the shared `SegmentedControl` offers Expense and Income with
    `categoryManager.typeHint` under it; when editing, the type is a caption
    line and cannot be changed. The 24 glyphs of `CATEGORY_ICONS` are chips in a
    wrapped row (selected: the chosen colour as the border and a tinted fill) and
    the 14 colours of `CATEGORY_COLORS` are round dots (selected: ringed), each
    labelled and announcing its `selected` state. Cancel and Save are the
    Accounts pills in a bottom block pinned with `marginTop: 'auto'` on a
    `flexGrow: 1` scroll content (pinned when the form fits, scrolling with it
    when it does not); the danger Delete button sits under them, only when
    editing.
  - **Delete**, from ticket 01's `planCategoryDeletion` over the store's lists.
    `lastOfType`: the button is disabled and its caption is
    `categoryManager.lastOfType` with the type's group name. `unused`: one
    confirmation (`deleteTitle` with the label, `deleteBody`, plus
    `deleteBodyBudget` when it has a budget); confirming calls the store's
    `deleteCategory` and returns to the list. `move`: a sheet (`moveTitle`,
    `moveBody` with the used-by items and the name) whose candidate chips are the
    plan's categories of the same type; choosing one enables `confirmMove`,
    which calls `moveCategoryAndDelete` and returns to the list; Cancel closes it
    and changes nothing.
  - **Pure helpers, exported and tested:** `categoryTypeName`, `usedByText`
    (the "one" forms, a zero kind left out, joined by `common.and`),
    `moveBodyText`, `deleteActionFor` (the three delete affordances),
    `categoryEdit` (the name only when the field's text differs from the text the
    editor opened with) and `categoryGroups` (Expenses first).
- `app/(tabs)/settings.tsx`: the Manage group gets the "Categories" row after
  "Recurring payments", drawn exactly like the two rows above it
  (`settings.categories`, the same chevron), opening `/categories`.
- `app/__tests__/categories.test.ts` (new): 15 tests over those helpers against
  the English dictionary's real strings — the used-by joining and its "one"
  forms, the move body, the three delete affordances (both type captions and the
  budget line), the payload rule (an untouched field sends no `name`; through
  `applyCategoryEdit` a predefined category keeps its key on an icon-only change
  and loses it when the name is typed), and the group order.

**Rows left open.** Every row is built. What no test proves, because the jest
suite has no database or screen seam (the spec's testing decisions):
1. The screen itself: navigation, the pinned actions, the sheet, the chips and
   the keyboard on the phone (phone pass 1–3, 6, 10).
2. That a rename, restyle or delete really lands in the database and survives a
   restart (phone pass 4, 5, 7, 8).
3. That the store's move carries the moved transactions into the chosen
   category's budget (ticket 01 already owns that behaviour; phone pass 8).

**Checks.**
- `npx tsc --noEmit`: clean for every file of this ticket. The command is
  currently red only in `src/domain/__tests__/pie.test.ts`, which belongs to
  ticket 06 and is being edited in the same tree by another subagent; the
  orchestrator's combined-tree run decides.
- `npx eslint app/categories.tsx "app/(tabs)/settings.tsx" app/__tests__/categories.test.ts`: clean.
- `npx jest`: the whole suite passes (25 suites, 286 tests at that moment),
  including the architecture tripwires (1px edges, type tokens, `borderCurve`
  next to every radius, the literal-radius counts — the new file adds no
  literal radius). `npx jest app/__tests__/categories.test.ts`: 15 tests pass.
- Not run: `expo export` (an `expo` command is outside this agent's rules).

**Phone pass (for the user).**
1. Settings → Manage shows "Categories" under "Recurring payments"; it opens the
   screen and the close button returns to Settings.
2. In English and Russian and in both themes: the two groups, the glyph circles,
   the names (predefined translated, a renamed one as typed) and the chevrons.
3. Add a category (name, Income, an icon, a colour) and save: it appears under
   Income and in the transaction form's income chips. Cancel discards the draft.
4. Edit a custom category's name, icon and colour and save: the row follows.
5. Rename a predefined category in Russian, then switch the language: the typed
   name stays as typed. Change only the icon of an untouched predefined category
   in Russian: its translated name must survive (this is the ticket's trap).
6. Clear the name and save: the required message appears under the field, and the
   field stays above the keyboard.
7. Delete an unused category that has a budget: the confirmation mentions the
   budget, and the Budgets screen no longer lists it afterwards.
8. Delete a used category: the sheet shows the counts (try one and several) and
   only same-type candidates. Pick one and confirm: the transactions appear under
   the chosen category (and count against its budget when it has one) and the
   Scheduled screen shows the moved recurring rules.
9. Try to delete the last category of each type: the button is disabled and its
   caption says so, in both languages.
10. With a screen reader: every row, the type control, the icon and colour chips
    (with their selected state) and the sheet's chips are announced.

**Decisions made without the user.**
1. The screen is one route with the Accounts screen's two modes rather than a
   separate editor route: the header title carries `categoryManager.add` / `edit`
   and the Accounts close button, and Cancel and Save sit in a pinned bottom block
   (the Accounts pills) so short forms pin and long ones scroll.
2. When editing, the type is a plain caption line using the group caption of the
   category's type (`categoryManager.expenses` / `.income`): the dictionaries have
   no separate "Type" word for the editor, and those are the words the
   last-of-type sentence already uses for `{type}`.
3. The delete confirmation joins `deleteBody` and `deleteBodyBudget` with a blank
   line; the `lastOfType` text sits under the disabled button instead of replacing
   its label, so the button still says what it would do.
4. The move sheet is a centred `Modal` card in the TimePicker sheet's frame
   (overlay, title, paragraph, chips, Cancel and confirm): the app has no bottom
   sheet primitive, and the permission-free pattern is that one.
5. `moveBody` always mentions the budget being deleted, even for a category with
   none: ticket 00 owns the strings and the sentence is fixed, so the screen uses
   it as written.
6. A refused move (`notFound` / `typeMismatch` / `sameCategory`) leaves everything
   as it was: they are machine reasons with no dictionary row (ticket 01,
   decision 6) and the chips only offer the plan's own candidates.
7. The icon and colour chips are labelled by position ("Icon 3", "Colour 7"), the
   Accounts colour-dot pattern: glyph names are not user-facing strings and the
   dictionaries carry no colour names.
8. A type is called the same thing everywhere on the screen (group caption,
   editor line, last-of-type sentence) through `categoryTypeName`.
9. An empty group draws nothing: the ticket states it cannot happen (the last
   category of a type is never deleted), so there is no empty state to design.
10. The route is not registered in `app/_layout.tsx` (that file is ticket 09's
    lane): expo-router picks it up with the default stack options, so it pushes
    rather than presenting as the Accounts and Recurring modals. One line there
    would give it the modal presentation — the orchestrator's call.
11. The name error is `errors.required`; `tooLong` is unreachable because the
    field's `maxLength` is `CATEGORY_NAME_MAX_LENGTH` (ticket 01, decision 5). A
    category that disappeared before saving (edited elsewhere) shows
    `errors.categoryNotFound` in the form's general error line.
12. A new category starts on the first glyph and the first colour of the sets.
