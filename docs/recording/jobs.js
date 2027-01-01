// The made-up jobs typed in the video, and how a person fills in the form.
const h = require('./hands.js');

const JOB1 = { work_order: 'RO-1042', technician: 'Sam Rivera', customer: 'Dana Brooks', customer_email: 'dana.brooks@example.com',
  vehicle: '2016 Honda Civic', work_done: 'Replaced front brake pads and rotors', labor_hours: '2.5', parts_used: 'Yes',
  part_1: 'Front brake pad set', qty_1: '1', price_1: '48.50', part_2: 'Brake rotor', qty_2: '2', price_2: '62.75',
  part_3: 'Brake fluid (liter)', qty_3: '1.5', price_3: '11.99' };
// Labor hours and one quantity are left out on purpose.
const JOB2 = { work_order: 'RO-1043', technician: 'Alex Chen', customer: 'Priya Nair', customer_email: 'priya.nair@example.com',
  vehicle: '2019 Ford F-150', work_done: 'Oil change and new cabin filter', parts_used: 'Yes',
  part_1: 'Engine oil 5W-30', qty_1: '7', price_1: '8.49', part_2: 'Cabin air filter', price_2: '19.95' };
const MISSING = { labor_hours: '1', qty_2: '1' };

const names = ['work_order', 'technician', 'customer', 'customer_email', 'vehicle', 'work_done', 'labor_hours', 'parts_used', null];
for (let i = 1; i <= 6; i++) names.push(`part_${i}`, `qty_${i}`, `price_${i}`);
const box = (page, name) => page.locator(`[name='field-${names.indexOf(name)}']`);

// Clicks each box and types. From a part name to its quantity and price, the Tab key is used, as most people do.
async function fill(page, job, { each } = {}) {
  let previous = '';
  for (const [name, text] of Object.entries(job)) {
    await each?.(name);
    const tab = (/^qty/.test(name) && previous === name.replace('qty', 'part')) || (/^price/.test(name) && previous === name.replace('price', 'qty'));
    if (tab) await h.press('Tab');
    else await h.clickOn(box(page, name), { fx: 0.3 });
    await h.sleep(0.12);
    if (name === 'technician' || name === 'parts_used') { await h.sleep(0.3); await h.type(text.split(' ')[0]); await h.press('Return'); }
    else await h.type(text);
    previous = name;
    await h.sleep(0.15);
  }
  for (const [name, text] of Object.entries(job)) {
    const got = await box(page, name).inputValue();
    if (!got.startsWith(text)) throw new Error(`${name} shows "${got}" instead of "${text}"`);
  }
}

// Presses the real Submit button and waits for the answer page.
async function submit(page, answer) {
  await h.clickOn(page.locator('#submit-btn'));
  await page.waitForFunction((a) => document.body.innerText.includes(a), answer, { timeout: 240000 });
}

module.exports = { JOB1, JOB2, MISSING, fill, submit, box };
