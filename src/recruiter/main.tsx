import { StrictMode, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import type { Profile } from '../core/sourcing'
import { profiles } from '../world/profiles'
import { searchSite } from './search'
import './recruiter.css'

const perPage = 10
/** ?warn=3 makes the site complain on results page 3, to prove the script stops. */
const warnAt = Number(new URLSearchParams(location.search).get('warn')) || Infinity

type View = { at: 'search' } | { at: 'results'; page: number } | { at: 'profile'; person: Profile; page: number }

function App() {
  const [title, setTitle] = useState('')
  const [city, setCity] = useState('')
  const [found, setFound] = useState<Profile[]>([])
  const [view, setView] = useState<View>({ at: 'search' })
  const [messaged, setMessaged] = useState<string[]>([])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setFound(searchSite(profiles, title, city))
    setView({ at: 'results', page: 1 })
  }
  const warned = view.at === 'results' && view.page >= warnAt

  return (
    <div data-view={warned ? 'warning' : view.at}>
      <header>
        <strong>Talentyard</strong>
        <span>A pretend recruiter site. Everyone on it is invented.</span>
      </header>
      <form className="search" onSubmit={submit}>
        <label>Job title<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>City<input value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <button>Search</button>
      </form>
      <main>
        {view.at === 'search' && <p className="hint">Try “Account Executive” in “New York”.</p>}
        {warned && (
          <div role="alert" className="warning">
            <h1>We noticed unusual activity</h1>
            <p>Your account may be using an automated tool. Please confirm it is you before you continue.</p>
          </div>
        )}
        {view.at === 'results' && !warned && (
          <Results found={found} page={view.page} go={(page) => setView({ at: 'results', page })}
            open={(person) => setView({ at: 'profile', person, page: view.page })} />
        )}
        {view.at === 'profile' && (
          <Person key={view.person.id} person={view.person} already={messaged.includes(view.person.id)}
            back={() => setView({ at: 'results', page: view.page })}
            sent={() => setMessaged((m) => [...m, view.person.id])} />
        )}
      </main>
    </div>
  )
}

function Results({ found, page, go, open }: { found: Profile[]; page: number; go: (n: number) => void; open: (p: Profile) => void }) {
  const pages = Math.max(1, Math.ceil(found.length / perPage))
  return (
    <>
      <h1>{found.length} people</h1>
      <p className="hint">Including similar titles and nearby cities.</p>
      {found.slice((page - 1) * perPage, page * perPage).map((p, i) => (
        <article key={`${p.id}-${i}`} data-profile-id={p.id}>
          <h2><button className="name" onClick={() => open(p)}>{p.name}</button></h2>
          <p><span data-field="title">{p.title}</span> at <span data-field="company">{p.company}</span></p>
          <p className="small">
            <span data-field="city">{p.city}</span> · <span data-field="months">{p.monthsInRole}</span> months in role · Sells to{' '}
            <span data-field="sells-to">{p.sellsTo}</span>
          </p>
        </article>
      ))}
      <nav aria-label="Pages">
        <button disabled={page === 1} onClick={() => go(page - 1)}>Previous page</button>
        <span data-field="page">Page {page} of {pages}</span>
        <button disabled={page === pages} onClick={() => go(page + 1)}>Next page</button>
      </nav>
    </>
  )
}

function Person({ person, already, back, sent }: { person: Profile; already: boolean; back: () => void; sent: () => void }) {
  const [body, setBody] = useState('')
  const [notice, setNotice] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (already) return setNotice('You have already messaged this person.')
    if (!body.trim()) return setNotice('Write a message first.')
    sent()
    setBody('')
    setNotice('Message sent.')
  }
  return (
    <section data-profile-id={person.id}>
      <button className="back" onClick={back}>Back to results</button>
      <h1 data-field="name">{person.name}</h1>
      <p><span data-field="title">{person.title}</span> at <span data-field="company">{person.company}</span></p>
      <p className="small">{person.city} · {person.monthsInRole} months in role</p>
      <h2>About</h2>
      <p data-field="about">{person.about}</p>
      <form className="message" onSubmit={submit}>
        <label>Message<textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <button>Send message</button>
        <p role="status">{notice}</p>
      </form>
    </section>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
