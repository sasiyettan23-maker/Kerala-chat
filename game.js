
// ===== FIREBASE CONFIGURATION =====
const firebaseConfig = {
const firebaseConfig = {
  apiKey: "AIzaSyCp9md4v1SKr96wVIcQYQMLRTu_X6h8wE4",
  authDomain: "kerala-chat-1a139.firebaseapp.com",
  databaseURL: "https://kerala-chat-1a139.firebaseio.com",
  projectId: "kerala-chat-1a139",
  storageBucket: "kerala-chat-1a139.firebasestorage.app",
  messagingSenderId: "227869176392",
  appId: "1:227869176392:web:465bff1538b02b9c781e7d"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const $ = id => document.getElementById(id);
const socket = io();
const others = {};

let me, avatar, peer, micStream, joined = false;
let yaw = 0, pitch = 0.45, vy = 0;
let joy = { x: 0, y: 0 };
const keys = {};

// ----- Login -----
$('google').onclick = async () => {
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const result = await firebase.auth().signInWithPopup(provider);
    enter(result.user);
  } catch (e) {
    alert('Google sign-in failed: ' + (e.code || '') + ' ' + e.message);
  }
};

function enter(user) {
  if (!user || joined) return;
  if (user.photoURL) {
    $('pic').src = user.photoURL;
    $('pic').hidden = false;
  }
  start(user.displayName || 'Friend');
}

// Starts the game after a new login, and also when a saved login is found.
// Waits for 'load' so that all the other game files are ready.
window.addEventListener('load', () => {
  firebase.auth().onAuthStateChanged(user => {
    enter(user);
  });
});

$('guest').onclick = () => {
  start(
    $('nick').value.trim() ||
    'Guest' + Math.floor(Math.random() * 999)
  );
};

function start(name) {
  me = {
    name: name.slice(0, 20),
    color: $('color').value,
    style: $('style').value,
    district: 'Ernakulam'
  };

  avatar = makeAvatar(me);
  avatar.position.set(0, 0, 6);
  avatar.rotation.y = Math.PI;

  $('start').hidden = true;
  $('hud').hidden = false;

  showMe();
  joined = true;
  join();

  nipplejs.create({
    zone: $('joy'),
    mode: 'static',
    position: { left: '80px', bottom: '75px' },
    size: 110
  })
  .on('move', (e, d) => joy = d.vector)
  .on('end', () => joy = { x: 0, y: 0 });

  startPeer();
}

const showMe = () => {
  $('me').textContent = `${me.name} (${me.district})`;
};

// ----- Multiplayer -----
function join() {
  socket.emit('join', me);
  socket.emit('state', {
    x: avatar.position.x,
    z: avatar.position.z,
    peer: me.peer
  });
}

socket.on('connect', () => {
  Object.keys(others).forEach(remove);
  if (joined) join();
});

function add(p) {
  if (p.id === socket.id || others[p.id]) return;

  const a = makeAvatar(p);
  a.position.set(p.x, p.y, p.z);

  others[p.id] = { p, a };
  call(others[p.id]);
}

function remove(id) {
  const o = others[id];
  if (!o) return;

  scene.remove(o.a);
  o.call?.close();
  o.incoming?.close();
  o.audio?.remove();

  delete others[id];
}

socket.on('players', list => list.forEach(add));
socket.on('joined', add);
socket.on('left', remove);

socket.on('count', n => {
  $('count').textContent = n + ' online';
});

socket.on('state', p => {
  const o = others[p.id];
  if (!o) return;

  const changed = o.p.district !== p.district;
  const newPeer = o.p.peer !== p.peer;

  o.p = p;

  if (changed) setName(o.a, p);
  if (newPeer) call(o);
});

socket.on('wave', id => {
  if (others[id]) others[id].a.userData.wave = 2;
});

// ----- Chat and emoji -----
function pop(target, text) {
  const s = label(
    text.length > 28 ? text.slice(0, 27) + '…' : text,
    0.8
  );

  s.position.y = 3.3;
  target.add(s);

  setTimeout(() => target.remove(s), 3500);
}

socket.on('chat', ({ id, text }) => {
  const who = id === socket.id
    ? { p: me, a: avatar }
    : others[id];

  if (!who) return;

  const line = document.createElement('div');
  line.textContent = `${who.p.name}: ${text}`;

  $('log').append(line);
  $('log').scrollTop = 1e6;

  pop(who.a, text);
});

['👋', '😂', '❤️', '☕', '🌴'].forEach(e => {
  const b = document.createElement('button');
  b.textContent = e;
  b.onclick = () => socket.emit('chat', e);
  $('emojis').append(b);
});

$('msg').onkeydown = e => {
  if (e.key === 'Enter' && $('msg').value.trim()) {
    socket.emit('chat', $('msg').value.trim());
    $('msg').value = '';
  }
};

$('chatBtn').onclick = () => {
  $('panel').hidden = !$('panel').hidden;
};

const wave = () => {
  avatar.userData.wave = 2;
  socket.emit('wave');
};

$('waveBtn').onclick = wave;

// ----- Proximity voice -----
function call(o) {
  if (!micStream || !o.p.peer || !peer?.open) return;

  o.call?.close();
  o.call = peer.call(o.p.peer, micStream);
}

function hear(c) {
  c.on('stream', stream => {
    const o = Object.values(others)
      .find(o => o.p.peer === c.peer);

    if (!o) {
      return setTimeout(
        () => c.open && c.emit('stream', stream),
        1000
      );
    }

    o.audio?.remove();
    o.incoming = c;

    o.audio = Object.assign(
      document.createElement('audio'),
      {
        srcObject: stream,
        autoplay: true,
        volume: 0
      }
    );

    document.body.append(o.audio);
    o.audio.play().catch(() => {});
  });
}

async function getMic() {
  const on = micStream
    ? micStream.getAudioTracks()[0].enabled
    : true;

  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });
  } catch {
    micStream = null;
    showMic();
    return alert('Please allow microphone access.');
  }

  const track = micStream.getAudioTracks()[0];
  track.enabled = on;
  track.onended = showMic;

  showMic();
  callAll();
}

function showMic() {
  const track = micStream?.getAudioTracks()[0];

  $('mic').textContent =
    track?.enabled && track.readyState === 'live'
      ? '🎙️ Mic on'
      : '🔇 Mic off';
}

$('mic').onclick = () => {
  const track = micStream?.getAudioTracks()[0];

  if (!track || track.readyState !== 'live') {
    return getMic();
  }

  track.enabled = !track.enabled;
  showMic();
};

// ----- Voice recovery -----
const callAll = () => {
  Object.values(others).forEach(call);
};

function startPeer() {
  peer = new Peer();

  peer.on('open', id => {
    me.peer = id;
    socket.emit('state', { peer: id });
    callAll();
  });

  peer.on('call', c => {
    c.answer();
    hear(c);
  });

  peer.on('error', e => {
    console.log('Voice error:', e.type);
  });
}

function checkVoice() {
  if (!peer) return;
  if (peer.destroyed) return startPeer();
  if (peer.disconnected) return peer.reconnect();

  for (const o of Object.values(others)) {
    const state = o.call?.peerConnection?.connectionState;

    if (
      !o.call ||
      !o.call.peerConnection ||
      state === 'failed' ||
      state === 'closed'
    ) {
      call(o);
    }
  }
}

setInterval(checkVoice, 5000);

const playAll = () => {
  document.querySelectorAll('audio').forEach(
    a => a.play().catch(() => {})
  );
};

addEventListener('pointerdown', playAll, true);

document.addEventListener('visibilitychange', () => {
  if (document.hidden || !peer) return;

  checkVoice();
  playAll();

  if (micStream) getMic();
});

// ----- Ambient bird chirps -----
let birds;

$('sound').onclick = () => {
  if (birds) {
    clearInterval(birds.timer);
    birds.ctx.close();
    birds = null;
  } else {
    const ctx = new AudioContext();

    const timer = setInterval(() => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = ctx.currentTime;

      o.frequency.setValueAtTime(
        2000 + Math.random() * 1500,
        t
      );

      o.frequency.exponentialRampToValueAtTime(
        3500,
        t + 0.15
      );

      g.gain.setValueAtTime(0.04, t);
      g.gain.exponentialRampToValueAtTime(
        0.001,
        t + 0.2
      );

      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.2);
    }, 900);

    birds = { ctx, timer };
  }

  $('sound').textContent = birds
    ? 'Sounds on'
    : 'Sounds off';
};

// ----- Compass: districts, then places -----
function listButton(text, action) {
  const btn = document.createElement('button');
  btn.textContent = text;
  btn.onclick = action;
  $('list').append(btn);
}

function showDistricts() {
  $('mapTitle').textContent = 'ജില്ലകൾ';
  $('list').replaceChildren();

  DISTRICTS.forEach(d => {
    listButton(d.ml, () => showPlaces(d));
  });
}

function showPlaces(d) {
  $('mapTitle').textContent = d.ml;
  $('list').replaceChildren();

  d.places.forEach(p => {
    listButton(p.ml, () => teleport(d, p));
  });

  listButton('⬅ തിരികെ', showDistricts);
}

function teleport(d, p) {
  avatar.position.set(p.x, 0, p.z);
  vy = 0;
  yaw = 0;
  me.district = d.name;

  setName(avatar, me);
  showMe();

  $('modal').hidden = true;

  socket.emit('state', {
    x: p.x,
    y: 0,
    z: p.z,
    district: d.name
  });
}

$('mapBtn').onclick = () => {
  showDistricts();
  $('modal').hidden = false;
};

$('close').onclick = () => {
  $('modal').hidden = true;
};

// ----- Controls -----
const jump = () => {
  if (avatar && avatar.position.y === 0) vy = 7;
};

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;

  keys[e.code] = true;

  if (e.code === 'Space') {
    e.preventDefault();
    jump();
  }
});

addEventListener('keyup', e => {
  keys[e.code] = false;
});

addEventListener('blur', () => {
  Object.keys(keys).forEach(k => keys[k] = false);
});

const el = renderer.domElement;
let drag;

el.onpointerdown = e => {
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY
  };

  el.setPointerCapture(e.pointerId);
};

el.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;

  yaw -= (e.clientX - drag.x) * 0.006;

  pitch = Math.min(
    1.2,
    Math.max(
      0.15,
      pitch + (e.clientY - drag.y) * 0.004
    )
  );

  drag.x = e.clientX;
  drag.y = e.clientY;
};

el.onpointerup = el.onpointercancel = () => {
  drag = null;
};

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ----- Game loop -----
const clock = new THREE.Clock();
let sent = 0, last = '';

(function loop() {
  requestAnimationFrame(loop);

  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  animateWorld(t);

  const pos = avatar
    ? avatar.position
    : new THREE.Vector3(0, 0, 6);

  if (avatar) {
    const down = (a, b) =>
      keys[a] || keys[b] ? 1 : 0;

    let x =
      down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + joy.x;

    let f =
      down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + joy.y;

    const len = Math.hypot(x, f);
    const moving = len > 0.1;

    if (moving) {
      if (len > 1) {
        x /= len;
        f /= len;
      }

      const dx =
        (x * Math.cos(yaw) - f * Math.sin(yaw)) * 7 * dt;

      const dz =
        (-x * Math.sin(yaw) - f * Math.cos(yaw)) * 7 * dt;

      const edge = me.ride && me.ride.type !== 'heli' ? 140 : 190;
      pos.x = Math.min(edge, Math.max(-edge, pos.x + dx));
      pos.z = Math.min(440, Math.max(-505, pos.z + dz));

      avatar.rotation.y = Math.atan2(dx, dz);
    }

    vy -= 20 * dt;
    pos.y = Math.max(0, pos.y + vy * dt);

    if (!pos.y) vy = 0;

    animateAvatar(avatar, t, moving, dt);

    const now = [
      pos.x,
      pos.y,
      pos.z,
      avatar.rotation.y
    ].map(n => +n.toFixed(2));

    if (t - sent > 0.1 && String(now) !== last) {
      sent = t;
      last = String(now);

      socket.emit('state', {
        x: now[0],
        y: now[1],
        z: now[2],
        r: now[3]
      });
    }
  }

  for (const { p, a, audio } of Object.values(others)) {
    const target = new THREE.Vector3(p.x, p.y, p.z);
    const dist = a.position.distanceTo(target);

    dist > 15
      ? a.position.copy(target)
      : a.position.lerp(target, 0.2);

    a.rotation.y = p.r;
    animateAvatar(a, t, dist > 0.1, dt);

    if (audio) {
      audio.volume = Math.max(
        0,
        Math.min(1, (18 - a.position.distanceTo(pos)) / 14)
      );
    }
  }

  camera.position.set(
    pos.x + Math.sin(yaw) * Math.cos(pitch) * 11,
    pos.y + 1 + Math.sin(pitch) * 11,
    pos.z + Math.cos(yaw) * Math.cos(pitch) * 11
  );

  camera.lookAt(pos.x, pos.y + 1.5, pos.z);

  sun.position.set(pos.x - 25, 18, pos.z + 10);
  sun.target.position.copy(pos);

  renderer.render(scene, camera);
})();
