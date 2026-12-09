# TrialAgents Feasibility interface prototype

A clickable, in-memory prototype of the sponsor app and the site page, for review before the production build. It has no backend; every organization, person and email is fictional.

## Build and view

```sh
node build.mjs
```

Open `dist/index.html` in a browser. *Preview as site* on a questionnaire opens the site page; *Return to app* comes back. On the site page, *Show after the CDA is final* switches between the locked and the open questionnaire. Settings › Billing switches between Free and Premium. Today in the example data is 9 Dec 2026; the full questionnaire's deadline was 8 Dec, and Ospedale San Lorenzo has its own deadline of 18 Dec. Deep links:

| Link | Screen |
| --- | --- |
| `#projects` | Projects |
| `#p1/overview` · `#p1/scope` | Overview with the projection, Scope with criteria, facilities and the counting period |
| `#p1/sites` · `#p1/sites/s4` · `#p1/sites/s6` | Sites; a site whose signed CDA is back (*Mark final*); a site that has only downloaded it |
| `#p1/questionnaires` · `#p1/questionnaires/r1` · `#p1/questionnaires/r1/cda` · `#p1/questionnaires/r1/sc` | Questionnaires, one questionnaire past its deadline (*Extend deadline*, *Close questionnaire*), its CDA settings, the eligibility section |
| `#p2/questionnaires/r21` | A closed questionnaire (*Reopen*) |
| `#p1/questionnaires/new` · `#p1/questionnaires/dup:r1` | New questionnaire; a duplicate with the CDA editor |
| `#p1/responses/s1` · `#p1/responses/s5` | A submitted response with indicators; a response in progress |
| `#p1/assessment` · `#p1/assessment/views/v2` | Assessment with the projection; the CDA tracker view |
| `#p2/overview` · `#p2/assessment` · `#p2/responses/s21` | A retrospective pre-screen with sites selected; counts per criterion over a look-back window |
| `#settings/App` … `#settings/Notifications` | Settings |
| `#site/signin` · `#site/respond/overview` · `#site/respond/sc` | Site page before the CDA is final, past its deadline: first sign-in, overview, a locked section |
| `#site/final/sc` · `#site/final/sd` · `#site/final/sf` | Site page after the CDA is final: eligibility counts, facilities grid, budget |

The build also writes every email to `dist/emails/` (HTML, text with headers, and `index.html` to review them together).

`node capture.mjs <outdir> [width]` screenshots every screen, drawer and several emails, and reports page errors and horizontal overflow. It needs Playwright with Chromium.

## Code

`src/app/*.js` are joined in order into one script by `build.mjs`: model and helpers, pages, questionnaires, responses and assessment, settings and the site page, events. `src/data.js` holds the example projects. `src/feasibility.css` adds the Feasibility components; `vendor/` holds the Pipeline and Intel styles, copied verbatim from Outsource (see the Outsource prototype README for their sources). Production should import those styles from the shared source instead.
