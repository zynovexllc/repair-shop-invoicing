// What the checks use to act like the technician's phone and to look at the results.
const FORM = 'http://n8n:5678/form/job-finished';
const sleep = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000));

async function until(seconds, look) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const found = await look().catch(() => undefined);
    if (found) return found;
    if (Date.now() > end) return undefined;
    await sleep(1);
  }
}

const FIELDS = ['work_order', 'technician', 'customer', 'customer_email', 'vehicle', 'work_done', 'labor_hours', 'parts_used', null];
for (let i = 1; i <= 6; i++) FIELDS.push(`part_${i}`, `qty_${i}`, `price_${i}`);

// Sends the same request as the form page's own button, then reads the page the technician would see next.
async function sendForm(job) {
  const data = new FormData();
  FIELDS.forEach((name, i) => { if (name) data.append(`field-${i}`, String(job[name] ?? '')); });
  const answer = await fetch(FORM, { method: 'POST', body: data });
  const text = await answer.text();
  let link;
  try { link = JSON.parse(text).formWaitingUrl; } catch { return toText(text); }
  if (!link) return toText(text);
  const status = new URL(link);
  status.pathname += '/n8n-execution-status';
  const state = await until(60, async () => {
    const s = (await (await fetch(status)).text()).trim();
    return ['form-waiting', 'success', 'error', 'crashed', 'canceled'].includes(s) && s;
  });
  if (state !== 'form-waiting') return `(no answer page, status: ${state})`;
  return toText(await (await fetch(link)).text());
}

const toText = (html) => html.replace(/<(style|script|head)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function look() {
  const g = await (await fetch('http://google:8080')).json();
  const [names, ...lines] = g.rows;
  const rows = lines.filter((l) => l.length).map((l) => Object.fromEntries(names.map((n, i) => [n, l[i] ?? ''])));
  return { ...g, rows, drafts: g.drafts.map(readDraft) };
}

function readDraft(d) {
  const [head, ...rest] = d.raw.split(/\r?\n\r?\n/);
  const top = head.replace(/\r?\n[ \t]+/g, ' ');
  const field = (name) => new RegExp(`^${name}: (.*)$`, 'mi').exec(top)?.[1].trim() ?? '';
  let body = rest.join('\n\n');
  if (/quoted-printable/i.test(top)) {
    body = body.replace(/=\r?\n/g, '').replace(/(=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ''), 'hex').toString());
  } else if (/base64/i.test(field('Content-Transfer-Encoding'))) body = Buffer.from(body, 'base64').toString();
  return { id: d.id, at: d.at, to: field('To'), subject: field('Subject'), body };
}

async function emails() {
  const { messages } = await (await fetch('http://mailpit:8025/api/v1/messages')).json();
  return Promise.all(messages.map(async (m) => ({ to: m.To.map((t) => t.Address), subject: m.Subject,
    text: (await (await fetch(`http://mailpit:8025/api/v1/message/${m.ID}`)).json()).Text })));
}

module.exports = { FORM, sleep, until, sendForm, look, emails };
