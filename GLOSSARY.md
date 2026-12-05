# HasabXesib

Domain language for HasabXesib, a cross-platform (iOS + Android) personal budget tracker. All code, tests, UI strings and docs use these terms.

## Language

**Account**:
A place where money lives — cash, a bank card, a bank account. Every **Transaction** and **Transfer** belongs to at least one **Account**. Has a derived **Balance**.
_Avoid_: wallet, purse

**Transaction**:
A single movement of money into (**income**) or out of (**expense**) an **Account**, tagged with a **Category**. Never a **Transfer**.
_Avoid_: entry, payment, record, movement

**Transfer**:
Moving money between two **Accounts**. It is not a **Transaction**: it never appears as income or expense in **Report**s.
_Avoid_: transaction, payment

**Category**:
A label classifying a **Transaction** (e.g. Food, Transport, Salary), with an icon and a color, of one type: expense or income. Either a **Predefined category** or a **Custom category**. Any category can be renamed, recolored or given another icon; its type never changes. User text is never translated.
_Avoid_: tag, group, type

**Predefined category**:
A **Category** the app ships with. It is shown under a translated name in each of the app's languages for as long as the user keeps that name; once renamed it is a **Custom category**.
_Avoid_: default category, built-in, system category

**Custom category**:
A **Category** whose name is the user's own text, shown as typed in every language. Created by the user, or made from a **Predefined category** by renaming it.
_Avoid_: user category, personal category

**Budget**:
A monthly spending cap set on a **Category**. Compared against the sum of expense **Transactions** in that category for the current month.
_Avoid_: limit, plan, goal

**Recurring rule**:
A template that automatically posts a **Transaction** on each due date. Visible in a scheduled queue where it can be edited or skipped before it posts.
_Avoid_: subscription (too narrow), reminder, repeat

**Balance**:
The derived sum of an **Account**'s **Transactions** and **Transfers**. Computed, never stored.
_Avoid_: amount, total (when meaning an account's balance)

**Base currency**:
The single currency chosen at onboarding; every amount in the app is denominated in it.
_Avoid_: default currency, main currency

**Money**:
An amount stored as an integer number of minor units (e.g. cents), never a float. See ADR-0003.
_Avoid_: amount (as a float), price

**Report**:
An aggregated, read-only view of **Transactions** over a period: spending by **Category**, income vs expense per month, spending trend, top categories.
_Avoid_: statistics, analytics, insights

**Period**:
A calendar month. **Budget**s and **Report**s are monthly unless stated otherwise.
_Avoid_: month (when meaning the concept), cycle

**Scrubbing**:
Moving a finger along the spending-trend chart of a **Report** to read the month under it. The chart's selected month follows the finger from month to month and stays on the last one touched.
_Avoid_: swiping, dragging, sliding

**Selected slice**:
The one slice of the spending-by-category pie that the user has tapped. It is shown pulled out of the pie, with its **Category**'s name beside the pie and its amount inside, until the selection is cleared.
_Avoid_: active slice, focused slice, pressed slice

**Other slice**:
The pie's slice for every **Category** beyond the five biggest spenders of the month, taken together.
_Avoid_: rest, remainder, misc

**Backup**:
A copy of all the app's data in the app's backup format, which the app can restore from. It either leaves the app through the share sheet (an export) or stays on the device as a **Local backup**.
_Avoid_: save file, snapshot, copy

**Local backup**:
The latest **Backup** kept in the app's own storage on the device, written before all transactions are removed.
_Avoid_: auto-backup, internal backup, hidden backup

**Remove all transactions**:
The action that deletes every **Transaction** and **Transfer** of every **Account** after saving a **Local backup**. Accounts, Categories, Budgets and Recurring rules stay.
_Avoid_: reset, clear data, wipe, delete all, start over
