/** The panel of the preview: how she is, a page of pictures for every group, and the settings. */
function createPanel({ cat, picture, isHidden, choose, take }) {
  let box = null, page = 'feed', drawn = '', wanted = { x: 0, y: 0 };
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (className, text, act) => { const node = make('button', className, text); node.type = 'button'; node.addEventListener('click', act); return node; };
  const pick = (id, hand) => { choose(id); if (hand) close(); else setTimeout(refresh, 60); }; // with something in the hand, the panel would only be in the way

  /** A picture that is clicked to choose it or pulled out to put it somewhere. */
  function tile({ id, title, art, checked, drag, hand }) {
    const node = button('tile', undefined, () => { if (!node.pulled) pick(id, hand); node.pulled = false; });
    const frame = make('span');
    frame.append(picture(art, 68, 54));
    node.append(frame, make('b', '', title));
    node.lastChild.style.fontWeight = 400;
    node.dataset.id = id;
    if (checked) node.setAttribute('aria-pressed', 'true');
    if (!drag) return node;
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
    return node;
  }

  function settingsPage(settings) {
    const all = [];
    for (const { title, items } of settings.rows) {
      const row = make('div', 'choice'), line = make('div');
      for (const item of items) { const node = button('', item.title, () => pick(item.id)); node.setAttribute('aria-pressed', String(item.checked)); line.append(node); }
      row.append(make('label', '', title), line);
      all.push(row);
    }
    for (const { id, title, checked } of settings.switches.filter((item) => !item.id.startsWith('app.'))) {
      const row = button('row', title, () => pick(id));
      row.setAttribute('role', 'switch'); row.setAttribute('aria-checked', String(checked)); row.append(make('u'));
      all.push(row);
    }
    for (const { id, title, other } of settings.actions.filter((item) => !item.id.startsWith('app.') || item.id === 'app.hide')) all.push(button('row', id === 'app.hide' && isHidden() ? other : title, () => pick(id)));
    return all;
  }

  function draw(data) {
    const about = make('div', 'about'), face = make('div', 'face'), text = make('div'), name = make('h2', '', data.name), needs = make('dl', 'needs');
    face.append(picture(data.face, 84, 70));
    name.append(make('span', '', data.mood));
    for (const { title, hearts, low, text: spoken } of data.needs) {
      const one = make('div', low ? 'low' : ''), row = make('dd');
      row.setAttribute('role', 'img'); row.setAttribute('aria-label', spoken);
      row.append(...hearts.map((art) => picture(art, 14, 14)));
      one.append(make('dt', '', title), row); needs.append(one);
    }
    const mute = button('mute', undefined, () => pick(data.mute.id));
    mute.title = data.mute.title; mute.setAttribute('aria-label', data.mute.title); mute.append(picture(data.mute.art, 20, 14));
    text.append(name, needs); about.append(face, text, mute);
    const pages = make('div', 'pages'), tabs = make('div', 'tabs'), body = make('div', 'page');
    tabs.setAttribute('role', 'tablist');
    for (const { id, title } of [...data.tabs, { id: 'settings', title: data.settings.title }]) {
      const tab = button('', title, () => { page = id; refresh(); });
      tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', String(id === page));
      tabs.append(tab);
    }
    const now = data.tabs.find(({ id }) => id === page);
    if (now) {
      const tiles = make('div', 'tiles');
      tiles.append(...now.items.map(tile));
      body.append(tiles);
      if (now.hint) body.append(make('p', 'hint', now.hint));
    } else body.append(...settingsPage(data.settings));
    pages.append(tabs, body);
    box.replaceChildren(about, pages);
  }

  /** Draws the panel again, but only when something on it has changed. */
  function refresh() {
    if (!box || box.classList.contains('away')) return;
    const data = cat.panel(), key = JSON.stringify([data, page, isHidden()]);
    if (key === drawn) return;
    const down = box.querySelector('.page')?.scrollTop ?? 0, same = box.dataset.page === page;
    const focused = [...box.querySelectorAll('button')].indexOf(document.activeElement);
    drawn = key;
    draw(data);
    box.dataset.page = page;
    if (same) box.querySelector('.page').scrollTop = down;
    if (focused >= 0) box.querySelectorAll('button')[focused]?.focus({ preventScroll: true });
  }

  /** Where it was asked for, but never outside the page. */
  function place() {
    if (!box) return;
    const { width, height } = box.getBoundingClientRect();
    box.style.left = `${Math.max(6, Math.min(wanted.x, innerWidth - width - 6))}px`;
    box.style.top = `${Math.max(32, Math.min(wanted.y, innerHeight - height - 6))}px`;
  }
  addEventListener('resize', place);

  function close() { box?.remove(); box = null; drawn = ''; document.getElementById('status').setAttribute('aria-expanded', 'false'); }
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
