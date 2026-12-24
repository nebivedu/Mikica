/** Small pictures for the pages, drawn with one line each. */
const ICONS = {
  feed: 'M5 2v5a2 2 0 0 0 4 0V2M7 2v14M13 16V2c-2 1-3 3-3 6h3',
  play: 'M9 2a7 7 0 1 0 0 14A7 7 0 0 0 9 2ZM3 6c4 0 8 3 9 9M6 3c4 1 8 5 9 8M2.5 10c3 0 5 2 6 6',
  place: 'M2 15V5M2 12h14v3M16 12v-2a3 3 0 0 0-3-3H7v5M4.5 7.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z',
  climb: 'M2.5 3h13v12h-13ZM2.5 6.5h13M5 4.8h.01M7 4.8h.01',
  decor: 'M9 16V9M9 9C9 5 6 3 3 3c0 4 2 6 6 6ZM9 11c0-3 2-5 6-5 0 4-2 6-6 6',
  ask: 'M3 3h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-4 4v-4H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z',
  settings: 'M2 5h7M13 5h3M11 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM2 13h3M9 13h7M7 11a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  hide: 'M2 9s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5ZM9 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 16 15 2',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 18 18'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('icon');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
/** A button is known by its key, so that it keeps the keyboard when the panel is drawn again. */
function button(className, text, key, act) {
  const node = make('button', className, text);
  node.type = 'button'; node.dataset.key = key;
  node.addEventListener('click', act);
  return node;
}

/** The panel of the preview: how she is, a page of pictures for every group, and the settings. */
function createPanel({ cat, picture, isHidden, choose, take }) {
  let box = null, page = 'feed', drawn = '', wanted = { x: 0, y: 0 }, out = new Set(), before = new Map(), later = [];
  const pick = (id, hand) => { choose(id); if (hand) close(); else setTimeout(refresh, 60); }; // with something in the hand, the panel would only be in the way

  /** Lets a tile be pulled out of the panel to put the thing somewhere. */
  function pulls(node, id) {
    node.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      const start = { x: event.clientX, y: event.clientY };
      node.pulled = false;
      const move = (now) => {
        if (node.pulled || Math.hypot(now.clientX - start.x, now.clientY - start.y) < 7) return;
        node.pulled = true;
        box.classList.add('away');
        take(id, now.clientX, now.clientY);
      };
      const end = () => { removeEventListener('pointermove', move); box?.classList.remove('away'); setTimeout(refresh, 60); };
      addEventListener('pointermove', move);
      addEventListener('pointerup', end, { once: true });
      node.releasePointerCapture?.(event.pointerId);
    });
  }

  /** A picture that is clicked to choose it. What is out has a minus, and a number when there are more. */
  function tile({ id, title, art, checked, drag, hand, count, away }) {
    const slot = make('div', 'slot'), node = button('tile', undefined, id, () => { if (!node.pulled) pick(id, hand); node.pulled = false; });
    const frame = make('span');
    frame.append(picture(art, 78, 50));
    node.append(frame, make('b', '', title));
    if (checked || count) node.classList.add('out');
    if (checked) node.setAttribute('aria-pressed', 'true');
    if (drag) pulls(node, id);
    slot.append(node);
    if (count > 1) slot.append(make('i', 'count', `×${count}`));
    if (away) {
      const less = button(out.has(id) ? 'less' : 'less new', undefined, away.id, () => pick(away.id));
      less.title = away.title; less.setAttribute('aria-label', away.title);
      less.append(make('i'));
      slot.append(less);
    }
    return slot;
  }

  /** What was just put away, and how to get it back. */
  function toastOf(undo) {
    const toast = make('div', 'toast', undo.text);
    toast.setAttribute('role', 'status');
    toast.append(button('glass', undo.title, undo.id, () => pick(undo.id)));
    return toast;
  }

  /** The line under the pictures. */
  function footOf({ hint, clear }, undo) {
    const foot = make('div', 'foot');
    foot.append(undo ? toastOf(undo) : make('p', '', hint));
    if (clear) foot.append(button('glass', clear.title, clear.id, () => pick(clear.id)));
    return foot;
  }

  /** Puts a piece of glass where it belongs, but lets it come from where the one before it is right now, perhaps still on its way. */
  function glide(key, node, place) {
    const last = before.get(key), from = last?.isConnected ? getComputedStyle(last).transform : 'none';
    node.style.transform = from === 'none' ? place : from;
    if (from !== 'none') later.push(() => { node.style.transform = place; });
    before.set(key, node);
  }

  function settingsPage(settings) {
    const all = make('div', 'group'), others = make('div', 'group'), actions = make('div', 'actions');
    for (const { title, items } of settings.rows) {
      const row = make('div', 'choice'), line = make('div'), thumb = make('i', 'thumb'), at = items.findIndex(({ checked }) => checked);
      thumb.style.width = `calc((100% - 4px) / ${items.length})`;
      glide(`row.${items[0].id}`, thumb, `translateX(${at * 100}%)`);
      line.append(thumb);
      for (const item of items) { const node = button('', item.title, item.id, () => pick(item.id)); node.setAttribute('aria-pressed', String(item.checked)); line.append(node); }
      row.append(make('label', '', title), line);
      all.append(row);
    }
    for (const { id, title, checked } of settings.switches.filter((item) => !item.id.startsWith('app.'))) {
      const row = button('row', title, id, () => pick(id)), set = (on) => row.setAttribute('aria-checked', String(on));
      row.setAttribute('role', 'switch'); row.append(make('u'));
      set(before.get(id) ?? checked); later.push(() => set(checked)); before.set(id, checked);
      others.append(row);
    }
    actions.append(...settings.actions.filter((item) => !item.id.startsWith('app.')).map((item) => (item.text ? toastOf(item) : button('glass', item.title, item.id, () => pick(item.id)))));
    return [all, others, actions];
  }

  function headOf(data) {
    const about = make('div', 'about'), face = make('div', 'face'), text = make('div'), name = make('h2', '', data.name), needs = make('dl', 'needs');
    face.append(picture(data.face, 84, 70));
    name.append(make('span', '', data.mood));
    for (const { title, hearts, low, text: spoken } of data.needs) {
      const one = make('div', low ? 'low' : ''), row = make('dd');
      row.setAttribute('role', 'img'); row.setAttribute('aria-label', spoken);
      row.append(...hearts.map((art) => picture(art, 14, 14)));
      one.append(make('dt', '', title), row); needs.append(one);
    }
    const tools = make('div', 'tools'), hide = button(isHidden() ? 'glass main' : 'glass', undefined, data.hide.id, () => pick(data.hide.id));
    if (!isHidden()) hide.append(icon('hide'));
    hide.append(isHidden() ? data.hide.other : data.hide.title);
    tools.append(hide); text.append(name, needs); about.append(face, text, tools);
    return about;
  }

  function draw(data) {
    const pages = make('div', 'pages'), tabs = make('div', 'tabs'), body = make('div', 'page');
    tabs.setAttribute('role', 'tablist');
    for (const { id, title } of [...data.tabs, { id: 'settings', title: data.settings.title }]) {
      const tab = button('', undefined, `tab.${id}`, () => { page = id; refresh(); });
      tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', String(id === page));
      tab.append(icon(id), title);
      tabs.append(tab);
    }
    const now = data.tabs.find(({ id }) => id === page);
    if (now) {
      const tiles = make('div', 'tiles');
      tiles.append(...now.items.map(tile));
      body.append(tiles, footOf(now, data.undo));
    } else body.append(...settingsPage(data.settings));
    pages.append(tabs, body);
    const lens = make('i', 'lens'), turned = box.dataset.page !== undefined && box.dataset.page !== page;
    glide('page', lens, `translateY(${39 * [...tabs.children].findIndex((tab) => tab.dataset.key === `tab.${page}`)}px)`);
    tabs.prepend(lens);
    if (turned) { body.classList.add('fresh'); [...body.querySelectorAll('.slot, .group, .actions, .foot')].forEach((node, n) => node.style.setProperty('--n', n)); }
    box.replaceChildren(headOf(data), pages);
    box.getBoundingClientRect(); // so that everything starts where it was
    later.splice(0).forEach((move) => move());
    out = new Set(data.tabs.flatMap(({ items }) => items.filter(({ count }) => count).map(({ id }) => id)));
  }

  /** Draws the panel again, but only when something on it has changed. */
  function refresh() {
    if (!box || box.classList.contains('away')) return;
    const data = cat.panel(), key = JSON.stringify([data, page, isHidden()]);
    if (key === drawn) return;
    const down = box.querySelector('.page')?.scrollTop ?? 0, same = box.dataset.page === page, focused = box.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    drawn = key;
    draw(data);
    box.dataset.page = page;
    if (same) box.querySelector('.page').scrollTop = down;
    if (focused) [...box.querySelectorAll('button')].find((node) => node.dataset.key === focused)?.focus({ preventScroll: true });
  }

  /** Where it was asked for, but never outside the page. */
  function place() {
    if (!box) return;
    const { offsetWidth: width, offsetHeight: height } = box;
    box.style.left = `${Math.max(6, Math.min(wanted.x, innerWidth - width - 8))}px`;
    box.style.top = `${Math.max(34, Math.min(wanted.y, innerHeight - height - 8))}px`;
  }
  addEventListener('resize', place);

  function close() { box?.remove(); box = null; drawn = ''; before = new Map(); document.getElementById('status').setAttribute('aria-expanded', 'false'); }
  function open(x, y) {
    close();
    box = make('section', 'panel');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Mikica');
    document.body.append(box);
    refresh();
    wanted = { x, y };
    place();
    document.getElementById('status').setAttribute('aria-expanded', 'true');
  }
  return { open, close, refresh, isOpen: () => box !== null, holds: (node) => box !== null && node instanceof Node && box.contains(node) };
}

/** The first time she comes: who she is and what one can do with her. */
function createWelcome({ cat, picture, answer }) {
  let box = null;
  const close = () => { box?.remove(); box = null; };
  function open() {
    const data = cat.panel().welcome;
    if (!data || box) return;
    box = make('section', 'hello');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', data.title);
    const list = make('ul'), foot = make('div', 'answers');
    for (const { art, text } of data.lines) { const line = make('li'), frame = make('span'); frame.append(picture(art, 52, 40)); line.append(frame, text); list.append(line); }
    foot.append(button('glass', data.later.title, data.later.id, () => { close(); answer(false); }), button('glass main', data.show.title, data.show.id, () => { close(); answer(true); }));
    box.append(make('h2', '', data.title), list, foot);
    document.body.append(box);
  }
  return { open, close, isOpen: () => box !== null, holds: (node) => box !== null && node instanceof Node && box.contains(node) };
}
