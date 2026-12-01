# Accessibility audit: before

Run 2026-12-01 against the production build (`vite build` + `vite preview`) in Chrome.
Lighthouse: accessibility category, desktop. axe-core: WCAG 2.0, 2.1 and 2.2 A/AA rules.

| Page | Lighthouse | axe violations (rules) | Elements affected |
|---|---|---|---|
| Login | 89 | 1 | 2 |
| Register | 89 | 1 | 2 |
| Dashboard | 93 | 2 | 4 |
| Expenses | 70 | 5 | 61 |
| Add expense | 95 | 1 | 2 |
| Budgets | 96 | 1 | 1 |
| Recurring | 96 | 1 | 2 |
| Import | 95 | 1 | 1 |
| Import review | n/a | 1 | 2 |
| **Average / total** | **90.4** | **14** | **77** |

Lighthouse can only check a page as it first loads, so the import review table is axe only.

## Issues by page

### Login (`/login`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 2 element(s), e.g. `button`
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (2)
- Lighthouse `landmark-one-main`: Document does not have a main landmark. (1)

### Register (`/register`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 2 element(s), e.g. `button`
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (2)
- Lighthouse `landmark-one-main`: Document does not have a main landmark. (1)

### Dashboard (`/dashboard`)

- axe `aria-prohibited-attr` (serious, wcag2a, wcag412): Elements must only use permitted ARIA attributes. 1 element(s), e.g. `.mt-4:nth-child(3)`
- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 3 element(s), e.g. `.gap-1\.5`
- Lighthouse `aria-prohibited-attr`: Elements use prohibited ARIA attributes (1)
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (3)

### Expenses (`/expenses`)

- axe `button-name` (critical, wcag2a, wcag412): Buttons must have discernible text. 28 element(s), e.g. `tr:nth-child(1) > td:nth-child(5) > .justify-end.gap-1.items-center > .disabled\:opacity-40.hover\:text-red-600.hover\:bg-red-50`
- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 2 element(s), e.g. `.gap-2.flex > .bg-sky-600.text-white.hover\:bg-sky-700`
- axe `label` (critical, wcag2a, wcag412): Form elements must have labels. 2 element(s), e.g. `input:nth-child(2)`
- axe `link-name` (serious, wcag2a, wcag244, wcag412): Links must have discernible text. 28 element(s), e.g. `a[href="/edit/26"]`
- axe `select-name` (critical, wcag2a, wcag412): Select element must have an accessible name. 1 element(s), e.g. `select`
- Lighthouse `button-name`: Buttons do not have an accessible name (28)
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (2)
- Lighthouse `label`: Form elements do not have associated labels (2)
- Lighthouse `link-name`: Links do not have a discernible name (28)
- Lighthouse `select-name`: Select elements do not have associated label elements. (1)
- Lighthouse `td-has-header`: `<td>` elements in a large `<table>` do not have table headers. (1)

### Add expense (`/add`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 2 element(s), e.g. `.text-gray-400`
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (2)

### Budgets (`/budgets`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 1 element(s), e.g. `.bg-sky-600`
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (1)

### Recurring (`/recurring`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 2 element(s), e.g. `.bg-sky-600`
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (2)

### Import (`/import`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 1 element(s), e.g. `.text-xs.text-gray-400`
- Lighthouse `color-contrast`: Background and foreground colors do not have a sufficient contrast ratio. (1)

### Import review (`/import (after upload)`)

- axe `color-contrast` (serious, wcag2aa, wcag143): Elements must meet minimum color contrast ratio thresholds. 2 element(s), e.g. `.text-gray-400.text-xs`

