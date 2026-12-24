/** Plays one scene with the real engine: the same every time, thirty pictures a second. */
export const STEP = 1 / 30, SHAPE = 1.6, HIGH = 300;
const LEAD = 6; // seconds before the clip starts, in which she arrives and sits down

const smooth = (f) => f * f * (3 - 2 * f);
const inside = (spans, t) => (Array.isArray(spans?.[0]) ? spans : spans ? [spans] : []).some(([from, to]) => t >= from && t < to);

export function openStage(Mikica, scene, { lang = 'en' } = {}) {
  const h = scene.high ?? HIGH, w = scene.wide ?? h * SHAPE, floor = h - 16;
  const saved = JSON.stringify({
    at: 0, needs: scene.needs ?? { food: 0.6, energy: 0.8, fun: 0.6, love: 0.7 }, settings: { lang, voice: 'chatty' },
    things: (scene.things ?? []).map(([kind, x, y]) => ({ kind, x, y })),
  });
  let t = -(scene.lead ?? LEAD), cursor = { x: -500, y: -500 }, down = false;
  const events = [
    [scene.lead ? -scene.lead + 1.5 : scene.onto ? -4 : -2, 'choose', scene.onto ? 'ask.come' : 'ask.sit'],
    ...(scene.do ?? []), ...(scene.clicks ?? []).flatMap((at) => [[at, 'press'], [at + 0.08, 'release']]),
  ].sort((a, b) => a[0] - b[0]);
  let next = 0;

  /** Windows can be moved and resized: a path says how far each of x, y, w and h is from where it was. */
  const windowsAt = (time) => (scene.windows ?? []).map((box) => (scene.slide?.id !== box.id ? box : { ...box,
    ...Object.fromEntries(['x', 'y', 'w', 'h'].map((key) => [key, box[key] + along(scene.slide.path.map(([at, change]) => [at, change[key] ?? 0]), time)])) }));
  function along(path, time) {
    const n = path.findIndex(([at]) => at > time);
    if (n === 0) return path[0][1];
    if (n < 0) return path.at(-1)[1];
    const [[a, from], [b, to]] = [path[n - 1], path[n]];
    return from + (to - from) * smooth((time - a) / (b - a));
  }

  const world = () => ({ w, h, top: 0, floor, cursor, pressed: down || inside(scene.clicks?.map((at) => [at, at + 0.08]), t), tug: 0, away: 5, hour: 14, windows: windowsAt(t) });
  const cat = Mikica.create({ world: world(), seed: scene.seed ?? 7, saved, now: 0, notes: ['You are my favourite human.'] });

  /** Where the hand is now. She was called a moment ago when it points at the window she should be on. Later it moves smoothly from one place to the next, and places can be on her. */
  function hand() {
    if (scene.onto && t > -3.8 && t < 0) { const box = windowsAt(t).find(({ id }) => id === scene.onto); return { x: box.x + box.w * 0.45, y: box.y - 20 }; }
    if (!scene.cursor || t < 0) return { x: -500, y: -500 };
    const her = cat.status();
    const place = ([, a, b, c]) => {
      if (typeof a === 'number') return { x: a, y: b };
      const goal = a === 'her' ? her : her.things.find(({ kind }) => kind === a) ?? her;
      return { x: goal.x + b, y: goal.y - c };
    };
    const n = scene.cursor.findIndex(([at]) => at > t);
    if (n === 0) return place(scene.cursor[0]);
    const from = scene.cursor.at(n < 0 ? -1 : n - 1), to = n < 0 ? from : scene.cursor[n];
    const f = n < 0 ? 1 : smooth((t - from[0]) / (to[0] - from[0])), [p, q] = [place(from), place(to)];
    const rub = inside(scene.rub, t) ? { x: 17 * Math.sin(t * 7), y: 3 * Math.cos(t * 5) } : { x: 0, y: 0 };
    return { x: p.x + (q.x - p.x) * f + rub.x, y: p.y + (q.y - p.y) * f + rub.y };
  }

  function step() {
    cursor = hand();
    const holding = inside(scene.hold, t);
    let chosen = null;
    for (; next < events.length && events[next][0] <= t; next++) {
      const [, what, id] = events[next];
      if (what === 'choose') cat.choose(id);
      if (what === 'take') cat.take(id, cursor.x, cursor.y);
      if (id) chosen = id;
      if (what === 'press') cat.press(cursor.x, cursor.y);
      if (what === 'release') cat.release();
    }
    const taking = (scene.do ?? []).some(([at, what]) => what === 'take' && Math.abs(at - t) < 0.3);
    if (holding && !down && !taking) cat.press(cursor.x, cursor.y);
    if (!holding && down) cat.release();
    down = holding;
    const frame = cat.tick(world(), STEP);
    t += STEP;
    return { ...frame, t, windows: windowsAt(t), hand: frame.cursor ?? cursor, stolen: frame.cursor !== null, pressed: world().pressed, chosen };
  }
  while (t < -STEP / 2) step();
  return { w, h, floor, cat, step, ended: () => t >= scene.seconds };
}
