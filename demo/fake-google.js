// A pretend Google Sheets and Gmail for the demo. It answers at Google's own addresses, but only
// inside the demo's private Docker network. It keeps one sheet and a list of drafts in memory.
const https = require('node:https');
const http = require('node:http');
const fs = require('node:fs');

const header = fs.readFileSync('/repo/workflow/sheet-template.csv', 'utf8').trim().split(',');
const sheet = { id: 'demo-sheet', tab: 'Jobs', rows: [header], rowCount: 1000 };
const drafts = [];
const sent = [];
const calls = [];

const columnNumber = (letters) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const isBlank = (v) => v === undefined || v === null || v === '';

function parseRange(range) {
  const [tab, cells = ''] = range.includes('!') ? range.split('!') : [range];
  if (tab.replace(/^'|'$/g, '') !== sheet.tab) throw new Error(`Unable to parse range: ${range}`);
  const [from, to = from] = cells.split(':');
  const part = (ref) => /^([A-Z]*)(\d*)$/.exec(ref || '');
  const [a, b] = [part(from), part(to)];
  if (!a || !b) throw new Error(`Unable to parse range: ${range}`);
  return {
    top: a[2] ? a[2] - 1 : 0, left: a[1] ? columnNumber(a[1]) : 0,
    bottom: b[2] ? b[2] - 1 : Infinity, right: b[1] ? columnNumber(b[1]) : Infinity,
  };
}

function readRange(range) {
  const r = parseRange(range);
  const values = sheet.rows.slice(r.top, r.bottom + 1).map((row) => {
    const cells = Array.from(row, (v) => v ?? '').slice(r.left, r.right + 1);
    while (cells.length && isBlank(cells.at(-1))) cells.pop();
    return cells;
  });
  while (values.length && !values.at(-1).length) values.pop();
  return { range, majorDimension: 'ROWS', ...(values.length ? { values } : {}) };
}

// Like Google: an empty text clears a cell, a missing value leaves it alone.
function writeRange(range, values) {
  const r = parseRange(range);
  values.forEach((line, i) => {
    const row = (sheet.rows[r.top + i] ??= []);
    line.forEach((v, j) => { if (v !== null && v !== undefined) row[r.left + j] = v; });
  });
  for (let i = 0; i < sheet.rows.length; i++) sheet.rows[i] ??= [];
  return { spreadsheetId: sheet.id, updatedRange: range, updatedRows: values.length };
}

function sheets(method, path, body) {
  const base = `/v4/spreadsheets/${sheet.id}`;
  if (!path.startsWith(base)) return null;
  const rest = path.slice(base.length);
  if (method === 'GET' && rest === '') {
    return { sheets: [{ properties: { sheetId: 0, title: sheet.tab, index: 0, sheetType: 'GRID',
      gridProperties: { rowCount: sheet.rowCount, columnCount: header.length } } }] };
  }
  if (method === 'POST' && rest === ':batchUpdate') {
    for (const request of body.requests) {
      if (!request.appendDimension) return null;
      sheet.rowCount += request.appendDimension.length;
    }
    return { spreadsheetId: sheet.id, replies: body.requests.map(() => ({})) };
  }
  if (method === 'POST' && rest === '/values:batchUpdate') {
    return { spreadsheetId: sheet.id, responses: body.data.map((d) => writeRange(d.range, d.values)) };
  }
  const values = /^\/values\/([^:]+(?::[A-Z0-9]+)?)(:append)?$/.exec(rest);
  if (!values) return null;
  if (method === 'GET') return readRange(values[1]);
  if (method === 'PUT') return writeRange(values[1], body.values);
  if (method === 'POST' && values[2]) {
    const next = sheet.rows.length + 1;
    return { spreadsheetId: sheet.id, updates: writeRange(`${sheet.tab}!A${next}`, body.values) };
  }
  return null;
}

function gmail(method, path, body) {
  if (method !== 'POST') return null;
  if (path === '/gmail/v1/users/me/drafts') {
    const id = `demo-draft-${drafts.length + 1}`;
    drafts.push({ id, at: new Date().toISOString(), raw: Buffer.from(body.message.raw, 'base64url').toString() });
    return { id, message: { id: `${id}-message`, threadId: `${id}-thread`, labelIds: ['DRAFT'] } };
  }
  if (/\/(messages|drafts)\/send$/.test(path)) {
    sent.push({ path, at: new Date().toISOString() });
    return { id: `demo-sent-${sent.length}` };
  }
  return null;
}

const send = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
};

const options = { key: fs.readFileSync('/certs/google.key'), cert: fs.readFileSync('/certs/google.crt') };
https.createServer(options, async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const path = decodeURIComponent(new URL(req.url, 'https://google').pathname);
  const call = { at: new Date().toISOString(), host: req.headers.host, method: req.method, path };
  calls.push(call);
  try {
    const text = Buffer.concat(chunks).toString();
    const body = text ? JSON.parse(text) : {};
    const answer = path.startsWith('/v4/') ? sheets(req.method, path, body) : gmail(req.method, path, body);
    call.status = answer ? 200 : 501;
    send(res, call.status, answer || { error: { code: 501, message: `The demo does not imitate ${req.method} ${path}` } });
  } catch (error) {
    call.status = 400;
    send(res, 400, { error: { code: 400, message: error.message } });
  }
}).listen(443);

// The checks read the results here. The workflow never uses this address.
http.createServer((req, res) => send(res, 200, { rows: sheet.rows, drafts, sent, calls })).listen(8080);
