import { task } from '@trigger.dev/sdk'
import { dollars } from '../core/money'
import { askAndSend, log } from '../live/approval'
import { check, database, must } from '../live/database'
import { invoiceText, payments, readHire, type Hire } from '../live/hire'

/** Reads the signed agreement, works out the fee, and starts watching for each payment once a person agrees. */
export const recordHire = task({
  id: 'record-hire',
  retry: { maxAttempts: 3 },
  run: async ({ runKey }: { runKey: string }) => {
    const db = database()
    const key = `hire-${runKey}`
    const saved = await db.from('searches').select('summary, terms').eq('id', key).maybeSingle()
    check(saved)
    let work = saved.data as { summary: string; terms: Hire } | null
    if (!work) {
      const agreement = must(await db.from('quotes').select('id, body').eq('source_id', 'agreement').order('id')) as { id: string; body: string }[]
      const terms = await readHire(agreement)
      const said = (id: string) => `"${agreement.find((a) => a.id === id)!.body}"`
      work = {
        terms,
        summary: [
          `${terms.payer.value} hired Maya Torres`,
          'Claude read these terms from the signed agreement. Plain code worked out the fee and the dates.',
          '',
          `Base salary ${dollars(terms.baseSalary.value * 100)}\n    ${said(terms.baseSalary.quoteId)}`,
          `Fee ${terms.percent.value}%\n    ${said(terms.percent.quoteId)}`,
          `First day ${terms.start.value}\n    ${said(terms.start.quoteId)}`,
          `Payments\n    ${said(terms.daysAfterStart.quoteId)}`,
          '',
          `If you approve, the desk will watch for each payment. It counts one as paid only when the exact amount arrives from ${terms.payer.value}.`,
        ].join('\n'),
      }
      check(await db.from('messages').upsert({
        dedupe_key: key, batch: key, recipient_id: 'quillmark-accounts', channel: 'email', subject: terms.email.subject, body: invoiceText(terms),
      }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('tasks').upsert({ dedupe_key: key, title: `Confirm the fee with ${terms.payer.value}`, owner: 'person' }, { onConflict: 'dedupe_key', ignoreDuplicates: true }))
      check(await db.from('searches').insert({ id: key, ...work }))
      await log('claude', `Read the signed agreement from ${terms.payer.value}`)
    }
    const outcome = await askAndSend(key, work.summary)
    if (outcome.sent) {
      const { terms } = work
      const { fee, plan } = payments(terms)
      check(await db.rpc('record_placement', {
        p_id: 'maya-quillmark', p_person: 'maya', p_payer: terms.payer.value, p_fee_cents: fee,
        p_plan: plan.map((i) => ({ number: i.number, amount_cents: i.amountCents, due: i.due })),
      }))
      await log('code', `Watching for ${plan.length} payments, ${dollars(fee)} in all`)
    }
    return outcome
  },
})
