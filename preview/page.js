/** A pretend desktop in the browser: draws what the engine says and passes on what the mouse does. */
const cursor = { x: innerWidth / 2, y: innerHeight / 2 };
const layers = new Map(), buffers = new Map();
const windows = [...document.querySelectorAll('.window')], order = [...windows];
const pointer = document.getElementById('pointer');
let lastInput = performance.now(), audio = null, purr = null, hidden = false, pressed = false, tug = 0, frame = null;

function world() {
  const now = new Date(), pulled = tug;
  tug = 0;
  return {
    w: innerWidth, h: innerHeight, top: 28, floor: innerHeight - 76, cursor, pressed, tug: pulled, away: (performance.now() - lastInput) / 1000,
    hour: now.getHours() + now.getMinutes() / 60,
    windows: order.filter((box) => !box.hidden).map((box) => { const r = box.getBoundingClientRect(); return { id: box.id, x: r.left, y: r.top, w: r.width, h: r.height }; }),
  };
}

const store = { read: () => { try { return localStorage.getItem('mikica') ?? undefined; } catch { return undefined; } }, write: (text) => { try { localStorage.setItem('mikica', text); } catch { /* private window: she just forgets */ } } };
const seconds = () => Date.now() / 1000;
const cat = Mikica.create({ world: world(), seed: Math.floor(Math.random() * 1e9), lang: 'en', saved: store.read(), now: seconds() });
window.mikica = cat;

/** Paints a picture so that its dots stay even: exact when they fit the screen's pixels, else large and then scaled down. */
function paint(canvas, art, w, h, scale) {
  const exact = scale * devicePixelRatio, whole = Math.abs(exact - Math.round(exact)) < 0.01, by = whole ? 1 : Math.ceil(exact) * 2;
  const small = new OffscreenCanvas(w, h), image = new ImageData(w, h);
  image.data.set(cat.pixels(art));
  small.getContext('2d').putImageData(image, 0, 0);
  canvas.width = w * by; canvas.height = h * by;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(small, 0, 0, w * by, h * by);
  canvas.classList.toggle('sharp', whole);
  canvas.style.width = `${w * scale}px`; canvas.style.height = `${h * scale}px`;
}
function picture(art, wide, high) {
  const canvas = document.createElement('canvas'), size = cat.picture(art);
  if (!size) return canvas;
  const fits = [3, 2.5, 2, 1.5, 1].find((scale) => size.w * scale <= wide && size.h * scale <= high) ?? Math.min(wide / size.w, high / size.h);
  paint(canvas, art, size.w, size.h, fits);
  return canvas;
}

function draw(sprites) {
  const seen = new Set(), dot = devicePixelRatio;
  for (const { id, art, x, y, w, h, scale, z, opacity } of sprites) {
    seen.add(id);
    if (!layers.has(id)) {
      const canvas = document.createElement('canvas');
      canvas.className = 'sprite';
      document.body.append(canvas);
      layers.set(id, { canvas, drawn: '' });
    }
    const layer = layers.get(id), { canvas } = layer, key = `${art} ${scale} ${dot}`;
    if (layer.drawn !== key) { paint(canvas, art, w, h, scale); layer.drawn = key; }
    canvas.style.transform = `translate(${Math.round(x * dot) / dot}px,${Math.round(y * dot) / dot}px)`;
    canvas.style.zIndex = z + 12; canvas.style.opacity = opacity;
  }
  for (const [id, { canvas }] of layers) if (!seen.has(id)) { canvas.remove(); layers.delete(id); }
}

async function unlockAudio() {
  if (audio) return;
  audio = new AudioContext();
  for (const [name, data] of Object.entries(SOUNDS)) buffers.set(name, await audio.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer));
}
function sound(name, volume, loop = false) {
  if (!audio || !buffers.has(name)) return null;
  const source = audio.createBufferSource(), gain = audio.createGain();
  source.buffer = buffers.get(name); source.loop = loop; gain.gain.value = volume;
  if (!loop) source.playbackRate.value = 0.95 + 0.1 * Math.random(); // never twice exactly the same
  source.connect(gain).connect(audio.destination); source.start();
  return source;
}

let card = null;
function showCard(data) {
  if (!data) { card?.remove(); card = null; return; }
  if (!card) { card = document.createElement('div'); card.className = 'card'; card.setAttribute('role', 'status'); document.body.append(card); }
  card.textContent = data.text;
  card.style.left = `${Math.min(innerWidth - 150, Math.max(150, data.x))}px`;
  card.style.top = `${Math.max(120, data.y)}px`;
}

const panel = createPanel({
  cat, picture, isHidden: () => hidden,
  choose(id) {
    if (id === 'app.hide') hidden = !hidden; else { hidden = false; cat.choose(id); }
    if (hidden) panel.close();
    wake();
  },
  take(id, x, y) { cat.take(id, x, y); wake(); },
});
const openPanel = () => panel.open(innerWidth, 36);
const welcome = createWelcome({ cat, picture, answer(show) { cat.choose('met'); wake(); if (show) openPanel(); } });
setTimeout(welcome.open, 2500);

let before = performance.now(), timer = 0, nextSave = before + 5000;
function tick() {
  const now = performance.now();
  frame = cat.tick(world(), (now - before) / 1000);
  before = now;
  draw(hidden ? [] : frame.sprites);
  showCard(hidden ? null : frame.card);
  frame.sounds.forEach(({ name, volume }) => sound(name, volume));
  if (frame.purr && !purr) purr = sound('purr', frame.purr, true);
  if (!frame.purr && purr) { purr.stop(); purr = null; }
  document.documentElement.classList.toggle('stolen', frame.cursor !== null);
  pointer.toggleAttribute('hidden', frame.cursor === null);
  if (frame.cursor) pointer.style.transform = `translate(${frame.cursor.x}px,${frame.cursor.y}px)`;
  document.body.style.cursor = cat.hit(cursor.x, cursor.y) ? 'grab' : '';
  if (now > nextSave) { store.write(cat.save(seconds())); nextSave = now + 5000; }
  panel.refresh();
  timer = frame.delay < 0.03 ? requestAnimationFrame(tick) : setTimeout(tick, frame.delay * 1000);
}
/** Draws now instead of waiting for the next picture. */
function wake() {
  if (!frame || frame.delay < 0.03) return;
  clearTimeout(timer);
  frame = { ...frame, delay: 0 };
  timer = requestAnimationFrame(tick);
}

let dragged = null;
const EDGE = 7, SMALLEST = { w: 190, h: 90 };
/** Which edges of a window are under the cursor, as -1, 0 or 1 for each direction. */
function edgesAt(box, { clientX: x, clientY: y }) {
  const r = box.getBoundingClientRect(), side = (at, from, to) => (at < from + EDGE ? -1 : at > to - EDGE ? 1 : 0);
  return { h: side(x, r.left, r.right), v: side(y, r.top, r.bottom) };
}
const resizeCursor = ({ h, v }) => (h && v ? (h === v ? 'nwse-resize' : 'nesw-resize') : h ? 'ew-resize' : v ? 'ns-resize' : '');
function resize({ box, edges: { h, v }, from, x, y }, event) {
  const wide = Math.max(SMALLEST.w, from.width + h * (event.clientX - x)), high = Math.max(SMALLEST.h, Math.min(from.height + v * (event.clientY - y), v < 0 ? from.bottom - 28 : Infinity));
  Object.assign(box.style, { width: `${wide}px`, height: `${high}px`, left: `${h < 0 ? from.right - wide : from.left}px`, top: `${v < 0 ? from.bottom - high : from.top}px` });
}
const place = (event) => { lastInput = performance.now(); cursor.x = event.clientX; cursor.y = event.clientY; };
addEventListener('pointermove', (event) => {
  if (frame?.cursor) tug += Math.hypot(event.movementX, event.movementY);
  place(event);
  if (!dragged) {
    const box = event.target.closest?.('.window'), shape = box ? resizeCursor(edgesAt(box, event)) : '';
    windows.forEach((one) => { one.dataset.edge = one === box ? shape : ''; });
    return;
  }
  if (dragged.edges) resize(dragged, event);
  else Object.assign(dragged.box.style, { left: `${event.clientX - dragged.dx}px`, top: `${Math.max(28, event.clientY - dragged.dy)}px` });
  if (!frame?.resting) wake();
});
addEventListener('pointerdown', (event) => {
  place(event);
  pressed = event.button === 0;
  unlockAudio();
  if (panel.holds(event.target) || welcome.holds(event.target) || event.target.closest?.('#status')) return;
  panel.close();
  if (event.button === 0) {
    const touched = cat.hit(event.clientX, event.clientY);
    cat.press(event.clientX, event.clientY);
    wake();
    if (touched) { event.preventDefault(); event.stopPropagation(); return; }
  }
  const box = event.target.closest?.('.window');
  if (!box) return;
  order.splice(order.indexOf(box), 1); order.unshift(box);
  order.forEach((item, n) => { item.style.zIndex = 10 - n; });
  const from = box.getBoundingClientRect(), edges = edgesAt(box, event);
  if (event.button === 0 && (edges.h || edges.v)) { dragged = { box, edges, from, x: event.clientX, y: event.clientY }; event.preventDefault(); }
  else if (event.target.closest('header') && !event.target.closest('.close')) dragged = { box, dx: event.clientX - from.left, dy: event.clientY - from.top };
}, true);
addEventListener('pointerup', (event) => { place(event); pressed = false; dragged = null; cat.release(); wake(); }, true);
addEventListener('contextmenu', (event) => { event.preventDefault(); if (!panel.holds(event.target)) panel.open(event.clientX, event.clientY); });
addEventListener('keydown', (event) => { lastInput = performance.now(); if (event.key === 'Escape') panel.close(); });
addEventListener('pagehide', () => store.write(cat.save(seconds())));
document.getElementById('status').addEventListener('click', () => { if (panel.isOpen()) return panel.close(); if (welcome.isOpen()) { welcome.close(); cat.choose('met'); } openPanel(); });
windows.forEach((box) => box.querySelector('.close').addEventListener('click', () => { box.hidden = true; }));
document.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => { document.getElementById(button.dataset.open).hidden = false; }));
order.forEach((item, n) => { item.style.zIndex = 10 - n; });
tick();
