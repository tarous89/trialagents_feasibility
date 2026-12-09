# TrialAgents Feasibility — emails and notifications

Status: designed and previewed in the prototype, revision 1 (9 Dec 2026). The prototype sends no email. Production sends through the same outbox as Outsource and Pipeline (below).

## Sender

Every email comes from one address, the deployment's verified sender in `AUTH_FROM_EMAIL` (`feasibility@trialagents.com` when it is not set). The display name is the organization's name followed by "via TrialAgents":

```
From: "Example Bio via TrialAgents" <feasibility@trialagents.com>
```

- The organization name is set in Settings › App › Sender name. When it is empty, the sending user's name is used instead.
- Emails to sites carry `Reply-To` set to the person who acted, so a site's reply reaches a person.
- Team notifications carry no Reply-To; they link back into the app.

## Layout

The Outsource layout with "TrialAgents Feasibility" next to the mark: a 620px white card, a green eyebrow, a 26px heading, a facts box (study, questionnaire, CDA, open until) and one green button. Templates live in `app/shared/emails.js`, used by both the prototype and the production server; `node build.mjs` writes every one to `prototype/dist/emails/`.

Every email that opens a questionnaire ends with "Enter counts only. Never enter or upload patient-level data."

Messages the user edits in the app are sent as written. A greeting is added only when the text has none, and the questionnaire details and button are always appended below it.

## Emails to sites

Sent only when someone acts, except the reminders. The user sees and can edit the message before anything is sent.

| Template | Sent when | To | Button |
| --- | --- | --- | --- |
| `siteInvite` | A questionnaire is sent. Says whether a CDA comes with it and what it opens | The site contacts chosen in the send panel | Open the questionnaire |
| `siteCdaReminder` | *Remind* while the CDA is not final, or automatically after the days in Settings › App | The questionnaire's contacts | Open the CDA |
| `siteCdaFinal` | Optional, ticked by default: the user marks a CDA final and something was waiting for it | The questionnaire's contacts | Open the questionnaire |
| `siteReminder` | *Remind* once the questions are open, or automatically before the questionnaire closes | The questionnaire's contacts | Open the questionnaire / Continue your answers |
| `siteResend` | *Resend* after a decline, expiry or deactivation. The CDA status is kept | The questionnaire's contacts | Open the questionnaire |
| `siteDeactivated` | *Deactivate* | The questionnaire's contacts | None; the link stops working |
| `siteAnswer` | An answer to a site's question | The person who asked | Open the questionnaire |
| `siteFollowUp` | A follow-up after submission | That site | Reply in TrialAgents |
| `siteReceipt` | A site submits | The person who submitted | View your answers |
| `siteColleague` | Someone at a site adds a colleague on the site page | The colleague (the sponsor's team sees the new contact) | Open the questionnaire |
| `siteSelected` | Opt-in: ticked in *Record selection*, sent later with *Send notice*, or ticked when moving a site to Selected | That site | None |
| `siteBackup` | Opt-in, as above, for Backup | That site | None |
| `siteNotSelected` | Opt-in, as above, for Not selected | That site | None |

## Emails to the team

| Template | Sent when | To | Preference |
| --- | --- | --- | --- |
| `teamInvite` | An owner invites someone (Premium) | The invitee | Always sent |
| `teamOwner` | Someone makes you the owner of a project | The new owner | Project owner |
| `teamResponse` | A site submits | The project owner | Response received |
| `teamQuestion` | A site asks a question before submitting | The project owner | Site question |
| `teamFollowUpReply` | A site answers a follow-up | The person who sent the follow-up | Follow-up reply |
| `teamDeclined` | A site declines | The project owner | Site declined |
| `teamCdaReturned` | A site uploads its signed CDA | The project owner | Signed CDA returned |
| `teamClosing` | At the lead time in Settings › App, for each site that has not submitted | The project owner | Questionnaire closing |
| `teamWeekly` | Mondays: responses to assess, signed CDAs to confirm, open questions | Each member, for the projects they own | Weekly summary (off by default) |

## Confirming before sending

As in Outsource: the composer is the confirmation for a message to one site; the first send of a questionnaire is a review step that names the count ("Send to 3 sites"); selection notices are optional, chosen per site and off by default; answers and follow-ups go to one site at a time.

## Delivery (production)

The Pipeline and Outsource outbox:

- The action writes a row to a `feasibility.mail` outbox in the same transaction: template, recipient, context, `category` and `due_at`.
- A worker sends due rows through Resend with an `Idempotency-Key` per row, retrying with backoff `least(3600, 30 * (attempts + 1))` seconds.
- Before a team email, the worker checks `member.preferences[category] !== false`. Site emails have no category.
- Site emails need Premium at the time of the action.
- Scheduled rows are dropped when they no longer apply: a CDA reminder once the CDA is returned or final; a questionnaire reminder or closing notice once the site has submitted, declined or been deactivated. When the questions wait for the CDA, the close date (and so the reminder) is counted from the day the CDA is final.
- Every sent email is recorded in the site's communication log and in Settings › Logs.

## What the prototype does

Previews every email from the panels that send it and from Settings › Notifications, keeps the preferences and sender name for the session, says in its status message what would go out when a site acts on the site page, and sends nothing.
