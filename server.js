const express = require('express');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server);
app.use(express.static('public'));

const players = {};
const str = (v, n) => String(v ?? '').slice(0, n);
const num = v => Number.isFinite(v) ? v : 0;

io.on('connection', socket => {
  socket.on('join', d => {
    const p = players[socket.id] = { id: socket.id, name: str(d?.name, 20) || 'Guest',
      color: str(d?.color, 7), style: str(d?.style, 10), district: str(d?.district, 30),
      x: 0, y: 0, z: 6, r: 0, peer: null };
    socket.emit('players', Object.values(players));
    socket.broadcast.emit('joined', p);
    io.emit('count', Object.keys(players).length);
  });
  // Position, district and voice ID updates
  socket.on('state', d => {
    const p = players[socket.id];
    if (!p || !d) return;
    for (const k of ['x', 'y', 'z', 'r']) if (k in d) p[k] = num(d[k]);
    if (d.district) p.district = str(d.district, 30);
    if (d.peer) p.peer = str(d.peer, 60);
    socket.broadcast.emit('state', p);
  });
  socket.on('chat', t => players[socket.id] && io.emit('chat', { id: socket.id, text: str(t, 120) }));
  socket.on('wave', () => socket.broadcast.emit('wave', socket.id));
  socket.on('disconnect', () => {
    delete players[socket.id];
    io.emit('left', socket.id);
    io.emit('count', Object.keys(players).length);
  });
});
server.listen(process.env.PORT || 3000, () => console.log('Running on http://localhost:3000'));
