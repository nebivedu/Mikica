import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIcons } from './icon.mjs';
import { buildSounds } from './sounds.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMPORT = /^import\s*\{[^}]*\}\s*from\s*'(\.\/[^']+)';\n/gm;

/** Joins the modules into one plain script, since JavaScriptCore on the Mac loads scripts, not modules. */
export function bundle(entry) {
  const order = [];
  const visit = (file, trail) => {
    if (order.some((item) => item.file === file)) return;
    if (trail.includes(file)) throw new Error(`Circular import: ${[...trail, file].map((name) => path.basename(name)).join(' > ')}`);
    const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    for (const [, name] of text.matchAll(IMPORT)) visit(path.resolve(path.dirname(file), name), [...trail, file]);
    order.push({ file, text });
  };
  visit(entry, []);
  const owners = new Map();
  for (const { file, text } of order) {
    for (const [, name] of text.matchAll(/^(?:export )?(?:const|let|function|class) \*?([A-Za-z_$][\w$]*)/gm)) {
      if (owners.has(name)) throw new Error(`${name} is declared in ${path.basename(owners.get(name))} and ${path.basename(file)}`);
      owners.set(name, file);
    }
  }
  const body = order.map(({ file, text }) => `// ${path.basename(file)}\n${text.replace(IMPORT, '').replace(/^export \{[^}]*\};\n/gm, '').replace(/^export /gm, '')}`).join('\n');
  if (/^(import|export)\b/m.test(body)) throw new Error('An import or export was left in the bundle');
  return `(function () {\n'use strict';\n${body}\nglobalThis.Mikica = { create };\n})();\n`;
}

/** One page that needs nothing else, with the engine, the sounds and the given scripts of a folder inside. */
function pageOf(folder, scripts, script, sounds) {
  const read = (name) => fs.readFileSync(path.join(root, folder, name), 'utf8').replace(/\r\n/g, '\n').replace(/^export /gm, '');
  const data = Object.fromEntries(Object.entries(sounds).map(([name, wav]) => [name, wav.toString('base64')]));
  const page = `(function () {\n'use strict';\nconst SOUNDS = ${JSON.stringify(data)};\n${scripts.map(read).join('\n')}})();`;
  return read('template.html').replace('/*STYLE*/', () => read('page.css')).replace('/*MIKICA*/', () => script).replace('/*PAGE*/', () => page);
}

function main() {
  const dist = path.join(root, 'dist');
  fs.mkdirSync(path.join(dist, 'sounds'), { recursive: true });
  const script = bundle(path.join(root, 'src', 'index.js'));
  fs.writeFileSync(path.join(dist, 'mikica.js'), script);
  const sounds = buildSounds();
  for (const [name, wav] of Object.entries(sounds)) fs.writeFileSync(path.join(dist, 'sounds', `${name}.wav`), wav);
  fs.mkdirSync(path.join(dist, 'Mikica.iconset'), { recursive: true });
  for (const [name, png] of Object.entries(buildIcons())) fs.writeFileSync(path.join(dist, 'Mikica.iconset', name), png);
  const html = pageOf('preview', ['panel.js', 'page.js'], script, sounds);
  fs.writeFileSync(path.join(dist, 'Mikica preview.html'), html);
  fs.writeFileSync(path.join(dist, 'Mikica clips.html'), pageOf('demo', ['scenes.js', 'stage.js', 'page.js'], script, sounds));
  process.stdout.write(`mikica.js ${(script.length / 1024).toFixed(0)} KB, preview ${(html.length / 1024).toFixed(0)} KB, ${Object.keys(sounds).length} sounds\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
