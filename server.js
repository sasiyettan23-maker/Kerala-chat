const express = require('express');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server);
// Game files sit next to server.js. Only these are sent to players.
const path = require('path');
for (const f of ['index.html', 'style.css', 'world.js', 'game.js', 'wardrobe.js', 'vehicles.js', 'extras.js', 'models.js'])
  app.get(f === 'index.html' ? ['/', '/index.html'] : '/' + f, (req, res) => res.sendFile(path.join(__dirname, f)));

const players = {};
const friends = {}; // ഓരോ സോക്കറ്റ് ഐഡിയുടെയും ഫ്രണ്ട് ലിസ്റ്റ് സൂക്ഷിക്കാൻ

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

const cleanRide = r => r && typeof r === 'object' ? { type: str(r.type, 8), color: str(r.color, 7), spot: num(r.spot) } : null;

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
    friends[socket.id] = new Set(); // പുതിയ കളിക്കാരന് ഒഴിഞ്ഞ ഫ്രണ്ട് ലിസ്റ്റ് ഉണ്ടാക്കുന്നു
    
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

  // --- ഫ്രണ്ട് ലിസ്റ്റ് ഇവന്റുകൾ (Friends List Events) ---
  
  // 1. ഫ്രണ്ട് റിക്വസ്റ്റ് അയക്കാൻ
  socket.on('friend_request', targetId => {
    const from = players[socket.id];
    if (!from || !players[targetId] || socket.id === targetId) return;
    io.to(targetId).emit('friend_request', { fromId: socket.id, fromName: from.name });
  });

  // 2. ഫ്രണ്ട് റിക്വസ്റ്റ് സ്വീകരിക്കാൻ
  socket.on('friend_accept', requesterId => {
    const me = players[socket.id];
    const reqPlayer = players[requesterId];
    if (!me || !reqPlayer) return;

    friends[socket.id].add(requesterId);
    friends[requesterId].add(socket.id);

    // ഇരുവരെയും വിവരം അറിയിക്കുന്നു
    socket.emit('friend_added', { id: requesterId, name: reqPlayer.name, district: reqPlayer.district });
    io.to(requesterId).emit('friend_added', { id: socket.id, name: me.name, district: me.district });
  });

  // 3. ഫ്രണ്ട് ലിസ്റ്റിൽ നിന്ന് ഒഴിവാക്കാൻ
  socket.on('friend_remove', targetId => {
    if (friends[socket.id]) friends[socket.id].delete(targetId);
    if (friends[targetId]) friends[targetId].delete(socket.id);
    
    socket.emit('friend_removed', targetId);
    if (players[targetId]) io.to(targetId).emit('friend_removed', socket.id);
  });

  // 4. കളിക്കാരൻ ഇറങ്ങുമ്പോൾ
  socket.on('disconnect', () => {
    // മറ്റുള്ളവരുടെ ഫ്രണ്ട് ലിസ്റ്റിൽ നിന്ന് ഒഴിവാക്കാൻ അറിയിക്കുന്നു
    if (friends[socket.id]) {
      for (const fid of friends[socket.id]) {
        if (friends[fid]) friends[fid].delete(socket.id);
        io.to(fid).emit('friend_removed', socket.id);
      }
      delete friends[socket.id];
    }

    delete players[socket.id];
    io.emit('left', socket.id);
    io.emit('count', Object.keys(players).length);
  });
});

server.listen(process.env.PORT || 3000, () => console.log('Running on http://localhost:3000'));
