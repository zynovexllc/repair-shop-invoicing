// A form with missing details, the reminder, the repair of that job, and the same form sent twice.
module.exports = async ({ film, h, tab, sleep, openTab, newForm, until, row, state, fill, box, JOB1, JOB2, MISSING }) => {
  // Scrolling down to the button is cut; the click is shown.
  const send = async (page, answer, text, pause = 0) => {
    await film.cut(() => h.bringIntoView(page.locator('#submit-btn')));
    film.caption(text, { high: true });
    await sleep(pause);
    await h.goTo(page.locator('#submit-btn'));
    await sleep(0.3);
    await h.click();
    await sleep(0.4);
    await film.cut(() => page.getByText(answer).first().waitFor({ timeout: 240000 }));
  };

  // Most of the typing is cut; the boxes left empty are shown.
  const forgets = 'Next job: the technician forgets the labor hours and one quantity';
  film.caption(forgets);
  await film.cut(async () => {
    await h.xdotool(['key ctrl+2']);
    await newForm();
    await fill(tab.form, JOB2);
    await h.bringIntoView(box(tab.form, 'labor_hours'), { low: 420, high: 260 });
  });
  await h.goTo(box(tab.form, 'labor_hours'), { fx: 0.7 });
  await sleep(0.8);
  await h.goTo(box(tab.form, 'qty_2'), { fx: 0.7 });
  await sleep(0.9);
  await send(tab.form, 'Almost done', forgets);
  film.caption('The form says what is missing');
  await h.move(1120, 420);
  await sleep(1.8);

  film.caption('In the sheet the job is on hold. It gets no invoice draft');
  await openTab('sheet');
  await film.cut(() => tab.sheet.locator('tbody tr', { hasText: 'MISSING INFO' }).waitFor());
  await sleep(0.4);
  await h.goTo(tab.sheet.locator('tbody tr').nth(1).locator('td').nth(2), { fy: 0.85 });
  // Let the 2-minute timer pass over the incomplete job, and check that it really made no draft.
  await sleep(1.2);
  await film.cut(async () => {
    await sleep(125);
    const s = await state();
    if (s.drafts.length !== 1 || row(s, 'RO1043')[1] !== 'MISSING INFO') throw new Error('The incomplete job was not held back');
  });
  await sleep(0.9);

  film.caption('A reminder email has a link to the form, already filled in (local test inbox)');
  await openTab('mail');
  await sleep(0.3);
  await h.goTo(tab.mail.locator('a.message').first(), { fx: 0.45 });
  await h.click();
  await sleep(1.5);
  // The link runs over four lines; 0.37 is the middle of the second one.
  const link = tab.mail.getByRole('link', { name: /form\/job-finished/ }).first();
  const opening = tab.mail.context().waitForEvent('page');
  await h.goTo(link, { fx: 0.3, fy: 0.37 });
  await sleep(0.4);
  await h.click();
  const fix = await opening;
  await film.cut(async () => { await fix.locator('#submit-btn').waitFor(); await sleep(0.5); });

  const again = 'Only the two missing numbers are typed in, and it is sent again';
  film.caption(again);
  await sleep(0.5);
  await fill(fix, MISSING);
  await send(fix, 'All done', again);
  await sleep(1.1);
  await film.cut(async () => { await fix.close(); await sleep(0.6); });

  film.caption('Same row, now complete and ready to invoice');
  await openTab('sheet');
  await film.cut(() => tab.sheet.locator('tbody tr:nth-child(2)', { hasText: 'READY' }).waitFor());
  await sleep(0.4);
  await h.goTo(tab.sheet.locator('tbody tr').nth(1).locator('td').nth(2), { fy: 0.85 });
  await sleep(1.3);

  await film.cut(async () => {
    await until((x) => x.drafts.length === 2, 'the second draft');
    await h.xdotool(['key ctrl+2']);
    await newForm();
    await fill(tab.form, JOB1);
  });
  await send(tab.form, 'Already received', 'What if the first form is filled in and sent a second time?', 1.5);
  film.caption('It is recognised: "Already received. Nothing was added twice"');
  await h.move(1120, 330);
  await sleep(2);

  await film.cut(async () => {
    await sleep(125);   // another pass of the 2-minute timer
    const s = await state();
    if (s.rows.length !== 3 || s.drafts.length !== 2) throw new Error(`Expected 2 rows and 2 drafts, got ${s.rows.length - 1} and ${s.drafts.length}`);
  });
  film.caption('Another 2-minute check later: still 2 rows...');
  await openTab('sheet');
  await sleep(0.3);
  await h.goTo(tab.sheet.locator('tbody tr').nth(1).locator('td').nth(10), { fy: 0.8 });
  await sleep(1.3);
  film.caption('...and 2 drafts. No second invoice');
  await openTab('drafts');
  await h.goTo(tab.drafts.locator('.d').nth(1), { fy: 0.6 });
  await h.click();
  await sleep(2.3);
};
