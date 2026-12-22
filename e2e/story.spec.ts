import { expect, test } from '@playwright/test'
import { RecruiterSite } from '../src/automation/recruiter-site'

test('the whole story can be clicked through', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const go = page.locator('.go')
  let clicks = 0
  while (await go.isVisible()) {
    await go.click()
    if (++clicks > 60) throw new Error('The story never ends')
  }
  await expect(page.getByText('That is the whole story')).toBeVisible()
  await expect(page.getByText('Blocked.')).toHaveCount(4)
  expect(errors).toEqual([])
})

test('a claim opens the words it came from', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'The submission' }).click()
  await page.getByRole('button', { name: 'Prepare the Tallowbrook submission' }).click()
  await page.getByRole('button', { name: '03:40' }).click()
  await expect(page.getByText('I closed 31 new dental groups last year')).toBeVisible()
})

test('changing an approved message takes the approval away', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'The submission' }).click()
  await page.getByRole('button', { name: 'Prepare the Tallowbrook submission' }).click()
  await page.getByRole('button', { name: 'Approve the submission' }).click()
  await expect(page.getByRole('button', { name: 'Submit Maya' })).toBeVisible()
  await page.getByLabel('Message to Priya Raman, Tallowbrook').fill('A different text')
  await expect(page.getByText('the approval no longer counts')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Submit Maya' })).toBeHidden()
})

test('the script stops at the first warning and keeps what it had read', async ({ page }) => {
  const site = new RecruiterSite(page, '/recruiter.html?warn=3', { resultPages: 10, profiles: 5, messages: 5 })
  await site.open()
  const found = await site.search('Account Executive', 'New York')
  expect(found.cards).toHaveLength(20)
  expect(found.stopped).toContain('unusual activity')
})

test('the script respects its daily limits and will not message the wrong person', async ({ page }) => {
  const site = new RecruiterSite(page, '/recruiter.html', { resultPages: 1, profiles: 1, messages: 1 })
  await site.open()
  const [first, second] = (await site.search('Account Executive', 'New York')).cards
  await site.readProfile(first!)
  await expect(site.readProfile(second!)).rejects.toThrow('daily limit')
  expect(await site.send({ ...first!, company: 'Elsewhere' }, 'Hi')).toMatchObject({ status: 'refused' })
  expect(await site.send(first!, 'Hi')).toEqual({ status: 'sent' })
  expect(await site.send(second!, 'Hi')).toMatchObject({ status: 'refused', reason: 'The daily message limit is reached.' })
})

test('nothing spills sideways on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  const go = page.locator('.go')
  for (let clicks = 0; clicks < 60 && (await go.isVisible()); clicks++) {
    await go.click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  }
  await expect(page.getByText('That is the whole story')).toBeVisible()
})
