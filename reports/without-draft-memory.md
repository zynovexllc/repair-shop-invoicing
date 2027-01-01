# Broken on purpose: draft-memory

**FAILED**: 12 of 14 checks passed.

This run used a damaged copy of the workflow to prove that the checks notice. **A failure is the right result here.**

- Removed: The timer no longer looks at whether a row already has an invoice draft.
- Checks that must fail: `one-draft-per-job`
- Noticed: **yes**

Written by `demo/check.js` on 2027-01-01 03:52 UTC. The checks took 7.6 minutes.
n8n 3.7.9 is real. Google Sheets, Gmail and the email inbox are local stand-ins. All data is made up.

## Checks

| Result | Check | What was found | Name |
|---|---|---|---|
| pass | The office sheet has a complete row right after sending | RO1042: READY TO INVOICE, saved within 1 s | `row-complete` |
| pass | Labor, parts and total are right in the sheet and in the draft | RO1042 $429.49, RO1043 $174.38, RO1044 $118.75 | `amounts-right` |
| pass | The technician is told what is missing, on the phone and by email | Email to alex@example.com | `incomplete-told` |
| pass | The link in the reminder works as a whole, also when a part name has brackets | All details that were sent are in the link | `link-whole` |
| pass | An incomplete job is not in the ready list | RO1043: MISSING INFO | `incomplete-on-hold` |
| pass | An incomplete job gets no invoice draft | 0 drafts for RO1043 when RO1042 got its draft | `incomplete-no-draft` |
| **FAIL** | Once completed from the link, the job becomes ready and gets its draft | RO1043: READY TO INVOICE | `completed-later` |
| pass | The invoice draft is addressed to the customer and ready within 3 minutes | RO1042 after 119 s | `draft-ready` |
| pass | The draft says "1 hour" and "2.5 hours" | 2.5 hours x $95.00 = $237.50; 1 hour x $95.00 = $95.00 | `hour-wording` |
| pass | Sending a form again does not add a row | RO1042: 1, RO1043: 1, RO1044: 1 | `one-row-per-job` |
| **FAIL** | Sending a form again, or waiting longer, does not make a second draft | RO1042: 3, RO1043: 2, RO1044: 1 | `one-draft-per-job` |
| pass | A changed repeat is left for the office to decide | RO1044: CHECK CHANGE | `change-flagged` |
| pass | No invoice is sent. A person does that | 0 sent | `nothing-sent` |
| pass | Nothing failed along the way | 0 refused calls, 0 problem emails | `no-errors` |

## Measured

|  |  |
|---|---|
| Forms sent | 7 |
| Rows in the sheet | 3 |
| Invoice drafts | 6 |
| Invoices sent | 0 |
| Seconds from sending RO-1042 to its row | 1 |
| Seconds from sending RO-1042 to its draft | 119 |
| Calls to the pretend Google | 83 |

## The office sheet at the end

| Work order | Status | What is missing | Customer | Labor hours | Labor amount | Parts used | Parts amount | Total before tax | Invoice draft |
|---|---|---|---|---|---|---|---|---|---|
| RO1043 | READY TO INVOICE | Nothing | Priya Nair | 1 | 95 | 7 x Engine oil 5W-30 (quart) @ $8.49 = $59.43<br>1 x Cabin air filter @ $19.95 = $19.95 | 79.38 | 174.38 | Draft ready in Gmail |
| RO1042 | READY TO INVOICE | Nothing | Dana Brooks | 2.5 | 237.5 | 1 x Front brake pad set @ $48.50 = $48.50<br>2 x Brake rotor @ $62.75 = $125.50<br>1.5 x Brake fluid (liter) @ $11.99 = $17.99 | 191.99 | 429.49 | Draft ready in Gmail |
| RO1044 | CHECK CHANGE | Nothing | Omar Haddad | 1.25 | 118.75 | No parts | 0 | 118.75 | Draft ready in Gmail |

## Invoice drafts at the end

| To | Subject | Total in the email |
|---|---|---|
| dana.brooks@example.com | Invoice INV-RO1042 from Maple Street Auto | $429.49 |
| priya.nair@example.com | Invoice INV-RO1043 from Maple Street Auto | $174.38 |
| dana.brooks@example.com | Invoice INV-RO1042 from Maple Street Auto | $429.49 |
| omar.haddad@example.com | Invoice INV-RO1044 from Maple Street Auto | $118.75 |
| priya.nair@example.com | Invoice INV-RO1043 from Maple Street Auto | $174.38 |
| dana.brooks@example.com | Invoice INV-RO1042 from Maple Street Auto | $429.49 |

## Emails sent by the workflow

| To | Subject |
|---|---|
| alex@example.com | Please finish work order RO1043 |

Workflow file tested: `workflow/job-to-invoice.json`, SHA-256 `1e54e06abfe5d9b4c45d722c82a492fabb9cec3e3e175e24080b5cf4104746fb`
