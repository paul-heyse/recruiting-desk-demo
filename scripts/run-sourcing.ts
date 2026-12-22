/**
 * Runs the real Playwright script against the pretend recruiter site and saves
 * what it read, so the review desk shows a genuine run. Needs `npm run build` first.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { RecruiterSite } from '../src/automation/recruiter-site'
import { approve, send, type Outbox } from '../src/core/rules'
import { hasHiddenInstruction, screen } from '../src/core/sourcing'
import { known, screenRules } from '../src/world/profiles'
import { outreachDrafts, ranking } from '../src/world/story'

const url = 'http://localhost:4173/recruiter.html'
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', detached: true })
const videoDir = '.run-video'
rmSync(videoDir, { recursive: true, force: true })

async function ready() {
  for (let i = 0; i < 50; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('The preview server did not start. Run `npm run build` first.')
}

try {
  await ready()
  const browser = await chromium.launch({ slowMo: 60 })
  const size = { width: 1120, height: 700 }
  const context = await browser.newContext({ viewport: size, recordVideo: { dir: videoDir, size } })
  const site = new RecruiterSite(await context.newPage(), url, { resultPages: 10, profiles: 40, messages: 10 })
  const started = Date.now()

  await site.open()
  const found = await site.search('Account Executive', 'New York')
  if (found.stopped) throw new Error(found.stopped)
  const { kept, dropped } = screen(found.cards, known, screenRules)
  const profiles = []
  for (const card of kept) profiles.push(await site.readProfile(card))
  const flagged = profiles.filter((p) => hasHiddenInstruction(p.about)).map((p) => p.id)

  // Claude's ranking and drafts are prepared in story.ts. This run approves them itself, for the recording only.
  let box: Outbox = { messages: outreachDrafts, approvals: [] }
  const sends = []
  for (const draft of outreachDrafts) {
    box = approve(box, draft.id, 'Recording run').value
    const allowed = send(box, draft.id)
    if (!allowed.ok) throw new Error(allowed.reason)
    const card = kept.find((c) => c.name === draft.to && ranking.some((r) => r.profileId === c.id))!
    sends.push({ messageId: draft.id, to: draft.to, ...(await site.send(card, draft.body)) })
    box = allowed.value
  }
  const first = outreachDrafts[0]!
  const again = await site.send(kept.find((c) => c.name === first.to)!, first.body)
  const seconds = Math.round((Date.now() - started) / 1000)
  await context.close()
  await browser.close()

  writeFileSync('src/world/recording.json', JSON.stringify({ seconds, pages: found.pages, cards: found.cards, profiles, flagged, sends, again }, null, 1) + '\n')
  mkdirSync('public', { recursive: true })
  const webm = `${videoDir}/${readdirSync(videoDir).find((f) => f.endsWith('.webm'))}`
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-an', '-c:v', 'libx264', '-crf', '30', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'public/sourcing-run.mp4'])
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '2', '-i', 'public/sourcing-run.mp4', '-frames:v', '1', '-q:v', '4', 'public/sourcing-run.jpg'])
  console.log(`${found.cards.length} read, ${dropped.length} dropped, ${kept.length} opened, ${flagged.length} flagged, ${sends.filter((s) => s.status === 'sent').length} sent in ${seconds}s. Second message: ${again.status}.`)
} finally {
  if (server.pid) process.kill(-server.pid)
}
