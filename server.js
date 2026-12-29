const express = require('express');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server, { maxHttpBufferSize: 1e5 });
app.use(express.static(__dirname + '/public'));

const players = {};
const ROOM = 'village', RANGE = 25;
const num = (v, max) => Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0;
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const color = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#888888';

io.on('connection', s => {
  let last = 0;
  s.on('join', d => {
    d = d || {};
    const p = players[s.id] = { id: s.id, name: str(d.name, 16) || 'Guest', district: str(d.district, 30),
      shirt: color(d.shirt), skin: color(d.skin), style: num(d.style, 3), x: num(d.x, 75), y: 0, z: num(d.z, 75), r: 0, e: 0 };
    s.join(ROOM);
    s.emit('init', Object.values(players).filter(o => o.id !== s.id));
    s.to(ROOM).emit('joined', p);
  });
  s.on('move', d => {
    const p = players[s.id];
    if (!p || !d) return;
    Object.assign(p, { x: num(d.x, 80), y: num(d.y, 20), z: num(d.z, 80), r: num(d.r, 10), e: num(d.e, 4) });
    s.to(ROOM).volatile.emit('moved', p);
  });
  s.on('chat', d => {
    const p = players[s.id], text = str(d && d.text, 200);
    if (!p || !text || Date.now() - last < 500) return;
    last = Date.now();
    const msg = { id: s.id, name: p.name, district: p.district, text, near: !!d.near };
    if (!msg.near) return io.to(ROOM).emit('chat', msg);
    for (const o of Object.values(players))
      if (Math.hypot(o.x - p.x, o.z - p.z) <= RANGE) io.to(o.id).emit('chat', msg);
  });
  // Voice chat: the server only introduces browsers to each other
  s.on('voice', () => s.to(ROOM).emit('voice', s.id));
  s.on('signal', d => d && players[s.id] && players[d.to] && io.to(d.to).emit('signal', { ...d, from: s.id }));
  s.on('disconnect', () => { delete players[s.id]; io.to(ROOM).emit('left', s.id); });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Open http://localhost:' + PORT));
