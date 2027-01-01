// Opens the five tabs of the video in the Chrome window from desktop.sh, signed in to the local n8n.
const { randomBytes } = require('node:crypto');
const { chromium } = require('playwright');

const ADDRESS = {
  n8n: 'http://localhost:5678/workflow/shopJobToInvoice',
  form: 'http://localhost:5678/form/job-finished',
  sheet: 'http://localhost:9000/sheet',
  drafts: 'http://localhost:9000/drafts',
  mail: 'http://localhost:8025/',
};

// A new n8n asks for an owner. This one only exists for the recording, so the password is random and not kept.
// To record again on the same n8n, the session is read from the browser.
async function signIn(context) {
  const password = `Aa1${randomBytes(12).toString('hex')}`;
  const r = await context.request.post('http://localhost:5678/rest/owner/setup',
    { data: { email: 'office@example.com', firstName: 'Shop', lastName: 'Office', password } });
  if (!r.ok()) {
    const me = await context.request.get('http://localhost:5678/rest/login');
    if (!me.ok()) throw new Error('This n8n already has an owner and the browser is not signed in. Start with an empty n8n.');
  }
}

// n8n answers "starting up" for a while before the form is there.
async function waitForForm() {
  for (let i = 0; i < 180; i++) {
    const text = await fetch(ADDRESS.form).then((r) => r.text()).catch(() => '');
    if (text.includes('Work order')) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('The form did not open within 3 minutes');
}

async function openTabs() {
  await waitForForm();
  const browser = await chromium.connectOverCDP('http://localhost:9333');
  const context = browser.contexts()[0];
  await signIn(context);
  const old = context.pages();
  const tab = {};
  for (const [name, url] of Object.entries(ADDRESS)) {
    tab[name] = await context.newPage();
    await tab[name].goto(url);
  }
  for (const p of old) await p.close();
  await tab.n8n.bringToFront();
  // n8n shows a to-do list over the canvas the first time.
  await tab.n8n.getByText('Ignore for all workflows').click({ timeout: 15000 }).catch(() => {});
  await tab.n8n.getByRole('button', { name: /^(Ignore|Confirm|Yes)/ }).click({ timeout: 2000 }).catch(() => {});
  return { browser, context, tab };
}

module.exports = { openTabs, ADDRESS };
if (require.main === module) openTabs().then(() => process.exit());
