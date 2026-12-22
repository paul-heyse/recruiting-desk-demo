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

## The live version

Six workflows run on real services. You start each one in Slack:

- `/desk find` reads 300 invented profiles for one job. Plain rules drop most of them, Claude ranks the rest and writes five first messages, and one button approves the batch.
- `/desk match` checks 40 openings against what a candidate said on a call. Claude explains the ones that fit and writes the candidate an email.
- `/desk submit` presents a candidate to a client. Every claim cites the recorded call, figures are checked against it, and what the candidate said in confidence is held back.
- `/desk interview` books an invented interview. Claude writes a prep guide in which every point names a real quote from a recorded call.
- `/desk no` handles a client's no. Claude drafts honest replies to the candidate and the client, and the next `/desk find` uses what the desk learned.
- `/desk hire` reads a signed agreement. Claude finds the terms and cites the line each came from, plain code works out the fee and due dates, and the client gets one email.
- `/desk deposit 7800` stands in for the bank. The database counts an installment as paid only if the amount and the payer are exactly right. Try `/desk deposit 7080` first.
- `/desk status` lists what is open, who owes the next step, and which payments have arrived.
- `/desk reset` clears the results so the demo can be shown again.

All six end the same way. The full text appears in Slack with two buttons. After a yes, the database checks that the approval matches the exact text, and hands each message to one sender, once.

Everyone is invented, so the jobs never write to them. With a mail key, emails go to one demo inbox. Without one, and for messages on the pretend recruiter site, the job records a simulated delivery.

- `src/trigger` and `src/live`: the job
- `supabase/migrations`: the tables and the rules the database enforces
- `supabase/functions/slack`: the only public door, open to signed Slack requests
- `slack-manifest.json`: the Slack app
- `.env.example`: which key goes where

To run your own copy:

1. Create a Supabase project, apply the files in `supabase/migrations` in order, and deploy the `slack` function with JWT checking off. The function checks Slack's signature itself.
2. Put your project's address in `slack-manifest.json` and create a Slack app from it.
3. Put your Trigger.dev project reference in `trigger.config.ts`. Connect the repository in Trigger.dev, with `main` as the production branch.
4. Add the keys named in `.env.example` to the two dashboards.
5. Push to `main`. When the deployment finishes, type `/desk find` in Slack.

## Taking it over

1. Transfer or copy this repository.
2. Use your own Supabase, Trigger.dev, Claude and Slack accounts, and follow the steps above. Nothing in the demo's data is worth moving: the migrations recreate it.
3. Turn on GitHub Pages for the walkthrough, with GitHub Actions as the source.
4. Type `/desk find` and approve the batch. If a message is recorded as sent once, everything is connected.
5. Delete the keys and projects behind the original demo.

Before real people or real clients go in, decide how long to keep personal data, who may read it, and how a candidate is told that calls are recorded. The checks that keep everyone invented (`invented boolean ... check (invented)` in the migrations) are there so that this decision is made on purpose.

Good to know: a free Supabase project pauses after a week without use, and the free Trigger.dev plan limits how often you can deploy.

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
