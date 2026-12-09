# Questionnaire and template schema

Questionnaires (FQs) and the assistants' templates share one JSON structure, derived from Outsource's request schema. The sponsor's editor and the assistants (Claude, ChatGPT) both write it. The site page and the response page render every type listed here, so anything valid under this schema displays, can be answered and can be assessed without new code.

## Questionnaire

```json
{
  "title": "Full feasibility questionnaire",
  "deadline": "2026-12-30",
  "instructions": "Optional free text: how to respond, the question deadline, who should fill it in.",
  "attachments": [
    {"id": "a1", "name": "EX-310 protocol synopsis v2.pdf", "cda": true},
    {"id": "a2", "name": "Lay summary.pdf", "cda": false}
  ],
  "cda": {
    "files": [{"id": "c1", "name": "EX-310 CDA template.docx"}],
    "hold": {"overview": false, "documents": true, "questions": true}
  },
  "sections": [
    {"id": "pop", "name": "Patient population", "questions": [ /* questions, see below */ ]}
  ]
}
```

- **Overview** is not stored on the questionnaire. It is built when shown from the project's scope and contact: the study summary and design, indication and population, target patients and sites, countries, milestones, eligibility criteria, counting period, facilities and equipment, site qualifications and variables.
- **`cda`** is optional. Without it there is no CDA and nothing waits. `hold` says which parts wait until the user marks the site's CDA Final; the four presets in the editor set it: In parallel (all false), Documents wait, Questions wait, Everything waits. With `documents: true`, each attachment's own `cda` flag decides whether it waits (true by default); with `documents: false`, no attachment waits.
- `deadline` is the date answers are due, for every site. A site can be given a later date of its own (stored on its recipient record with the date it was extended). Reminders go out 7 days and 1 day before; after the deadline, answers are still accepted and marked late until the questionnaire is closed (`closed: {date, by}`). Extensions are recorded in `extensions`.

## Question

Every question has `id`, `type`, `text` and `required` (true by default), and may have `help`. A site can attach files and add a comment to any answer. A question may carry a `metric`, which the Assessment indicators read:

| `metric` | On a question of type | Indicator |
| --- | --- | --- |
| `enrolment_rate` | `number` | Realistic enrolment per month |
| `screen_failure` | `number` (percent) | Expected screen failure |
| `startup_weeks` | `number` | Weeks to activation |

The eligibility question's final row and the budget question's totals are read without a `metric`.

### Types from Outsource (unchanged)

| `type` | Extra fields |
| --- | --- |
| `short_text`, `long_text`, `yes_no` | — |
| `number` | `min`, `max`, `unit`, `step` |
| `scale` | `min`, `max`, `labels` |
| `date` | `min`, `max` |
| `single_choice` | `options` (2+), `display`: `dropdown` or `radio` |
| `multi_choice` | `options` (2+), `min_selected`, `max_selected` |
| `file` | `multiple`, `accept` |

### `eligibility`: patients per criterion

```json
{"id": "q1", "type": "eligibility", "text": "How many patients would meet each criterion?",
 "mode": "funnel",
 "criteria": ["i1", "i2", "i3", "e1", "e2"],
 "lead_rows": [{"id": "seen", "text": "Patients with IPF seen at your site"}],
 "final_row": "Patients meeting all criteria",
 "help": "Count from your records where you can and say where you estimated."}
```

- The **period** comes from the scope (`per year`, `per month`, or a look-back window from and to dates) and is shown above the rows; sites cannot change it but can comment on it.
- `criteria`: the scope's eligibility criterion ids to list, in order; all of them when absent.
- `mode`: `per_criterion` (each row counted on its own) or `funnel` (each row counts the patients meeting it and every row above it; the site page shows the drop from row to row and flags a row larger than the one above).
- `lead_rows` (optional) come before the criteria, each with its own `id`; `final_row` (optional, recommended) is the label of the last row, the site's estimate of patients meeting all criteria. Its row id is always `all`, and the Assessment indicators read it.
- The answer is `{"rows": {"<row id>": {"n": 42, "comment": "…"}}}`, with row ids from `lead_rows`, the criterion ids and `all`.
- Exclusion rows always count the patients who are *not* excluded, in both modes, so a larger number is always better; the row is labelled "Not excluded: …".

### `grid`: rows against columns

```json
{"id": "q2", "type": "grid", "text": "Facilities and equipment",
 "rows_from": "facilities",
 "rows": [{"id": "r9", "text": "Dry ice available for shipments"}],
 "columns": [
   {"id": "av", "text": "Availability", "type": "choice", "options": ["On site", "Through a partner", "Not available"]},
   {"id": "dt", "text": "Details (model, certification)", "type": "text", "required": false}
 ]}
```

- `rows_from` (optional): `facilities` or `variables` takes the rows from the scope, keeping their ids and their Required/Preferred level; `rows` adds or replaces rows.
- Column `type`: `choice` (`options`, 2+), `yes_no`, `number` (`unit`, `min`, `max`), `percent`, `date`, `text`. A column can be `required: false`.
- The answer is `{"rows": {"<row id>": {"<column id>": value, "comment": "…"}}}`.
- A grid built on `facilities` with a choice column whose first option means available feeds the *required facilities met* indicator.

Variable capture example: rows from `variables`; columns *Recorded routinely* (yes/no), *Where* (choice: structured EHR, free text, paper, registry, lab system), *Completeness* (percent), *Coding* (text, optional). The user changes the columns to fit the study.

### `budget`: line items

```json
{"id": "q3", "type": "budget", "text": "Expected site budget",
 "currency": "EUR",
 "lines": [
   {"id": "b1", "text": "Start-up fee", "basis": "one_off"},
   {"id": "b2", "text": "Pharmacy set-up", "basis": "one_off", "required": false},
   {"id": "b3", "text": "Per completed patient", "basis": "per_patient"},
   {"id": "b4", "text": "Additional HRCT scan", "basis": "per_procedure"},
   {"id": "b5", "text": "Archiving", "basis": "other", "basis_text": "per year after close-out"}
 ],
 "site_lines": true}
```

- `basis`: `one_off`, `per_patient`, `per_visit`, `per_procedure`, `per_month` or `other` (with `basis_text`).
- `site_lines`: the site may add its own lines (text, basis, amount).
- The answer is `{"lines": {"<line id>": {"amount": 4500, "comment": "…"}}, "added": [{"text": "…", "basis": "one_off", "amount": 900}]}`. The response page shows totals by basis; Assessment shows the one-off and per-patient totals.

## After sending

A sent questionnaire does not change. Further questions go to the site as follow-ups on its response, with files on both sides.

## Templates

The assistants' catalogue (`read_feasibility` `templates`) holds templates in this schema, each a scope plus one questionnaire. The app shows no template picker.

## Validation the app applies

- Choice options need at least two entries; `number` and `scale` need `min` ≤ `max`.
- `eligibility.criteria` must refer to the scope's eligibility criteria; `grid.rows_from` needs at least one scope item of that kind or its own `rows`.
- Grid rows and columns, budget lines and eligibility rows need ids that are unique within the question.
- `metric` is allowed only on the types listed above, once per questionnaire each.
- Unknown `type` values are rejected.
