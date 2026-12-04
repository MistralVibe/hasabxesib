## Accounts and transfers (modal sheet + transfer form)

**Verdict:** The list half of the sheet is close to value-for-value: header, total card, grouped account rows and action pills match on order, sizes, spacing and type scale. The gaps are structural and typographic: the open transfer form replaces the list instead of stacking beneath it, the sheet is a full-screen modal with no 96px top offset, rounded top corners, hairline edge or grab handle, and none of the three display roles (sheet title, total figure, transfer amount) use Space Grotesk. Inside the transfer form the date field is rebuilt as caption-plus-row with different metrics, and the amount block sits lower with its "TMT" prefix on the baseline instead of raised.

**Checked:** 32 elements; 16 match; 16 differ.

| # | Element | Prototype | App | Axis | Visibility | Fix direction |
|---|---|---|---|---|---|---|
| 1 | Sheet content structure | Total card, account rows, pills and open transfer form stacked in one scroll @ prototype-accounts-modal.html:281-327 | Transfer mode hides list and pills; only header + form render @ app/accounts.tsx:265,425 | layout | high | Keep list and pills; append form below |
| 2 | Sheet top edge | `top: 96px`; backdrop visible above the sheet @ prototype-accounts-modal.html:77 | No top offset; full-screen SafeAreaView @ app/accounts.tsx:246,482; `presentation: 'modal'` @ app/_layout.tsx:156 | layout | high | Sheet starts 96px from top |
| 3 | Date field label | "Date" inline in the row: icon, label, value, chevron @ prototype-accounts-modal.html:310-311 | "Date" caption above the row (13px, mb 6); row is icon, value, chevron @ src/components/ui/DateField.tsx:73,89-91,185 | layout | high | Label inline; drop caption above |
| 4 | Sheet title family | Space Grotesk (display role) @ prototype-accounts-modal.html:201,204 | `fontFamily` not set (system font) @ app/accounts.tsx:485 | type | medium | Space Grotesk on title |
| 5 | Total balance figure family | Space Grotesk; nested "TMT" prefix inherits it @ prototype-accounts-modal.html:104,202,204 | `fontFamily` not set on figure or prefix @ app/accounts.tsx:498-499 | type | medium | Space Grotesk on total figure |
| 6 | Transfer amount family | Space Grotesk @ prototype-accounts-modal.html:203-204 | `fontFamily` not set @ app/accounts.tsx:578-580 | type | medium | Space Grotesk on amount figure |
| 7 | Grab handle | 38×4, radius 999, margin 10 auto 2 @ prototype-accounts-modal.html:84-85,237 | not present @ app/accounts.tsx:246-252 | layout | medium | Add 38×4 grab handle |
| 8 | Sheet top corners and edge | radius 36px 36px 0 0; 1px hairline border, so content inset is 19px @ prototype-accounts-modal.html:78-79,87 | No radius or border on root; content inset 18px @ app/accounts.tsx:482,249 | spacing | medium | Round top corners 36; hairline edge |
| 9 | "TMT" prefix alignment | `vertical-align: 16px` (raised to digit tops) @ prototype-accounts-modal.html:105 | Nested Text on the figure's baseline; no offset @ app/accounts.tsx:274 | layout | medium | Raise prefix 16px above baseline |
| 10 | Amount block vertical rhythm | margin 20px 0 4px; line-height 1; "TMT" margin-top 8px @ prototype-accounts-modal.html:145-147 | gap 10 + marginTop 10 + padding 10; "TMT" 20px below the line box @ app/accounts.tsx:535,584-585 | spacing | medium | 20px margin, line-height 1, 8px caption |
| 11 | Date value text | 15px / 600 @ prototype-accounts-modal.html:155 | 16px (theme.type.body), weight not set @ src/components/ui/DateField.tsx:90; src/theme/tokens.ts:117 | type | medium | 15px semibold date value |
| 12 | Note input text | 15px, weight not set (400) @ prototype-accounts-modal.html:156-157 | 15px / 600 @ app/accounts.tsx:560 | type | medium | Regular weight note input |
| 13 | Conversion hint row | No element between "TMT" and Date field @ prototype-accounts-modal.html:300-305 | "≈ …" 13px row rendered once the amount is valid @ app/accounts.tsx:455-457,589 | layout | medium | Drop conversion hint row |
| 14 | Amount letter-spacing | -1.5px (type-direction rule overrides -2px) @ prototype-accounts-modal.html:208 | -2 @ app/accounts.tsx:581 | type | low | -1.5px letter-spacing |
| 15 | Amount line-height | 1 (= 46px) @ prototype-accounts-modal.html:146 | 52 @ app/accounts.tsx:582 | type | low | line-height 1 |
| 16 | Field label to chips gap | margin-bottom 7px (`margin: 10px 0 7px`) @ prototype-accounts-modal.html:134 | formCard `gap: 10` @ app/accounts.tsx:535 | spacing | low | 7px label-to-chips gap |
| 17 | Gap above form buttons | margin-top 16px @ prototype-accounts-modal.html:160 | gap 10 + buttonRow marginTop 12 = 22px @ app/accounts.tsx:535,516 | spacing | low | 16px above form buttons |
| 18 | Form card bottom padding | padding 18px 18px 16px @ prototype-accounts-modal.html:131 | padding 18 on all sides @ app/accounts.tsx:534 | spacing | low | 16px bottom padding |
| 19 | Date field box | height 50px; padding 0 16px; radius 16px @ prototype-accounts-modal.html:150-151 | No fixed height; padding 14/14; radius radii.md 14 @ src/components/ui/DateField.tsx:81,189-190; src/theme/tokens.ts:116 | spacing | low | 50px height, 16px inset, radius 16 |
| 20 | Date field icon and gap | icon 19px; 12px gap between items @ prototype-accounts-modal.html:150,306 | icon 18px; marginLeft 10 after icon @ src/components/ui/DateField.tsx:89-90 | layout | low | 19px icon, 12px gap |
| 21 | Date figure numerals | tabular-nums on the date value @ prototype-accounts-modal.html:90,311 | fontVariant not set @ src/components/ui/DateField.tsx:90 | type | low | tabular-nums on date figure |
| 22 | Currency prefix gap | margin-right 8px @ prototype-accounts-modal.html:105 | Trailing space in `{currency} ` text @ app/accounts.tsx:274 | spacing | low | 8px gap after prefix |

Plus 2 smaller differences: pill horizontal padding (app adds paddingHorizontal 18 @ app/accounts.tsx:524; prototype `.pill` has none @ prototype-accounts-modal.html:122); bottom safe-area inset under the scroll (app SafeAreaView `edges={['top','bottom']}` @ app/accounts.tsx:246; prototype scrolls to the screen bottom with 26px padding @ prototype-accounts-modal.html:86-87).

**Outside the three axes**
- Palette tokens differ from the prototype's Dusk A v2 set (surface #121828 vs #151A2E, border #232B40 vs 7% white, accent2 #7C3AED vs #C084FC) @ src/theme/tokens.ts:90-99 vs prototype-accounts-modal.html:31-35.
- Icons: Ionicons replace the inline SVGs; the date chevron points down in the app, right in the prototype @ src/components/ui/DateField.tsx:91 vs prototype-accounts-modal.html:312.
- Amount is an empty TextInput by default whose placeholder "Amount (TMT)" renders at 46px/800 @ app/accounts.tsx:441,578-581; the prototype shows a filled "100.00" figure @ prototype-accounts-modal.html:301.
