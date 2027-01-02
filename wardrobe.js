// Profile button and wardrobe
const OUTFITS = { // name, upper colour, lower colour, style
  girl: { o1: ['Blue check + hat', '#ffffff', 'check', 'frock'], o2: ['White frock', '#fffaf0', '#fffaf0', 'frock'], o3: ['Mint frock', '#a9e0b8', '#a9e0b8', 'frock'] },
  boy: { o1: ['Check shirt + hat', 'check', '#3f6690', 'shorts'], o2: ['White shirt', '#fffaf0', '#c2a47c', 'pants'], o3: ['Green dungarees', '#f3f0e6', '#6f9466', 'dungaree'] }
};
const outfitOf = L => L.gender === 'girl' ? OUTFITS.girl : OUTFITS.boy;
let gingham;
function cloth(col) {
  if (col !== 'check') return mat(col);
  if (!gingham) {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(40,105,200,.55)'; g.fillRect(0, 0, 16, 32); g.fillRect(0, 0, 32, 16);
    const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(8, 5);
    gingham = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
  }
  return gingham;
}
dress = (g, p) => {
  const u = g.userData, body = u.body, L = lookOf(p), girl = L.gender === 'girl', id = outfitOf(L)[L.top] ? L.top : 'o1';
  const [, upper, lower, style] = outfitOf(L)[id];
  const SKIN = '#f2c3a0', HAIR = '#3a2116';
  body.traverse(o => o.geometry?.dispose()); body.clear();
  const group = (x, y) => { const l = new THREE.Group(); l.position.set(x, y, 0); body.add(l); return l; };
  const add = (geo, col, x, y, z, at = body) => { const m = mesh(geo, '#ffffff', x, y, z, at); m.material = cloth(col); return m; };
  const tube = (a, b, h, col, x, y, at) => add(new THREE.CylinderGeometry(a, b, h, 20), col, x, y, 0, at);
  const orb = (r, col, x, y, z, sx = 1, sy = 1, sz = 1, at) => { const m = add(new THREE.SphereGeometry(r, 20, 16), col, x, y, z, at); m.scale.set(sx, sy, sz); return m; };
  [u.legL, u.legR] = [-0.13, 0.13].map(x => {
    const leg = group(x, 0.85);
    tube(0.1, 0.065, 0.76, style === 'pants' || style === 'dungaree' ? lower : SKIN, 0, -0.38, leg);
    if (style === 'shorts') tube(0.125, 0.12, 0.36, lower, 0, -0.14, leg);
    tube(0.075, 0.08, 0.12, '#ffffff', 0, -0.7, leg);
    orb(0.1, girl ? '#f7f3ea' : '#7a5234', 0, -0.78, 0.05, 1, 0.7, 1.6, leg);
    return leg;
  });
  tube(0.21, 0.18, 0.55, upper, 0, 1.14);
  orb(0.22, upper, 0, 1.38, 0, 1.15, 0.6, 0.85);
  if (style === 'frock') {
    const pts = [[0.52, 0], [0.43, 0.15], [0.3, 0.33], [0.19, 0.5]].map(a => new THREE.Vector2(...a));
    add(new THREE.LatheGeometry(pts, 28), lower === '#fffaf0' || lower === 'check' ? lower : lower, 0, 0.43, 0).material.side = THREE.DoubleSide;
    tube(0.195, 0.195, 0.07, '#fffaf0', 0, 0.93);
    if (lower === 'check') { box(0.24, 0.4, 0.03, '#ffffff', 0, 0.7, 0.42, body).rotation.x = -0.4; for (const x of [-0.11, 0.11]) box(0.06, 0.4, 0.03, '#ffffff', x, 1.2, 0.2, body); }
  } else tube(0.2, 0.22, 0.2, lower, 0, 0.88);
  if (style === 'dungaree') { box(0.26, 0.28, 0.06, lower, 0, 1.1, 0.19, body); for (const x of [-0.11, 0.11]) for (const z of [-0.2, 0.2]) box(0.05, 0.32, 0.03, lower, x, 1.28, z, body); }
  [u.left, u.right] = [-0.31, 0.31].map(x => {
    const arm = group(x, 1.36);
    orb(0.1, upper, 0, -0.04, 0, 1, 1.15, 1, arm);
    tube(0.055, 0.04, 0.52, SKIN, 0, -0.33, arm); orb(0.06, SKIN, 0, -0.62, 0, 1, 1.2, 0.8, arm);
    return arm;
  });
  tube(0.07, 0.08, 0.14, SKIN, 0, 1.5);
  orb(0.28, SKIN, 0, 1.79, 0, 0.95, 1.05, 0.95);
  orb(0.31, HAIR, 0, 1.86, -0.06, 1.02, 1, 1);
  for (const x of [-0.1, 0.1]) { orb(0.045, '#ffffff', x, 1.8, 0.25, 1, 1.2, 0.5); orb(0.028, '#2a170e', x, 1.8, 0.272, 1, 1.2, 0.5); orb(0.04, '#f0a090', x * 1.6, 1.71, 0.22, 1, 0.6, 0.4); }
  box(0.08, 0.02, 0.02, '#b4574a', 0, 1.67, 0.262, body);
  if (girl) { orb(0.24, HAIR, 0, 1.64, -0.17, 1.15, id === 'o3' ? 1 : 1.35, 0.7); if (id === 'o3') for (let i = 0; i < 6; i++) orb(0.09 - i * 0.008, HAIR, 0, 1.55 - i * 0.12, -0.34 - i * 0.02); }
  if (id === 'o1') { tube(0.54, 0.54, 0.035, '#e3bd74', 0, 2.06); tube(0.25, 0.3, 0.2, '#e3bd74', 0, 2.17); tube(0.29, 0.31, 0.06, girl ? '#ffffff' : '#7a5234', 0, 2.11); }
};
function changeStyle(key, value) {
  me.look = { gender: 'girl', top: 'o1', ...me.look, [key]: value };
  dress(avatar, me); socket.emit('look', me.look);
  try { localStorage.setItem('look', JSON.stringify(me.look)); } catch {}
  drawWardrobe();
}
function drawWardrobe() {
  const L = lookOf(me), gender = L.gender === 'girl' ? 'girl' : 'boy', now = outfitOf(L)[L.top] ? L.top : 'o1';
  const row = (title, key, list, cur) => {
    const r = document.createElement('div'); r.className = 'row';
    r.append(Object.assign(document.createElement('b'), { textContent: title }));
    for (const [v, text] of list) { const b = Object.assign(document.createElement('button'), { textContent: text, onclick: () => changeStyle(key, v) }); if (v === cur) b.classList.add('on'); r.append(b); }
    return r;
  };
  $('options').replaceChildren(row('Character', 'gender', [['girl', 'Girl'], ['boy', 'Boy']], gender),
    row('Dress', 'top', Object.entries(OUTFITS[gender]).map(([k, o]) => [k, o[0]]), now));
}

$('profileBtn').onclick = () => {
  $('pname').textContent = `${me.name} (${me.district})`;
  $('wardrobe').hidden = true; $('profile').hidden = false;
};
$('styleBtn').onclick = () => {
  $('profile').hidden = true; $('wardrobe').hidden = false;
  yaw = avatar.rotation.y; // turn the camera to your front
  drawWardrobe();
};
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.parentElement.hidden = true);

// Bring back the style you chose last time
const startGame = start;
start = name => {
  startGame(name);
  me.look = { gender: $('style').value, top: 'o1' }; dress(avatar, me); socket.emit('look', me.look);
  try {
    const saved = JSON.parse(localStorage.getItem('look'));
    if (saved) { me.look = saved; dress(avatar, me); socket.emit('look', saved); }
  } catch {}
};

socket.on('look', ({ id, look }) => {
  const o = others[id];
  if (o) { o.p.look = look; dress(o.a, o.p); }
});

