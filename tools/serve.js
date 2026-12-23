// Serves app/ on http://localhost:8719 for the desktop preview (node tools/serve.js). Local only.
// The GitHub version (tools/build-dev.js) is at /dev/, with its updates from out/dev/updates at /updates/.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const app = path.join(__dirname, '..', 'app'), dev = path.join(__dirname, '..', 'out', 'dev');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const root = url.startsWith('/dev/') ? path.join(dev, 'app') : url.startsWith('/updates/') ? path.join(dev, 'updates') : app;
  const p = path.normalize(root === app ? url : url.replace(/^\/\w+\//, '')).replace(/^([/\\])+/, '');
  const file = path.join(root, p && p !== '.' ? p : 'index.html');
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(8719, '127.0.0.1', () => console.log('http://localhost:8719/'));
