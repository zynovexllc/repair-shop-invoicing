# Evidence from the real run

Run on 31 December 2026 with n8n 3.7.9, a real Google Sheet and a real Gmail account, both test accounts. Every name, price and address is invented. The sheet and Gmail results were read back from Google afterwards, not taken from the workflow's own messages.

## What the customer would check

| Check | Result | Runs |
|---|---|---|
| A complete row with work order, hours, parts and total | Passed. The row was there when the phone showed "All done" | 2, 14, 18, 26 |
| Quantities, prices and totals are right | Passed. RO-1042: $237.50 + $191.99 = $429.49. RO-1043: $95.00 + $79.38 = $174.38. The same figures are in the draft emails read back from Gmail | 2, 3, 14, 26 |
| An incomplete job triggers a reminder and stays out of invoicing | Passed. No draft after the next timer check. One draft once it was completed | 14, 26 |
| The invoice draft is ready and nothing is sent | Passed. 20 drafts across all parts, 0 sent | all |
| The same form sent again does not create a second invoice | Passed. One row, one draft | 4, 14, 26 |

## When things go wrong

| Situation | Result | Runs |
|---|---|---|
| Same work order, different hours | Row marked `CHECK CHANGE`, new figures in the note, no second draft | 5, 15 |
| Two phones send the same new job at once | One row | 6, 16 |
| Google Sheets refuses the save | Tried again, one row, one draft | 8, 18 |
| Google Sheets saves, but its answer is lost | Tried again, still one row, one draft | 9, 23 |
| Gmail refuses the draft | Row says "Not confirmed" and the office is emailed. One draft after the office cleared the cell | 16, 17 |
| Gmail makes the draft, but its answer is lost | Row says "Not confirmed". No second draft. The office is emailed | 10, 24 |
| The form cannot be processed | Phone shows an error and the office is emailed | 11, 21 |

## Good to know when reading the logs

- **Three parts.** Part 1 is runs 3 to 11. Part 2 is runs 14 to 21, after deleting everything and importing the workflow file again from the packaged repository. The sheet was emptied in between. Part 3 is runs 22 to 26, on another computer and another test sheet, again from the packaged workflow file. Apart from the chosen test sheet and accounts, the workflow is the same in all parts.
- **Run 1** was an early version whose Gmail drafts were refused. It was fixed before run 2. Run 2 is covered by the sheet, the draft list and the call list, not by a log.
- **Run 6** also hit a real refusal: the test account only accepts example.com addresses. In run 7 the address was corrected in the sheet and the draft was made.
- **Runs 12 and 13** were abandoned video recordings. Run 12 made two drafts, so RO-1042 and RO-1043 appear several times in the draft list: once for each time the sheet was emptied and the test started over.
- **Runs 19 and 20 did not test what they were meant to.** The test account's call allowance ran out, so every call to Google was refused. The phone showed an error, the office was emailed, and nothing wrong was written. The same two tests passed in runs 9 and 10, and again in runs 23 and 24.
- **In part 3**, the drafts marked run 1 and run 3 come from checks made while setting up the new computer. Run 22 was a video recording that was not used. Run 25 was a recording that was stopped halfway; it made no draft. Run 26 is the video.

## Files

| | |
|---|---|
| `run-log-part-1.txt`, `-2`, `-3` | What was sent, what the phone said, and the sheet and drafts afterwards |
| `sheet-part-1.csv`, `-2`, `-3` | The office sheet at the end of each part (part 3: after runs 24 and 26), without its last, technical column |
| `gmail-drafts.csv` | Every draft made, and whether it was sent |
| `service-calls.csv`, `service-calls-part-3.csv` | Every call to Google, including the failures caused on purpose |
| `reminder-email.txt` | The reminder the technician received |
| `invoice-email.txt` | The two draft emails from run 26, read back from Gmail |
