export interface Role {
  id: string
  title: string
  company: string
  city: string
  remote: boolean
  baseMin: number
  baseMax: number
  stage: 'Seed' | 'Series A' | 'Series B'
  family: 'closing' | 'prospecting' | 'account management' | 'engineering'
  travelPercent: number
  source: 'Direct client' | 'Marketplace'
}

export interface Wants {
  city: string
  family: Role['family']
  minBase: number | null
  stages: Role['stage'][] | null
  maxTravelPercent: number | null
}

export type Check = { result: 'fits' } | { result: 'ask'; questions: string[] } | { result: 'no'; reason: string }

/** An unknown is a question for the candidate, never a reason to drop them. */
export function checkRole(wants: Wants, role: Role): Check {
  if (role.family !== wants.family) return { result: 'no', reason: 'Different kind of job' }
  if (!role.remote && role.city !== wants.city) return { result: 'no', reason: `On site in ${role.city}` }
  if (wants.minBase !== null && role.baseMax < wants.minBase) return { result: 'no', reason: 'Base pay too low' }
  if (wants.stages !== null && !wants.stages.includes(role.stage)) return { result: 'no', reason: `${role.stage} company` }
  if (wants.maxTravelPercent !== null && role.travelPercent > wants.maxTravelPercent) {
    return { result: 'no', reason: 'Too much travel' }
  }
  const questions: string[] = []
  if (wants.minBase === null) questions.push('What base salary do you need?')
  if (wants.maxTravelPercent === null && role.travelPercent > 0) {
    questions.push(`Is about ${role.travelPercent}% travel all right?`)
  }
  return questions.length ? { result: 'ask', questions } : { result: 'fits' }
}
