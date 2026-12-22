import { useEffect, useReducer, useRef, useState } from 'react'
import { chapters } from './chapters'
import { initial, nextStep, reduce } from './engine'
import { Desk } from './parts'

export function App() {
  const [state, act] = useReducer(reduce, initial)
  const [chapter, setChapter] = useState(0)
  const top = useRef<HTMLHeadingElement>(null)
  const next = nextStep(state)
  const reached = next ? next.chapter : chapters.length
  const { title, lead, View } = chapters[chapter]!

  const goTo = (n: number) => {
    if (n > reached) act({ type: 'jump', chapter: n })
    setChapter(n)
  }
  const shown = useRef(chapter)
  useEffect(() => {
    if (shown.current === chapter) return
    shown.current = chapter
    top.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [chapter])

  // A step that adds something below the fold brings it into view.
  const panels = useRef({ chapter: 0, count: 0 })
  useEffect(() => {
    const all = document.querySelectorAll('main .panel')
    const before = panels.current
    panels.current = { chapter, count: all.length }
    if (before.chapter === chapter && before.count > 0 && all.length > before.count) {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      all[before.count]!.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    }
  }, [state, chapter])

  const here = next?.chapter === chapter ? next : undefined
  return (
    <Desk.Provider value={{ state, act }}>
      <div className="desk">
        <nav aria-label="Chapters" className="rail">
          <p className="brand">Recruiting desk</p>
          <ol>{chapters.map((c, i) => (
            <li key={c.name}>
              <button aria-current={i === chapter ? 'step' : undefined} className={i < reached ? 'done' : ''} onClick={() => goTo(i)}>{c.name}</button>
            </li>
          ))}</ol>
          <p className="fine">A walkthrough with invented people, companies and money. Nothing here leaves this page.</p>
          <button className="restart" onClick={() => { act({ type: 'jump', chapter: 0 }); setChapter(0) }}>Start over</button>
        </nav>
        <main>
          <h1 ref={top} tabIndex={-1}>{title}</h1>
          <p className="lead">{lead}</p>
          {state.events.length === 0 && (
            <p className="how">Press the button at the bottom to make the next thing happen. Times in green open the exact words behind a statement. You can also jump to any chapter, and the earlier ones play themselves.</p>
          )}
          <View />
          <div className="next">
            {here ? (
              <><span className="when">{here.when}</span><button className="go" onClick={() => act({ type: 'next' })}>{here.label}</button></>
            ) : chapter < chapters.length - 1 ? (
              <><span className="when">This chapter is done.</span><button className="go" onClick={() => goTo(chapter + 1)}>Next: {chapters[chapter + 1]!.name}</button></>
            ) : (
              <span className="when">That is the whole story, from an open role to a cleared payment.</span>
            )}
          </div>
        </main>
        <aside aria-label="Tasks and activity">
          <h2>Tasks</h2>
          {state.tasks.length === 0 && <p className="quiet">Tasks appear as things happen.</p>}
          <ul className="tasks">{[...state.tasks].reverse().map((t) => (
            <li key={t.id} className={t.status}>
              <b>{t.title}</b>
              <span>{t.status === 'done' ? `Done. ${t.proof}` : `${t.owner === 'You' ? 'Yours' : 'Claude’s'}, due ${t.due.replace(/^Today$/, 'today')}`}</span>
            </li>
          ))}</ul>
          <h2>What happened</h2>
          {state.log.length === 0 && <p className="quiet">Nothing yet. Finish the call with Priya to begin.</p>}
          <ol className="log" aria-live="polite">{[...state.log].reverse().map((l, i) => (
            <li key={state.log.length - i}><time>{l.when}</time><b className={l.who.toLowerCase()}>{l.who}</b><span>{l.text}</span></li>
          ))}</ol>
        </aside>
      </div>
    </Desk.Provider>
  )
}
