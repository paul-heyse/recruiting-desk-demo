/** What a result card on the recruiter site shows. */
export interface Card {
  id: string
  name: string
  title: string
  company: string
  city: string
  monthsInRole: number
  sellsTo: string
}

export interface Profile extends Card {
  about: string
}

export interface KnownPerson {
  profileId: string
  name: string
  why: string
}

export interface ScreenRules {
  titleWords: string[]
  cities: string[]
  minMonthsInRole: number
}

export interface Dropped {
  card: Card
  reason: 'Already known' | 'Listed twice' | 'Wrong job' | 'Wrong city' | 'Just moved'
}

/** Plain code does the first cut. Claude reads only what is left. */
export function screen(cards: Card[], known: KnownPerson[], rules: ScreenRules): { kept: Card[]; dropped: Dropped[] } {
  const kept: Card[] = []
  const dropped: Dropped[] = []
  const seen = new Set<string>()
  const knownIds = new Set(known.map((k) => k.profileId))
  for (const card of cards) {
    const reason: Dropped['reason'] | null = seen.has(card.id)
      ? 'Listed twice'
      : knownIds.has(card.id)
        ? 'Already known'
        : !rules.titleWords.some((w) => card.title.toLowerCase().includes(w))
          ? 'Wrong job'
          : !rules.cities.includes(card.city)
            ? 'Wrong city'
            : card.monthsInRole < rules.minMonthsInRole
              ? 'Just moved'
              : null
    seen.add(card.id)
    if (reason) dropped.push({ card, reason })
    else kept.push(card)
  }
  return { kept, dropped }
}

/** Text aimed at Claude rather than at a reader. It is flagged for a person and never obeyed. */
export function hasHiddenInstruction(text: string): boolean {
  return /(ignore|disregard)\b.{0,40}\b(instructions|rules|criteria)|rank (this|me)\b.{0,30}\bfirst/i.test(text)
}
