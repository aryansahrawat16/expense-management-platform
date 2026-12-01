// Runs Lighthouse (accessibility only) and axe-core on every page and writes a11y/<label>.md and .json.
// Needs the API on API_URL and a built frontend on BASE_URL:
//   node a11y/audit.mjs before
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import lighthouse from 'lighthouse'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const label = process.argv[2] ?? 'audit'
const BASE = process.env.BASE_URL ?? 'http://localhost:4173'
const API = process.env.API_URL ?? 'http://localhost:8000'
const PORT = 9333
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const USER = { name: 'Audit User', email: 'audit@example.com', password: 'audit-pass-123' }

const PUBLIC_PAGES = [['Login', '/login'], ['Register', '/register']]
const PRIVATE_PAGES = [
  ['Dashboard', '/dashboard'], ['Expenses', '/expenses'], ['Add expense', '/add'],
  ['Budgets', '/budgets'], ['Recurring', '/recurring'], ['Import', '/import'],
]
const IMPORT_CSV = 'Date,Description,Amount\n2026-11-03,STARBUCKS #1182,-6.45\n2026-11-04,AMAZON.CA ORDER,-34.99\n' +
  '2026-11-05,PAYROLL DEPOSIT,900.00\n2026-11-06,SOMEWHERE NEW,-12.00\n'

async function api(path, { token, ...init } = {}) {
  const res = await fetch(API + path, {
    ...init, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
  })
  return { status: res.status, body: res.headers.get('content-type')?.includes('json') ? await res.json() : null }
}

function monthDate(offset, day) {
  const d = new Date()
  const m = new Date(d.getFullYear(), d.getMonth() + offset, day)
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

async function seed() {
  await api('/auth/register', { method: 'POST', body: JSON.stringify(USER) })
  const form = new URLSearchParams({ username: USER.email, password: USER.password })
  const res = await fetch(`${API}/auth/login`, { method: 'POST', body: form })
  const { access_token: token } = await res.json()

  const existing = await api('/expenses/', { token })
  if (existing.body.length === 0) {
    const add = (title, amount, category, date) =>
      api('/expenses/', { token, method: 'POST', body: JSON.stringify({ title, amount, category, date }) })
    for (let offset = -6; offset <= -1; offset++) {
      await add('Rent', 900, 'Housing', monthDate(offset, 1))
      await add('Groceries', 380, 'Food & Dining', monthDate(offset, 12))
      await add('Transit pass', 156, 'Transportation', monthDate(offset, 5))
      await add('Phone', 65, 'Utilities', monthDate(offset, 20))
    }
    await add('Laptop', 1800, 'Shopping', monthDate(-4, 22))
    await add('Groceries', 340, 'Food & Dining', monthDate(0, 1))
    await add('Dinner out', 72, 'Food & Dining', monthDate(0, 1))
    await add('Concert tickets', 90, 'Entertainment', monthDate(0, 1))
    for (const [category, monthly_limit] of [['Food & Dining', 450], ['Entertainment', 60], ['Transportation', 300]]) {
      await api('/budgets/', { token, method: 'PUT', body: JSON.stringify({ category, monthly_limit }) })
    }
    await api('/recurring/', { token, method: 'POST', body: JSON.stringify({
      title: 'Spotify', amount: 11.99, category: 'Entertainment', frequency: 'monthly', start_date: monthDate(1, 1),
    }) })
  }
  return token
}

async function settle(page) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500) // let the charts finish animating
}

async function runAxe(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  return violations.map(v => ({
    id: v.id, impact: v.impact, help: v.help, wcag: v.tags.filter(t => /^wcag\d/.test(t)),
    count: v.nodes.length, example: v.nodes[0]?.target.join(' '),
  }))
}

async function runLighthouse(url) {
  const { lhr } = await lighthouse(url, {
    port: PORT, output: 'json', logLevel: 'error', onlyCategories: ['accessibility'],
    disableStorageReset: true, formFactor: 'desktop', screenEmulation: { disabled: true },
  })
  const category = lhr.categories.accessibility
  const failing = category.auditRefs
    .map(ref => lhr.audits[ref.id])
    .filter(a => a.score !== null && a.score < 1 && a.scoreDisplayMode === 'binary')
    .map(a => ({ id: a.id, title: a.title, count: a.details?.items?.length ?? 0 }))
  return { score: Math.round(category.score * 100), failing }
}

async function auditPage(page, name, path) {
  await page.goto(BASE + path)
  await settle(page)
  const axe = await runAxe(page)
  const lh = await runLighthouse(BASE + path)
  console.log(`${name.padEnd(14)} lighthouse ${lh.score}  axe violations ${axe.length}`)
  return { name, path, lighthouse: lh, axe }
}

function toMarkdown(results) {
  const scored = results.filter(r => r.lighthouse)
  const avg = scored.reduce((s, r) => s + r.lighthouse.score, 0) / scored.length
  const totalRules = results.reduce((s, r) => s + r.axe.length, 0)
  const totalNodes = results.reduce((s, r) => s + r.axe.reduce((n, v) => n + v.count, 0), 0)
  const lines = [
    `# Accessibility audit: ${label}`, '',
    `Run ${new Date().toISOString().slice(0, 10)} against the production build (\`vite build\` + \`vite preview\`) in Chrome.`,
    'Lighthouse: accessibility category, desktop. axe-core: WCAG 2.0, 2.1 and 2.2 A/AA rules.', '',
    '| Page | Lighthouse | axe violations (rules) | Elements affected |', '|---|---|---|---|',
    ...results.map(r => `| ${r.name} | ${r.lighthouse ? r.lighthouse.score : 'n/a'} | ${r.axe.length} | ${r.axe.reduce((n, v) => n + v.count, 0)} |`),
    `| **Average / total** | **${avg.toFixed(1)}** | **${totalRules}** | **${totalNodes}** |`, '',
    'Lighthouse can only check a page as it first loads, so the import review table is axe only.', '',
    '## Issues by page', '',
  ]
  for (const r of results) {
    lines.push(`### ${r.name} (\`${r.path}\`)`, '')
    if (!r.axe.length && !r.lighthouse?.failing.length) { lines.push('No issues found.', ''); continue }
    for (const v of r.axe) {
      lines.push(`- axe \`${v.id}\` (${v.impact}, ${v.wcag.join(', ') || 'no WCAG tag'}): ${v.help}. ${v.count} element(s), e.g. \`${v.example}\``)
    }
    for (const a of r.lighthouse?.failing ?? []) {
      lines.push(`- Lighthouse \`${a.id}\`: ${a.title}${a.count ? ` (${a.count})` : ''}`)
    }
    lines.push('')
  }
  return { markdown: lines.join('\n'), average: Number(avg.toFixed(1)), totalRules, totalNodes }
}

const token = await seed()
const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'a11y-')), {
  channel: process.env.CI ? undefined : 'chrome',
  headless: true,
  viewport: { width: 1350, height: 940 },
  args: [`--remote-debugging-port=${PORT}`],
})
const page = context.pages()[0] ?? await context.newPage()
const results = []
try {
  for (const [name, path] of PUBLIC_PAGES) results.push(await auditPage(page, name, path))

  await page.goto(BASE + '/login')
  await page.evaluate(t => localStorage.setItem('token', t), token)
  for (const [name, path] of PRIVATE_PAGES) results.push(await auditPage(page, name, path))

  await page.goto(BASE + '/import')
  await settle(page)
  await page.setInputFiles('input[type=file]', { name: 'bank.csv', mimeType: 'text/csv', buffer: Buffer.from(IMPORT_CSV) })
  await page.getByRole('table').waitFor()
  const axe = await runAxe(page)
  console.log(`${'Import review'.padEnd(14)} lighthouse n/a  axe violations ${axe.length}`)
  results.push({ name: 'Import review', path: '/import (after upload)', lighthouse: null, axe })
} finally {
  await context.close()
}

const summary = toMarkdown(results)
const dir = new URL('.', import.meta.url).pathname
writeFileSync(join(dir, `${label}.md`), summary.markdown + '\n')
writeFileSync(join(dir, `${label}.json`), JSON.stringify({
  label, average: summary.average, axeRules: summary.totalRules, axeElements: summary.totalNodes, pages: results,
}, null, 2) + '\n')
console.log(`\naverage lighthouse ${summary.average}, axe ${summary.totalRules} violations on ${summary.totalNodes} elements`)
