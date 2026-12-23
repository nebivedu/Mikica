import fs from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

/** Serves only the built preview page, on this computer. */
const page = fileURLToPath(new URL('../dist/Mikica preview.html', import.meta.url));
http.createServer((request, response) => {
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(fs.readFileSync(page));
}).listen(4173, '127.0.0.1');
