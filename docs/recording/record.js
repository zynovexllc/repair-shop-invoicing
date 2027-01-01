// Plays the whole video once in front of the screen recorder. Needs desktop.sh running and DISPLAY set to its screen.
// Result: out/raw.mkv and out/notes.json, which edit.py turns into the finished video.
const h = require('./hands.js');
const { openTabs, ADDRESS } = require('./tabs.js');
const { Film } = require('./film.js');
const { JOB1, JOB2, MISSING, fill, submit, box } = require('./jobs.js');

const film = new Film(process.env.OUT || `${__dirname}/out`);
const { sleep } = h;
const state = async () => {
  for (let i = 0; ; i++) {
    const r = await fetch('http://localhost:9000/state');
    if (r.ok) return r.json();
    if (i === 5) throw new Error(await r.text());
    await sleep(4);
  }
};
const row = (s, order) => s.rows.find((r) => r[0] === order) || [];
const until = async (ok, what) => {
  for (let i = 0; i < 80; i++) { const s = await state().catch(() => null); if (s && ok(s)) return s; await sleep(3); }
  throw new Error(`Waited 4 minutes: ${what}`);
};

(async () => {
  const { context, tab } = await openTabs();
  const order = ['n8n', 'form', 'sheet', 'drafts', 'mail'];
  const openTab = async (name) => {
    await h.move(175 + order.indexOf(name) * 323, 27);
    await h.click();
    for (const other of ['sheet', 'drafts']) await tab[other].evaluate((yes) => window.look(yes), other === name);
    await sleep(0.25);
    await h.move(1180 + Math.random() * 80, 420 + Math.random() * 60);
  };
  const node = (name) => tab.n8n.locator(`[data-test-id="canvas-node"][data-node-name="${name}"]`);
  const beside = (name, options = {}) => h.goTo(node(name), { fy: 0.5, ...options });
  const wholeCanvas = async () => { await h.goTo(tab.n8n.locator('[data-test-id="zoom-to-fit"]')); await h.click(); };
  const newForm = () => tab.form.goto(ADDRESS.form);
  // The newest run that a form started (the timer runs are in the same list).
  const formRun = async () => {
    for (let i = 0; i < 20; i++) {
      const { data } = await (await context.request.get('http://localhost:5678/rest/executions?limit=10')).json();
      const run = data.results.find((r) => r.mode === 'webhook');
      if (run?.status === 'success') return run.id;
      await sleep(0.5);
    }
    throw new Error('The form run is not in the list');
  };
  const s = { film, h, tab, sleep, openTab, node, beside, wholeCanvas, newForm, formRun, until, row, state, fill, submit, box, JOB1, JOB2, MISSING };

  const real = (await state()).real;
  for (const page of ['sheet', 'drafts']) await tab[page].evaluate(() => window.look(false));
  await wholeCanvas();
  await h.move(1560, 850);
  await sleep(1.5);
  await film.begin();
  await require('./part1.js')(s, real);
  await require('./part2.js')(s, real);
  await film.end();
  process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
