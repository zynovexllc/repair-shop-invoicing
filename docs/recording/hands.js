// Moves the real mouse pointer and presses real keys on the recorded screen, at a person's pace (xdotool).
// The browser is only asked where things are on the page.
const { spawn } = require('node:child_process');
const sleep = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000));
const between = (a, b) => a + Math.random() * (b - a);
const at = { x: 1150, y: 640 };
let scale = 1.35;

function xdotool(lines) {
  return new Promise((ok, fail) => {
    const p = spawn('xdotool', ['-'], { stdio: ['pipe', 'ignore', 'inherit'] });
    p.on('exit', (code) => (code ? fail(new Error(`xdotool stopped with ${code}`)) : ok()));
    p.stdin.end(lines.join('\n') + '\n');
  });
}

// A slightly curved path that starts slowly, speeds up and slows down again.
async function move(x, y, seconds) {
  const far = Math.hypot(x - at.x, y - at.y);
  if (far < 2) return;
  const time = seconds ?? Math.min(0.95, 0.28 + far / 2100);
  const steps = Math.max(8, Math.round(time * 60));
  const bend = between(-0.09, 0.09) * far;
  const mid = { x: (at.x + x) / 2 - ((y - at.y) / far) * bend, y: (at.y + y) / 2 + ((x - at.x) / far) * bend };
  const lines = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t * t * t * (t * (t * 6 - 15) + 10), u = 1 - e;
    const px = u * u * at.x + 2 * u * e * mid.x + e * e * x, py = u * u * at.y + 2 * u * e * mid.y + e * e * y;
    lines.push(`mousemove ${Math.round(px)} ${Math.round(py)}`, `sleep ${(time / steps).toFixed(4)}`);
  }
  await xdotool(lines);
  Object.assign(at, { x, y });
}

const click = async () => { await sleep(between(0.08, 0.16)); await xdotool(['mousedown 1', 'sleep 0.07', 'mouseup 1']); };
const press = (key) => xdotool([`key ${key}`]);

async function type(text, slowest = 0.07) {
  const names = { ' ': 'space', '-': 'minus', '.': 'period', ',': 'comma', '@': 'at', '(': 'parenleft', ')': 'parenright' };
  await xdotool([...String(text)].flatMap((c) => [`key ${names[c] || c}`, `sleep ${between(0.03, slowest).toFixed(3)}`]));
}

// Turns the mouse wheel. ctrl = zoom.
async function wheel(notches, { ctrl = false, pause = 0.07, sideways = false } = {}) {
  const button = sideways ? (notches > 0 ? 7 : 6) : (notches > 0 ? 5 : 4);
  const turn = Array.from({ length: Math.abs(notches) }, () => [`click ${button}`, `sleep ${pause}`]).flat();
  await xdotool(ctrl ? ['keydown ctrl', ...turn, 'keyup ctrl'] : turn);
}

// Where an element is on the screen, in real pixels.
async function where(locator) {
  const box = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, left: window.screenX + (window.outerWidth - window.innerWidth) / 2,
      top: window.screenY + window.outerHeight - window.innerHeight, seen: window.innerHeight };
  });
  return { x: (box.left + box.x) * scale, y: (box.top + box.y) * scale, w: box.w * scale, h: box.h * scale,
    top: box.top * scale, bottom: (box.top + box.seen) * scale };
}

async function goTo(locator, { fx = 0.5, fy = 0.5, seconds } = {}) {
  const b = await where(locator);
  await move(Math.round(b.x + b.w * fx + between(-3, 3)), Math.round(b.y + b.h * fy + between(-2, 2)), seconds);
}

// Waits until the page has stopped sliding.
async function settled(locator) {
  for (let last = NaN, i = 0; i < 40; i++) {
    const { y } = await where(locator);
    if (Math.abs(y - last) < 1) return y;
    last = y;
    await sleep(0.06);
  }
}

// Scrolls with the wheel until the element is in the comfortable part of the screen, above the captions.
async function bringIntoView(locator, { low = 820, high = 210 } = {}) {
  for (let i = 0, stuck = false; i < 40; i++) {
    const b = await where(locator), y = b.y + b.h, down = y > low;
    if (!down && b.y >= high) break;
    const end = await locator.evaluate((_, d) => (d ? window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 : window.scrollY <= 0), down);
    if (end) break;
    // A number box under the pointer swallows the wheel, so the pointer moves beside the form.
    if (stuck) await move(1340, between(560, 680));
    const far = Math.ceil(((down ? y - low : high - b.y) + 90) / 160);
    await wheel((down ? 1 : -1) * Math.min(7, far), { pause: 0.045 });
    await sleep(0.1);
    stuck = Math.abs((await settled(locator)) - b.y) < 2;
  }
  await settled(locator);
}

async function clickOn(locator, options = {}) { await bringIntoView(locator, options); await goTo(locator, options); await click(); }

module.exports = { at, move, click, press, type, wheel, where, goTo, bringIntoView, clickOn, sleep, xdotool };
