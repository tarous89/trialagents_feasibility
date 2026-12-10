# Edits to Intel's own files

`scripts/stage-app.mjs` copies the new files (the routes under `app/`, `app/lib/feasibility/`, the worker and the built pages) and then applies the edits in `edits.mjs` to files Intel already has. Each edit is an exact search-and-replace: the text must be found once, and an edit already made is skipped, so staging runs again on the same checkout with the same result. When Intel has moved on and a text is no longer found, the script stops before writing anything and names the file.

The checklist (step 6 of docs/BUILD_PLAN.md, and step 9 for the assistants) is filled in as the edits are written.
