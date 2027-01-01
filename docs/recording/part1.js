// The workflow, one complete job, the sheet row and the invoice draft.
module.exports = async ({ film, h, tab, sleep, openTab, beside, wholeCanvas, formRun, until, row, fill, submit, JOB1 }, real) => {
  film.note('source', real ? 'google' : 'stand-in');
  film.caption('The whole workflow in n8n: the form at the top, invoice drafts below');
  await sleep(0.6);
  await beside('Check the form and add up the bill', { seconds: 1 });
  await sleep(0.4);
  await beside('Find jobs ready to invoice', { seconds: 0.8 });
  await sleep(0.6);

  film.caption('When a form arrives, the bill is added up and saved as one row');
  await beside('New, repeat or changed?');
  await h.wheel(-5, { ctrl: true, pause: 0.13 });
  await sleep(0.7);
  await beside('Check the form and add up the bill');
  await sleep(0.7);
  await beside('Save the job row');
  await sleep(0.8);
  film.caption('Missing details? The technician gets a reminder, and nothing is invoiced');
  await h.wheel(4, { sideways: true, pause: 0.09 });
  await h.wheel(-2, { pause: 0.09 });
  await sleep(0.3);
  await beside('Anything missing?');
  await sleep(0.7);
  await beside('Remind the technician');
  await sleep(1.1);

  film.caption('Every 2 minutes, complete jobs get one draft in Gmail. A person sends it');
  await wholeCanvas();
  await sleep(0.5);
  await beside('Mark the row before making the draft');
  await h.wheel(-5, { ctrl: true, pause: 0.13 });
  await sleep(0.5);
  await beside('Write the invoice draft');
  await sleep(1.5);

  film.caption('The repair is done. The technician fills in one form, on any phone or computer');
  await openTab('form');
  await sleep(0.3);
  await fill(tab.form, JOB1, { each: async (name) => {
    if (name === 'vehicle') film.note('speed', 1.4);
    if (name === 'labor_hours') film.caption('Labor hours, then each part with its quantity and price');
    if (name === 'part_2') film.note('speed', 2.4);
  } });
  film.caption('One tap sends it to the office', { high: true });
  await h.bringIntoView(tab.form.locator('#submit-btn'));
  film.note('speed', 1);
  await h.goTo(tab.form.locator('#submit-btn'));
  await sleep(0.3);
  await h.click();
  await sleep(0.4);
  await film.cut(() => tab.form.getByText('All done').waitFor({ timeout: 240000 }));
  await sleep(1.7);

  film.caption('Back in n8n: this is the run that the form just started');
  await openTab('n8n');
  await h.goTo(tab.n8n.locator('[data-test-id="radio-button-executions"]'));
  await h.click();
  let run;
  await film.cut(async () => { run = await formRun(); await tab.n8n.locator(`[data-test-id="execution-details-${run}"]`).waitFor(); await sleep(1.5); });
  await h.goTo(tab.n8n.locator(`[data-test-id="execution-details-${run}"]`));
  await h.click();
  await film.cut(() => sleep(2));
  await sleep(0.6);
  film.caption('Green means done: checked, added up, saved, and the technician told');
  await beside('New, repeat or changed?');
  await h.wheel(-4, { ctrl: true, pause: 0.13 });
  await sleep(0.8);
  await beside('Save the job row');
  await sleep(1.5);

  film.caption(real ? 'The row is in Google Sheets (real test account, shown in a simple viewer)' : 'The row is in the office sheet (local stand-in for Google Sheets)');
  await openTab('sheet');
  await film.cut(() => tab.sheet.locator('tbody tr', { hasText: 'RO1042' }).waitFor());
  await sleep(0.7);
  await h.goTo(tab.sheet.locator('tbody tr').nth(0).locator('td').nth(6), { fy: 1.15 });
  await sleep(1.5);
  film.caption('2.5 h x $95 = $237.50, plus parts $191.99, makes $429.49');
  await h.goTo(tab.sheet.locator('tbody tr').nth(0).locator('td').nth(9), { fy: 0.75 });
  await sleep(2.3);

  film.caption('Within 2 minutes the invoice email is written (waiting time cut)');
  await openTab('drafts');
  await film.cut(async () => { await until((x) => /ready/i.test(row(x, 'RO1042')[15] || '') && x.drafts.length === 1, 'the first draft'); await tab.drafts.locator('.d').waitFor(); });
  await sleep(0.8);
  await h.goTo(tab.drafts.locator('.d').first());
  await h.click();
  await sleep(1.2);
  film.caption('It waits as a draft. A person reads it and presses Send');
  await h.goTo(tab.drafts.locator('#mail'), { fx: 0.45, fy: 0.72 });
  await sleep(2.2);
};
