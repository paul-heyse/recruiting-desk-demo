export interface Installment {
  number: number
  amountCents: number
  due: string
  depositId?: string
}

export interface Deposit {
  id: string
  amountCents: number
  date: string
  from: string
  status: 'pending' | 'cleared'
}

export type DepositMatch =
  | { kind: 'landed'; installment: number }
  | { kind: 'waiting'; reason: string }
  | { kind: 'question'; reason: string }

export const dollars = (cents: number): string =>
  (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  })

export function feeCents(baseSalary: number, percent: number): number {
  return Math.round(baseSalary * percent)
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Equal installments. Any odd cents go on the last one, so the total is always exact. */
export function schedule(totalCents: number, start: string, daysAfterStart: number[]): Installment[] {
  const each = Math.floor(totalCents / daysAfterStart.length)
  return daysAfterStart.map((days, i) => ({
    number: i + 1,
    amountCents: i === daysAfterStart.length - 1 ? totalCents - each * i : each,
    due: addDays(start, days),
  }))
}

/** An installment lands only on a cleared deposit of the exact amount from the right payer. */
export function matchDeposit(plan: Installment[], deposit: Deposit, payer: string): DepositMatch {
  if (deposit.status !== 'cleared') return { kind: 'waiting', reason: 'The deposit has not cleared yet.' }
  if (plan.some((i) => i.depositId === deposit.id)) {
    return { kind: 'question', reason: 'This deposit is already matched.' }
  }
  if (deposit.from !== payer) return { kind: 'question', reason: `${deposit.from} is not the payer on this hire.` }
  const next = plan.find((i) => !i.depositId)
  if (!next) return { kind: 'question', reason: 'Every installment has already landed.' }
  if (next.amountCents !== deposit.amountCents) {
    return {
      kind: 'question',
      reason: `Expected ${dollars(next.amountCents)}, received ${dollars(deposit.amountCents)}.`,
    }
  }
  return { kind: 'landed', installment: next.number }
}
