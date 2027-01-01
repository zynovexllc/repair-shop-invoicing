# Broken on purpose: missing-info-stop

**FAILED**: 6 of 14 checks passed.

This run used a damaged copy of the workflow to prove that the checks notice. **A failure is the right result here.**

- Removed: A form with missing details is treated as complete.
- Checks that must fail: `incomplete-on-hold`, `incomplete-no-draft`
- Noticed: **yes**

Written by `demo/check.js` on 2027-01-01 03:50 UTC. The checks took 6.4 minutes.
n8n 3.7.9 is real. Google Sheets, Gmail and the email inbox are local stand-ins. All data is made up.

## Checks

| Result | Check | What was found | Name |
|---|---|---|---|
| pass | The office sheet has a complete row right after sending | RO1042: READY TO INVOICE, saved within 1 s | `row-complete` |
| **FAIL** | Labor, parts and total are right in the sheet and in the draft | Wrong: RO1043, RO1044 | `amounts-right` |
| **FAIL** | The technician is told what is missing, on the phone and by email | No reminder email | `incomplete-told` |
| **FAIL** | The link in the reminder works as a whole, also when a part name has brackets | No link | `link-whole` |
| **FAIL** | An incomplete job is not in the ready list | RO1043: READY TO INVOICE | `incomplete-on-hold` |
| **FAIL** | An incomplete job gets no invoice draft | 1 drafts for RO1043 when RO1042 got its draft | `incomplete-no-draft` |
| **FAIL** | Once completed from the link, the job becomes ready and gets its draft | RO1043: CHECK CHANGE | `completed-later` |
| pass | The invoice draft is addressed to the customer and ready within 3 minutes | RO1042 after 118 s | `draft-ready` |
| **FAIL** | The draft says "1 hour" and "2.5 hours" | 2.5 hours x $95.00 = $237.50; hours x $95.00 = $0.00 | `hour-wording` |
| pass | Sending a form again does not add a row | RO1042: 1, RO1043: 1, RO1044: 1 | `one-row-per-job` |
| **FAIL** | Sending a form again, or waiting longer, does not make a second draft | RO1042: 1, RO1043: 1, RO1044: 0 | `one-draft-per-job` |
| pass | A changed repeat is left for the office to decide | RO1044: CHECK CHANGE | `change-flagged` |
| pass | No invoice is sent. A person does that | 0 sent | `nothing-sent` |
| pass | Nothing failed along the way | 0 refused calls, 0 problem emails | `no-errors` |

## Measured

|  |  |
|---|---|
| Forms sent | 7 |
| Rows in the sheet | 3 |
| Invoice drafts | 2 |
| Invoices sent | 0 |
| Seconds from sending RO-1042 to its row | 1 |
| Seconds from sending RO-1042 to its draft | 118 |
| Calls to the pretend Google | 50 |

## The office sheet at the end

| Work order | Status | What is missing | Customer | Labor hours | Labor amount | Parts used | Parts amount | Total before tax | Invoice draft |
|---|---|---|---|---|---|---|---|---|---|
| RO1043 | CHECK CHANGE | Nothing | Priya Nair |  | 0 | 7 x Engine oil 5W-30 (quart) @ $8.49 = $59.43<br>? x Cabin air filter @ $19.95 = ? | 59.43 | 59.43 | Draft ready in Gmail |
| RO1042 | READY TO INVOICE | Nothing | Dana Brooks | 2.5 | 237.5 | 1 x Front brake pad set @ $48.50 = $48.50<br>2 x Brake rotor @ $62.75 = $125.50<br>1.5 x Brake fluid (liter) @ $11.99 = $17.99 | 191.99 | 429.49 | Draft ready in Gmail |
| RO1044 | CHECK CHANGE | Nothing | Omar Haddad | 1.25 | 118.75 | No parts | 0 | 118.75 | Being prepared |

## Invoice drafts at the end

| To | Subject | Total in the email |
|---|---|---|
| priya.nair@example.com | Invoice INV-RO1043 from Maple Street Auto | $59.43 |
| dana.brooks@example.com | Invoice INV-RO1042 from Maple Street Auto | $429.49 |

## Emails sent by the workflow

None.

Workflow file tested: `workflow/job-to-invoice.json`, SHA-256 `1e54e06abfe5d9b4c45d722c82a492fabb9cec3e3e175e24080b5cf4104746fb`
