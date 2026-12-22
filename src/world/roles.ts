import type { Role, Wants } from '../core/matching'

type Row = [string, string, string, boolean, number, number, Role['stage'], Role['family'], number, Role['source']]

/** Forty invented openings. Base pay is in dollars a year. */
const rows: Row[] = [
  ['Founding Account Executive', 'Tallowbrook', 'New York', false, 120000, 140000, 'Series A', 'closing', 0, 'Direct client'],
  ['Senior Account Executive', 'Quillmark', 'New York', false, 125000, 135000, 'Series A', 'closing', 10, 'Marketplace'],
  ['Account Executive, Healthcare', 'Nettlefield', 'New York', true, 115000, 130000, 'Series A', 'closing', 30, 'Marketplace'],
  ['Account Executive', 'Osprey Loom', 'New York', false, 120000, 130000, 'Seed', 'closing', 0, 'Marketplace'],
  ['Account Executive', 'Pinecourt', 'New York', false, 90000, 100000, 'Seed', 'closing', 0, 'Marketplace'],
  ['Enterprise Account Executive', 'Ridgeway Signal', 'New York', false, 140000, 160000, 'Series B', 'closing', 40, 'Marketplace'],
  ['Account Executive', 'Saltmarsh', 'Boston', false, 120000, 135000, 'Series A', 'closing', 0, 'Marketplace'],
  ['Account Executive', 'Thistledown', 'Austin', false, 115000, 130000, 'Series A', 'closing', 10, 'Marketplace'],
  ['Founding Account Executive', 'Umberwell', 'San Francisco', false, 130000, 150000, 'Seed', 'closing', 0, 'Direct client'],
  ['Account Executive', 'Vellum Yard', 'Chicago', false, 110000, 125000, 'Series A', 'closing', 0, 'Marketplace'],
  ['Mid-Market Account Executive', 'Wickerby', 'Denver', false, 110000, 120000, 'Series B', 'closing', 20, 'Marketplace'],
  ['Account Executive', 'Yewstone', 'New York', false, 95000, 110000, 'Series B', 'closing', 0, 'Marketplace'],
  ['Sales Development Representative', 'Tallowbrook', 'New York', false, 65000, 75000, 'Series A', 'prospecting', 0, 'Direct client'],
  ['Sales Development Representative', 'Alderpost', 'New York', false, 60000, 70000, 'Seed', 'prospecting', 0, 'Marketplace'],
  ['Outbound Lead', 'Birchgate', 'Boston', true, 80000, 95000, 'Series A', 'prospecting', 0, 'Marketplace'],
  ['Business Development Representative', 'Cinderpath', 'Austin', false, 60000, 72000, 'Series B', 'prospecting', 0, 'Marketplace'],
  ['Sales Development Manager', 'Driftmoor', 'New York', false, 100000, 120000, 'Series B', 'prospecting', 10, 'Marketplace'],
  ['Sales Development Representative', 'Elmhollow', 'Chicago', false, 58000, 68000, 'Series A', 'prospecting', 0, 'Marketplace'],
  ['Account Manager', 'Fallowtree', 'New York', false, 100000, 120000, 'Series A', 'account management', 10, 'Marketplace'],
  ['Senior Account Manager', 'Gorseway', 'New York', true, 110000, 125000, 'Series B', 'account management', 20, 'Marketplace'],
  ['Customer Success Manager', 'Hazelbank', 'Boston', false, 90000, 105000, 'Series A', 'account management', 0, 'Marketplace'],
  ['Account Manager', 'Ivyreach', 'Denver', true, 95000, 110000, 'Series A', 'account management', 0, 'Marketplace'],
  ['Customer Success Lead', 'Jackdaw Mills', 'New York', false, 115000, 130000, 'Series A', 'account management', 0, 'Direct client'],
  ['Account Manager', 'Kelpstone', 'San Francisco', false, 105000, 125000, 'Series B', 'account management', 10, 'Marketplace'],
  ['Founding Engineer', 'Larchfield', 'New York', false, 170000, 200000, 'Seed', 'engineering', 0, 'Direct client'],
  ['Backend Engineer', 'Mossgate', 'New York', true, 160000, 190000, 'Series A', 'engineering', 0, 'Marketplace'],
  ['Product Engineer', 'Netherby', 'San Francisco', false, 165000, 195000, 'Seed', 'engineering', 0, 'Marketplace'],
  ['Platform Engineer', 'Oakhanger', 'Austin', true, 155000, 180000, 'Series B', 'engineering', 0, 'Marketplace'],
  ['Data Engineer', 'Pewter Lane', 'New York', false, 160000, 185000, 'Series A', 'engineering', 0, 'Marketplace'],
  ['Solutions Engineer', 'Quarrymoor', 'New York', false, 140000, 165000, 'Series A', 'engineering', 25, 'Marketplace'],
  ['Account Executive', 'Rookery', 'Miami', false, 100000, 120000, 'Series A', 'closing', 10, 'Marketplace'],
  ['Account Executive', 'Sedgeley', 'Los Angeles', false, 115000, 130000, 'Series A', 'closing', 0, 'Marketplace'],
  ['Senior Account Executive', 'Tarnside', 'San Francisco', false, 135000, 155000, 'Series B', 'closing', 20, 'Marketplace'],
  ['Account Executive', 'Upwater', 'Seattle', false, 110000, 125000, 'Seed', 'closing', 0, 'Marketplace'],
  ['Account Executive', 'Vetchling', 'Philadelphia', false, 105000, 120000, 'Series A', 'closing', 0, 'Marketplace'],
  ['Strategic Account Executive', 'Wharfdale', 'New York', false, 150000, 175000, 'Series B', 'closing', 50, 'Marketplace'],
  ['Sales Development Representative', 'Yarrowgate', 'Denver', false, 58000, 66000, 'Seed', 'prospecting', 0, 'Marketplace'],
  ['Customer Success Manager', 'Zinnia Works', 'Austin', true, 85000, 100000, 'Series A', 'account management', 0, 'Marketplace'],
  ['Frontend Engineer', 'Ashcombe', 'New York', true, 150000, 180000, 'Series A', 'engineering', 0, 'Marketplace'],
  ['Account Executive', 'Bramblecote', 'Atlanta', false, 100000, 115000, 'Series A', 'closing', 15, 'Marketplace'],
]

export const roles: Role[] = rows.map(([title, company, city, remote, baseMin, baseMax, stage, family, travelPercent, source], i) => ({
  id: `r-${String(i + 1).padStart(2, '0')}`,
  title, company, city, remote, baseMin, baseMax, stage, family, travelPercent, source,
}))

export const role = (company: string): Role => roles.find((r) => r.company === company)!

/** What Maya said on the call. Travel never came up, so it stays unknown. */
export const mayaWants: Wants = {
  city: 'New York',
  family: 'closing',
  minBase: 120000,
  stages: ['Seed', 'Series A'],
  maxTravelPercent: null,
}
