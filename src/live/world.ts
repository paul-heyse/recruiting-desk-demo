import { known, pool } from '../world/profiles'
import { mayaWants, roles } from '../world/roles'
import { check, database } from './database'

const why = new Map(known.map((k) => [k.profileId, k.why]))

export const world = {
  profiles: pool.map((p) => ({
    id: p.id, name: p.name, title: p.title, company: p.company, city: p.city, months_in_role: p.monthsInRole,
    sells_to: p.sellsTo, about: p.about, known_why: why.get(p.id) ?? null,
  })),
  openings: roles.map((r) => ({
    id: r.id, title: r.title, company: r.company, city: r.city, remote: r.remote, base_min: r.baseMin, base_max: r.baseMax,
    stage: r.stage, family: r.family, travel_percent: r.travelPercent, source: r.source,
  })),
  wants: [{
    person_id: 'maya', city: mayaWants.city, family: mayaWants.family, min_base: mayaWants.minBase,
    stages: mayaWants.stages, max_travel_percent: mayaWants.maxTravelPercent,
  }],
}

/** Puts the invented people and openings in place. Rows that are already there stay as they are. */
export async function loadWorld(): Promise<void> {
  const db = database()
  for (const [table, rows] of Object.entries(world)) {
    check(await db.from(table).upsert(rows as object[], { onConflict: table === 'wants' ? 'person_id' : 'id', ignoreDuplicates: true }))
  }
}
