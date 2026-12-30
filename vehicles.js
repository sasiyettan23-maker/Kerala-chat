// ===== PASTE YOUR FIREBASE CONFIG HERE (needed only for Google login) =====
const firebaseConfig = { apiKey: "PASTE_HERE", authDomain: "PASTE_HERE", projectId: "PASTE_HERE", appId: "PASTE_HERE" };

const $ = id => document.getElementById(id);
const socket = io();
const others = {};
const myFriends = new Map(); // ഫ്രണ്ട് ലിസ്റ്റ് സൂക്ഷിക്കാൻ
let me, avatar, peer, micStream, joined = false;
let yaw = 0, pitch = 0.45, vy = 0, joy = { x: 0, y: 0 };
const keys = {};

// ----- Login -----
if (firebaseConfig.apiKey !== 'PASTE_HERE') firebase.initializeApp(firebaseConfig);
$('google').onclick = async () => {
  if (!firebase.apps.length) return alert('Add your Firebase config in game.js first, or play as guest.');
  try {
    const { user } = await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
    if (user.photoURL) { $('pic').src = user.photoURL; $('pic').hidden = false; }
    start(user.displayName || 'Friend');
  } catch (e) { alert('Google sign-in failed: ' + e.message); }
};
$('guest').onclick = () => start($('nick').value.trim() || 'Guest' + Math.floor(Math.random() * 999));

function start(name) {
  me = { name: name.slice(0, 20), color: $('color').value, style: $('style').value, district: 'Ernakulam' };
  avatar = makeAvatar(me); avatar.position.set(0, 0, 6); avatar.rotation.y = Math.PI;
  $('start').hidden = true; $('hud').hidden = false; showMe();
  joined = true; join();
  nipplejs.create({ zone: $('joy'), mode: 'static', position: { left: '80px', bottom: '75px' }, size: 110 })
    .on('move', (e, d) => joy = d.vector).on('end', () => joy = { x: 0, y: 0 });
  startPeer(); // receives others even while your mic is off
}
const showMe = () => $('me').textContent = `${me.name} (${me.district})`;

// ----- Multiplayer -----
function join() {
  socket.emit('join', me);
  socket.emit('state', { x: avatar.position.x, z: avatar.position.z, peer: me.peer });
}
socket.on('connect', () => {
  Object.keys(others).forEach(remove);
  myFriends.clear();
  if (joined) join();
});
function add(p) {
  if (p.id === socket.id || others[p.id]) return;
  const a = makeAvatar(p); a.position.set(p.x, p.y, p.z);
  others[p.id] = { p, a }; call(others[p.id]);
}
function remove(id) {
  const o = others[id];
  if (!o) return;
  scene.remove(o.a); o.call?.close(); o.incoming?.close(); o.audio?.remove(); delete others[id];
  myFriends.delete(id);
}
socket.on('players', list => list.forEach(add));
socket.on('joined', add);
socket.on('left', remove);
socket.on('count', n => $('count').textContent = n + ' online');
socket.on('state', p => {
  const o = others[p.id];
  if (!o) return;
  const changed = o.p.district !== p.district, newPeer = o.p.peer !== p.peer;
  o.p = p;
  if (changed) setName(o.a, p);
  if (newPeer) call(o);
});
socket.on('wave', id => { if (others[id]) others[id].a.userData.wave = 2; });

// ----- ഫ്രണ്ട് ലിസ്റ്റ് (Friends List UI & Logic) -----
$('count').style.cursor = 'pointer';
$('count').onclick = () => showFriendsModal();

function showFriendsModal() {
  $('mapTitle').textContent = 'ഓൺലൈൻ & ഫ്രണ്ട്സ്';
  const list = $('list');
  list.replaceChildren();

  // 1. ഫ്രണ്ട്സ് വിഭാഗം
  if (myFriends.size > 0) {
    const h = document.createElement('div');
    h.textContent = '⭐ എന്റെ ഫ്രണ്ട്സ്';
    h.style.cssText = 'font-weight:bold; margin:8px 0 4px; color:#2e7d32;';
    list.append(h);
    myFriends.forEach((f, id) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; background:#f0f8f0; padding:6px 8px; border-radius:8px;';
      const info = document.createElement('span');
      info.textContent = `${f.name} (${f.district || ''})`;
      const btns = document.createElement('div');
      btns.style.cssText = 'display:flex; gap:4px;';
      
      const goBtn = document.createElement('button');
      goBtn.textContent = 'Go';
      goBtn.style.cssText = 'padding:4px 8px; margin:0; font-size:12px;';
      goBtn.onclick = () => {
        const o = others[id];
        if (o) {
          avatar.position.set(o.p.x + 1.5, o.p.y, o.p.z + 1.5);
          vy = 0; me.district = o.p.district;
          setName(avatar, me); showMe(); $('modal').hidden = true;
          socket.emit('state', { x: avatar.position.x, y: 0, z: avatar.position.z, district: me.district });
        }
      };

      const rmBtn = document.createElement('button');
      rmBtn.textContent = '✕';
      rmBtn.style.cssText = 'padding:4px 8px; margin:0; font-size:12px; background:#c62828;';
      rmBtn.onclick = () => { socket.emit('friend_remove', id); };

      btns.append(goBtn, rmBtn);
      row.append(info, btns);
      list.append(row);
    });
  }

  // 2. മറ്റുള്ള കളിക്കാർ
  const otherList = Object.values(others);
  const h2 = document.createElement('div');
  h2.textContent = `👥 ഓൺലൈനിലുള്ളവർ (${otherList.length})`;
  h2.style.cssText = 'font-weight:bold; margin:10px 0 4px;';
  list.append(h2);

  if (otherList.length === 0) {
    const empty = document.createElement('div');
    empty.textContent = 'വേറെ ആരും ഓൺലൈനിലില്ല.';
    empty.style.cssText = 'opacity:0.7; font-size:14px;';
    list.append(empty);
  } else {
    otherList.forEach(({ p }) => {
      if (myFriends.has(p.id)) return;
      const row = document.createElement('div');
      row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; background:#fff; padding:6px 8px; border-radius:8px;';
      const info = document.createElement('span');
      info.textContent = `${p.name} (${p.district || ''})`;
      const addBtn = document.createElement('button');
      addBtn.textContent = '+ Add';
      addBtn.style.cssText = 'padding:4px 10px; margin:0; font-size:12px;';
      addBtn.onclick = () => {
        socket.emit('friend_request', p.id);
        addBtn.textContent = 'Sent';
        addBtn.disabled = true;
      };
      row.append(info, addBtn);
      list.append(row);
    });
  }

  $('modal').hidden = false;
}

socket.on('friend_request', ({ fromId, fromName }) => {
  if (confirm(`${fromName} നിങ്ങൾക്ക് ഫ്രണ്ട് റിക്വസ്റ്റ് അയച്ചിട്ടുണ്ട്. സ്വീകരിക്കണോ?`)) {
    socket.emit('friend_accept', fromId);
  }
});

socket.on('friend_added', f => {
  myFriends.set(f.id, f);
  alert(`${f.name} ഇപ്പോൾ നിങ്ങളുടെ ഫ്രണ്ടാണ്!`);
  if (!$('modal').hidden && $('mapTitle').textContent === 'ഓൺലൈൻ & ഫ്രണ്ട്സ്') showFriendsModal();
});

socket.on('friend_removed', id => {
  myFriends.delete(id);
  if (!$('modal').hidden && $('mapTitle').textContent === 'ഓൺലൈൻ & ഫ്രണ്ട്സ്') showFriendsModal();
});

// ----- Chat and emoji -----
function pop(target, text) {
  const s = label(text.length > 28 ? text.slice(0, 27) + '…' : text, 0.8);
  s.position.y = 3.3; target.add(s); setTimeout(() => target.remove(s), 3500);
}
socket.on('chat', ({ id, text }) => {
  const who = id === socket.id ? { p: me, a: avatar } : others[id];
  if (!who) return;
  const line = document.createElement('div'); line.textContent = `${who.p.name}: ${text}`;
  $('log').append(line); $('log').scrollTop = 1e6; pop(who.a, text);
});
['👋', '😂', '❤️', '☕', '🌴'].forEach(e => {
  const b = document.createElement('button'); b.textContent = e;
  b.onclick = () => socket.emit('chat', e); $('emojis').append(b);
});
$('msg').onkeydown = e => {
  if (e.key === 'Enter' && $('msg').value.trim()) { socket.emit('chat', $('msg').value.trim()); $('msg').value = ''; }
};
$('chatBtn').onclick = () => $('panel').hidden = !$('panel').hidden;
const wave = () => { avatar.userData.wave = 2; socket.emit('wave'); };
$('waveBtn').onclick = wave;

// ----- Proximity voice -----
function call(o) {
  if (!micStream || !o.p.peer || !peer?.open) return;
  o.call?.close(); o.call = peer.call(o.p.peer, micStream);
}
function hear(c) {
  c.on('stream', stream => {
    const o = Object.values(others).find(o => o.p.peer === c.peer);
    if (!o) return setTimeout(() => c.open && c.emit('stream', stream), 1000);
    o.audio?.remove(); o.incoming = c;
    o.audio = Object.assign(document.createElement('audio'), { srcObject: stream, autoplay: true, volume: 0 });
    document.body.append(o.audio); o.audio.play().catch(() => {});
  });
}
async function getMic() {
  const on = micStream ? micStream.getAudioTracks()[0].enabled : true;
  try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { micStream = null; showMic(); return alert('Please allow microphone access.'); }
  const track = micStream.getAudioTracks()[0];
  track.enabled = on;
  track.onended = showMic; // the phone took the mic away
  showMic(); callAll();
}
function showMic() {
  const track = micStream?.getAudioTracks()[0];
  $('mic').textContent = track?.enabled && track.readyState === 'live' ? '🎙️ Mic on' : '🔇 Mic off';
}
$('mic').onclick = () => {
  const track = micStream?.getAudioTracks()[0];
  if (!track || track.readyState !== 'live') return getMic();
  track.enabled = !track.enabled; showMic();
};

// ----- Voice recovery -----
const callAll = () => Object.values(others).forEach(call);
function startPeer() {
  peer = new Peer();
  peer.on('open', id => { me.peer = id; socket.emit('state', { peer: id }); callAll(); });
  peer.on('call', c => { c.answer(); hear(c); });
  peer.on('error', e => console.log('Voice error:', e.type));
}
function checkVoice() {
  if (!peer) return;
  if (peer.destroyed) return startPeer();
  if (peer.disconnected) return peer.reconnect();
  for (const o of Object.values(others)) {
    const state = o.call?.peerConnection?.connectionState;
    if (!o.call || !o.call.peerConnection || state === 'failed' || state === 'closed') call(o);
  }
}
setInterval(checkVoice, 5000);
// Phones block sound until you touch the screen
const playAll = () => document.querySelectorAll('audio').forEach(a => a.play().catch(() => {}));
addEventListener('pointerdown', playAll, true);
// Coming back after locking the phone or switching apps
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !peer) return;
  checkVoice(); playAll();
  if (micStream) getMic();
});

// ----- Ambient bird chirps -----
let birds;
$('sound').onclick = () => {
  if (birds) { clearInterval(birds.timer); birds.ctx.close(); birds = null; }
  else {
    const ctx = new AudioContext();
    const timer = setInterval(() => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.frequency.setValueAtTime(2000 + Math.random() * 1500, t);
      o.frequency.exponentialRampToValueAtTime(3500, t + 0.15);
      g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
    }, 900);
    birds = { ctx, timer };
  }
  $('sound').textContent = birds ? 'Sounds on' : 'Sounds off';
};

// ----- Compass: districts, then places -----
function listButton(text, action) {
  const btn = document.createElement('button'); btn.textContent = text; btn.onclick = action;
  $('list').append(btn);
}
function showDistricts() {
  $('mapTitle').textContent = 'ജില്ലകൾ'; $('list').replaceChildren();
  DISTRICTS.forEach(d => listButton(d.ml, () => showPlaces(d)));
}
function showPlaces(d) {
  $('mapTitle').textContent = d.ml; $('list').replaceChildren();
  d.places.forEach(p => listButton(p.ml, () => teleport(d, p)));
  listButton('⬅ തിരികെ', showDistricts);
}
function teleport(d, p) {
  avatar.position.set(p.x, 0, p.z); vy = 0; yaw = 0; me.district = d.name;
  setName(avatar, me); showMe(); $('modal').hidden = true;
  socket.emit('state', { x: p.x, y: 0, z: p.z, district: d.name });
}
$('mapBtn').onclick = () => { showDistricts(); $('modal').hidden = false; };
$('close').onclick = () => $('modal').hidden = true;

// ----- Controls -----
const jump = () => { if (avatar && avatar.position.y === 0) vy = 7; };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); jump(); }
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
const el = renderer.domElement;
let drag;
el.onpointerdown = e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); };
el.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;
  yaw -= (e.clientX - drag.x) * 0.006;
  pitch = Math.min(1.2, Math.max(0.15, pitch + (e.clientY - drag.y) * 0.004));
  drag.x = e.clientX; drag.y = e.clientY;
};
el.onpointerup = el.onpointercancel = () => drag = null;
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// ----- Game loop -----
const clock = new THREE.Clock();
let sent = 0, last = '';
(function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  animateWorld(t);
  const pos = avatar ? avatar.position : new THREE.Vector3(0, 0, 6);
  let moving = false;
  if (avatar) {
    const down = (a, b) => keys[a] || keys[b] ? 1 : 0;
    let x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + joy.x;
    let f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + joy.y;
    const len = Math.hypot(x, f);
    moving = len > 0.1;
    if (moving) {
      if (len > 1) { x /= len; f /= len; }
      const dx = (x * Math.cos(yaw) - f * Math.sin(yaw)) * 7 * dt;
      const dz = (-x * Math.sin(yaw) - f * Math.cos(yaw)) * 7 * dt;
      pos.x = Math.min(88, Math.max(-88, pos.x + dx));
      pos.z = Math.min(425, Math.max(-490, pos.z + dz));
      avatar.rotation.y = Math.atan2(dx, dz);
    }
    vy -= 20 * dt; pos.y = Math.max(0, pos.y + vy * dt); if (!pos.y) vy = 0;
    animateAvatar(avatar, t, moving, dt);
    const now = [pos.x, pos.y, pos.z, avatar.rotation.y].map(n => +n.toFixed(2));
    if (t - sent > 0.1 && String(now) !== last) {
      sent = t; last = String(now);
      socket.emit('state', { x: now[0], y: now[1], z: now[2], r: now[3] });
    }
  }
  for (const { p, a, audio } of Object.values(others)) {
    const target = new THREE.Vector3(p.x, p.y, p.z), dist = a.position.distanceTo(target);
    dist > 15 ? a.position.copy(target) : a.position.lerp(target, 0.2);
    a.rotation.y = p.r;
    animateAvatar(a, t, dist > 0.1, dt);
    if (audio) audio.volume = Math.max(0, Math.min(1, (18 - a.position.distanceTo(pos)) / 14));
  }

  // വാഹനമോ ക്യാരക്ടറോ തിരിയുമ്പോൾ ക്യാമറ പിന്നിൽ തന്നെ നിർത്താൻ
  if (avatar && moving && !drag) {
    let targetYaw = avatar.rotation.y + Math.PI;
    let diff = targetYaw - yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    yaw += diff * 0.08;
  }

  camera.position.set(pos.x + Math.sin(yaw) * Math.cos(pitch) * 11, pos.y + 1 + Math.sin(pitch) * 11,
    pos.z + Math.cos(yaw) * Math.cos(pitch) * 11);
  camera.lookAt(pos.x, pos.y + 1.5, pos.z);
  sun.position.set(pos.x - 25, 18, pos.z + 10); sun.target.position.copy(pos);
  renderer.render(scene, camera);
})();
