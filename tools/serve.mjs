import fs from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

/** Serves one built page, on this computer only: node tools/serve.mjs [preview | clips] [port] */
const [, , name = 'preview', port = '4173'] = process.argv;
if (!['preview', 'clips'].includes(name)) throw new Error(`There is no page called ${name}`);
const page = fileURLToPath(new URL(`../dist/Mikica ${name}.html`, import.meta.url));
http.createServer((request, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(fs.readFileSync(page));
}).listen(Number(port), '127.0.0.1');
