/** Shows the clips: those on the screen play over and over, the one that was tapped is heard. */
const DOT = 2, quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clips = [], buffers = new Map(), playing = new Set();
let audio = null, loud = null, purr = null;

// ---- sound
async function openAudio() {
  if (audio) { await audio.resume(); return; }
  audio = new AudioContext();
  await Promise.all(Object.entries(SOUNDS).map(async ([name, data]) => buffers.set(name, await audio.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer))));
}
function sound(name, volume, loop = false) {
  if (!audio || !buffers.has(name)) return null;
  const source = audio.createBufferSource(), gain = audio.createGain();
  source.buffer = buffers.get(name); source.loop = loop; gain.gain.value = volume;
  source.connect(gain).connect(audio.destination); source.start();
  return source;
}
function hush() { purr?.stop(); purr = null; }

// ---- drawing
function backdrop(context, w, h, floor) {
  const sky = context.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f4c9b8'); sky.addColorStop(0.55, '#f3dccd'); sky.addColorStop(1, '#cfdcd6');
  context.fillStyle = sky; context.fillRect(0, 0, w, h);
  [['#a9c9c4', 0.62, 0.05, 0.9], ['#80adab', 0.76, 0.04, 2.6]].forEach(([color, at, swing, shift]) => {
    context.fillStyle = color; context.beginPath(); context.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) context.lineTo(x, h * (at + swing * Math.sin((x / w) * 4 + shift)));
    context.lineTo(w, h); context.fill();
  });
  context.fillStyle = '#5c8688'; context.fillRect(0, floor, w, h - floor);
}
function drawWindow(context, { x, y, w, h, title }) {
  context.save();
  context.shadowColor = 'rgba(43,30,50,.28)'; context.shadowBlur = 24; context.shadowOffsetY = 12;
  context.fillStyle = '#fffdf9'; context.beginPath(); context.roundRect(x, y, w, h, 7); context.fill();
  context.restore();
  context.fillStyle = '#eb5f5f'; context.beginPath(); context.arc(x + 13, y + 12, 4.5, 0, 7); context.fill();
  context.fillStyle = '#2b2530'; context.font = '600 11px system-ui, sans-serif'; context.fillText(title, x + 25, y + 16);
  context.fillStyle = 'rgba(43,37,48,.13)'; context.fillRect(x, y + 24, w, 1);
  for (let n = 0; n < Math.floor((h - 44) / 15); n++) context.fillRect(x + 14, y + 38 + n * 15, (w - 28) * [0.92, 0.78, 0.86, 0.5][n % 4], 5);
}
function drawHand(context, { x, y }, pressed) {
  context.save();
  context.translate(x, y); if (pressed) context.scale(0.86, 0.86);
  context.beginPath(); [[0, 0], [0, 17], [4, 13.4], [6.8, 19.6], [9.6, 18.4], [6.9, 12.3], [12.2, 12]].forEach(([p, q], n) => (n ? context.lineTo(p, q) : context.moveTo(p, q))); context.closePath();
  context.fillStyle = pressed ? '#a35a84' : '#1d1a20'; context.strokeStyle = '#fff'; context.lineWidth = 1.6; context.lineJoin = 'round'; context.fill(); context.stroke();
  context.restore();
}

/** Pictures of the engine as small canvases; only those of the last moment are kept. */
function createPictures(cat) {
  let known = new Map(), used = new Map();
  return {
    get(art, w, h) {
      const made = used.get(art) ?? known.get(art) ?? (() => {
        const canvas = document.createElement('canvas'), image = new ImageData(w, h);
        canvas.width = w; canvas.height = h; image.data.set(cat.pixels(art)); canvas.getContext('2d').putImageData(image, 0, 0);
        return canvas;
      })();
      used.set(art, made);
      return made;
    },
    next() { known = used; used = new Map(); },
  };
}

/** A small label with the picture of what was just picked in the panel. */
function drawPick(context, pictures, cat, { art, title }, share) {
  const size = cat.picture(art);
  if (!size) return;
  const by = Math.min(1, 40 / size.w, 30 / size.h);
  context.save();
  context.globalAlpha = Math.min(1, share * 5, (1 - share) * 4);
  context.font = '600 14px "Nunito", system-ui, sans-serif';
  const wide = 66 + context.measureText(title).width;
  context.fillStyle = '#fffaf5'; context.beginPath(); context.roundRect(12, 12, wide, 40, 9); context.fill();
  context.imageSmoothingEnabled = by < 1;
  context.drawImage(pictures.get(art, size.w, size.h), 34 - (size.w * by) / 2, 32 - (size.h * by) / 2, size.w * by, size.h * by);
  context.fillStyle = '#2b2530'; context.fillText(title, 60, 37);
  context.restore();
}
function drawNote(context, { text, x, y }, w) {
  context.font = '600 14px "Nunito", system-ui, sans-serif';
  const wide = context.measureText(text).width + 28, left = Math.max(8, Math.min(w - wide - 8, x - wide / 2)), top = Math.max(8, y - 44);
  context.fillStyle = '#fffaf5'; context.beginPath(); context.roundRect(left, top, wide, 36, 9); context.fill();
  context.fillStyle = '#2b2530'; context.fillText(text, left + 14, top + 23);
}

function createClip(scene, canvas) {
  let stage = null, pictures = null, pick = null;
  const context = canvas.getContext('2d');
  function open() {
    stage = openStage(Mikica, scene); pictures = createPictures(stage.cat); pick = null;
    canvas.width = stage.w * DOT; canvas.height = stage.h * DOT;
  }
  return {
    scene, restart() { stage = null; },
    /** Goes on by one thirtieth of a second and draws it. */
    show() {
      if (!stage || stage.ended()) open();
      const frame = stage.step(), { w, h, floor, cat } = stage;
      if (frame.chosen) pick = { since: frame.t, item: cat.panel().tabs.flatMap(({ items }) => items ?? []).find(({ id }) => id === frame.chosen) };
      context.setTransform(DOT, 0, 0, DOT, 0, 0);
      backdrop(context, w, h, floor);
      frame.windows.toReversed().forEach((box) => drawWindow(context, box));
      context.imageSmoothingEnabled = false;
      for (const s of frame.sprites.toSorted((a, b) => a.z - b.z)) {
        context.globalAlpha = s.opacity ?? 1;
        context.drawImage(pictures.get(s.art, s.w, s.h), Math.round(s.x * DOT) / DOT, Math.round(s.y * DOT) / DOT, s.w * s.scale, s.h * s.scale);
      }
      context.globalAlpha = 1;
      if (frame.card) drawNote(context, frame.card, w);
      if (pick?.item && frame.t - pick.since < 1.7) drawPick(context, pictures, cat, pick.item, (frame.t - pick.since) / 1.7);
      if (frame.hand.x > -100) drawHand(context, frame.hand, frame.pressed || frame.stolen);
      pictures.next();
      return frame;
    },
  };
}

// ---- the page
function addClip(scene, box) {
  const figure = document.createElement('figure'), button = document.createElement('button'), canvas = document.createElement('canvas'), words = document.createElement('figcaption'), name = document.createElement('b');
  const high = scene.high ?? HIGH, wide = scene.wide ?? high * SHAPE;
  canvas.width = wide; canvas.height = high; canvas.style.aspectRatio = `${wide} / ${high}`;
  if (scene.whole) figure.className = 'whole';
  button.type = 'button'; button.setAttribute('aria-label', `Play ${scene.title} with sound`);
  name.textContent = scene.title; words.append(name, scene.text); button.append(canvas); figure.append(button, words); box.append(figure);
  const clip = { ...createClip(scene, canvas), figure };
  button.addEventListener('click', async () => {
    const again = loud !== clip;
    clips.forEach((other) => other.figure.classList.remove('loud'));
    hush(); loud = null;
    if (!again) return;
    try { await openAudio(); } catch (error) { console.warn('No sound here:', error); }
    loud = clip; figure.classList.add('loud'); clip.restart(); playing.add(clip);
  });
  clips.push(clip); watcher.observe(figure);
  figure.clip = clip;
}
/** The first picture comes at once, so that no clip is ever an empty box. */
function drawOnce(figure) {
  if (figure.drawn) return;
  figure.drawn = true;
  figure.clip.show();
}
const watcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
  if (!isIntersecting) { playing.delete(target.clip); if (loud === target.clip) hush(); return; }
  drawOnce(target);
  if (!quiet) playing.add(target.clip);
}), { threshold: 0.25 });

const [star, rest] = [SCENES.find(({ id }) => id === 'course'), GROUPS.map((group) => ({ ...group, scenes: group.scenes.filter(({ id }) => id !== 'course') }))];
addClip(star, document.getElementById('first'));
drawOnce(document.querySelector('#first figure'));
rest.forEach(({ id, title, scenes }) => {
  const section = document.createElement('section'), heading = document.createElement('h2'), box = document.createElement('div'), link = document.createElement('a');
  section.id = id; heading.textContent = title; box.className = 'clips'; section.append(heading, box);
  link.href = `#${id}`; link.textContent = title;
  document.querySelector('nav').append(link); document.querySelector('main').append(section);
  scenes.forEach((scene) => addClip(scene, box));
});

let last = 0, debt = 0;
function tick(now) {
  debt = Math.min(debt + (now - last) / 1000, STEP * 2); last = now;
  if (debt >= STEP * 0.95) {
    debt = Math.max(0, debt - STEP);
    for (const clip of playing) {
      const frame = clip.show();
      if (clip !== loud) continue;
      frame.sounds.forEach(({ name, volume }) => sound(name, volume));
      if (frame.purr && !purr) purr = sound('purr', frame.purr, true);
      if (!frame.purr) hush();
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
