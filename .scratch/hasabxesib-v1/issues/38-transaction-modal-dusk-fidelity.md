# 38: Transaction modal — Dusk A v2 prototype fidelity

**What to build:** restyle `app/transaction.tsx` to match `.scratch/hasabxesib-v1/prototype-transaction-modal.html`: amount as a borderless centered hero input (large, caret, "of X available" caption under it if account context gives a balance); Expense/Income segments type-colored (expense red tint / income green tint when selected); category/account chips keep selected-color border + tint pattern; Save button is the modal's only gradient element (accent → accent2 linear gradient, expo-linear-gradient). **Blocked by:** none. **Status:** ready-for-agent

- [ ] Transaction form matches prototype in dark+light; t29 behavior intact (inline per-field errors, keyboard inset so Note/Save never covered, validate-on-submit)
- [ ] All a11y work preserved; gates green; commit
