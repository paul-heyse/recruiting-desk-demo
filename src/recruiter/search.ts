import type { Profile } from '../core/sourcing'

const nearby: Record<string, string[]> = { 'new york': ['New York', 'Philadelphia', 'Boston'] }

/** Deliberately loose, as real people searches are: similar titles and nearby cities come back too. */
export function searchSite(people: Profile[], title: string, city: string): Profile[] {
  const t = title.trim().toLowerCase()
  const c = city.trim().toLowerCase()
  const salesSearch = /account|sales/.test(t)
  const cities = nearby[c]
  return people.filter(
    (p) =>
      (!t || salesSearch || p.title.toLowerCase().includes(t) || p.name.toLowerCase().includes(t)) &&
      (!c || (cities ? cities.includes(p.city) : p.city.toLowerCase() === c)),
  )
}
