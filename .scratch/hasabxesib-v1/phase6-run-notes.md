# Phase 6 run notes: decisions made without asking (night of 2026-12-04)

The user asked for the remaining tickets (43 to 52) to be implemented by
subagents while away, and said: decide any open question yourself, note it
here, and report everything at the end. Each entry says what was decided and
why. Anything the user may want to reverse is marked **reversible**.

## Before the run

1. **Work in the shared project folder, not in separate copies.** The
   orchestration skill (`implement-spec`) gives each implementer its own copy
   of the repository. That was not used, for two reasons: a copy outside the
   project folder needs the user's approval for every file access, and the
   user is asleep; a copy inside the project folder would be picked up by the
   test runner and the linter. Instead, implementers work at the same time in
   the one project folder, each owning its own files and committing only those.
2. **Every ticket is committed straight to `main`.** The skill lands tickets on
   a separate integration branch first. The project rule in AGENTS.md is to
   commit each ticket to `main`, and nothing is pushed.
3. **One Android export per wave, run by the orchestrator.** Running exports at
   the same time in one folder would overwrite each other's output, so
   implementers run the type check, the linter and the tests only.
4. **Only the orchestrator edits the handoff file.** Two implementers appending
   to the same file would conflict. Implementers report their items for the
   phone pass, and the orchestrator adds them.
5. **Wave order:** tickets 43 and 49 first (the user's request), then the other
   eight at the same time, once the first wave passes all checks.
6. **One code review at the very end,** over all tickets together, as the
   orchestration skill describes, instead of one review per ticket.
7. **No phone checks.** This is the user's earlier decision (handoff file):
   one pass on the phone after all tickets are code complete. Nothing in this
   run is verified on a phone.

## During the run

### Ticket 49 (Onboarding), committed as `a1d35d1` and `5bbdc15`

8. **"Popular" currencies are TMT, USD and EUR,** the group the prototype
   shows. No such list existed, so the implementer added a small tested helper
   that splits the currency list into the two groups.
9. **The space under the buttons stays 26 as a minimum, plus the phone's own
   bottom inset.** The prototype has no home indicator; a fixed 26 could put a
   button under the indicator on an iPhone.
10. **The two sky glows are drawn as a clipped diagonal gradient.** React
    Native has no radial gradient, and blur effects are banned (ADR-0005).
11. **The ticket text was wrong and the prototype was followed.** The ticket
    said both new group headings ("Popular", "All currencies") would use the
    display font. The prototype sets them in the body font, Inter; only the
    two screen titles and the budget amounts use Space Grotesk.
12. **One optional property was added to the shared category icon** (a badge
    size), and one type role and two dictionary entries were added. Nothing
    existing changed meaning.

### Ticket 43 (Shared controls), committed as `0a9e9d4` and `e9bba97`

13. **The Settings theme switch now uses the shared segmented control,** in a
    compact size that keeps the Settings prototype's own numbers (40 tall,
    14 labels, gradient fill). The ticket said to bring it "in line", which I
    read as "use the shared component".
14. **The date field keeps one height, 54, on every screen.** The Recurring
    and Accounts prototypes show 48 and 50. The label follows each prototype:
    a caption above the field on Recurring, "Date" inside the field on
    Accounts, none on the Transaction screen.
15. **The floating button sits 21 above the tab bar** (the prototype's value)
    on both Home and Transactions.
16. **Rows deliberately left for the per-screen tickets:** the icon badge
    sizes, the border widths, and the gap between the Settings About card and
    the tab bar.

### Check after wave 1 (tickets 43 and 49 together, at `e9bba97`)

Types and lint clean, 109 tests in 15 suites pass, and the Android export
succeeds.
