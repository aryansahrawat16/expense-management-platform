# Accessibility audit: after

Run 2026-12-01 against the production build (`vite build` + `vite preview`) in Chrome.
Lighthouse: accessibility category, desktop. axe-core: WCAG 2.0, 2.1 and 2.2 A/AA rules.

| Page | Lighthouse | axe violations (rules) | Elements affected |
|---|---|---|---|
| Login | 100 | 0 | 0 |
| Register | 100 | 0 | 0 |
| Dashboard | 100 | 0 | 0 |
| Expenses | 100 | 0 | 0 |
| Add expense | 100 | 0 | 0 |
| Budgets | 100 | 0 | 0 |
| Recurring | 100 | 0 | 0 |
| Import | 100 | 0 | 0 |
| Import review | n/a | 0 | 0 |
| **Average / total** | **100.0** | **0** | **0** |

Lighthouse can only check a page as it first loads, so the import review table is axe only.

## Issues by page

### Login (`/login`)

No issues found.

### Register (`/register`)

No issues found.

### Dashboard (`/dashboard`)

No issues found.

### Expenses (`/expenses`)

No issues found.

### Add expense (`/add`)

No issues found.

### Budgets (`/budgets`)

No issues found.

### Recurring (`/recurring`)

No issues found.

### Import (`/import`)

No issues found.

### Import review (`/import (after upload)`)

No issues found.

## Checked by hand

Automated tools only catch part of WCAG, so I checked these in Chrome with the keyboard:

- Signing in with only Tab and Enter, with a visible focus ring on every control
- "Skip to main content" shows on the first Tab and moves focus into the page
- Changing pages sets a new page title and moves focus to the page heading
- "Show as table" on the trends chart opens and closes with the keyboard, flips `aria-expanded`, and lists every month
- Budget bars read as "Entertainment budget: 150% used, over budget", and the over and warning states differ in more than color: stripes, an 80% tick, an icon and a text label
- The import upload box shows a focus ring when tabbed to, the review table has a caption, and each checkbox and dropdown is named after its row ("Include Starbucks", "Category for Starbucks")
- The import result ("2 transactions found, 1 skipped") is announced through a status region
- At 320px wide (the same as 400% zoom) every page fits without sideways scrolling. The sidebar turns into a Menu button (`aria-expanded`, closes after picking a page) and wide tables scroll inside their own box

## Found later by the end-to-end tests

The audit above checks each page in one state. The Playwright tests run axe in other states too, and they found two issues the audit missed. Both are fixed:

- `link-in-text-block` on the dashboard when there are no budgets yet. The "Set a monthly limit" link was only set apart by color, so inline links are now underlined.
- `color-contrast` on the import review screen. Unchecked rows were faded to 50% opacity, which made their text too light. They now keep readable text with a light background, and the title is struck through.

Not tested: a real screen reader (VoiceOver or NVDA).
