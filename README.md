# PropTech AI demo: listings, owner CRM and an AI sales agent

Live: https://upwork-demo-w1261-m-proptech-ai.vercel.app

A no-login prototype of a real-estate SaaS slice, on SAMPLE data. Every property, owner company, person, email and phone
number is fictional. "Today" is fixed at Dec 15, 2026 so day counts never drift.

## What it shows

1. **Ask the data** (`/`): plain-English sales questions ("Which multifamily owners in Austin haven't been contacted in
   60 days?"). The agent plans a pipeline of tools (`searchListings` → `getOwner` → `getContacts` → `draftOutreach`),
   the tools run server-side in plain TypeScript, the UI shows each step with its arguments and results, then the answer
   with links to the records.
2. **Listings** (`/listings`): city / type / status / units filters, owner of record and owner last-touch per row.
3. **Owners & contacts** (`/crm`, `/companies/:id`, `/contacts/:id`): property → owner LLC → people, last-contacted
   dates, notes, gone-cold filter. "Log a call" is stored in the browser (localStorage) and every view and the agent
   pick it up (the browser sends its touches with each agent request; the server stores nothing).
4. **AI writing**: MLS-ready listing description (listing page) and a personalised outreach email (contact page).
5. **Integrations** (`/integrations`): mocked MLS (RESO Web API), county deed records, CRM sync and email connectors with
   status, field mapping and a simulated sync log. No external calls.

## How the AI works

- The model only plans (JSON tool plan, validated and normalised by `lib/agent.ts#normalizePlan`) and phrases (answer
  written from the tool results). Tools are deterministic, so every number traces to a record.
- The phrasing prompt gets each listing's owner and listing broker, and every person on file at each owner company with
  last-contact recency (`lib/tasks.ts#phraseFacts`). The phrased answer then goes through a deterministic fact check
  (`checkPhrased`): record names not in the results, "no broker" / "no contacts on file" claims the results contradict, or
  day counts and prices no record shows all reject it, and the templated answer is shown with the reason.
- With no key, `/api/llm` builds the prompt server-side from a task name + record ids (not a relay) and queues it on the
  author's shared model gateway (`DEMO_LLM_URL`, no credential in this repo). The browser polls `/api/llm/<handle>`; the
  gateway job id rides in an HMAC-signed httpOnly cookie (`DEMO_HANDLE_SECRET`, a signing key only).
- Optional BYOK (AI settings): Anthropic or OpenAI key in localStorage, call goes browser → provider.
- Any failure (unset gateway, rate limit, timeout, unreadable plan) falls back to the rules planner and a templated
  answer, labelled as such. The demo never dead-ends.

## Run

```
npm install
npm run dev
npm run test:unit                 # vitest
npx playwright test               # e2e against next build && next start, gateway off
BASE_URL=https://upwork-demo-w1261-m-proptech-ai.vercel.app npx playwright test   # against live
```

Built by [Oleg Berdyshev](https://oleg-berdyshev.vercel.app).
