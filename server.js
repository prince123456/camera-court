// Tiny static server. Browsers only allow camera access on localhost or https,
// so the games can't be opened by double-clicking index.html.
const http = require('http'), fs = require('fs'), path = require('path');
const { exec } = require('child_process');
const PORT = process.env.PORT || 5178;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const url = `http://localhost:${PORT}`;
const open = () => process.argv.includes('--open') && exec(`start "" "${url}"`);

http.createServer((req, res) => {
  // Cloudflare says which scheme the visitor used; the camera only works over https.
  if (req.headers['x-forwarded-proto'] === 'http') { res.writeHead(301, { Location: `https://${req.headers.host}${req.url}` }); return res.end(); }
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (p === '/') p = '/index.html';
  const file = path.join(__dirname, p);
  const type = TYPES[path.extname(file)];
  if (!file.startsWith(__dirname + path.sep) || !type) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).on('error', e => {
  if (e.code === 'EADDRINUSE') { console.log(`Already running at ${url}`); open(); }
  else throw e;
}).listen(PORT, '127.0.0.1', () => { console.log(`Camera Court is running at ${url}\nClose this window to stop it.`); open(); });
