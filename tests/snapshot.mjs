import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(6000)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('world-order.1.auto')))
  const photo = (name) => page.screenshot({ path: '/tmp/wo-' + name + '.png' })
  const expand = (label) => page.locator('summary').filter({ hasText: label }).first().click()
  await page.goto(process.env.URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' })
  await click('World report')
  await photo('report')
  assert.match(await page.locator('.command').textContent(), /24 Feb 2022/)
  for (const label of [
    'Armed groups',
    'Standing defense agreements',
    'Sanctions and trade',
    'Territorial administration',
  ])
    await expand(label)
  await page.getByRole('button', { name: /Crimea/ }).click()
  await page.waitForTimeout(500)
  await photo('ukraine')
  await click('3D')
  await page.waitForTimeout(450)
  await photo('ukraine-globe')
  await click('Defense')
  await expand('Opening forces')
  assert.match(await page.locator('.command').textContent(), /2% of GDP/)
  await click('Orders')
  await page.getByLabel('Foreign government').selectOption('UKR')
  await expand('Opening forces')
  assert.match(await page.locator('.command').textContent(), /850,000/)
  await click('Close')
  await click('Settings')
  await click('New campaign')
  await page.getByPlaceholder('Search by country or capital').fill('France')
  await page.locator('.results button').first().click()
  await click('Start as France')
  await click('Defense')
  await click('Orders')
  await page.getByLabel('Foreign government').selectOption('DEU')
  assert.doesNotMatch(await page.locator('.command').textContent(), /Invalid Date/i)
  assert.match(await page.locator('.command').textContent(), /Article 5/)
  assert.ok(await page.getByRole('button', { name: 'Declare war', exact: true }).isDisabled())
  const old = await save()
  delete old.security.edition
  old.security.wars = []
  delete old.oilScenario
  await page.evaluate((s) => localStorage.setItem('world-order.1.auto', JSON.stringify(s)), old)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal((await save()).security.wars.length, 0)
  await page.getByRole('button', { name: /Start updated campaign/ }).click()
  await page.getByPlaceholder('Search by country or capital').waitFor()
  assert.equal((await save()).player, 'FRA')
  assert.deepEqual(errors, [])
  console.log('World report, both control projections, profiles, NATO and legacy save passed')
} finally {
  await browser.close()
}
