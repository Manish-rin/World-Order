import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(66000)
  page.on('pageerror', (err) => console.log('ERROR', err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 120))
  })
  page.on('response', async (r) => {
    if (r.url().endsWith('/talk')) console.log('ai', r.status(), await r.json().catch(() => null))
  })
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' })
  await page.screenshot({ path: '/tmp/new-world.png' })
  const click = async (name) => page.getByRole('button', { name, exact: true }).click()
  const enter = async (name) => {
    await click('Diplomacy')
    await page.getByPlaceholder('Search by country or capital').fill(name)
    await page.locator('.results button').first().click()
    await page.locator('.modebar .live').waitFor({ timeout: 5000 })
  }
  const say = async (text) => {
    const n = await page.locator('.chat p').count()
    await page.getByLabel('Message').fill(text)
    await click('Send')
    await page
      .locator('.chat p')
      .nth(n + 1)
      .waitFor()
    let a = await page.locator('.chat p').last().textContent()
    console.log('Reply:', a)
    return a
  }
  await enter('Russia')
  await say(
    'We call our new freight initiative Project Banyan. Which of your economic interests could this support?',
  )
  assert.equal(await page.locator('.draft').count(), 0)
  await page.reload({ waitUntil: 'networkidle' })
  await enter('Russia')
  const reply = await say('What was the name of the freight project we spoke about last time?')
  await page.screenshot({ path: '/tmp/negotiation.png' })
  assert.match(reply, /Banyan/i)
  await click('Close')
  await enter('United Arab Emirates')
  await say('Could you supply four hundred thousand barrels at seventy-nine dollars per barrel?')
  console.log(await page.locator('.draft').allTextContents())
  assert.match(await page.locator('.draft').textContent(), /400,000 barrels at \$79/)
  await click('Close')
  await enter('Pakistan')
  assert.match(
    await say('Will you sign a six-month free trade pact with us?'),
    /stronger ties|sanctions/i,
  )
  assert.equal(await page.locator('.draft').count(), 0)
  await click('Close')
  await enter('France')
  await say('Let us abolish tariffs on goods moving between our two countries for a year.')
  assert.match(await page.locator('.draft').textContent({ timeout: 3000 }), /Trade pact · 365 days/)
  await click('Discard')
  await say('Could we enter a mutual defense alliance for two years?')
  assert.match(
    await page.locator('.draft').textContent({ timeout: 3000 }),
    /Defense alliance · 730 days/,
  )
  await click('Sign agreement')
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('world-order.1.auto')).security.bonds[0].kind,
    ),
    'Alliance',
  )
  console.log('AI browser tests passed')
} finally {
  await browser.close()
}
