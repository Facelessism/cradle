import { mod, orbit } from './math.mjs';

const byId = (id) => document.getElementById(id);
const size = byId('size');
const step = byId('step');
const start = byId('start');
const clock = byId('clock');
let index = 0;

function shape(tag, attrs, label = '') {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  element.textContent = label;
  clock.append(element);
}

function position(i, n, radius) {
  const angle = (2 * Math.PI * i) / n - Math.PI / 2;
  return [180 + radius * Math.cos(angle), 180 + radius * Math.sin(angle)];
}

function render() {
  const n = Number(size.value);
  const jump = Number(step.value);
  const first = Number(start.value);
  if (!step.value || !start.value || !Number.isInteger(jump) || !Number.isInteger(first) || Math.abs(jump) > 24 || first < 0 || first >= n) {
    byId('status').textContent = 'Enter a whole-number step from −24 to 24 and a valid start.';
    byId('next').disabled = true;
    return;
  }
  const cycle = orbit(first, jump, n);
  const current = cycle[index % cycle.length];
  const seen = new Set(cycle.slice(0, Math.min(index + 1, cycle.length)));
  clock.replaceChildren();
  shape('circle', { cx: 180, cy: 180, r: 132, class: 'ring' });
  const [x, y] = position(current, n, 132);
  shape('line', { x1: 180, y1: 180, x2: x, y2: y, class: 'hand' });
  for (let i = 0; i < n; i++) {
    const [cx, cy] = position(i, n, 132);
    const [tx, ty] = position(i, n, 156);
    shape('circle', { cx, cy, r: 7, class: i === current ? 'current' : seen.has(i) ? 'visited' : 'point' });
    shape('text', { x: tx, y: ty }, String(i));
  }
  byId('sizeValue').textContent = n;
  byId('next').disabled = false;
  byId('status').textContent = `Step ${index}: position ${current}. Cycle length: ${cycle.length}.`;
  byId('sequence').textContent = `Cycle: ${cycle.join(' → ')} → ${cycle[0]}`;
  clock.setAttribute('aria-label', `Clock of size ${n}, current position ${current}`);
}

function restart() {
  index = 0;
  start.max = String(Number(size.value) - 1);
  if (Number(start.value) > Number(start.max)) start.value = start.max;
  render();
}

for (const input of [size, step, start]) input.addEventListener('input', restart);
byId('next').addEventListener('click', () => { index++; render(); });
byId('reset').addEventListener('click', restart);
restart();
