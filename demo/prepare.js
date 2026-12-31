// Fills in what the README asks a person to fill in: the sheet ID, the form link and the three accounts.
// With BREAK set, it also removes one protection, to prove that the checks notice.
const fs = require('node:fs');
const { protections } = require('./protections.js');

const wf = JSON.parse(fs.readFileSync('/repo/workflow/job-to-invoice.json', 'utf8'));
const settings = wf.nodes.find((n) => n.name === 'Shop settings').parameters;
settings.jsonOutput = JSON.stringify({ ...JSON.parse(settings.jsonOutput),
  sheet_id: 'demo-sheet', form_link: 'http://n8n:5678/form/job-finished' }, null, 2);

const token = { access_token: 'demo', refresh_token: 'demo', token_type: 'Bearer', expires_in: 3600 };
const google = { clientId: 'demo', clientSecret: 'demo', oauthTokenData: token };
const accounts = {
  'n8n-nodes-base.googleSheets': { id: 'demoSheets000001', name: 'Pretend Google Sheets', type: 'googleSheetsOAuth2Api', data: google },
  'n8n-nodes-base.gmail': { id: 'demoGmail0000001', name: 'Pretend Gmail', type: 'gmailOAuth2', data: google },
  'n8n-nodes-base.emailSend': { id: 'demoEmail0000001', name: 'Mailpit test inbox', type: 'smtp',
    data: { user: '', password: '', host: 'mailpit', port: 1025, secure: false, disableStartTls: true } },
};
for (const node of wf.nodes) {
  const a = accounts[node.type];
  if (a) node.credentials = { [a.type]: { id: a.id, name: a.name } };
}

const broken = process.env.BREAK;
if (broken) {
  const before = JSON.stringify(wf);
  protections[broken].remove(wf);
  if (JSON.stringify(wf) === before) throw new Error(`Removing "${broken}" changed nothing`);
  console.log(`BROKEN ON PURPOSE: ${protections[broken].what}`);
}
fs.writeFileSync('/tmp/workflow.json', JSON.stringify(wf));
fs.writeFileSync('/tmp/credentials.json', JSON.stringify(Object.values(accounts)));
