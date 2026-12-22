import type { Locator, Page } from '@playwright/test'
import type { Card, Profile } from '../core/sourcing'

/** The script never argues with the site. A warning or an unfamiliar page ends the session. */
export class Stopped extends Error {}

export type SendResult =
  | { status: 'sent' }
  | { status: 'refused'; reason: string }
  /** The site gave no clear answer. A person checks before anything is tried again. */
  | { status: 'unknown'; reason: string }

export interface Limits {
  resultPages: number
  profiles: number
  messages: number
}

const text = async (within: Locator, field: string) =>
  (await within.locator(`[data-field="${field}"]`).innerText()).trim()

/**
 * Drives the pretend recruiter site. The rest of the system only sees these four
 * methods, so another route (an official export, an approved tool) can replace it.
 */
export class RecruiterSite {
  private used = { profiles: 0, messages: 0 }

  constructor(private page: Page, private url: string, private limits: Limits) {}

  async open(): Promise<void> {
    await this.page.goto(this.url)
    await this.expectView('search')
  }

  private async expectView(view: string): Promise<void> {
    const root = this.page.locator('[data-view]')
    await root.waitFor()
    if (await this.page.getByRole('alert').isVisible()) {
      throw new Stopped(`The site showed a warning: “${await this.page.getByRole('alert').getByRole('heading').innerText()}”`)
    }
    const actual = await root.getAttribute('data-view')
    if (actual !== view) throw new Stopped(`Expected the ${view} page and found “${actual}”.`)
  }

  /** Returns what it had read so far if the site objects part-way. */
  async search(title: string, city: string): Promise<{ cards: Card[]; pages: number; stopped?: string }> {
    const cards: Card[] = []
    let pages = 0
    try {
      await this.page.getByLabel('Job title').fill(title)
      await this.page.getByLabel('City').fill(city)
      await this.page.getByRole('button', { name: 'Search' }).click()
      for (;;) {
        await this.expectView('results')
        for (const row of await this.page.locator('article[data-profile-id]').all()) {
          cards.push({
            id: (await row.getAttribute('data-profile-id'))!,
            name: (await row.getByRole('heading').innerText()).trim(),
            title: await text(row, 'title'),
            company: await text(row, 'company'),
            city: await text(row, 'city'),
            monthsInRole: Number(await text(row, 'months')),
            sellsTo: await text(row, 'sells-to'),
          })
        }
        pages++
        const next = this.page.getByRole('button', { name: 'Next page' })
        if (pages >= this.limits.resultPages || (await next.isDisabled())) return { cards, pages }
        await next.click()
      }
    } catch (e) {
      if (e instanceof Stopped) return { cards, pages, stopped: e.message }
      throw e
    }
  }

  private async openProfile(card: Card): Promise<Locator> {
    await this.page.getByLabel('Job title').fill(card.name)
    await this.page.getByLabel('City').fill('')
    await this.page.getByRole('button', { name: 'Search' }).click()
    await this.expectView('results')
    await this.page.locator(`article[data-profile-id="${card.id}"]`).first().getByRole('button').click()
    await this.expectView('profile')
    return this.page.locator(`section[data-profile-id="${card.id}"]`)
  }

  async readProfile(card: Card): Promise<Profile> {
    if (this.used.profiles >= this.limits.profiles) throw new Stopped('The daily limit on opened profiles is reached.')
    this.used.profiles++
    return { ...card, about: await text(await this.openProfile(card), 'about') }
  }

  /** Checks it has the right person before it types anything. */
  async send(card: Card, body: string): Promise<SendResult> {
    if (this.used.messages >= this.limits.messages) return { status: 'refused', reason: 'The daily message limit is reached.' }
    const profile = await this.openProfile(card)
    if ((await text(profile, 'name')) !== card.name || (await text(profile, 'company')) !== card.company) {
      return { status: 'refused', reason: 'The name or company on the page does not match.' }
    }
    this.used.messages++
    await profile.getByLabel('Message').fill(body)
    await profile.getByRole('button', { name: 'Send message' }).click()
    const notice = await profile.getByRole('status').innerText()
    if (notice === 'Message sent.') return { status: 'sent' }
    return notice
      ? { status: 'refused', reason: notice }
      : { status: 'unknown', reason: 'The site did not confirm. Check by hand before trying again.' }
  }
}
