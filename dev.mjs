import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { GET } from './api/roblox.mjs';
import { POST } from './api/invoice.mjs';

const port = Number(process.env.PORT || 4321);
const origin = 'http://127.0.0.1:' + port;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname === '/api/invoice') {
      if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
      const result = await POST(new Request(url, {
        method: 'POST', body: req, duplex: 'half', headers: req.headers,
      }));
      res.writeHead(result.status, Object.fromEntries(result.headers));
      return res.end(await result.text());
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    }
    if (url.pathname === '/api/roblox') {
      const result = await GET(new Request(url));
      res.writeHead(result.status, Object.fromEntries(result.headers));
      return res.end(await result.text());
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const type = types[extname(path)];
    if (!type || !/^\/(assets\/)?[a-z0-9_-]+\.[a-z0-9]+$/i.test(path)) {
      return res.writeHead(404).end('Not found');
    }
    const file = await readFile(new URL('./public' + path, import.meta.url));
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(file);
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Bib_Bux • ' + origin));
