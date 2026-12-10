# Releasing TrialAgents Feasibility on feasibility.trialagents.com

Feasibility runs inside the Intel web service on Render, as Outsource, Pipeline and CTIS do. Phase 1 is the clickable prototype with example data: there is no API, no sign-in, no database and no email. Nothing a visitor does is stored or sent; a reload starts again from the example project.

## What is where

| Part | In `intel_agent_app` | From this repository |
| --- | --- | --- |
| Hostname | `proxy.ts` rewrites `/` on `feasibility.trialagents.com` to `/feasibility-app`; other paths are the shared site's | — |
| Page | `app/feasibility-app/route.ts` serves `public/feasibility-assets/feasibility.html` with the same strict CSP as Outsource (no inline script), `noindex` | `prototype/build.mjs` → `prototype/dist/web/` |
| Script | `public/feasibility-assets/feasibility.js`, served as a static file | `prototype/dist/web/feasibility.js` |

The screens are hash routes (`#p1/sites`, `#p1/assessment` …), so `/` is the only path the app needs. `FEASIBILITY_ENABLED=false` on the Intel web service turns the page off (404).

## Staging a revision

```bash
cd prototype && node build.mjs && node stage-intel.mjs /path/to/intel_agent_app
```

Then commit in `intel_agent_app` and open its pull request. Merging it deploys the Intel web service.

## One-time setup

1. **Render custom domain.** In the Intel web service › Settings › Custom Domains, add `feasibility.trialagents.com`.
2. **DNS.** Add a `CNAME` record `feasibility` → the service's `onrender.com` host (the same target as `outsource`, `pipeline` and `ctis`). Wait for Render to issue the certificate.
3. **Environment:** nothing new.

## Checks after deploying

1. `https://feasibility.trialagents.com/` opens the example project's Overview without signing in.
2. `https://feasibility.trialagents.com/#p1/assessment` opens the Assessment table; the browser console shows no Content Security Policy errors.
3. Another host serving `/feasibility-app` in production redirects to `https://feasibility.trialagents.com/`.
