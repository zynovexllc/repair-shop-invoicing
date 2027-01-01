# From finished repair to invoice draft, the same day

[![test](https://github.com/zynovexllc/repair-shop-invoicing/actions/workflows/test.yml/badge.svg)](https://github.com/zynovexllc/repair-shop-invoicing/actions/workflows/test.yml)

> **This is an independent demonstration, not a client project.** The shop, people, prices and email addresses are all made up.

A technician fills in one form on a phone. A minute or two later the office has a complete row in its Google Sheet and an invoice email waiting in Gmail Drafts. A person reads the draft and presses Send.

Built with [n8n](https://n8n.io), Google Sheets and Gmail.

https://github.com/user-attachments/assets/00d5349b-b4e9-45b3-9450-ab00593fe20a

*Two-minute screen recording with English captions; waiting and some typing are cut or sped up. The form runs in real n8n, and the sheet and the drafts are read live from Google Sheets and Gmail. [Video file](docs/demo.mp4).*

![The form being filled in, the run in n8n with every step green, the new row, and the invoice draft](docs/overview.png)

## See it work: one command

You only need [Docker](https://docs.docker.com/get-docker/) (on Windows, run it inside WSL). No Google account, no email account.

```
./demo.sh
```

It starts a real n8n, imports the workflow, sends 7 forms, waits for the real timer, checks the results and prints `PASSED` or `FAILED`. Allow about 10 minutes. Google Sheets, Gmail and the email inbox are local stand-ins here; [the test with real Google accounts](#what-was-real-in-the-test-and-what-was-not) was done separately.

The demo writes its own report. The latest one: [14 of 14 checks passed](reports/demo.md#checks), [3 jobs, 3 rows, 3 invoice drafts, 0 sent](reports/demo.md#measured).

### Would the checks notice a mistake?

Yes. We removed one protection at a time and ran the same checks again:

| Removed on purpose | What went wrong | Report |
|---|---|---|
| Recognising a form that was sent before | One job got 4 rows and 6 invoice drafts | [FAILED, as it should](reports/without-duplicate-guard.md) |
| Holding back forms with missing details | An incomplete job got an invoice draft for $59.43 instead of $174.38 | [FAILED, as it should](reports/without-missing-info-stop.md) |
| Remembering that a draft was already made | One job got 3 invoice drafts | [FAILED, as it should](reports/without-draft-memory.md) |

Try one yourself: `./demo.sh --without duplicate-guard`. GitHub runs the demo and all three of these on every change.

## The problem

In many repair shops the work order and parts list reach the office days after the car is fixed. Nobody can invoice until they arrive. This workflow has the technician enter the job once, right after the repair.

## What happens

1. **The technician sends the form**: work order number, customer, vehicle, work done, labor hours, and up to 6 parts with quantity and unit price.
2. **The bill is added up** and saved as one row in the office sheet.
3. **If something is missing**, the phone says what, and an email goes to the technician with a link that opens the form already filled in. The row is marked `MISSING INFO` and is not invoiced.
4. **Every 2 minutes**, each complete row without a draft gets one in Gmail. The workflow has no step that sends invoices.

![The workflow in n8n](docs/workflow.png)

When something is missing:

![The form lists what is missing, the row is on hold, the technician gets an email, and its link opens the form already filled in](docs/missing-info.png)

### Example

| | Quantity | Price | Amount |
|---|---|---|---|
| Labor | 2.5 hours | $95.00 | $237.50 |
| Front brake pad set | 1 | $48.50 | $48.50 |
| Brake rotor | 2 | $62.75 | $125.50 |
| Brake fluid (liter) | 1.5 | $11.99 | $17.99 |
| **Total before tax** | | | **$429.49** |

Each line is rounded to the cent, then added.

## What the office sees in the sheet

| Status | Meaning | Is an invoice draft made? |
|---|---|---|
| `READY TO INVOICE` | Everything is there | Yes, one |
| `MISSING INFO` | The "What is missing" column says what | No |
| `CHECK CHANGE` | The same work order was sent again with different details. The first version is kept, and "Office note" shows the new one | No new draft |

After dealing with a `CHECK CHANGE` row, correct the figures if needed and set the status back to `READY TO INVOICE`. If a draft already exists, edit it in Gmail; the workflow does not change it.

To invoice only finished jobs, filter the Status column on `READY TO INVOICE`.

## What if...

| ...this happens | Result |
|---|---|
| The technician sends the same form twice | Still one row and one draft |
| The number is typed `RO-1042`, then `ro 1042` | Treated as the same job |
| Google Sheets fails for a moment | It tries again, up to 3 times |
| Gmail does not confirm the draft | It does **not** try again by itself, because that could create a second invoice. The office gets an email saying what to check |
| Another step fails | The office gets an email. The technician can safely send the form again |

## Set it up

You need an n8n that phones can reach over https (n8n Cloud, or your own server), a Google account, and any email account that can send (SMTP).

1. **Make the sheet.** Create a Google Sheet, then File > Import > `workflow/sheet-template.csv`. Rename the tab to `Jobs`. Do not rename the columns.
2. **Import the workflow.** In n8n: Create workflow > menu (...) > Import from file > `workflow/job-to-invoice.json`.
3. **Open the "Shop settings" step** and change:
   - `sheet_id`: the long code in your sheet's web address, between `/d/` and `/edit`
   - `labor_rate`, `shop_name`, `office_email`, `from_email`
   - `technician_emails`: each technician's name and email
   - `form_link`: your form's address, `https://YOUR-N8N/form/job-finished`
4. **Open the "Job finished form" step** and put the same technician names in the "Your name" list. Spell them exactly as in step 3.
5. **Pick your accounts** on the Google Sheets, Gmail and email steps. They show a red warning until you do.
6. **Turn off overlapping runs.** On your own server, set `N8N_CONCURRENCY_PRODUCTION_LIMIT=1`. This is what stops two forms sent in the same second from both being saved. It applies to every workflow on that n8n. Where you cannot change this setting, two copies sent in the same second could both be saved.
7. **Publish**, open the form on a phone and send a test job.

### Try it by hand on your own computer

With Docker installed:

```
docker compose up -d
```

n8n opens at http://localhost:5678. Follow the steps above, using this email account for the reminders: host `mailpit`, port `1025`, SSL off, no user or password. The emails appear at http://localhost:8025 and never leave your computer. Google Sheets and Gmail still need your own Google account. A phone cannot open a `localhost` address, so use the browser on the same computer.

### Check the arithmetic

With Node.js 20 or newer:

```
node --test
```

This runs the workflow's own billing step on six cases, including rounding, missing details and part names with brackets.

## What was real in the test, and what was not

There were two kinds of test. Most runs with real Google accounts were made before two small text corrections to the workflow (the reminder link, and "1 hour" in the draft). The run in the video and the demo reports use the current file.

| Part | Test with real Google accounts, and the video | One-command demo |
|---|---|---|
| n8n | Real | Real |
| Google Sheets | Real, on a test account | **Stand-in**: a small local program that answers like Google Sheets |
| Gmail drafts | Real, on a test account. The test account could not send | **Stand-in**: the same local program |
| Reminder and office emails | **Stand-in**: Mailpit, a local test inbox. No real email was delivered | **Stand-in**: Mailpit |
| Phone | **Stand-in**: a phone-sized browser window in the tests, a normal desktop browser window in the video. No physical phone | **Stand-in**: a script sends what the form page would send |
| Service failures | Caused on purpose between n8n and Google | Not tested here |
| "Office sheet" and "Invoice drafts" tabs in the video | Simple pages showing data read from the real sheet and Gmail, not the Google pages themselves | None |

The results with real Google accounts, including [26 drafts made and 0 sent](evidence/gmail-drafts.csv), are in [evidence](evidence/README.md). The demo results are in [reports](reports/demo.md). Both used n8n 3.7.9.

## Limits

- Tax is not calculated. The total is before tax.
- It writes an invoice **email**, not a PDF, and does not create an invoice in accounting software.
- Up to 6 parts per form. A price of $0 counts as missing.
- Anyone with the form link can open it. To add a password, use the Authentication setting on the form step.
- The form does not take photos and needs an internet connection.

## Files

| | |
|---|---|
| `workflow/job-to-invoice.json` | The workflow to import. It contains no accounts or keys |
| `workflow/sheet-template.csv` | Column names for the office sheet |
| `docker-compose.yml` | n8n and the test inbox for your own computer |
| `demo.sh`, `demo/` | The one-command demo: stand-ins and checks |
| `reports/` | Written by the demo. Running it again replaces them |
| `.github/workflows/test.yml` | Runs everything on GitHub |
| `tests/` | Arithmetic checks |
| `evidence/` | Results from the run with real Google accounts |
| `docs/` | Video and pictures. `docs/recording/` is the script that [made the video](docs/recording/README.md) |

MIT license. Copyright Zynovex LLC.
