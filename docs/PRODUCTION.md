# TrialAgents Feasibility: the production app

Status: scope for the production build, revision 1 (10 Dec 2026). It turns the reviewed prototype ([SCOPE.md](SCOPE.md), [QUESTIONNAIRE_SCHEMA.md](QUESTIONNAIRE_SCHEMA.md), [NOTIFICATIONS.md](NOTIFICATIONS.md)) into a signed-in app with storage and email.

It copies TrialAgents Outsource as it runs today: repository `tarous89/trialagents_outsource` at `0c2e4ba`, staged into Intel at `d943bec`. It keeps every lesson Outsource learned on the way, listed in [BUILD_PLAN.md](BUILD_PLAN.md#lessons-carried-over).

The assistants (MCP tools, panels and plugins) are in [ASSISTANTS.md](ASSISTANTS.md). The order of work and its checks are in [BUILD_PLAN.md](BUILD_PLAN.md).

## Where it runs

There is no new service and no new database. Feasibility runs inside the Intel web service on Render, as Outsource, Pipeline and CTIS do.

| Part | In `intel_agent_app` | Built from this repository |
| --- | --- | --- |
| Page (sponsor app and site page) | `app/feasibility-app/route.ts` serves `public/feasibility-assets/feasibility.html` and `feasibility.js` | `npm run build` → `dist/` |
| Sponsor API | `POST /api/feasibility` | `integration/intel-app/app/api/feasibility/` |
| Site API | `POST /api/feasibility/respond` | same |
| Live updates | `GET /api/feasibility/events?workspace=<uuid>` (Server-Sent Events) | same |
| Server core | `app/lib/feasibility/server/*.mjs`, `schema.sql`, `app/lib/feasibility/shared/*.js` | `app/server/`, `app/shared/` |
| Glue | `app/lib/feasibility/adapter.ts` | `integration/intel-app/adapter.ts` |
| Worker | `scripts/feasibility-worker.mjs`, a thread of `scripts/service-workers.mjs`. No new process | `integration/intel-app/worker.mjs` |
| MCP endpoints | `app/feasibility/{claude,chatgpt}/route.ts` on `app/lib/feasibility/mcp/*.mjs` | `mcp/` |
| OAuth metadata | `app/.well-known/oauth-protected-resource/feasibility/{claude,chatgpt}/route.ts` | `integration/intel-app/app/.well-known/…` |
| ChatGPT OAuth shims | `app/oauth/feasibility/{authorize,token}/route.ts` | `integration/intel-app/app/oauth/feasibility/` |
| Public pages | `app/feasibility-info/[section]/page.tsx`, served at `feasibility.trialagents.com/{about,connectors,support,privacy,terms}` | `integration/intel-app/app/feasibility-info/` |
| `mcp.trialagents.com` | `intel_mcp`: `FeasibilityIngress` forwards `/feasibility/{claude,chatgpt}` and their discovery paths to the web service | `integration/shared-mcp/` |

Host names and paths:
- `feasibility.trialagents.com/` is the sponsor app.
- `feasibility.trialagents.com/r/<token>` is the site page. It uses `r` as Outsource does, so the shared `/auth` return-path pattern stays the same.
- The five public pages live at short paths on the same host.

All other paths belong to the shared site, which is how `/auth` works on this host.

**`FEASIBILITY_ENABLED`.** Feasibility is on unless this is `false`, as with CTIS and Outsource. Setting it to `false` turns off:
- the page;
- the three APIs;
- both MCP endpoints and their metadata;
- the OAuth audiences;
- the worker thread;
- the Stripe webhook branch.

### Environment

| Variable | Needed | What it is |
| --- | --- | --- |
| `FEASIBILITY_ENABLED` | no | `false` turns everything off |
| `FEASIBILITY_CONTEXT_KEY` | no | Keys `workspace_context` and `panel_instance`. When unset, it is derived as HMAC(`'trialagents-feasibility-context'`, an existing Intel server secret), never a constant written in the code (Outsource falls back to a constant) |
| `FEASIBILITY_LISTEN_DATABASE_URL` | no | A direct database connection for `LISTEN`, when `DATABASE_URL` goes through a transaction pooler |
| `FEASIBILITY_PREMIUM_PRICE_TEST`, `…_LIVE` | no | Stripe price IDs. Without them, the price is found by its lookup key, or created |
| shared with Intel | yes, already set | `DATABASE_URL`, `RESEND_API_KEY`, `AUTH_FROM_EMAIL`, the Stripe keys, `REPORT_PLAN_SERVICE_TOKEN` and `INTEL_MCP_BASE_URL` (site directory, below) |

No new required variable means the Intel pull request can be merged without first changing anything in Render.

## The web client

As in Outsource:
- The reviewed prototype renderers move into `app/web/app.js` almost unchanged.
- An adapter, `client.js` `toProject(snapshot)`, turns the server snapshot into the prototype's model shape. The renderers then keep working.
- Every "Prototype: …" stub becomes a server operation followed by a reload.

The same bundle serves three hosts: the website, the Claude panel and the ChatGPT panel. Every difference is a `HOST` branch; the list is in [ASSISTANTS.md](ASSISTANTS.md#inside-the-panels).

Rules carried over:
- **Not optimistic.** `act(btn, fn)` runs one action at a time with the button disabled. The truth is always the reloaded snapshot.
  - A stale revision shows "This project changed. Reload before saving."
- **Writes.** Every write carries a fresh UUID `requestId`. Scope and draft-questionnaire saves also carry their `revision`.
- **Confirmations.** `askFirst()` in-page dialogs only. There is no `confirm()`, `alert()` or `prompt()` anywhere, including the site page's Submit (Outsource still uses `confirm` there).
- **Unsaved builder changes.** `keepDraft()` guards them.
- **Live updates.**
  - Website: Server-Sent Events. Reloads are deferred while a drawer, a dialog or a focused field is open, and the tab's own writes are ignored for 2.5 s.
  - Panels: they poll `activity.latest` every 5 s instead.
- **Sign-in.**
  - A 401 sends a sponsor to `/auth?mode=login&feasibility=1&return=…`.
  - A site contact is sent to `mode=signup` with `return=/r/<token>`.
  - Inside a panel nothing redirects.
- **Settings › Personal and Support.**
  - On the website: the shared `/pipeline-account` page in an iframe.
  - In a panel: in-panel forms (`account.read`, `account.save`, `support.send`).
  - The prototype's inlined account HTML goes.
- **Settings › App, assistant cards.**
  - Website: Connected or Not connected and Disconnect, through `/api/account/{claude,chatgpt}?product=feasibility`.
  - Panel: "You are using Feasibility inside <assistant>…".
- **Owner.** A team-member picker replaces free text.
- **Hand-offs.** "Draft with …", "Find sites with …" and "Ask …" come from `assistants()` and `handoff()`. On the website they copy the prompt, then open the listing from `app/web/listings.json` once it is published. In a panel they send it to the chat.

What the prototype has and production drops, as Outsource did:
- the suggested-site Keep/Remove banner (assistants add only sites the user approves, with sources);
- the Free-plan banner on Questionnaires (the plan gate explains instead);
- the fake site sign-in step;
- the example banner (the title shows an "Example data" label);
- the preview-bar toggles. "Preview as site" remains, read-only, with "Return to app".

## Database (schema `feasibility`)

One file, `app/server/schema.sql`, applied by the worker under `pg_advisory_xact_lock(hashtext('feasibility.schema.v1'))`.
- Every statement is idempotent (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE`).
- Changes are additive only.
- Nothing touches Intel's drizzle schema.

The web routes also apply it once per process, lazily, before their first query and under the same lock. That way a page served before the worker thread starts cannot fail. Outsource leaves this gap open.

Tables copied from Outsource with the same columns: `workspace`, `member`, `invitation`, `accepted_invitation`, `audit` (with its `pg_notify('feasibility_activity', …)` trigger), `receipt`, `stripe_event`, `mail`, `view`, `screen`, `file`, `message` and `rating`. The changes:

| Table | Difference from Outsource |
| --- | --- |
| `workspace` | `plan text CHECK (plan IN ('premium'))`. Settings defaults: `{currency:'EUR', dateFormat:'short', weeks:3, cdaRemindDays:7}` |
| `project` | `body = {description, scope, notes[]}`. The scope follows the prototype: summary, design, indication, population, target, sites planned, countries, milestones, criteria (`i1…`, `e1…`, Inclusion or Exclusion), period, facilities, qualifications, variables, assessment criteria, assumptions, contact. Also `example`, `archived_at`, `archived_by` |
| `site` (replaces `vendor`) | `body = {name, department, city, country, pi, contacts[{id, firstName, lastName, email, title}], sources[], rank, fit{}, suggested, carried}`. Columns `stage` (the team's choice: `Longlist`, `Shortlist`, a decision stage, or null for automatic), `stage_note jsonb`, `checklist jsonb '[]'`, `comments`, `log` and `notice` |
| `questionnaire` (replaces `request`) | `body = {title, instructions, sections[], attachments[{file, name, cda}]}`. Columns `cda jsonb` (`{files[], hold{overview, documents, questions}}` or null), `deadline date`, `closed jsonb`, `extensions jsonb '[]'`, `revision`, `sent_at` |
| `recipient` | Adds `questionnaire_id`, `deadline date` (this site's own later deadline, else null), `cda jsonb` (`{downloaded, returned{at, by, side, file}, final{at, by, note}, reminded, carried{project, at}}`), `colleagues jsonb '[]'` and `closed_at`. `token` is stored as its sha256 digest (Outsource stores it in plain text); the email carries the token itself |
| `response` | `answers` in the shapes of [QUESTIONNAIRE_SCHEMA.md](QUESTIONNAIRE_SCHEMA.md) (eligibility rows, grid rows, budget lines and added lines, with row comments), `comments`, `files`, `late boolean` |
| `selection` (replaces `award`) | One per project: `rationale`, `approver`, `by`, `decided_at`. The selected sites are the sites' stages; there is no single winner |

**Stages.** The automatic stage is never stored. A shared module, `app/shared/stages.js`, works it out from the records, as the prototype's `stageOf()` does:
- FQ sent, CDA pending, FQ received, Declined, No response.

The client (lists, filters), the server (logs, the directory of a project's sites in tool results) and custom views all use that one module. Only the team's choice is stored. Setting a decision stage stores it; choosing the automatic stage again stores null.

**Dates.** Deadlines are calendar dates. A deadline passes when that day ends in UTC. The reminder at 7 days and at 1 day is due at 08:00 UTC on that day.
- Timestamps come back from the shared client as text, so the code always parses with `new Date(…)`.
- Every query parameter goes through `portable()`: a Date becomes ISO text and an object becomes JSON.
- Tests run through the `host-db` stand-in, which refuses Date and object parameters as Intel's client does.

## Sponsor operations (`POST /api/feasibility`, `store.mjs`)

`execute(user, {op, input, workspace, requestId, revision}, source)`. Each call is:
- one transaction;
- membership and role checks first;
- a receipt keyed by `requestId` for every write (the same `requestId` with the same input returns the first result; with different input it gets 409);
- one audit row per change;
- email written to the outbox in the same transaction.

The sources are `web`, `Claude`, `ChatGPT`, `Claude workspace` and `ChatGPT workspace`. The system adds `system`, `site` and `email`.

| Op | Who | Notes |
| --- | --- | --- |
| `bootstrap`, `project.read` | any member | `project.read` returns the project with sites, questionnaires, recipients (with state, CDA status and deadline), responses, messages, ratings, selection, files (without content) and views |
| `project.create` | editor | `copySitesFrom` (a project in the same workspace) copies sites and contacts, without responses, ratings or notes. A site whose CDA was final there gets `carried = {project, at}` |
| `project.save` | editor | Needs `revision`. Changing the owner emails the new owner (`teamOwner`) |
| `project.note`, `project.archive`, `project.restore`, `project.remove` | editor; archive, restore and remove need the workspace owner or the project owner | Archive refuses while questionnaires are open, unless `closeOpen: true`. With it, archiving closes them: links stop working, queued mail is dropped, nobody is emailed |
| `site.save`, `site.remove` | editor | New sites start as Longlist or Shortlist. An assistant's new site keeps `suggested = {by, date, sources}`. A site that received a questionnaire cannot be removed; it is moved to Not selected instead |
| `site.stage` | editor | `stage` (Longlist, Shortlist, a decision stage, or null for automatic), an optional `note` (written to the site log), and an optional `notice` for Selected, Backup or Not selected (a send op, below) |
| `site.comment`, `site.log`, `site.qualify` | editor | As Outsource's vendor ops. Qualification checks run against the scope's facilities and qualifications |
| `site.checklist` | editor | Replaces the list (up to 50 items `{id, text, done, date}`). Never shown to the site |
| `site.file` | editor | Adds or removes a file kept on the site (8 MB each). Never shown to the site |
| `questionnaire.save`, `questionnaire.remove` | editor | Drafts only, with `revision`. Validated by `rules.mjs` against the questionnaire schema, the CDA settings and the deadline |
| `questionnaire.send` | editor, Premium, not example | Sites (1–100, each with contacts), a message, the deadline (confirmed), and `carryCda` (the default: sites with a carried final CDA start as Final). Each site gets one questionnaire per project. Queues `siteInvite` and schedules the reminders |
| `questionnaire.extend` | editor; Premium and not example when emailing | A new deadline for everyone or for one site, `email` (default true). Reschedules reminders. A site with a later deadline of its own keeps it |
| `questionnaire.close` | editor | Sites without an answer can no longer open it, their drafts are not shared, and they become No response. `email` (default true) sends `siteClosed`. Queued mail is dropped |
| `questionnaire.reopen` | editor | A closed questionnaire with a new deadline; otherwise as extend |
| `recipient.remind`, `recipient.deactivate`, `recipient.resend` | editor, Premium, not example | `remind` sends `siteCdaReminder` while the CDA is not final, otherwise `siteReminder`. `resend` keeps the deadline, or gives two weeks when less than one is left. It keeps the CDA status and the draft |
| `cda.final`, `cda.undo` | editor | Only by an explicit action, never automatically from the records: a person in the app (`web`, `… workspace`), or an assistant (`Claude`, `ChatGPT`) when the user asks; the audit keeps the source. Options: `email` (`siteCdaFinal`, a send op: refused on the example project and on Free, and only when something waited and the site has not answered) and `extendTo` (that site's deadline). The assistants' edit tools never pass `email`; their send tool always does |
| `cda.upload` | editor | The sponsor uploads a signed copy received another way (`side: 'sponsor'`); the status becomes Returned |
| `question.answer`, `followup.send` | editor, Premium, not example | One site at a time |
| `rating.save` | editor | Only for submitted responses. A rating an assistant saves keeps `draft_by` until a person saves it again |
| `selection.save` | editor | Rationale and approver. Notices are not sent here; they go through `selection.notice` |
| `selection.notice` | editor, Premium, not example | `siteSelected`, `siteBackup` or `siteNotSelected` to the sites the user ticked, one notice per site and stage |
| `view.prepare`, `view.save`, `view.read`, `view.state`, `view.remove` | editor (reads: any member) | Outsource's custom views with Feasibility datasets (below). `view.save` on Free is refused (402), except in the example project |
| `directory.search` | any member | Sites and investigators from TrialAgents Intel (below) |
| `settings.save` | owner | Sender name; currency, date format, default deadline in weeks (1–26, default 3), CDA reminder days (0–30, default 7; 0 turns it off) |
| `preferences.save` | any member | `response, question, followup, declined, cda, deadline, weekly, owner` (all on except `weekly`) |
| `team.*`, `billing.*` | owner | As Outsource, with one paid plan |
| `logs` | any member | Filters `project, member, source, action, from, to, search`; `page` of 10 with `total`, as the prototype shows |
| `file.get`, `activity.latest`, `screen.save`, `screen.read`, `account.*`, `support.send` | any member | As Outsource |

**What emails a site is checked in one place.** These ops are refused with 409 on the example project and with 402 on Free, as is any other op whenever it is asked to email:
- `questionnaire.send`
- `recipient.*`
- `question.answer`, `followup.send`
- `selection.notice`
- `cda.final` with `email`
- `site.stage` with `notice`
- `questionnaire.extend`, `close` or `reopen` with `email`

Outsource missed two notice paths here (`award.save` with notices and `vendor.segment` with a notice). Feasibility tests every path.

The 402 text is neutral: "Sending email to sites is not included in this workspace's plan."

## Site operations (`POST /api/feasibility/respond`, `respond.mjs`)

**Access.**
- The token finds the questionnaire.
- The signed-in email must be one of the site's contacts or colleagues (403 otherwise).
- "Neither is enough alone."
- A deactivated, closed or archived questionnaire gives 410.

| Op | Notes |
| --- | --- |
| `open` | Marks it opened and returns only what the site may see. **Anything waiting for the CDA is removed on the server**, not hidden in the page: the overview (the scope shown to sites, never assumptions, criteria or notes), documents with `cda !== false`, and the sections. Also returns the CDA panel, the deadline, whether the response is late, and the contact |
| `cda.download` | Returns a CDA file and records Downloaded the first time |
| `cda.upload` | A signed copy; status Returned; `teamCdaReturned` to the project owner |
| `save` | Merges the draft. Refused while the questions wait for the CDA |
| `submit` | Checks required answers, records `late` when past the deadline, sends `siteReceipt` and `teamResponse`, and drops queued reminders |
| `decline` | With a reason; `teamDeclined` |
| `ask` | A question with files, before submitting; `teamQuestion` |
| `reply` | Answers a follow-up once; `teamFollowUpReply` to its sender |
| `colleague.add` | First and last name, email and title. The colleague can then open the link with that email. `siteColleague` goes to the colleague; the sponsor sees the new contact in the site panel and the log |
| `file.get` | Only the site's own files, its questionnaire's open documents, and files on its own messages |

The site page is the prototype's (`renderSupplier`), fed by `open`.

## Email

Templates are those of [NOTIFICATIONS.md](NOTIFICATIONS.md), in `app/shared/emails.js` (already written; the prototype previews them).

**Sender.**
- The address comes from `AUTH_FROM_EMAIL`, and `feasibility@trialagents.com` only when it is not set.
- The display name is "<Organization> via TrialAgents".
- Reply-To is the person who acted, on site emails only.
- Every email has a plain-text part.

**Outbox and worker.** Outsource's outbox and worker:
- Rows are written in the business transaction.
- The worker rechecks plan, preferences, membership and link validity at send time.
- Resend gets `Idempotency-Key: feasibility/<mail.id>` and a 10 s timeout.
- Backoff is `least(3600, 30 × (attempts + 1))` seconds.
- The context is cleared once sent, and an `email.sent` audit row is written.
- The worker's own postgres client sends JSON text as is (serializers 114 and 3802), so jsonb is never stored double-encoded.

**Scheduled email.** Each is written as an outbox row with `automatic: true` and a `due_at`:

| Email | When | Dropped when |
| --- | --- | --- |
| `siteReminder` | 7 days and 1 day before the site's deadline, 08:00 UTC | The site submits, declines or is deactivated; the questionnaire closes; the deadline moves (rescheduled); the date has passed |
| `siteCdaReminder` | `cdaRemindDays` after sending, while the CDA is neither returned nor final | Returned or Final; the site submits, declines or is deactivated; closed |
| `teamDeadline` | The day after the questionnaire's deadline, when sites have not answered | Closed or extended before then |
| `teamWeekly` | Mondays 08:00 UTC, to members who turned it on | Nothing to report |

The worker loop:
1. Every 15 s it delivers due rows.
2. Once an hour it queues the next Monday's `teamWeekly` rows. Their dedupe key is `weekly:<member>:<week>`.

Changing `cdaRemindDays` reschedules the CDA reminders already queued. Outsource does not reschedule its reminders.

**Automatic email is disclosed.** Nobody previews the reminders, receipts and team notifications, so they are named in:
- the send panel;
- the MCP instructions and tool descriptions;
- the skills and READMEs;
- the listing;
- the consent page;
- the public About and Privacy pages.

## Billing

| Plan | Stored | Stripe |
| --- | --- | --- |
| Free | no row value (the absence of a paid plan) | — |
| Premium, €249 a month | `premium` | lookup key `trialagents_feasibility_premium_eur_249_monthly_v1`, product "TrialAgents Feasibility Premium" |

The names and keys are fixed before any Stripe object exists, so nothing is renamed later. Outsource had to rename Business to Team by hand.

What Premium allows on the server:
- Sending email to sites. Without it: 402, neutral text.
- Team members. Invited members lose access while the plan is not active, as in Outsource.
- Custom views outside the example project.

Checkout, the customer portal and the webhook are Outsource's billing:
- metadata `feasibility_workspace`;
- the webhook branch in Intel's shared Stripe route, gated by the flag;
- the four subscription and checkout events.

Inside the assistants' panels the plan is stated, never sold. See [ASSISTANTS.md](ASSISTANTS.md#inside-the-panels).

## Site directory

`directory.search` gives assistants ranked sites and investigators for EU/EEA interventional work. It uses the same TrialAgents Intel search as Site Agent: the web service calls `INTEL_MCP_BASE_URL + /internal/site-agent/search` with `REPORT_PLAN_SERVICE_TOKEN`.

The input is the Site Agent criteria:
- `therapeutic_areas` from Intel's controlled vocabulary (returned by `read_feasibility` `directory_guide`);
- `disease_terms`, `countries` (EU/EEA), `phases`, `modalities`, `paediatric_relevant`;
- a page of 10, 25 or 50 sites or investigators.

Each result carries the coverage line the search returns: EU/EEA trials in CTIS. Counts are recorded experience, not capability or availability.

What a result row holds:
- **Sites:** name, country, rank, trial counts in the therapeutic area and the disease, phases, latest trial year, top sponsors, and three evidence trials.
- **Investigators:** name, department, their sites and the contact email recorded on trial applications, when there is one.

**Recorded contact emails pass through, labelled.** A site's recorded contact and each investigator's email come with the note "recorded on a CTIS trial application; not verified as a current contact" (decision D1, 10 Dec 2026).
- An assistant may propose them as site contacts. It adds one only once the user approves it.
- A contact added this way keeps `source: 'CTIS record'` and the trial it came from, so the site panel shows where the address came from.
- Assistants still never search the web or elsewhere for people's contact details.

The public Privacy page says that recorded contacts come from public EU CTIS records. It refers to Intel's section on professionals named in clinical-trial records, which covers removal on request.

The Intel search can take minutes on a large cohort. The MCP ingress allows 120 s. The search therefore runs as a job:
1. `directory.search` starts it, or returns the finished page when Intel's 90-minute result cache has it.
2. If it is not done within 90 s, it returns `{status: 'running'}` and the assistant asks again with the same criteria.
3. The job is kept in `feasibility.directory_job` (keyed by the criteria hash, one hour).

Pages beyond the first 10 sites and investigators need Premium, as in Intel and Site Agent. On Free, the answer says that more results exist, without naming a plan.

Intel's search runs two at a time. A busy answer (429) becomes "The site directory is busy; try again in a minute".

## Custom views

Outsource's `views.js` (live, static and interactive views; sanitising; the 200 KB cap; the content hash; versions; the verify-after-save loop), with Feasibility datasets:

| Dataset | One row per |
| --- | --- |
| `sites` | site: stage (automatic or decided), country, CDA status, questionnaire state, late, qualification checks met |
| `eligibility` | site × eligibility row: count, comment |
| `grid` | site × grid row × column: value, comment |
| `budget` | site × budget line: basis, amount, comment, added by the site |
| `indicators` | site: eligible patients, enrolment a month, screen failure, weeks to activation, one-off total, per-patient total |
| `answers` | site × other question: answer |
| `ratings` | site × criterion: rating, comment, by, draft |
| `cda` | site: sent, downloaded, returned, final, carried |
| `deadlines` | site: deadline, extensions, reminders sent, closed |

The built-in Projection view stays a client view. It is never stored and never written by an assistant.

## Example project

Seeded once per new workspace (`example.mjs`, in `ensureHome`).

**Content.** It is the prototype's project p1 (named "Full feasibility · EX-310 Phase 2b in IPF" there), renamed "PACE Phase 2 trial in IPF"; EX-310 stays the study drug's code in its scope and documents:
- fictional sites and contacts on `.example` addresses;
- a questionnaire sent with a CDA ("Questions wait");
- CDAs in every status;
- submitted, draft and late responses;
- a site question and a follow-up;
- ratings, decided stages and a selection.

The dates are relative to the seed date.

**Behaviour.**
- It never emails anyone. Every send path refuses it, and a test checks that its workspace has no mail rows.
- It is fully editable.
- "Delete example project" removes it. There is no reset.
- It is excluded from Intel's Admin counts. Seeding is an automatic action, so it does not count as use.
- It supports the five repeatable review cases in [ASSISTANTS.md](ASSISTANTS.md#review-cases).

## Limits

| What | Limit |
| --- | --- |
| A file | 8 MB; data URLs stored in Postgres |
| Files per call | 24 MB on the web; the MCP body limit is 32 MB |
| Sites per send | 100 |
| Contacts per site | 20 |
| Sections per questionnaire, questions per section | 30, 100 |
| Rows per eligibility or grid question | 50; grid columns 12; budget lines 50, plus 20 added by a site |
| Messages | 10,000 characters |
| Screen state, view state | 24,000 characters |
| View markup | 200 KB |
| Logs page | 10 entries |

## Security notes carried over

- The cookie API refuses any `Authorization` header and checks `Origin` (CSRF). JSON only, 24 MiB cap, `Cache-Control: private, no-store`.
- Site links:
  - 192-bit tokens, stored as digests;
  - a resend changes the token;
  - the worker drops link-bearing mail whose token is no longer current.
  - Intel accounts are not email-verified yet, so the link is what protects a questionnaire. This is a known limit, documented in RELEASE.md as in Outsource.
- Logs never contain arguments, records, user ids, emails or tokens. A 500 gives the user a reference (`feasibility tool failed {reference, …}`).
- Patient-level data does not belong in Feasibility:
  - the site page says "Enter counts only" above every eligibility and grid question;
  - instructions and a negative review case cover it.
