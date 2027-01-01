// Plays a technician sending jobs, waits for the real timer, then checks the results.
// Exit code: 0 all passed, 1 a check failed, 2 the demo could not run.
const { FORM, sleep, until, sendForm, look, emails } = require('./client.js');
const { protections } = require('./protections.js');
const report = require('./report.js');

const BRAKES = { work_order: 'RO-1042', technician: 'Sam Rivera', customer: 'Dana Brooks', customer_email: 'dana.brooks@example.com',
  vehicle: '2016 Honda Civic', work_done: 'Replaced front brake pads and rotors.', labor_hours: 2.5, parts_used: 'Yes, listed below',
  part_1: 'Front brake pad set', qty_1: 1, price_1: 48.5, part_2: 'Brake rotor', qty_2: 2, price_2: 62.75,
  part_3: 'Brake fluid (liter)', qty_3: 1.5, price_3: 11.99 };
const OIL = { work_order: 'RO-1043', technician: 'Alex Chen', customer: 'Priya Nair', customer_email: 'priya.nair@example.com',
  vehicle: '2019 Ford F-150', work_done: 'Oil change and new cabin filter.', parts_used: 'Yes, listed below',
  part_1: 'Engine oil 5W-30 (quart)', qty_1: 7, price_1: 8.49, part_2: 'Cabin air filter', price_2: 19.95 }; // no hours, no quantity 2
const ALIGNMENT = { work_order: 'RO-1044', technician: 'Sam Rivera', customer: 'Omar Haddad', customer_email: 'omar.haddad@example.com',
  vehicle: '2021 Toyota RAV4', work_done: 'Four-wheel alignment.', labor_hours: 1.25, parts_used: 'No parts on this job' };
// Worked out by hand: hours x $95, each part line rounded to the cent.
const BILLS = {
  RO1042: { labor: 237.5, parts: 191.99, total: 429.49 },
  RO1043: { labor: 95, parts: 79.38, total: 174.38 },
  RO1044: { labor: 118.75, parts: 0, total: 118.75 },
};

const started = Date.now();
const say = (text) => console.log(`[${String(Math.round((Date.now() - started) / 1000)).padStart(3)}s] ${text}`);
const rowsOf = (s, wo) => s.rows.filter((r) => r['Work order'] === wo);
const draftsOf = (s, wo) => s.drafts.filter((d) => d.subject.includes(`INV-${wo} `));
const perJob = (s, of) => Object.keys(BILLS).map((wo) => `${wo}: ${of(s, wo).length}`).join(', ');
const send = async (what, job) => { const screen = await sendForm(job); say(`${what}\n       phone says: ${screen}`); return screen; };
const draftFor = (wo, seconds = 180) => until(seconds, async () => draftsOf(await look(), wo)[0]);

async function main() {
  const broken = process.env.BREAK ? { name: process.env.BREAK, ...protections[process.env.BREAK] } : null;
  const checks = [];
  const facts = {};
  const check = (id, title, ok, found) => checks.push({ id, title, ok: Boolean(ok), found });

  say('Waiting for n8n to start');
  if (!await until(240, async () => (await (await fetch(FORM)).text()).includes('Work order number'))) throw new Error('The form did not open within 4 minutes');
  await sleep(5); // n8n shows the form a moment before it accepts answers

  const oilScreen = await send('RO-1043 sent without labor hours and without one quantity', OIL);
  const brakesSent = Date.now();
  await send('RO-1042 sent, complete', BRAKES);
  const rowSeconds = Math.round((Date.now() - brakesSent) / 1000);
  let s = await look();
  const first = rowsOf(s, 'RO1042')[0] ?? {};
  const hold = rowsOf(s, 'RO1043')[0] ?? {};
  await send('RO-1042 sent again, exactly the same', BRAKES);
  const reminder = (await emails()).find((m) => m.subject.includes('RO1043'));

  say('Waiting for the 2-minute timer');
  const brakesDraft = await draftFor('RO1042');
  const draftSeconds = brakesDraft ? Math.round((new Date(brakesDraft.at) - brakesSent) / 1000) : null;
  await sleep(10);
  s = await look();
  const early = draftsOf(s, 'RO1043').length;
  say(`Drafts now: ${perJob(s, draftsOf)}`);

  const link = /http:\S+/.exec(reminder?.text ?? '')?.[0];
  const typed = link ? Object.fromEntries(new URL(link).searchParams) : OIL;
  await send('RO-1043 completed from the link in the reminder', { ...typed, labor_hours: 1, qty_2: 1 });
  await send('RO-1044 sent, complete, no parts', ALIGNMENT);
  say('Waiting for the 2-minute timer');
  await draftFor('RO1043');
  await draftFor('RO1044', 30);

  await send('RO-1042 sent a third time, after its draft was made', { ...BRAKES, work_order: 'ro 1042' });
  await send('RO-1044 sent again with 2 hours instead of 1.25', { ...ALIGNMENT, labor_hours: 2 });
  const callsBefore = (await look()).calls.length;
  say('Waiting for one more timer round, to see whether anything is made twice');
  await sleep(135);
  s = await look();
  const mails = await emails();
  const timerRan = s.calls.length > callsBefore;

  check('row-complete', 'The office sheet has a complete row right after sending',
    first.Status === 'READY TO INVOICE' && first.Customer === BRAKES.customer && first['Customer email'] === BRAKES.customer_email
      && first.Vehicle === BRAKES.vehicle && first['Work done'] === BRAKES.work_done && Number(first['Labor hours']) === 2.5
      && ['1 x Front brake pad set', '2 x Brake rotor', '1.5 x Brake fluid (liter)'].every((p) => String(first['Parts used']).includes(p)),
    `RO1042: ${first.Status ?? 'no row'}, saved within ${rowSeconds} s`);
  const wrong = Object.entries(BILLS).filter(([wo, b]) => {
    const r = rowsOf(s, wo)[0];
    const d = draftsOf(s, wo)[0];
    return !r || !d || Number(r['Labor amount']) !== b.labor || Number(r['Parts amount']) !== b.parts || Number(r['Total before tax']) !== b.total
      || !d.body.includes(`Total before tax: $${b.total.toFixed(2)}`);
  }).map(([wo]) => wo);
  check('amounts-right', 'Labor, parts and total are right in the sheet and in the draft', !wrong.length,
    wrong.length ? `Wrong: ${wrong.join(', ')}` : Object.entries(BILLS).map(([wo, b]) => `${wo} $${b.total.toFixed(2)}`).join(', '));
  check('incomplete-told', 'The technician is told what is missing, on the phone and by email',
    /Labor hours/.test(oilScreen) && /Part 2 \(Cabin air filter\): quantity/.test(oilScreen)
      && reminder?.to[0] === 'alex@example.com' && /Labor hours/.test(reminder.text) && /Part 2 \(Cabin air filter\): quantity/.test(reminder.text),
    reminder ? `Email to ${reminder.to[0]}` : 'No reminder email');
  // Email programs may end a link at a bracket or quote, so the link must not contain any. OIL has a part name with brackets.
  const wanted = Object.entries(OIL).filter(([name, v]) => typed[name] !== String(v)).map(([name]) => name);
  const risky = [...new Set(link?.match(/[^\w\-.~:/?&=%]/g) ?? [])].join(' ');
  check('link-whole', 'The link in the reminder works as a whole, also when a part name has brackets', link && !wanted.length && !risky,
    !link ? 'No link' : risky ? `Could be cut off at: ${risky}` : wanted.length ? `Not filled in: ${wanted.join(', ')}` : 'All details that were sent are in the link');
  check('incomplete-on-hold', 'An incomplete job is not in the ready list', hold.Status === 'MISSING INFO' && hold['Total before tax'] === '',
    `RO1043: ${hold.Status ?? 'no row'}`);
  check('incomplete-no-draft', 'An incomplete job gets no invoice draft', brakesDraft && early === 0,
    `${early} drafts for RO1043 when RO1042 got its draft`);
  check('completed-later', 'Once completed from the link, the job becomes ready and gets its draft',
    link && rowsOf(s, 'RO1043')[0]?.Status === 'READY TO INVOICE' && draftsOf(s, 'RO1043').length === 1, `RO1043: ${rowsOf(s, 'RO1043')[0]?.Status ?? 'no row'}`);
  check('draft-ready', 'The invoice draft is addressed to the customer and ready within 3 minutes',
    brakesDraft && draftSeconds <= 180 && brakesDraft.to.includes(BRAKES.customer_email), draftSeconds === null ? 'No draft' : `RO1042 after ${draftSeconds} s`);
  const labor = ['RO1042', 'RO1043'].map((wo) => /^.* hours? x .*$/m.exec(draftsOf(s, wo)[0]?.body ?? '')?.[0].trim() ?? 'none');
  check('hour-wording', 'The draft says "1 hour" and "2.5 hours"', labor[0].startsWith('2.5 hours x ') && labor[1].startsWith('1 hour x '), labor.join('; '));
  check('one-row-per-job', 'Sending a form again does not add a row', Object.keys(BILLS).every((wo) => rowsOf(s, wo).length === 1), perJob(s, rowsOf));
  check('one-draft-per-job', 'Sending a form again, or waiting longer, does not make a second draft',
    timerRan && Object.keys(BILLS).every((wo) => draftsOf(s, wo).length === 1), perJob(s, draftsOf) + (timerRan ? '' : ' (the timer did not run)'));
  check('change-flagged', 'A changed repeat is left for the office to decide', rowsOf(s, 'RO1044')[0]?.Status === 'CHECK CHANGE',
    `RO1044: ${rowsOf(s, 'RO1044')[0]?.Status ?? 'no row'}`);
  const toCustomer = mails.filter((m) => m.to.some((t) => !['sam@example.com', 'alex@example.com', 'office@example.com'].includes(t)));
  check('nothing-sent', 'No invoice is sent. A person does that', !s.sent.length && !toCustomer.length, `${s.sent.length + toCustomer.length} sent`);
  const refused = s.calls.filter((c) => c.status !== 200).length;
  const alarms = mails.filter((m) => m.to.includes('office@example.com')).length;
  check('no-errors', 'Nothing failed along the way', !refused && !alarms, `${refused} refused calls, ${alarms} problem emails`);

  Object.assign(facts, { 'Forms sent': 7, 'Rows in the sheet': s.rows.length, 'Invoice drafts': s.drafts.length,
    'Invoices sent': s.sent.length + toCustomer.length, 'Seconds from sending RO-1042 to its row': rowSeconds,
    'Seconds from sending RO-1042 to its draft': draftSeconds ?? 'no draft', 'Calls to the pretend Google': s.calls.length });
  report.write({ broken, checks, final: s, mails, facts, started });

  console.log('');
  for (const c of checks) console.log(`${c.ok ? 'pass' : 'FAIL'}  ${c.title}  [${c.found}]`);
  const failed = checks.filter((c) => !c.ok).length;
  console.log(failed ? `\nFAILED: ${failed} of ${checks.length} checks` : `\nPASSED: all ${checks.length} checks`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => { console.error(`\nCOULD NOT RUN: ${error.stack}`); process.exitCode = 2; });
