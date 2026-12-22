# Recruiting desk demo

A working demo of a recruiting desk where Claude does the reading and writing, plain code does the counting and checking, and a person approves everything that goes out. Every person, company and dollar in it is invented.

## See it

```
npm install
npm run dev
```

Open the address it prints. The walkthrough follows one candidate, Maya Torres, from a client's first call to a cleared payment. It needs no accounts and no keys.

## What is real and what is not

| Part | In this version |
|---|---|
| Approval rules, search cuts, role checks, fee and deposit matching | Real code, running in your browser |
| The search script | Real Playwright, run against the pretend recruiter site in this repository. The desk shows a recording of that run and the data it saved |
| Claude's briefs, rankings and drafts | Prepared in advance and labelled that way |
| Email, calendar, marketplace, bank | Simulated |

The next versions replace the prepared and simulated parts with Supabase, Trigger.dev, the Claude API and Slack.

## The rules

They live in `src/core` and the tests pin them down.

- Nothing is sent without an approval, and an approval covers only the exact text that was approved.
- A message goes out once.
- A task closes only with proof.
- An installment counts as paid only when a cleared deposit of the right amount arrives from the right payer.
- Something nobody knows yet becomes a question for the candidate. It never rules them out.
- Text in a profile that tries to instruct Claude is flagged and ignored.

## The search script

`src/automation/recruiter-site.ts` drives the pretend site and nothing else. It has daily limits, checks the name and company before it types, and stops at the first warning. Open `recruiter.html?warn=3` to see the warning it stops at.

Many real recruiting sites forbid automation in their terms. Read them before you point a script at one.

## Where things are

- `src/core`: the rules
- `src/world`: the invented people, roles and story
- `src/desk`: the walkthrough
- `src/recruiter`: the pretend recruiter site
- `src/automation` and `scripts/run-sourcing.ts`: the search script and its recorded run

## Checks

```
npm test              # rules and story
npm run build
npm run e2e           # clicks through everything in a browser
npm run source        # repeats the search and replaces the recording (needs ffmpeg and a build)
npm run check-secrets
```

The browser tests need Playwright's Chromium, which `npx playwright install chromium` provides.

This repository is public, so keys never go in it. The licence is MIT.
