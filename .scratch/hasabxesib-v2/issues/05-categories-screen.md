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

**Status:** ready-for-agent

- [ ] Settings shows the "Categories" row under Manage and it opens the Categories screen; the back button returns to Settings.
- [ ] The list shows the two groups with glyph, colour and name; predefined names are translated and custom names are literal, in both languages.
- [ ] Adding a category with name, type, icon and colour saves it and it appears in the transaction form's chips of that type.
- [ ] Editing the name, icon or colour saves; a predefined category that is renamed shows the typed name in both languages; an icon-only or colour-only change keeps the translated name; the type cannot be changed when editing.
- [ ] An empty name shows the required error; the name stays above the keyboard.
- [ ] Deleting an unused category asks once (mentioning its budget when it has one) and deletes it, its budget included.
- [ ] Deleting a used category shows the counts and the candidates of the same type, moves the transactions and recurring rules to the chosen one and deletes the category; the chosen category's budget now counts the moved transactions.
- [ ] The last category of a type cannot be deleted and says so.
- [ ] Every control is labelled for screen readers and the selections are announced.
- [ ] `npx tsc --noEmit`, `npx eslint <changed files>` and `npx jest` (the suite is quick) pass; committed to main with `SKIP_PRECOMMIT=1`, never pushed.
- [ ] Phone pass (listed in the Outcome for the user): add, edit and delete in both languages and themes; the icon and colour chips; the move sheet with one and with several candidates; the keyboard on the name field; a renamed predefined category on the transaction form and in Reports.

## Outcome

_(filled in by the implementer)_
