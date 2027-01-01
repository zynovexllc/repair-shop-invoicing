// Runs the real "add up the bill" step taken from the workflow file.
// Usage: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const wf = require('../workflow/job-to-invoice.json');

const step = (name) => wf.nodes.find((n) => n.name === name).parameters;
const shop = JSON.parse(step('Shop settings').jsonOutput);
const code = new Function('$input', '$', step('Check the form and add up the bill').jsCode);
const bill = (form) => code({ first: () => ({ json: form }) }, () => ({ first: () => ({ json: shop }) }))[0].json;

const job = {
  work_order: 'RO-1042', technician: 'Sam Rivera', customer: 'Dana Brooks', customer_email: 'dana.brooks@example.com',
  vehicle: '2016 Honda Civic', work_done: 'Front brakes', labor_hours: 2.5, parts_used: 'Yes, listed below',
  part_1: 'Front brake pad set', qty_1: 1, price_1: 48.5,
  part_2: 'Brake rotor', qty_2: 2, price_2: 62.75,
  part_3: 'Brake fluid (liter)', qty_3: 1.5, price_3: 11.99,
};

test('labor, parts and total add up', () => {
  const b = bill(job);
  assert.equal(b.labor_amount, 237.5);  // 2.5 x 95.00
  assert.equal(b.parts_amount, 191.99); // 48.50 + 125.50 + 17.99 (17.985 rounded)
  assert.equal(b.total, 429.49);
  assert.equal(b.status, 'READY TO INVOICE');
});

test('cents do not drift', () => {
  const b = bill({ ...job, part_1: 'Clip', qty_1: 3, price_1: 0.1, part_2: 'Washer', qty_2: 1, price_2: 1.005, part_3: '', qty_3: 0, price_3: 0 });
  assert.equal(b.parts_amount, 1.31); // 0.30 + 1.01
});

test('a job without parts can be billed', () => {
  const b = bill({ ...job, parts_used: 'No parts on this job', part_1: '', qty_1: 0, price_1: 0, part_2: '', qty_2: 0, price_2: 0, part_3: '', qty_3: 0, price_3: 0 });
  assert.equal(b.total, 237.5);
  assert.equal(b.status, 'READY TO INVOICE');
});

test('every missing detail is named and no total is shown', () => {
  const b = bill({ ...job, labor_hours: 0, qty_2: 0, customer_email: '' });
  assert.equal(b.status, 'MISSING INFO');
  assert.equal(b.missing, 'Customer email; Labor hours; Part 2 (Brake rotor): quantity');
  assert.equal(b.total, '');
});

test('the same job number is recognised however it is typed', () => {
  for (const w of ['RO-1042', 'ro 1042', 'RO1042']) assert.equal(bill({ ...job, work_order: w }).work_order, 'RO1042');
});

test('a part name with brackets does not cut the reminder link short', () => {
  const sent = { ...job, labor_hours: 0, part_1: "Engine oil (quart) *5W-30* 'A' !", work_done: 'Oil change (synthetic)' };
  const link = bill(sent).fix_link;
  assert.doesNotMatch(link, /[!'()*\s]/);
  const opened = Object.fromEntries(new URL(link).searchParams);
  for (const name of ['part_1', 'work_done', 'part_3', 'price_3']) assert.equal(opened[name], String(sent[name]));
});
