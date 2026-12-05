const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const root = __dirname;

const mime = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json',
  '.png':'image/png', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.wasm':'application/wasm'
};

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  // 优先在 public/ 目录找，找不到再回退到项目根目录（用于 node_modules）
  let filePath = path.normalize(path.join(root, 'public', url));
  if (!fs.existsSync(filePath)) {
    filePath = path.normalize(path.join(root, url));
  }
  if (!filePath.startsWith(root)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

// ---------------- 局域网对战：房间 + 主机权威 ----------------
const wss = new WebSocketServer({ server });
const rooms = new Map();

function genCode() {
  let c;
  do { c = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(c));
  return c;
}
function send(ws, obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

wss.on('connection', (ws) => {
  ws.roomCode = null;
  ws.role = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'create') {
      const code = genCode();
      rooms.set(code, { host: ws, client: null, state: null });
      ws.roomCode = code; ws.role = 'host';
      send(ws, { type: 'created', code });
      return;
    }

    if (msg.type === 'join') {
      const room = rooms.get(String(msg.code));
      if (!room) return send(ws, { type: 'error', message: '房间不存在' });
      if (room.client) return send(ws, { type: 'error', message: '房间已满' });
      room.client = ws;
      ws.roomCode = String(msg.code); ws.role = 'client';
      send(ws, { type: 'joined', code: ws.roomCode });
      send(room.host, { type: 'peer-joined' });
      return;
    }

    if (msg.type === 'state' && ws.role === 'host') {
      const room = rooms.get(ws.roomCode);
      if (room) send(room.client, msg);
      return;
    }
    if (msg.type === 'input' && ws.role === 'client') {
      const room = rooms.get(ws.roomCode);
      if (room) send(room.host, msg);
      return;
    }
    if (msg.type === 'control') {
      const room = rooms.get(ws.roomCode);
      if (!room) return;
      if (ws.role === 'host') send(room.client, msg);
      else send(room.host, msg);
      return;
    }
  });

  ws.on('close', () => {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    if (room.host === ws) { send(room.client, { type: 'peer-left' }); rooms.delete(ws.roomCode); }
    else if (room.client === ws) { room.client = null; send(room.host, { type: 'peer-left' }); }
  });
});

server.listen(PORT, () => {
  console.log('Server running: http://localhost:' + PORT);
});
