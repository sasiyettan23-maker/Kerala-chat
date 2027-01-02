const express = require('express');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server);
// Game files sit next to server.js. Only these are sent to players.
const path = require('path');
const crypto = require('crypto');
for (const f of ['index.html', 'style.css', 'world.js', 'game.js', 'wardrobe.js', 'vehicles.js', 'extras.js', 'models.js', 'friends.js', 'battery.js', 'upgrades.js', 'village.js'])
  app.get(f === 'index.html' ? ['/', '/index.html'] : '/' + f, (req, res) => res.sendFile(path.join(__dirname, f)));

const players = {};
const tags = {};  // സോക്കറ്റ് ഐഡി -> കളിക്കാരൻ്റെ സ്ഥിരം ഐഡി
const asked = {}; // ആർക്ക് ആരുടെ റിക്വസ്റ്റ് വന്നു

const str = (v, n) => String(v ?? '').slice(0, n);
const num = v => Number.isFinite(v) ? v : 0;

// Accept only the style settings we know about
function cleanLook(l) {
  if (!l || typeof l !== 'object') return undefined;
  const out = { guitar: !!l.guitar };
  for (const k of ['top', 'bottom', 'bottomColor', 'shirt', 'head', 'headColor', 'glasses', 'gender', 'bag', 'bagColor', 'hair', 'moustache', 'beard'])
    if (l[k] !== undefined) out[k] = str(l[k], 10);
  return out;
}

const cleanRide = r => r && typeof r === 'object' ? { type: str(r.type, 8), color: str(r.color, 7), spot: num(r.spot), host: r.host ? str(r.host, 40) : undefined } : null;

const cleanDrop = d => d && typeof d === 'object' ? { spot: num(d.spot), x: num(d.x), z: num(d.z), r: num(d.r) } : null;

io.on('connection', socket => {
  socket.on('join', d => {
    const p = players[socket.id] = { 
      id: socket.id, 
      name: str(d?.name, 20) || 'Guest',
      color: str(d?.color, 7), 
      style: str(d?.style, 10), 
      district: str(d?.district, 30),
      look: cleanLook(d?.look), 
      ride: cleanRide(d?.ride), 
      drop: cleanDrop(d?.drop), 
      x: 0, y: 0, z: 6, r: 0, peer: null 
    };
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

  socket.on('look', l => {
    const p = players[socket.id];
    if (!p) return;
    p.look = cleanLook(l);
    socket.broadcast.emit('look', { id: socket.id, look: p.look });
  });

  socket.on('ride', r => {
    const p = players[socket.id];
    if (!p) return;
    p.ride = cleanRide(r?.ride);
    p.drop = cleanDrop(r?.drop);
    socket.broadcast.emit('state', p);
  });

  socket.on('wave', () => socket.broadcast.emit('wave', socket.id));
  socket.on('act', a => players[socket.id] && socket.broadcast.emit('act', { id: socket.id, kind: str(a?.kind, 6), name: str(a?.name, 10), target: str(a?.target, 40) }));

  // --- ഫ്രണ്ട്സ് ---
  const reply = (cb, v) => typeof cb === 'function' && cb(v);
  const toTag = (tag, event, data) => {
    for (const id in tags) if (tags[id] === tag) io.to(id).emit(event, data);
  };

  // ഓരോ കളിക്കാരനും സ്ഥിരമായ ഒരു ചെറിയ ഐഡി
  socket.on('hello', (key, cb) => {
    if (!players[socket.id]) return;
    tags[socket.id] = crypto.createHash('sha256').update(str(key, 128)).digest('hex').slice(0, 8);
    reply(cb, tags[socket.id]);
  });

  socket.on('friend_search', (q, cb) => {
    q = str(q, 20).trim().toLowerCase().replace(/^#/, '');
    if (!q) return reply(cb, []);
    const found = Object.values(players)
      .filter(p => tags[p.id] && tags[p.id] !== tags[socket.id] &&
        (p.name.toLowerCase().includes(q) || tags[p.id].startsWith(q)))
      .slice(0, 20)
      .map(p => ({ tag: tags[p.id], name: p.name }));
    reply(cb, found);
  });

  socket.on('friend_request', tag => {
    const mine = tags[socket.id];
    if (!mine || !players[socket.id] || tag === mine) return;
    (asked[tag] ||= new Set()).add(mine);
    toTag(tag, 'friend_request', { tag: mine, name: players[socket.id].name });
  });

  socket.on('friend_accept', tag => {
    const mine = tags[socket.id];
    if (!mine || !asked[mine]?.has(tag)) return;
    const other = Object.keys(tags).find(id => tags[id] === tag);
    if (!other) return;
    asked[mine].delete(tag);
    socket.emit('friend_added', { tag, name: players[other].name });
    toTag(tag, 'friend_added', { tag: mine, name: players[socket.id].name });
  });

  socket.on('friend_remove', tag => tags[socket.id] && toTag(tag, 'friend_removed', tags[socket.id]));

  socket.on('friend_status', (list, cb) => {
    const out = {};
    const want = new Set(Array.isArray(list) ? list.slice(0, 200) : []);
    for (const id in tags) if (want.has(tags[id])) out[tags[id]] = { sid: id, name: players[id].name };
    reply(cb, out);
  });

  // 4. കളിക്കാരൻ ഇറങ്ങുമ്പോൾ
  socket.on('disconnect', () => {
    delete tags[socket.id];
    delete players[socket.id];
    io.emit('left', socket.id);
    io.emit('count', Object.keys(players).length);
  });
});

server.listen(process.env.PORT || 3000, () => console.log('Running on http://localhost:3000'));
