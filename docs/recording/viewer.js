// A read-only page for the video: the office sheet and the invoice drafts, each in its own browser tab.
// SOURCE=stand-in reads the pretend Google from the one-command demo.
// SOURCE=google reads a real Google Sheet and real Gmail drafts (see README.md in this folder).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const real = process.env.SOURCE === 'google';
const page = (name) => fs.readFileSync(path.join(__dirname, name));
const known = new Set();   // drafts that were there before the recording started
let started = false;

async function google(url, account) {
  const saved = JSON.parse(fs.readFileSync(process.env.GOOGLE_ACCOUNTS, 'utf8')).find((a) => a.type === account);
  const r = await fetch(url, { headers: { authorization: `Bearer ${saved.data.oauthTokenData.access_token}` } });
  if (!r.ok) throw new Error(`Google answered ${r.status}`);
  return r.json();
}

function partText(part) {
  if (part.body?.data) return Buffer.from(part.body.data, 'base64url').toString();
  return part.parts ? partText(part.parts[0]) : '';
}

const opened = new Map();
async function readGoogle() {
  const place = JSON.parse(fs.readFileSync(process.env.GOOGLE_SHEET, 'utf8'));
  const sheet = await google(`https://sheets.googleapis.com/v4/spreadsheets/${place.sheet_id}/values/${place.sheet_tab}!A1:T30`, 'googleSheetsOAuth2Api');
  const gmail = 'https://gmail.googleapis.com/gmail/v1/users/me/drafts';
  const ids = ((await google(gmail, 'gmailOAuth2')).drafts || []).map((d) => d.id);
  if (!started) ids.forEach((id) => known.add(id));
  for (const id of ids) {
    if (known.has(id) || opened.has(id)) continue;
    const { message } = await google(`${gmail}/${id}?format=full`, 'gmailOAuth2');
    const head = (name) => message.payload.headers.find((h) => h.name.toLowerCase() === name)?.value || '';
    opened.set(id, { id, to: head('to'), subject: head('subject'), body: partText(message.payload), draft: message.labelIds.includes('DRAFT') });
  }
  return { rows: sheet.values, drafts: ids.filter((id) => opened.has(id)).map((id) => opened.get(id)).reverse() };
}

async function readStandIn() {
  const s = await (await fetch('http://google:8080')).json();
  const drafts = s.drafts.map(({ id, raw }) => {
    const [top, ...rest] = raw.split(/\r?\n\r?\n/);
    const head = (name) => new RegExp(`^${name}: (.*)$`, 'im').exec(top)?.[1] || '';
    let body = rest.join('\n\n');
    if (/base64/i.test(head('Content-Transfer-Encoding'))) body = Buffer.from(body, 'base64').toString();
    if (/quoted-printable/i.test(head('Content-Transfer-Encoding'))) {
      body = body.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    }
    return { id, to: head('To'), subject: head('Subject'), body, draft: true };
  });
  return { rows: s.rows, drafts };
}

// One read at a time, shared by all open pages. Google allows a limited number of reads per minute.
const FRESH = real ? 6000 : 1500;
let last = { at: 0 };
let reading = null;
async function state() {
  if (Date.now() - last.at > FRESH) {
    reading ??= (real ? readGoogle() : readStandIn())
      .then((data) => { last = { at: Date.now(), data }; started = true; })
      .finally(() => { reading = null; });
    await reading;
  }
  return { ...last.data, real };
}

http.createServer(async (req, res) => {
  try {
    if (req.url === '/state') {
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify(await state()));
    }
    const name = { '/sheet': 'sheet.html', '/drafts': 'drafts.html' }[req.url];
    res.statusCode = name ? 200 : 404;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(name ? page(name) : 'Not found');
  } catch (error) {
    res.statusCode = 502;
    res.end(error.message);
  }
}).listen(9000);
