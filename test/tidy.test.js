import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { CATALOG } from '../src/catalog.js';
import { panelOf } from '../src/menu.js';
import { propOf } from '../src/state.js';
import { WORDS } from '../src/words.js';
import { box, choose, desk, drag, FLOOR_Y, live, placed, put } from './help.mjs';

const count = (state, kind) => state.props.filter((prop) => prop.kind === kind).length;
const pick = (state, ...ids) => ids.reduce((now, id) => live(now, 0.4, { events: choose(id) }), state);
const tile = (state, id) => panelOf(state).tabs.flatMap(({ items }) => items).find((item) => item.id === id);

test('every tile says how many are out and takes one of them away, the newest first', () => {
  const two = pick(placed(), 'place.cushion', 'place.cushion', 'feed.fish', 'play.yarn');
  assert.deepEqual(['place.cushion', 'feed.fish', 'play.yarn', 'place.tree'].map((id) => tile(two, id).count), [2, 1, 1, 0]);
  assert.equal(tile(two, 'place.cushion').away.id, 'away.cushion');
  assert.match(tile(two, 'place.cushion').away.title, /cushion/i);
  assert.equal(tile(two, 'place.tree').away, null);
  const [first] = two.props.filter(({ kind }) => kind === 'cushion'), one = pick(two, 'away.cushion');
  assert.deepEqual([count(one, 'cushion'), count(one, 'yarn')], [1, 1]);
  assert.ok(propOf(one, first.id), 'the older one stays');
  assert.equal(count(pick(one, 'away.cushion', 'away.cushion'), 'cushion'), 0, 'and there is nothing wrong with one click too many');
});

test('an emptied plate does not count, and nothing can be taken away from what she is asked', () => {
  const eaten = live({ ...placed(), needs: { food: 0.3, energy: 0.8, fun: 0.6, love: 0.6 } }, 60, { events: choose('feed.fish'), until: (s) => s.props.some((p) => p.left <= 0) });
  assert.equal(tile(eaten, 'feed.fish').count, 0);
  assert.ok(panelOf(eaten).tabs.find(({ id }) => id === 'ask').items.every((item) => item.count === 0 && item.away === null));
});

test('what is taken away by mistake comes back where it was, for a while', () => {
  const windows = [box()], shelf = put(put(placed(), 'scratcher', 1000, 700, windows), 'shelf', 1050, 560, windows), before = shelf.props;
  assert.equal(before.length, 2);
  const gone = live(shelf, 0.3, { world: desk({ windows }), events: choose('clear.all') });
  assert.equal(gone.props.length, 0);
  assert.match(panelOf(gone).undo.text, /everything/i);
  assert.equal(panelOf(gone).settings.actions[0].id, 'undo', 'also where the button was that did it');
  const back = live(gone, 0.3, { world: desk({ windows }), events: choose('undo') });
  assert.deepEqual(back.props.map(({ id, x, y, on, tie }) => ({ id, x, y, on, tie })), before.map(({ id, x, y, on, tie }) => ({ id, x, y, on, tie })));
  assert.equal(panelOf(back).undo, null);
  assert.equal(live(back, 0.3, { world: desk({ windows }), events: choose('undo') }).props.length, 2, 'once is enough');
  const late = live(gone, 30, { world: desk({ windows }) });
  assert.equal(panelOf(late).undo, null);
  assert.equal(live(late, 0.3, { world: desk({ windows }), events: choose('undo') }).props.length, 0);
});

test('undo names the one thing that was put away', () => {
  const gone = pick(placed(), 'place.house', 'away.house');
  assert.match(panelOf(gone).undo.text, /cat house/i);
  assert.equal(panelOf(gone).settings.actions[0].id, 'clear.all');
  assert.equal(count(pick(gone, 'undo'), 'house'), 1);
});

test('a page can be cleared at once without touching the other pages', () => {
  const all = pick(placed(), 'place.cushion', 'place.steps', 'climb.shelf', 'feed.fish');
  const { tabs } = panelOf(all), page = (id) => tabs.find((tab) => tab.id === id);
  assert.equal(page('place').clear.id, 'clear.place');
  assert.equal(page('decor').clear, null);
  const cleared = pick(all, 'clear.place');
  assert.deepEqual(cleared.props.map(({ kind }) => kind).sort(), ['fish', 'shelf']);
  assert.doesNotMatch(panelOf(cleared).undo.text, /everything/i, 'there is more elsewhere');
  assert.equal(panelOf(cleared).settings.actions[0].id, 'clear.all');
});

test('of joined pieces the one that carries nothing goes first', () => {
  const windows = [box()], row = put(put(placed(), 'shelf', 1050, 505, windows), 'shelf', 1110, 505, windows);
  const [inner, outer] = [...row.props].sort((a, b) => a.x - b.x);
  assert.equal(outer.tie?.to, inner.id);
  const moved = { ...row, props: [outer, inner] }; // whichever is newer
  assert.deepEqual(live(moved, 0.1, { world: desk({ windows }), events: choose('away.shelf') }).props.map(({ id }) => id), [inner.id]);
  assert.ok(drag);
});

test('she copes when the thing she is in or on is put away', () => {
  for (const kind of ['house', 'tower', 'towel', 'hammock', 'tunnel']) {
    let state = live(placed({}, 5), 25, { events: choose(`${kind === 'hammock' ? 'climb' : 'place'}.${kind}`) });
    state = live(state, 4, { events: choose(`away.${kind}`) });
    assert.equal(count(state, kind), 0);
    assert.ok(state.cat.on === 'floor' && state.cat.y === FLOOR_Y && !state.cat.inside, `${kind}: ${state.cat.on} ${state.cat.y}`);
  }
});

test('the panel tells the first time who she is, and never again', () => {
  const world = desk(), cat = create({ world, seed: 4 });
  const { welcome } = cat.panel();
  assert.ok(welcome.title && welcome.lines.length >= 3 && welcome.lines.every(({ text, art }) => text && cat.picture(art)));
  assert.deepEqual([welcome.show.id, welcome.later.id], ['app.panel', 'met']);
  cat.tick(world, 0.03);
  assert.ok(cat.panel().welcome, 'it waits for an answer');
  cat.choose('met'); cat.tick(world, 0.03);
  assert.equal(cat.panel().welcome, null);
  assert.equal(create({ world, seed: 4, saved: cat.save(5), now: 6 }).panel().welcome, null);
});

test('hiding her is at the top of the panel, and the settings are short', () => {
  const panel = panelOf(placed()), ids = panel.settings.actions.map(({ id }) => id);
  assert.deepEqual([panel.hide.id, panel.hide.title], ['app.hide', 'Hide for now']);
  assert.ok(!ids.includes('app.hide') && ids.includes('clear.all') && ids.includes('app.quit') && ids.length <= 5, ids.join());
  assert.ok(panel.tabs.find(({ id }) => id === 'ask').items.some(({ id }) => id === 'note'));
});

test('both languages have every word', () => {
  assert.deepEqual(Object.keys(WORDS.sl).sort(), Object.keys(WORDS.en).sort());
  for (const lang of ['en', 'sl']) {
    const state = pick(placed(), `lang.${lang}`, 'place.house', 'away.house', 'place.house'), panel = panelOf(state);
    const texts = [panel.hide.title, panel.undo?.text ?? 'x', panel.welcome.title, ...panel.tabs.flatMap((tab) => [tab.title, ...tab.items.map(({ title }) => title), ...(tab.clear ? [tab.clear.title] : [])]), ...panel.settings.actions.map(({ title }) => title)];
    assert.ok(texts.every((text) => typeof text === 'string' && text && !text.includes('undefined')), JSON.stringify(texts));
  }
  assert.ok(Object.keys(CATALOG).length === 6);
});

test('undo never brings back more than there may be', () => {
  const single = ['play.yarn', 'play.mouse', 'play.box', 'place.towel'], twice = pick(placed(), ...single, 'clear.all', ...single, 'undo');
  assert.deepEqual(['yarn', 'mouse', 'box', 'towel'].map((kind) => count(twice, kind)), [1, 1, 1, 1]);
  const cushions = Array(6).fill('place.cushion');
  assert.equal(count(pick(placed(), ...cushions, 'clear.place', ...cushions, 'undo'), 'cushion'), 6);
  assert.equal(count(pick(placed(), ...cushions, 'clear.place', 'place.cushion', 'place.cushion', 'undo'), 'cushion'), 6, 'as many as there is room for');
  const lots = CATALOG.place.slice(1).flatMap((kind) => Array(4).fill(`place.${kind}`)), full = pick(placed(), ...lots, 'clear.all', ...lots, 'undo');
  assert.equal(lots.length, 32);
  assert.equal(full.props.length, 32);
});

test('what hung on something that was put away hangs on it again after undo', () => {
  const windows = (x = 0) => [box({ x: 300 + x })], world = (x) => desk({ windows: windows(x) });
  const shelf = put(placed(), 'shelf', 1050, 505, windows()), { id } = shelf.props[0];
  const both = put(shelf, 'scratcher', 1075, 581, windows()), under = both.props.find(({ kind }) => kind === 'scratcher');
  assert.equal(under.tie?.to, id);
  const without = live(both, 1, { world: world(), events: choose('away.shelf') });
  assert.equal(without.props.length, 1);
  const back = live(without, 0.5, { world: world(), events: choose('undo') }), moved = live(back, 1, { world: world(-100) });
  assert.equal(propOf(back, under.id).tie?.to, id);
  assert.ok(Math.abs(propOf(moved, under.id).x - under.x + 100) < 2, 'and moves along with the window');
});

test('putting away nothing does not forget what was put away before', () => {
  const hand = desk({ cursor: { x: 700, y: 400 }, away: 0 }), go = (state, id) => live(state, 0.4, { world: hand, events: choose(id) });
  const after = ['place.house', 'clear.all', 'play.laser', 'clear.all', 'undo'].reduce(go, placed());
  assert.deepEqual(after.props.map(({ kind }) => kind), ['house']);
});
