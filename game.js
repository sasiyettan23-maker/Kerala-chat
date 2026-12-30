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
  if (avatar) {
    const down = (a, b) => keys[a] || keys[b] ? 1 : 0;
    let x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + joy.x;
    let f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + joy.y;
    const len = Math.hypot(x, f), moving = len > 0.1;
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
  camera.position.set(pos.x + Math.sin(yaw) * Math.cos(pitch) * 11, pos.y + 1 + Math.sin(pitch) * 11,
    pos.z + Math.cos(yaw) * Math.cos(pitch) * 11);
  camera.lookAt(pos.x, pos.y + 1.5, pos.z);
  sun.position.set(pos.x - 25, 18, pos.z + 10); sun.target.position.copy(pos);
  renderer.render(scene, camera);
})();// ===== പുതിയ 3D ക്യാരക്ടർ (ഫോട്ടോയിലെ ലുക്ക്) =====
function makeAvatar(p = {}) {
  const g = new THREE.Group();
  const bodyColor = p.color ? new THREE.Color(p.color) : 0x3b6e3f; // പച്ച വെസ്റ്റ്

  // മെറ്റീരിയലുകൾ
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c29f, roughness: 0.7 });
  const vestMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.8 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.8 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.8 });
  const sockMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x9e9e9e, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.8 });
  const glassFrameMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2c, metalness: 0.5, roughness: 0.3 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.9 });
  const lanternMetalMat = new THREE.MeshStandardMaterial({ color: 0x5a3d2b, metalness: 0.6, roughness: 0.4 });

  // 1. ശരീരം (ടോർസോ & പച്ച വെസ്റ്റ്)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.68, 16), vestMat);
  torso.position.y = 1.05;
  torso.castShadow = true;
  g.add(torso);

  // കോളറും ഷർട്ടും
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 16), shirtMat);
  collar.position.y = 1.4;
  g.add(collar);

  // 2. തല
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 24), skinMat);
  head.position.y = 1.85;
  head.castShadow = true;
  g.add(head);

  // മുടി
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.47, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.set(0, 1.9, -0.04);
  g.add(hair);

  // ചെവികൾ
  [-0.45, 0.45].forEach(x => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), skinMat);
    ear.position.set(x, 1.82, 0);
    g.add(ear);
  });

  // 3. ചാരനിറത്തിലുള്ള തൊപ്പി (Flat Cap)
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.49, 20, 14), capMat);
  capTop.scale.set(1.05, 0.48, 1.18);
  capTop.position.set(0, 2.22, -0.04);
  capTop.rotation.x = -0.15;
  capTop.castShadow = true;
  g.add(capTop);

  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.06, 18), capMat);
  capBrim.scale.set(1, 1, 0.65);
  capBrim.position.set(0, 2.13, 0.34);
  capBrim.rotation.x = 0.15;
  g.add(capBrim);

  // 4. കണ്ണുകളും വട്ടക്കണ്ണടയും
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x221a14 });
  [-0.17, 0.17].forEach(x => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), eyeWhiteMat);
    eye.position.set(x, 1.88, 0.39);
    g.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), pupilMat);
    pupil.position.set(x, 1.88, 0.46);
    g.add(pupil);

    // വട്ടക്കണ്ണട ഫ്രെയിം
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 10, 24), glassFrameMat);
    ring.position.set(x, 1.88, 0.46);
    g.add(ring);
  });

  // കണ്ണടയുടെ പാലം (bridge)
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8), glassFrameMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 1.89, 0.46);
  g.add(bridge);

  // മൂക്ക് & വായ്
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), skinMat);
  nose.position.set(0, 1.76, 0.45);
  g.add(nose);

  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 8, 16, Math.PI), new THREE.MeshBasicMaterial({ color: 0x7a3b3b }));
  mouth.position.set(0, 1.68, 0.42);
  mouth.rotation.z = Math.PI;
  g.add(mouth);

  // 5. കൈകൾ (ആനിമേഷനായി userData-ൽ സൂക്ഷിക്കുന്നു)
  const leftArm = new THREE.Group();
  leftArm.position.set(0.42, 1.32, 0);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 12), shirtMat);
  lSleeve.position.y = -0.1;
  const lHand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.42, 12), skinMat);
  lHand.position.y = -0.35;
  leftArm.add(lSleeve, lHand);

  // ഇടത് കയ്യിൽ വിളക്ക് (Lantern)
  const lantern = new THREE.Group();
  lantern.position.set(0, -0.62, 0.15);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.08, 12), lanternMetalMat);
  const lTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.1, 12), lanternMetalMat);
  lTop.position.y = 0.28;
  const lGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12),
    new THREE.MeshBasicMaterial({ color: 0xffd54f })
  );
  lGlass.position.y = 0.14;
  const lHandle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 8, 16, Math.PI), lanternMetalMat);
  lHandle.position.y = 0.31;
  // വിളക്കിന്റെ വെളിച്ചം
  const lLight = new THREE.PointLight(0xffb74d, 1.2, 6);
  lLight.position.y = 0.14;
  lantern.add(lBase, lTop, lGlass, lHandle, lLight);
  leftArm.add(lantern);
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(-0.42, 1.32, 0);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 12), shirtMat);
  rSleeve.position.y = -0.1;
  const rHand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.42, 12), skinMat);
  rHand.position.y = -0.35;
  rightArm.add(rSleeve, rHand);
  g.add(rightArm);

  // 6. കാലുകൾ (നിക്കർ, സോക്സ്, ബൂട്ട്സ്)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(0.18, 0.72, 0);
  const lShort = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.28, 12), shortsMat);
  lShort.position.y = -0.14;
  const lSock = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.3, 12), sockMat);
  lSock.position.y = -0.43;
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), bootMat);
  lBoot.position.set(0, -0.64, 0.05);
  leftLeg.add(lShort, lSock, lBoot);
  g.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(-0.18, 0.72, 0);
  const rShort = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.28, 12), shortsMat);
  rShort.position.y = -0.14;
  const rSock = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.3, 12), sockMat);
  rSock.position.y = -0.43;
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), bootMat);
  rBoot.position.set(0, -0.64, 0.05);
  rightLeg.add(rShort, rSock, rBoot);
  g.add(rightLeg);

  // 7. തോളിലെ ബാഗും ചുരുട്ടിയ പേപ്പറും
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.38), bagMat);
  bag.position.set(-0.4, 0.88, -0.1);
  bag.castShadow = true;
  g.add(bag);

  const paperRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.7 })
  );
  paperRoll.position.set(-0.4, 1.08, -0.22);
  paperRoll.rotation.x = -0.5;
  g.add(paperRoll);

  // ബാഗ് സ്ട്രാപ്പ്
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 8, 24), bagMat);
  strap.position.set(-0.02, 1.15, 0);
  strap.rotation.z = 0.65;
  strap.rotation.y = Math.PI / 2;
  g.add(strap);

  // ആനിമേഷനായി സേവ് ചെയ്യുന്നു
  g.userData = { leftArm, rightArm, leftLeg, rightLeg, wave: 0 };

  if (typeof setName === 'function') setName(g, p);
  if (typeof scene !== 'undefined') scene.add(g);
  return g;
}

