// Follow camera, real turning, collectibles, animals, grass, butterflies
(() => {
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- Vehicles: turning radius + camera behind ----------
//            top speed, turning radius
const CAR = { cycle: [16, 2.5], scooter: [23, 3], auto: [21, 3.2], bike: [30, 3.5], car: [33, 6], heli: [40, 8] };
Object.keys(SPEED).forEach(k => SPEED[k] = 1);
let drive = null;
const before = animateAvatar;
animateAvatar = (g, t, moving, dt) => {
  before(g, t, moving, dt);
  if (g !== avatar) return;
  const type = g.userData.type, p = g.position;
  if (!type) { drive = null; return; }
  if (!drive || Math.hypot(p.x - drive.x, p.z - drive.z) > 2) drive = { x: p.x, z: p.z, h: g.rotation.y, v: 0 };
  const key = (a, b) => keys[a] || keys[b] ? 1 : 0;
  const steer = clamp(joy.x * stickMag + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'), -1, 1);
  const gas = clamp(joy.y * stickMag + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'), -1, 1);
  const [max, radius] = CAR[type];
  drive.v += (gas * max * (gas < 0 ? 0.35 : 1) - drive.v) * Math.min(1, dt * 1.6);
  let turn = drive.v / radius * steer;
  if (type === 'heli') turn = steer;
  drive.h -= clamp(turn, -1.8, 1.8) * dt;
  drive.x = clamp(drive.x + Math.sin(drive.h) * drive.v * dt, -140, 140);
  drive.z = clamp(drive.z + Math.cos(drive.h) * drive.v * dt, -505, 440);
  p.x = drive.x; p.z = drive.z; g.rotation.y = drive.h; lastPos = p.clone();
  if (['bike', 'scooter', 'cycle'].includes(type)) g.userData.vehicle.rotation.z = steer * drive.v / max * 0.3;
  const want = drive.h + Math.PI;
  yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * Math.min(1, dt * 5);
};

// ---------- Collectibles ----------
const ITEMS = [['ഏലക്ക', '🌿', 250], ['ചക്ക', '🍈', 200], ['കുട', '☂️', 100], ['മാങ്ങ', '🥭', 100], ['പൂവ്', '🌸', 50]];
function icon(emoji, name) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), glow = x.createRadialGradient(64, 64, 5, 64, 64, 62);
  glow.addColorStop(0, '#fffbd0'); glow.addColorStop(1, 'rgba(255,210,0,0)');
  x.fillStyle = glow; x.fillRect(0, 0, 128, 128);
  x.textAlign = 'center'; x.font = '60px sans-serif'; x.fillText(emoji, 64, 80);
  x.font = 'bold 24px sans-serif'; x.fillStyle = '#12372a'; x.fillText(name, 64, 116);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}
function place(s) { // a new random spot near a road
  const z = rnd(-480, 415);
  s.position.set(clamp(roadX(z) + rnd(4, 28) * (Math.random() < 0.5 ? -1 : 1), -86, 86), 1.2, z);
}
const items = [];
for (const [name, emoji, points] of ITEMS) {
  const m = icon(emoji, name);
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(m); place(s); s.userData = { points, back: 0 };
    scene.add(s); items.push(s);
  }
}
let score = 0;
try { score = +localStorage.getItem('gkScore') || 0; } catch {}
document.head.insertAdjacentHTML('beforeend', `<style>
#score{position:fixed;top:96px;left:10px;padding:6px 14px;border-radius:20px;background:#12372acc;color:#ffd96a;font:bold 16px sans-serif;z-index:3}
.plus{position:fixed;left:50%;top:40%;color:#ffd21f;font:bold 30px sans-serif;text-shadow:0 2px 4px #000;pointer-events:none;z-index:4;animation:up 1s forwards}
@keyframes up{from{transform:translate(-50%,0)}to{transform:translate(-50%,-70px);opacity:0}}</style>`);
$('hud').insertAdjacentHTML('beforeend', `<div id="score">🏆 ${score}</div>`);

// ---------- Animals, butterflies, grass ----------
const M = c => new THREE.MeshLambertMaterial({ color: c });
function ball(g, color, sx, sy, sz, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M(color));
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m);
}
const orb = new THREE.SphereGeometry(1, 14, 10);
function blob(g, color, sx, sy, sz, x, y, z) {
  const m = new THREE.Mesh(orb, mat(color)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m;
}
const joint = (g, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); g.add(j); return j; };
function eyes(h, x, y, z, r) {
  for (const d of [-x, x]) { blob(h, '#1a1210', r, r * 1.2, r, d, y, z); blob(h, '#ffffff', r * .35, r * .35, r * .35, d + r * .3, y + r * .4, z + r * .85); }
}
function animal(kind) { // chubby body, big head, big shiny eyes
  const g = new THREE.Group(), legs = [];
  const hen = kind === 'hen', cow = kind === 'cow', skin = hen ? '#fff4dc' : cow ? '#fffaf0' : '#e9d3ad';
  const head = joint(g, 0, hen ? .5 : .95, hen ? .18 : .5), tail = joint(g, 0, hen ? .45 : .85, hen ? -.28 : -.65);
  if (hen) {
    blob(g, skin, .3, .28, .34, 0, .4, 0); blob(head, skin, .2, .2, .2, 0, .15, .05);
    blob(head, '#e5383b', .04, .08, .1, 0, .37, .05); blob(head, '#ffa51f', .06, .045, .09, 0, .12, .26);
    eyes(head, .09, .19, .2, .04); blob(tail, '#e8a55a', .09, .2, .13, 0, .12, -.05);
    for (const x of [-.1, .1]) { const l = joint(g, x, .2, 0); blob(l, '#ffa51f', .025, .12, .025, 0, -.1, 0); blob(l, '#ffa51f', .06, .02, .09, 0, -.19, .04); legs.push(l); }
  } else {
    blob(g, skin, .46, .42, .66, 0, .75, 0); blob(head, skin, .42, .39, .37, 0, .28, .2);
    blob(head, cow ? '#ffb3ba' : '#f6dcc0', .25, .17, .16, 0, .13, .5);
    eyes(head, .18, .36, .52, .075);
    for (const x of [-1, 1]) {
      blob(head, '#ff9aa8', .07, .045, .03, x * .3, .2, .49); blob(head, '#6b4a3a', .025, .025, .02, x * .09, .15, .66);
      blob(head, cow ? '#8a5a3c' : skin, .2, .09, .06, x * .48, .38, .1).rotation.z = -x * .35;
      blob(head, '#c9a26b', .055, .14, .055, x * .17, .67, .12).rotation.z = -x * .3;
      for (const z of [-.34, .34]) {
        const l = joint(g, x * .25, .5, z); blob(l, skin, .13, .27, .13, 0, -.22, 0); blob(l, '#5a3d2b', .14, .07, .14, 0, -.45, 0); legs.push(l);
      }
    }
    if (cow) { blob(g, '#7a4a30', .28, .25, .32, .22, .97, -.18); blob(g, '#7a4a30', .25, .24, .25, -.27, .7, .2); blob(head, '#7a4a30', .17, .17, .14, -.2, .46, .4); }
    blob(tail, cow ? '#7a4a30' : skin, .07, cow ? .28 : .13, .07, 0, cow ? -.22 : .08, -.05);
    g.scale.setScalar(cow ? 1.15 : .75);
  }
  scene.add(g); return { g, legs, head, tail, hen };
}
window.makeAnimal = animal;
// each one lives in its own spot, spread over all districts, away from the road
const animals = DISTRICTS.flatMap((d, i) => ['cow', 'goat', 'hen', 'goat', 'hen'].map((kind, k) => {
  const a = animal(kind), z = (i - 7) * 64 - 28 + k * 13 + rnd(-3, 3);
  const x = roadX(z) + (k % 2 ? -1 : 1) * (Math.random() < .5 ? rnd(10, 18) : rnd(40, 70));
  a.g.position.set(x, 0, z); a.g.rotation.y = rnd(0, 6.28);
  return Object.assign(a, { x, z, h: a.g.rotation.y, wait: rnd(0, 4), walk: false, step: 0, speed: 0 });
}));
const flies = Array.from({ length: 14 }, (_, i) => {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: ['#ff9f1c', '#ffd60a', '#4cc9f0', '#f72585'][i % 4], side: THREE.DoubleSide });
  for (const x of [-1, 1]) {
    const wing = new THREE.Group(), w = new THREE.Mesh(new THREE.CircleGeometry(.09, 8), m);
    w.rotation.x = -Math.PI / 2; w.position.x = x * .15; wing.add(w); g.add(wing);
  }
  scene.add(g); return { g, x: rnd(-15, 15), z: rnd(-15, 15) };
});
const COUNT = 700, AREA = 60, dummy = new THREE.Object3D();
const blade = new THREE.ConeGeometry(.07, .5, 3); blade.translate(0, .25, 0);
const grass = new THREE.InstancedMesh(blade, M('#4f9d2f'), COUNT);
grass.frustumCulled = false; scene.add(grass);
const tufts = Array.from({ length: COUNT }, () => [rnd(0, AREA), rnd(0, AREA), rnd(.6, 1.3)]);
const wrap = (v, c) => c + ((((v - c) % AREA) + AREA * 1.5) % AREA) - AREA / 2;

let last = performance.now(), gx = 1e9, gz = 1e9;
(function live() {
  requestAnimationFrame(live);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
  if (!avatar) return;
  const p = avatar.position;
  if (Math.hypot(p.x - gx, p.z - gz) > 4) { // move the grass with the player, not on roads
    gx = p.x; gz = p.z;
    tufts.forEach(([x, z, s], i) => {
      const wx = wrap(x, gx), wz = wrap(z, gz);
      dummy.position.set(wx, 0, wz); dummy.scale.setScalar(Math.abs(wx - roadX(wz)) < 6 ? 0 : s);
      dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix);
    });
    grass.instanceMatrix.needsUpdate = true;
  }
  for (const s of items) {
    const u = s.userData;
    if (!s.visible) { if (now > u.back) { place(s); s.visible = true; } continue; }
    s.scale.setScalar(1.8 + Math.sin(t * 6 + s.position.z) * .4); // blink
    if (p.y < 2 && Math.hypot(s.position.x - p.x, s.position.z - p.z) < 1.8) {
      s.visible = false; u.back = now + 15000; score += u.points;
      $('score').textContent = '🏆 ' + score;
      try { localStorage.setItem('gkScore', score); } catch {}
      const d = document.createElement('div'); d.className = 'plus'; d.textContent = '+' + u.points;
      document.body.append(d); setTimeout(() => d.remove(), 1000);
    }
  }
  for (const a of animals) {
    const q = a.g.position;
    a.g.visible = Math.hypot(q.x - p.x, q.z - p.z) < 75;
    if (!a.g.visible) continue;
    if ((a.wait -= dt) < 0) {
      a.walk = !a.walk; a.wait = a.walk ? rnd(2, 5) : rnd(3, 7);
      if (a.walk) a.h = Math.hypot(a.x - q.x, a.z - q.z) > 6 ? Math.atan2(a.x - q.x, a.z - q.z) : a.h + rnd(-1.5, 1.5);
    }
    a.speed += ((a.walk ? (a.hen ? .7 : .55) : 0) - a.speed) * Math.min(1, dt * 3); // start and stop gently
    const d = a.h - a.g.rotation.y;
    a.g.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 2.5);
    q.x += Math.sin(a.g.rotation.y) * a.speed * dt; q.z += Math.cos(a.g.rotation.y) * a.speed * dt;
    a.step += a.speed * dt * (a.hen ? 16 : 7);
    const swing = Math.sin(a.step) * Math.min(1, a.speed * 2) * .5;
    a.legs.forEach((l, k) => l.rotation.x = (k === 0 || k === 3 ? swing : -swing));
    q.y = Math.abs(Math.sin(a.step)) * .04 * a.speed;
    const eat = !a.walk && Math.sin(t * .5 + a.x) > 0; // graze or peck
    const nod = eat ? (a.hen ? .7 + Math.sin(t * 9 + a.z) * .35 : .75 + Math.sin(t * 5 + a.z) * .06) : Math.sin(t * 1.5 + a.z) * .08;
    a.head.rotation.x += (nod - a.head.rotation.x) * Math.min(1, dt * 6);
    a.tail.rotation.z = Math.sin(t * 3 + a.x) * .4;
  }
  flies.forEach((f, i) => {
    f.g.position.set(wrap(f.x + Math.sin(t * .5 + i) * 3, p.x), 1.2 + Math.sin(t * 2 + i) * .5, wrap(f.z + Math.cos(t * .4 + i) * 3, p.z));
    f.g.children.forEach((w, k) => w.rotation.z = Math.sin(t * 18 + i) * (k ? 1 : -1));
  });
})();
window.animals = animals; // used by models.js
})();

// ---------- Dance, emoji acting, punch, location menu, landing ----------
(() => {
const EMOJI = '👋 🙏 👍 😂 ❤️ 🎉 👏 😭 😢 😡 💔 🙅 😮 🤔 🤦 🙈 🤷 💪 😎 😴'.split(' ');
const DANCE = ['Kuthu', 'Disco', 'Sway', 'Bhangra', 'Kaikotti', 'Robot', 'Twist', 'Nagin'];
let ctx, beatOn = false;
function tone(freq, len, vol = .2, type = 'sine') {
  ctx = ctx || new AudioContext(); ctx.resume();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 3, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const dishyum = () => { tone(900, .08, .25, 'square'); setTimeout(() => tone(160, .35, .5, 'sawtooth'), 70); };
setInterval(() => { if (beatOn && avatar?.userData.act?.kind === 'dance') tone(130, .15, .15); }, 500);

function perform(g, kind, name) {
  const u = g.userData;
  u.act = { kind, name, until: kind === 'dance' ? Infinity : Date.now() + (kind === 'dizzy' ? 3500 : kind === 'punch' ? 400 : 3000) };
  if (kind === 'emote' || kind === 'dizzy') {
    const s = label(kind === 'dizzy' ? '💫 ⭐ 💫' : name, .9); s.position.y = 3.4; g.add(s);
    if (kind === 'dizzy') u.stars = s;
    setTimeout(() => g.remove(s), 3200);
  }
}
const walk = animateAvatar;
animateAvatar = (g, t, moving, dt) => {
  const u = g.userData, b = u.body;
  b.rotation.y = b.rotation.z = 0; b.position.x = 0;
  walk(g, t, moving, dt);
  if (u.type) return;
  if (g === avatar) { // turn smoothly while walking
    u.face = u.face ?? g.rotation.y;
    u.face += Math.atan2(Math.sin(g.rotation.y - u.face), Math.cos(g.rotation.y - u.face)) * Math.min(1, dt * 12);
    g.rotation.y = u.face;
  }
  if (moving) b.rotation.z = Math.sin(t * 10) * .06;
  const a = u.act;
  if (!a) return;
  if (Date.now() > a.until || (moving && a.kind !== 'dizzy')) { u.act = null; return; }
  const k = Date.now() / 1000 * Math.PI * 2, s = Math.sin(k), f = Math.sin(k * 3), L = u.left.rotation, R = u.right.rotation;
  const arms = (lx, lz, rx, rz) => { L.x = lx; L.z = lz; R.x = rx; R.z = rz; };
  const hop = h => b.position.y = Math.abs(s) * h;
  if (a.kind === 'punch') { arms(0, -.1, -1.6, .1); b.rotation.x = .25; return; }
  if (a.kind === 'dizzy') { b.rotation.z = Math.sin(k) * .3; b.rotation.x = Math.cos(k) * .2; u.stars.position.x = Math.sin(k * 2) * .4; return; }
  const n = a.name;
  if (a.kind === 'dance') {
    if (n === 'Kuthu') { hop(.3); arms(-2 + s, -.9, -2 - s, .9); u.legL.rotation.z = -.25; u.legR.rotation.z = .25; }
    if (n === 'Disco') { arms(0, -.4, 0, s > 0 ? 2.6 : .8); b.rotation.y = s * .5; hop(.1); }
    if (n === 'Sway') { b.rotation.z = s * .3; arms(0, -1.2 + s * .5, 0, 1.2 + s * .5); }
    if (n === 'Bhangra') { hop(.35); arms(0, -2.6 + f * .2, 0, 2.6 - f * .2); }
    if (n === 'Kaikotti') { const c = (s + 1) / 2; arms(-1.4, .5 * c - .5, -1.4, .5 - .5 * c); b.rotation.y = Math.sin(k / 4) * 1.2; hop(.08); }
    if (n === 'Robot') { const q = Math.round(s); arms(-1.5 * Math.abs(q), -.1, -1.5 * (1 - Math.abs(q)), .1); b.rotation.y = q * .6; }
    if (n === 'Twist') { b.rotation.y = Math.sin(k * 2) * .8; arms(-.8, -.5, -.8, .5); }
    if (n === 'Nagin') { arms(-2.8, .35, -2.8, -.35); b.position.x = s * .3; b.rotation.z = -s * .25; }
    return;
  }
  if (n === '👋') R.z = 2.4 + f * .4;
  else if (n === '🙏') { arms(-1.3, .4, -1.3, -.4); b.rotation.x = .2; }
  else if (n === '👍' || n === '💪') arms(0, n === '💪' ? -2.2 : -.1, -1.7, n === '💪' ? 2.2 : .1);
  else if (n === '😂') { b.position.y = Math.abs(f) * .15; b.rotation.x = -.25 + f * .1; arms(-.9, .4, -.9, -.4); }
  else if (n === '😭' || n === '😢' || n === '🙈') { arms(-2.3, .35, -2.3, -.35); b.rotation.x = .25; b.position.x = n === '🙈' ? 0 : f * .06; }
  else if (n === '👏') { const c = Math.abs(f) * .5; arms(-1.4, c, -1.4, -c); }
  else if (n === '🎉' || n === '❤️') { arms(0, -2.6, 0, 2.6); hop(.3); }
  else if (n === '😡') { b.position.x = Math.sin(k * 8) * .05; arms(f, -.5, -f, .5); u.legL.rotation.x = Math.max(0, f); }
  else if (n === '🙅') arms(-1.6, .8, -1.6, -.8);
  else if (n === '🤷' || n === '😮') arms(-.6, -1.2, -.6, 1.2);
  else if (n === '🤔') { R.x = -2; R.z = -.3; b.rotation.z = .12; }
  else if (n === '🤦' || n === '💔') { R.x = -2.4; R.z = -.3; b.rotation.x = .35; }
  else if (n === '😴') { b.rotation.z = .3 + s * .05; b.rotation.x = .2; }
  else if (n === '😎') { arms(0, -.6, 0, .6); b.rotation.y = s * .2; }
};
socket.on('act', m => {
  const o = others[m.id];
  if (!o) return;
  perform(o.a, m.kind, m.name);
  if (m.kind !== 'punch') return;
  const target = m.target === socket.id ? avatar : others[m.target]?.a;
  if (target) { perform(target, 'dizzy'); if (target.position.distanceTo(avatar.position) < 20) dishyum(); }
});
function act(kind, name) { perform(avatar, kind, name); socket.emit('act', { kind, name }); }
let lastPunch = 0;
function punch() {
  if (me.ride || Date.now() - lastPunch < 1500) return;
  lastPunch = Date.now();
  const near = Object.entries(others).find(([, o]) => o.a.position.distanceTo(avatar.position) < 2.5);
  perform(avatar, 'punch');
  socket.emit('act', { kind: 'punch', target: near?.[0] });
  if (near) { perform(near[1].a, 'dizzy'); dishyum(); }
}

document.head.insertAdjacentHTML('beforeend', `<style>
#emo{position:fixed;left:10px;right:80px;bottom:150px;max-width:340px;padding:8px;border-radius:18px;background:#0f332cf2;color:#fff;z-index:6}
#emo button{background:#ffffff18;color:#fff;border:0;border-radius:10px;padding:8px 2px;margin:0;min-width:0}
#emoGrid{display:grid;gap:6px;margin:6px 0}
#emo .wide{width:100%;margin-top:4px}
#kmap{width:90px;position:sticky;top:0;float:left}
#list.places{display:block;max-height:60vh;overflow:auto;text-align:left}
#list.places button{display:block;width:calc(100% - 100px);margin:4px 0 4px 100px;text-align:left}
#list.places h4{margin:8px 0 2px 100px;color:#ffd96a}
#start[hidden]{display:none}
#start{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:10;background:url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 800' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='s' x2='0' y2='1'><stop stop-color='#ff9a62'/><stop offset='1' stop-color='#ffe6a7'/></linearGradient><g id='p' fill='none' stroke-linecap='round'><path d='M0 0Q25-110 5-220' stroke='#5b3a1e' stroke-width='14'/><path d='M5-220q-60-40-100 20M5-220q-40-80-95-55M5-220q10-90-20-105M5-220q50-80 100-50M5-220q70-30 95 35' stroke='#14603a' stroke-width='16'/></g></defs><rect width='400' height='800' fill='url(#s)'/><circle cx='200' cy='230' r='60' fill='#fff3b0'/><path d='M0 560h400v240H0z' fill='#2b8fb3'/><path d='M0 660q200-70 400 10v130H0z' fill='#3f8f3a'/><use href='#p' x='45' y='700'/><use href='#p' transform='translate(365 720) scale(-1.2 1.2)'/><path d='M150 610q50 30 100 0z' fill='#5b3a1e'/></svg>`)}") center/cover}</style>`);

$('actions').insertAdjacentHTML('afterbegin', '<button id="emoBtn" class="glass">😀 Dance</button>');
$('hud').insertAdjacentHTML('beforeend', '<div id="emo" hidden><button id="tabE">😀 Emotes</button> <button id="tabD">🕺 Dance</button><div id="emoGrid"></div><button id="beat" class="wide">🔇 Beat</button><button id="punch" class="wide">👊 Punch</button></div>');
function tab(dance) {
  $('emoGrid').style.gridTemplateColumns = `repeat(${dance ? 4 : 5},1fr)`;
  $('emoGrid').replaceChildren(...(dance ? DANCE : EMOJI).map(n => {
    const x = document.createElement('button'); x.textContent = n;
    x.onclick = () => { act(dance ? 'dance' : 'emote', n); $('emo').hidden = true; };
    return x;
  }));
  $('beat').hidden = !dance;
}
$('emoBtn').onclick = () => { $('emo').hidden = !$('emo').hidden; tab(false); };
$('tabE').onclick = () => tab(false); $('tabD').onclick = () => tab(true);
$('beat').onclick = () => { beatOn = !beatOn; $('beat').textContent = beatOn ? '🔊 Beat' : '🔇 Beat'; };
$('punch').onclick = punch;

// Location list with a small Kerala map
const SHAPE = '8,4 24,10 38,34 56,42 62,58 76,66 72,84 86,100 82,118 92,132 84,150 96,166 88,184 92,204 80,212 62,194 52,170 46,146 38,122 32,96 22,66 12,36';
$('mapBtn').onclick = () => {
  $('mapTitle').textContent = 'സ്ഥലങ്ങൾ'; $('modal').hidden = false;
  const list = $('list'); list.className = 'places';
  const dots = DISTRICTS.map((d, i) => `<circle cx="${18 + i * 4.8}" cy="${18 + i * 13.5}" r="3.5" fill="${d.name === me.district ? '#e01b24' : '#12372a'}"/>`).join('');
  list.innerHTML = `<svg id="kmap" viewBox="0 0 100 220"><polygon points="${SHAPE}" fill="#aab877"/>${dots}</svg>`;
  const count = p => Object.values(others).filter(o => Math.hypot(o.p.x - p.x, o.p.z - p.z) < 25).length;
  const head = text => { const h = document.createElement('h4'); h.textContent = text; list.append(h); };
  const row = (d, p) => {
    const x = document.createElement('button'), n = count(p);
    x.textContent = p.ml + (n ? `  👥 ${n}` : ''); x.onclick = () => teleport(d, p); list.append(x);
  };
  const busy = DISTRICTS.flatMap(d => d.places.map(p => [d, p])).filter(([, p]) => count(p))
    .sort((a, b) => count(b[1]) - count(a[1])).slice(0, 3);
  if (busy.length) { head('🔥 തിരക്കുള്ള സ്ഥലങ്ങൾ'); busy.forEach(x => row(...x)); }
  DISTRICTS.forEach((d, i) => { head(`${String(i + 1).padStart(2, '0')} ${d.ml}`); d.places.forEach(p => row(d, p)); });
};
})();

// ---------- Stick speed, smaller cards with close buttons ----------
var stickMag = 1;
(() => {
let touch = null;
addEventListener('pointerdown', e => { if (e.target.closest?.('#joy')) touch = e.pointerId; }, true);
addEventListener('pointermove', e => {
  const back = document.querySelector('#joy .back');
  if (e.pointerId !== touch || !back) return;
  const r = back.getBoundingClientRect();
  stickMag = Math.min(1, Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) / (r.width / 2));
}, true);
const end = e => { if (e.pointerId === touch) { touch = null; stickMag = 1; } };
addEventListener('pointerup', end, true); addEventListener('pointercancel', end, true);

let prev = null;
const before = animateAvatar;
animateAvatar = (g, t, moving, dt) => {
  if (g === avatar) {
    const p = g.position;
    if (prev && !me.ride) {
      const dx = p.x - prev.x, dz = p.z - prev.z, len = Math.hypot(dx, dz);
      if (len > 0.001 && len < 1) { // a gentle push walks, a full push runs
        const speed = 2.5 + stickMag * stickMag * 10.5;
        p.x = Math.min(190, Math.max(-190, prev.x + dx / len * speed * dt));
        p.z = Math.min(440, Math.max(-505, prev.z + dz / len * speed * dt));
      }
    }
    prev = { x: p.x, z: p.z };
  }
  before(g, t, moving, dt);
};

document.head.insertAdjacentHTML('beforeend', `<style>
#start .card,#modal .card,#profile,#wardrobe,#emo,#panel{zoom:.8}
.x{float:right;width:28px;height:28px;min-width:0;padding:0;margin:0 0 4px 6px;border:0;border-radius:50%;background:#e5484d;color:#fff;font-size:15px}</style>`);
function cross(box, close) {
  const b = document.createElement('button'); b.className = 'x'; b.textContent = '✕';
  b.onclick = close || (() => box.hidden = true);
  box.prepend(b); return b;
}
cross(document.querySelector('#modal .card'), () => $('modal').hidden = true);
['profile', 'wardrobe', 'emo', 'panel'].forEach(id => cross($(id)));

// the "drive this vehicle?" card
let skipped = null;
const no = floating('✕', 'bottom:285px;background:#e5484d;color:#fff;font-size:14px', () => skipped = near);
goBtn.style.fontSize = '13px';
setInterval(() => {
  if (!near) skipped = null;
  const off = near && near === skipped;
  goBtn.style.display = off ? 'none' : '';
  no.hidden = goBtn.hidden || off;
}, 100);
})();

// ---------- Keep cards low so the character stays visible ----------
(() => {
document.head.insertAdjacentHTML('beforeend', `<style>
#profile,#wardrobe,#emo,#panel{position:fixed!important;top:auto!important;bottom:8px!important;max-height:40vh;overflow:auto;z-index:6}
#modal:not([hidden]){display:flex!important;align-items:flex-end!important;justify-content:center}
#modal .card{max-height:48vh;overflow:auto;margin:0 0 8px}
#list.places{max-height:32vh}</style>`);
goBtn.style.bottom = '140px';
const x = [...$('hud').children].find(b => b.textContent === '✕' && b.style.position === 'fixed');
if (x) x.style.bottom = '180px';
})();

// ---------- Smaller side buttons, drive card clear of stick and character ----------
(() => {
document.head.insertAdjacentHTML('beforeend', `<style>
#actions button,#chatBtn{font-size:12px!important;padding:7px 10px!important;min-height:0!important;margin:2px 0!important}</style>`);
goBtn.style.left = '12px'; goBtn.style.transform = 'none'; goBtn.style.bottom = '225px';
const x = [...$('hud').children].find(b => b.textContent === '✕' && b.style.position === 'fixed');
if (x) Object.assign(x.style, { left: '235px', transform: 'none', bottom: '228px', width: '30px', height: '30px', padding: '0', borderRadius: '50%' });
})();

// ---------- Christmas trees, cribs, stars, crackers ----------
(() => {
const lamps = ['#ff3b3b', '#ffe14d', '#3fd0ff', '#6dff6d'].map(c => new THREE.MeshBasicMaterial({ color: c }));
const gold = new THREE.MeshBasicMaterial({ color: '#ffe566' });
const dot = new THREE.SphereGeometry(.13, 8, 6);
const sets = [], crackers = [];
function add(g, geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color) : color); m.position.set(x, y, z); g.add(m); return m;
}
function star(g, x, y, z, r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * q, Math.cos(a) * q); }
  add(g, new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }), gold, x, y, z);
}
function group(x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); sets.push(g); return g; }
function tree(x, z) {
  const g = group(x, z);
  add(g, new THREE.CylinderGeometry(.25, .3, 1, 8), '#6b4226', 0, .5, 0);
  [[1.8, 1.7], [1.4, 2.8], [1, 3.8]].forEach(([r, y], n) => {
    add(g, new THREE.ConeGeometry(r, 1.8, 14), '#1f7a3a', 0, y, 0);
    for (let i = 0; i < 9 - n * 2; i++) { const a = i / (9 - n * 2) * 6.28 + n; add(g, dot, lamps[(i + n) % 4], Math.sin(a) * r * .72, y - .4, Math.cos(a) * r * .72); }
  });
  star(g, 0, 5.1, -.05, .55);
}
function crib(x, z) {
  const g = group(x, z), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(g, box(3.4, .12, 2.2), '#d9b14a', 0, .06, 0); add(g, box(3.2, 1.8, .12), '#8a5a2e', 0, 1, -1);
  for (const s of [-1.5, 1.5]) add(g, new THREE.CylinderGeometry(.09, .09, 2, 6), '#6b4226', s, 1, .9);
  for (const s of [-1, 1]) add(g, box(2.1, .18, 2.5), '#b08a3e', s * .9, 2.35, 0).rotation.z = -s * .45;
  add(g, box(.7, .3, .45), '#a9733f', 0, .3, 0); add(g, dot, '#f1c9a5', 0, .55, 0).scale.setScalar(1.4);
  for (const [s, c] of [[-.8, '#2b5fb3'], [.8, '#8a3b2b']]) { add(g, new THREE.ConeGeometry(.3, .9, 10), c, s, .55, -.2); add(g, dot, '#f1c9a5', s, 1.1, -.2).scale.setScalar(1.6); }
  for (let i = 0; i < 7; i++) add(g, dot, lamps[i % 4], (i - 3) * .55, 2.2 + (3 - Math.abs(i - 3)) * .2, 1.2);
  star(g, 0, 3.3, 0, .5);
}
function cracker(x, z) {
  const g = group(x, z);
  for (const s of [-.17, .17, 0]) add(g, new THREE.CylinderGeometry(.14, .14, .7, 10), '#d62828', s, .35, s ? 0 : .2);
  const spark = add(g, dot, gold, 0, 1, 0); spark.visible = false;
  add(g, new THREE.CylinderGeometry(.02, .02, .3, 5), '#333333', 0, .85, 0);
  const pet = window.makeAnimal(['goat', 'hen', 'cow'][crackers.length % 3]);
  pet.g.position.set(x + 1.8, 0, z + 1); pet.g.rotation.y = -2;
  crackers.push({ g, spark, pet, x, z, lit: 0, back: 0 });
}
DISTRICTS.forEach((d, i) => {
  const m = (i - 7) * 64, at = (side, dz) => [roadX(m + dz) + side, m + dz];
  tree(...at(15, 10)); crib(...at(-15, 12)); [[11, -8], [-11, -8], [11, -2], [-11, 4], [12, 25]].forEach(([a, b]) => cracker(...at(a, b)));
});

let ctx;
const audio = () => { ctx = ctx || new AudioContext(); ctx.resume(); return ctx; };
addEventListener('pointerdown', audio, { once: true });
function bang(vol) {
  const c = audio(), len = c.sampleRate * 1.2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; g.gain.value = vol;
  src.connect(g).connect(c.destination); src.start();
}
const bits = [], rockets = [];
function cry(freqs, start, len, vol, shake, filter) { // one animal call
  const c = audio(), t = c.currentTime + start, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(freqs[0], t);
  freqs.slice(1).forEach((v, i) => o.frequency.linearRampToValueAtTime(v, t + len * (i + 1) / (freqs.length - 1)));
  f.type = 'bandpass'; f.frequency.value = filter; f.Q.value = 1.5;
  g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + len);
  if (shake) { // the goat's trembling voice
    const l = c.createOscillator(), depth = c.createGain(); l.frequency.value = shake; depth.gain.value = 35;
    l.connect(depth).connect(o.frequency); l.start(t); l.stop(t + len);
  }
  o.connect(f).connect(g).connect(c.destination); o.start(t); o.stop(t + len);
}
const baa = vol => [0, .9].forEach(at => cry([420, 470, 360], at, .7, vol, 9, 1100));
function cluck(vol) { // kok kok kok ko-kkaaa
  [0, .18, .36, .54].forEach(at => cry([520, 760, 380], at, .1, vol, 0, 1400));
  cry([600, 1050, 900, 600], .75, .5, vol, 0, 1600);
}
function moo(vol) { // nose snort, then a frightened cry
  const c = audio(), t = c.currentTime, len = c.sampleRate * .35, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
  const snort = c.createBufferSource(), sf = c.createBiquadFilter(), sg = c.createGain();
  snort.buffer = buf; sf.type = 'bandpass'; sf.frequency.value = 900; sg.gain.value = vol;
  snort.connect(sf).connect(sg).connect(c.destination); snort.start(t);
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(130, t + .35);
  o.frequency.linearRampToValueAtTime(260, t + .65); o.frequency.linearRampToValueAtTime(100, t + 1.7);
  f.type = 'lowpass'; f.frequency.value = 800;
  g.gain.setValueAtTime(.001, t + .35); g.gain.linearRampToValueAtTime(vol * .7, t + .55); g.gain.exponentialRampToValueAtTime(.001, t + 1.7);
  o.connect(f).connect(g).connect(c.destination); o.start(t + .35); o.stop(t + 1.75);
}
function burst(x, y, z, color) {
  const pos = new Float32Array(240), vel = [];
  for (let i = 0; i < 80; i++) {
    pos.set([x, y, z], i * 3);
    const v = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(4 + Math.random() * 5); vel.push(v);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: .35, transparent: true }));
  p.frustumCulled = false; scene.add(p); bits.push({ p, vel, age: 0 });
}
function light(n) { const c = crackers[n]; if (c && c.g.visible && !c.lit && !c.back) c.lit = performance.now() + 2000; }
let close = -1;
const fire = floating('🧨 തീ കൊടുക്കൂ', 'bottom:275px;background:#e4572e;color:#fff;font-size:13px', () => {
  if (close < 0) return;
  audio(); light(close); socket.emit('act', { kind: 'boom', name: String(close) });
});
socket.on('act', m => { if (m.kind === 'boom') light(+m.name); });

let last = performance.now();
(function party() {
  requestAnimationFrame(party);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!avatar) return;
  const p = avatar.position, dist = o => Math.hypot(o.position.x - p.x, o.position.z - p.z);
  lamps.forEach((m, i) => m.color.setHSL([0, .14, .55, .33][i], 1, Math.sin(now / 250 + i * 1.6) > 0 ? .6 : .22));
  sets.forEach(g => g.visible = dist(g) < 90);
  close = -1;
  crackers.forEach((c, i) => {
    if (c.back) { c.g.visible = false; if (now > c.back) c.back = 0; return; }
    if (c.lit) {
      c.spark.visible = Math.sin(now / 30) > 0;
      if (now > c.lit) {
        const { x, z } = c.g.position, far = dist(c.g);
        c.lit = 0; c.spark.visible = false; c.back = now + 20000;
        const rocket = new THREE.Mesh(dot, gold); rocket.position.set(x, 1, z); scene.add(rocket);
        rockets.push({ rocket, age: 0, n: i });
        if (far < 60) bang((1 - far / 70) * .5);
        crackers.forEach(o => { if (Math.hypot(o.x - x, o.z - z) < 9) { o.scared = now + 3500; o.from = { x, z }; const n = crackers.indexOf(o); if (far < 40) setTimeout(() => [baa, cluck, moo][n % 3](1 - far / 50), 500 + Math.random() * 500); } });
      }
    } else if (dist(c.g) < 3 && !me.ride) close = i;
  });
  fire.hidden = close < 0;
  for (let k = rockets.length - 1; k >= 0; k--) {
    const r = rockets[k], q = r.rocket.position; r.age += dt; q.y += dt * 9;
    if (r.age < 1) continue;
    const colors = ['#ff3b8d', '#3fd0ff', '#6dff6d', '#ffe14d', '#ff7b00', '#c77dff'];
    [0, 2, 3].forEach(j => burst(q.x, q.y, q.z, colors[(r.n + j) % 6]));
    const far = dist(r.rocket);
    if (far < 70) { bang(1 - far / 80); setTimeout(() => bang((1 - far / 80) * .7), 350); }
    scene.remove(r.rocket); rockets.splice(k, 1);
  }
  for (const c of crackers) { // frightened animals run, then walk home
    const a = c.pet, q = a.g.position;
    a.g.visible = Math.hypot(q.x - p.x, q.z - p.z) < 60;
    const run = c.scared > now, hx = c.x + 1.8 - q.x, hz = c.z + 1 - q.z;
    if (!run && Math.hypot(hx, hz) < .2) { a.legs.forEach(l => l.rotation.x = 0); q.y = 0; continue; }
    const h = run ? Math.atan2(q.x - c.from.x, q.z - c.from.z) : Math.atan2(hx, hz), speed = run ? 6 : 1.2;
    a.g.rotation.y = h; q.x += Math.sin(h) * speed * dt; q.z += Math.cos(h) * speed * dt;
    const swing = Math.sin(now / (run ? 45 : 130)) * (run ? 1 : .5);
    a.legs.forEach((l, k) => l.rotation.x = k === 0 || k === 3 ? swing : -swing);
    q.y = run ? Math.abs(swing) * .35 : 0;
  }
  for (let k = bits.length - 1; k >= 0; k--) {
    const b = bits[k], a = b.p.geometry.attributes.position; b.age += dt;
    b.vel.forEach((v, i) => { v.y -= 6 * dt; a.setXYZ(i, a.getX(i) + v.x * dt, a.getY(i) + v.y * dt, a.getZ(i) + v.z * dt); });
    a.needsUpdate = true; b.p.material.opacity = 1 - b.age / 1.6;
    if (b.age > 1.6) { scene.remove(b.p); b.p.geometry.dispose(); b.p.material.dispose(); bits.splice(k, 1); }
  }
})();
})();

// ---------- Santa robots ----------
(() => {
const box = (g, w, h, d, c, x, y, z) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); g.add(m); return m;
};
const eye = new THREE.MeshBasicMaterial({ color: '#4ff3ff' });
function santa() {
  const g = new THREE.Group(), legs = [], arms = [];
  const s = (c, rx, ry, rz, px, py, pz, to = g) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat(c)); m.scale.set(rx, ry, rz); m.position.set(px, py, pz); to.add(m); return m;
  };
  const tube = (c, top, bottom, h, py, to = g) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 18), mat(c)); m.position.y = py; to.add(m); return m;
  };
  const red = '#b3121d', white = '#f7f5ef', skin = '#e8b08d', black = '#17130f';
  s(red, .55, .62, .47, 0, 1.22, 0); tube(red, .46, .6, .5, .92); tube(white, .61, .62, .12, .7);
  tube(black, .555, .57, .13, 1.05); box(g, .2, .17, .05, '#d9a520', 0, 1.05, .57);
  box(g, .1, .55, .04, white, 0, 1.38, .46);
  s(skin, .32, .34, .31, 0, 2.03, 0); s('#d98f78', .075, .07, .09, 0, 2.03, .32);
  for (const k of [-1, 1]) {
    s('#ffffff', .055, .038, .03, k * .11, 2.11, .28); s('#24435c', .025, .027, .02, k * .11, 2.11, .307);
    s(white, .09, .03, .04, k * .12, 2.18, .28).rotation.z = -k * .15;
    s('#dd8a7a', .065, .045, .025, k * .18, 1.99, .26);
    s(white, .17, .07, .07, k * .12, 1.93, .31).rotation.z = -k * .25;
    s(white, .11, .25, .17, k * .29, 1.93, -.02);
  }
  for (const [px, py, pz, r] of [[0, 1.73, .29, .2], [-.18, 1.82, .24, .15], [.18, 1.82, .24, .15], [-.1, 1.62, .36, .14], [.1, 1.62, .36, .14], [0, 1.5, .4, .12]]) s(white, r, r, r * .8, px, py, pz);
  s(white, .3, .28, .18, 0, 1.98, -.2);
  tube(white, .35, .35, .13, 2.29);
  tube(red, .17, .33, .36, 2.5); const tip = tube(red, .05, .17, .36, 2.76); tip.position.x = .1; tip.rotation.z = -.6;
  s(white, .11, .11, .11, .24, 2.89, 0);
  s('#7a5230', .36, .46, .3, 0, 1.4, -.62);
  for (const k of [-1, 1]) {
    for (const [list, px, py] of [[legs, .22, .72], [arms, .55, 1.55]]) {
      const j = new THREE.Group(); j.position.set(k * px, py, 0); g.add(j); list.push(j);
      if (list === legs) { tube(red, .17, .15, .4, -.2, j); tube(black, .15, .16, .32, -.52, j); s(black, .17, .11, .26, 0, -.66, .08, j); }
      else { tube(red, .16, .12, .58, -.28, j); tube(white, .14, .14, .1, -.55, j); s(black, .12, .13, .12, 0, -.68, 0, j); }
    }
  }
  const hi = label('🎅 Happy Christmas & New Year!', .65); hi.position.y = 3.6; hi.visible = false; g.add(hi);
  scene.add(g); return { g, legs, arms, hi };
}
const santas = DISTRICTS.map((d, i) => {
  const z = (i - 7) * 64 + 4, s = santa(); s.g.position.set(roadX(z) + 8, 0, z);
  return Object.assign(s, { z, dir: 1 });
});
let last = performance.now();
(function march() {
  requestAnimationFrame(march);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
  if (!avatar) return;
  const p = avatar.position;
  for (const s of santas) {
    const q = s.g.position, dist = Math.hypot(q.x - p.x, q.z - p.z);
    s.g.visible = dist < 75;
    if (!s.g.visible) continue;
    const greet = dist < 5;
    s.hi.visible = greet;
    if (greet) {                       // stop, face you and wave
      q.y = 0; s.g.rotation.y = Math.atan2(p.x - q.x, p.z - q.z);
      s.legs.forEach(l => l.rotation.x = 0); s.arms[0].rotation.set(0, 0, 0);
      s.arms[1].rotation.set(0, 0, 2.5 + Math.sin(t * 9) * .4);
      continue;
    }
    if ((t + q.z) % 12 < 5 && s.g.visible) {  // every 12 seconds, dance for 5
      const b = Math.sin(t * 8);
      s.g.rotation.y += dt * 2.5; s.g.position.y = Math.abs(b) * .3;
      s.arms[0].rotation.set(0, 0, -2.2 - b * .6); s.arms[1].rotation.set(0, 0, 2.2 - b * .6);
      s.legs[0].rotation.x = Math.max(0, b) * .7; s.legs[1].rotation.x = Math.max(0, -b) * .7;
      continue;
    }
    q.y = 0; s.arms[0].rotation.z = 0;
    q.z += s.dir * dt * 1.2;           // patrol beside the road
    if (Math.abs(q.z - s.z) > 9) { s.dir = q.z > s.z ? -1 : 1; }
    q.x = roadX(q.z) + 8;
    s.g.rotation.y = Math.atan2((roadX(q.z + s.dir) - roadX(q.z)), s.dir);
    const step = Math.round(Math.sin(t * 5) * 3) / 3 * .5; // jerky robot steps
    s.legs[0].rotation.x = s.arms[1].rotation.x = step;
    s.legs[1].rotation.x = s.arms[0].rotation.x = -step;
    s.arms[1].rotation.z = 0;
  }
})();
})();

// ---------- Mala padakkam: a long string that bursts for 30 seconds ----------
(() => {
const N = 150, BURN = 30, dummy = new THREE.Object3D();
const tube = new THREE.CylinderGeometry(.06, .06, .42, 6); tube.rotateZ(Math.PI / 2);
const red = mat('#e8202a');
const flash = new THREE.SphereGeometry(.35, 8, 6), fire = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .85 });
function spot(x0, z0, i) { // a wavy tail leading into a coil
  if (i < 60) return [x0 + Math.sin(i / 9) * .7, .08, z0 + i * .09, Math.sin(i / 9) * -.6];
  const k = i - 60, a = k * .33, r = 1.1 - k * .008;
  return [x0 + Math.sin(a) * r, .08 + Math.floor(k / 30) * .11, z0 + 6.4 + Math.cos(a) * r, a + Math.PI / 2];
}
function draw(s, from) {
  for (let i = 0; i < N; i++) {
    const [x, y, z, turn] = spot(s.x, s.z, i);
    dummy.position.set(x, y, z); dummy.rotation.y = turn; dummy.scale.setScalar(i < from ? 0 : 1);
    dummy.updateMatrix(); s.mesh.setMatrixAt(i, dummy.matrix);
  }
  s.mesh.instanceMatrix.needsUpdate = true;
}
const strings = DISTRICTS.map((d, i) => {
  const z = (i - 7) * 64 + 2, x = roadX(z + 3) + 9;
  const mesh = new THREE.InstancedMesh(tube, red, N); mesh.frustumCulled = false; scene.add(mesh);
  const spark = new THREE.Mesh(flash, fire); spark.visible = false; scene.add(spark);
  const s = { x, z, mesh, spark, start: 0, done: 0, gone: 0 }; draw(s, 0); return s;
});
let ctx, noise;
function pop(vol) {
  if (!ctx) {
    ctx = new AudioContext(); noise = ctx.createBuffer(1, ctx.sampleRate * .15, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5);
  }
  ctx.resume();
  const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = noise; src.playbackRate.value = .7 + Math.random() * .7;
  g.gain.value = vol; src.connect(g).connect(ctx.destination); src.start();
}
const light = n => { const s = strings[n]; if (s && !s.start && !s.gone) s.start = performance.now(); };
let close = -1;
const button = floating('🧨 മാലപ്പടക്കം കത്തിക്കൂ', 'bottom:320px;background:#c1121f;color:#fff;font-size:13px', () => {
  if (close < 0) return;
  pop(.01); light(close); socket.emit('act', { kind: 'mala', name: String(close) });
});
socket.on('act', m => { if (m.kind === 'mala') light(+m.name); });
let next = 0;
(function burn() {
  requestAnimationFrame(burn);
  if (!avatar) return;
  const p = avatar.position, now = performance.now();
  close = -1;
  strings.forEach((s, n) => {
    const far = Math.hypot(s.x - p.x, s.z + 3 - p.z);
    s.mesh.visible = far < 70;
    if (s.gone) { if (now > s.gone) { s.gone = 0; draw(s, 0); } return; }
    if (!s.start) { if (!me.ride && Math.hypot(s.x - p.x, s.z - p.z) < 3) close = n; return; }
    const at = Math.floor((now - s.start) / 1000 / BURN * N);
    if (at >= N) { s.start = 0; s.done = 0; s.spark.visible = false; s.gone = now + 20000; draw(s, N); return; }
    if (at !== s.done) { s.done = at; draw(s, at); }
    const [x, y, z] = spot(s.x, s.z, at);
    s.spark.visible = true; s.spark.position.set(x + (Math.random() - .5) * .5, y + Math.random() * .6, z + (Math.random() - .5) * .5);
    s.spark.scale.setScalar(.4 + Math.random() * 1.4);
    if (far < 60 && now > next) { pop((1 - far / 65) * (.5 + Math.random() * .5)); next = now + 40 + Math.random() * 110; }
  });
  button.hidden = close < 0;
})();
})();

// ---------- Swimming: sea and water places ----------
const dryAnimate = animateAvatar;
animateAvatar = (g, t, moving, dt) => {
  dryAnimate(g, t, moving, dt);
  const u = g.userData, p = g.position;
  const sea = Math.abs(p.x) > 151;
  const pool = !sea && pools.some(q => Math.abs(q.x - p.x) < 6 && Math.abs(q.z - p.z) < 4.5);
  if ((sea || pool) && !u.type && p.y < 0.3) {
    const top = (sea ? -1.6 : 0.1) / g.scale.y; // water level, for any character size
    u.swim = true; u.body.visible = true;
    u.tag.position.y = top + 2.2;
    u.body.rotation.x = moving ? 1.35 : 0;
    u.body.position.set(0, top + (moving ? -0.25 : -1.3) + Math.sin(t * 3) * 0.07, moving ? -0.9 : 0);
    if (moving) { // freestyle strokes and flutter kick
      u.left.rotation.x = -t * 6; u.right.rotation.x = -t * 6 + Math.PI;
      u.legL.rotation.x = Math.sin(t * 12) * 0.4; u.legR.rotation.x = -u.legL.rotation.x;
    } else { // treading water
      u.left.rotation.z = -1.3 - Math.sin(t * 3) * 0.3; u.right.rotation.z = -u.left.rotation.z;
      u.legL.rotation.x = Math.sin(t * 4) * 0.35; u.legR.rotation.x = -u.legL.rotation.x;
    }
  } else if (u.swim) {
    u.swim = false; u.body.position.z = 0; u.tag.position.y = 2.6;
  }
};
