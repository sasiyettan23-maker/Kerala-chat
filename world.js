// The 3D world: scenery, districts and avatars
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f8ad75');
scene.fog = new THREE.Fog('#f8ad75', 50, 130);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight('#ffe3c2', '#2f6b45', 0.75));
const sun = new THREE.DirectionalLight('#ffb060', 0.9);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
scene.add(sun, sun.target);

const mats = {};
const mat = c => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
function mesh(geo, color, x, y, z, parent = scene) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  parent.add(m); return m;
}
const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
const cyl = (a, b, h, c, x, y, z, p) => mesh(new THREE.CylinderGeometry(a, b, h, 8), c, x, y, z, p);
const ball = (r, c, x, y, z, p) => mesh(new THREE.SphereGeometry(r, 12, 10), c, x, y, z, p);
const cone = (r, h, c, x, y, z, p) => mesh(new THREE.ConeGeometry(r, h, 8), c, x, y, z, p);

// Text sprite for signs, nameplates and emoji
function label(text, scale = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = '#12372a'; g.fillStyle = '#fff';
  g.strokeText(text, 256, 48, 500); g.fillText(text, 256, 48, 500);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  s.scale.set(5.3 * scale, scale, 1); return s;
}
function sign(text, x, y, z) { const s = label(text); s.position.set(x, y, z); scene.add(s); }

box(80, 1, 300, '#5a9e3f', 8, -0.5, 0);                 // land
box(5, 0.05, 280, '#55535a', 4, 0.03, 0);               // village road
for (let z = -138; z < 140; z += 6) box(0.2, 0.02, 2.5, '#fff', 4, 0.07, z);

// Animated backwater and a canal with a wooden bridge
const waters = [];
function water(w, d, x, y, z) {
  const m = mesh(new THREE.PlaneGeometry(w, d, 20, 60).rotateX(-Math.PI / 2), '#2a9d9f', x, y, z);
  m.castShadow = false; waters.push(m);
}
water(70, 300, -67, -0.2, 0);
water(80, 5, 8, 0.12, 20);
for (let z = 17; z <= 23; z += 0.7) box(6, 0.2, 0.6, '#9b6a3c', 4, 0.25, z);

function palm(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  cyl(0.18, 0.3, 5, '#8a6240', 0, 2.5, 0, g);
  const top = new THREE.Group(); top.position.y = 5; g.add(top);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Group(); leaf.rotation.y = i * Math.PI / 3; top.add(leaf);
    box(2.4, 0.08, 0.6, '#2f8f3a', 1.2, -0.2, 0, leaf).rotation.z = -0.35;
  }
  ball(0.3, '#7a9a2c', 0.25, -0.3, 0, top);
  palms.push(top);
}
const palms = [];
for (let z = -135; z < 140; z += 9) { palm(-28, z); palm(45, z + 4); }

function bench(x, z) { box(2, 0.2, 0.6, '#8b5a2b', x, 0.5, z); box(2, 0.6, 0.1, '#8b5a2b', x, 0.9, z + 0.3); }
function lamp(x, z) {
  cyl(0.08, 0.1, 3, '#333', x, 1.5, z);
  ball(0.25, '#ffd27a', x, 3.1, z).material = new THREE.MeshBasicMaterial({ color: '#ffd27a' });
}
// Town square
box(14, 0.1, 12, '#c9a57b', 6, 0.02, 2);
[[0, -3], [12, -3], [0, 8], [12, 8]].forEach(p => lamp(...p));
bench(9, 6); bench(9, -1);

// Chayakada (tea shop) with samovar and hanging lights
box(7, 3, 3, '#d9b38c', -8, 1.5, -5);
box(8.5, 0.3, 6, '#a63d2f', -8, 3.3, -3.6);
box(5, 1, 0.8, '#6b4226', -8, 0.5, -2.7);
cyl(0.35, 0.45, 0.9, '#b87333', -6.5, 1.45, -2.7); cone(0.3, 0.3, '#b87333', -6.5, 2.05, -2.7);
for (const x of [-11, -8, -5]) ball(0.18, '#ffd27a', x, 2.7, -1).material = new THREE.MeshBasicMaterial({ color: '#ffd27a' });
const warm = new THREE.PointLight('#ffb347', 1, 12); warm.position.set(-8, 2.6, -1); scene.add(warm);
bench(-10, 0); bench(-6, 0);
sign('Chayakada ☕', -8, 4.3, -2);

// Dock and Kettuvallam houseboat
box(10, 0.3, 3, '#9b6a3c', -35, 0, 0);
const boat = new THREE.Group(); boat.position.set(-44, 0.3, 0); scene.add(boat);
box(4, 1, 10, '#5b3a21', 0, 0, 0, boat);
const roof = cyl(2, 2, 7, '#c99a4b', 0, 1.2, 0, boat); roof.rotation.x = Math.PI / 2;
sign('Houseboat dock', -36, 3, 0);

// 14 districts, north (top of list) to south
const DISTRICTS = [
  ['Kasaragod', 'fort'], ['Kannur', 'fort'], ['Wayanad', 'hills'], ['Kozhikode', 'beach'],
  ['Malappuram', 'town'], ['Palakkad', 'paddy'], ['Thrissur', 'festival'], ['Ernakulam', 'fort'],
  ['Idukki', 'hills'], ['Kottayam', 'town'], ['Alappuzha', 'water'], ['Pathanamthitta', 'hills'],
  ['Kollam', 'water'], ['Thiruvananthapuram', 'beach']
].map(([name, theme], i) => ({ name, theme, z: -130 + i * 20,
  x: theme === 'hills' ? 24 : ['beach', 'water'].includes(theme) ? -19 : 16 }));

for (const d of DISTRICTS) {
  const { x, z, theme } = d;
  sign(d.name, x, 5, z - 4);
  if (theme === 'hills') for (let i = 0; i < 3; i++) cone(5, 4 + i, '#3f7d3a', x + 10, 2, z - 6 + i * 6);
  if (theme === 'beach') { box(10, 0.1, 14, '#efd595', x - 4, 0.03, z); cone(1.5, 0.7, '#e4572e', x - 5, 2, z); cyl(0.08, 0.08, 2, '#fff', x - 5, 1, z); }
  if (theme === 'water') { box(2, 0.6, 6, '#5b3a21', -34, 0.1, z); palm(x - 4, z + 4); }
  if (theme === 'fort') for (let i = -2; i <= 2; i++) box(1.6, i % 2 ? 2 : 2.6, 1, '#a9744f', x + i * 1.6, 1.2, z - 6);
  if (theme === 'paddy') for (let i = 0; i < 40; i++) cone(0.2, 0.8, '#d6c84a', x + 3 + (i % 8), 0.4, z - 3 + (i / 8 | 0) * 1.4);
  if (theme === 'festival') for (let i = -1; i <= 1; i++) { cyl(0.05, 0.05, 2.5, '#ffd700', x + i * 2, 1.25, z - 6); cone(1, 0.6, '#c1121f', x + i * 2, 2.7, z - 6); }
  if (theme === 'town') { box(4, 2.5, 3, '#f1dca7', x + 3, 1.25, z - 6); cone(3.2, 1.5, '#a63d2f', x + 3, 3.2, z - 6); }
  palm(x + 6, z + 7); bench(x, z + 3); lamp(x - 3, z - 2);
}

// Cute chibi avatar
function makeAvatar(p) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  cyl(0.38, 0.45, 0.6, '#fff8e7', 0, 0.45, 0, body);                  // mundu
  cyl(0.46, 0.46, 0.08, '#d4a017', 0, 0.19, 0, body);                 // kasavu border
  cyl(0.3, 0.4, 0.55, p.color, 0, 1.0, 0, body);                      // shirt
  ball(0.48, '#c98d63', 0, 1.7, 0, body);
  ball(0.5, '#1d120c', 0, 1.82, -0.08, body);                         // hair
  for (const x of [-0.17, 0.17]) ball(p.style === 'shades' ? 0.13 : 0.07, '#111', x, 1.7, 0.45, body);
  if (p.style === 'shades') box(0.2, 0.04, 0.04, '#111', 0, 1.72, 0.54, body);
  const arm = x => { const a = new THREE.Group(); a.position.set(x, 1.2, 0); body.add(a); cyl(0.09, 0.09, 0.55, '#c98d63', 0, -0.27, 0, a); return a; };
  g.userData = { body, left: arm(-0.42), right: arm(0.42), wave: 0 };
  setName(g, p); scene.add(g); return g;
}
function setName(g, p) {
  g.remove(g.userData.tag);
  g.userData.tag = label(`${p.name} (${p.district})`, 0.55);
  g.userData.tag.position.y = 2.6; g.add(g.userData.tag);
}
function animateAvatar(g, t, moving, dt) {
  const u = g.userData;
  u.body.position.y = Math.abs(Math.sin(t * (moving ? 10 : 2))) * (moving ? 0.15 : 0.04);
  u.left.rotation.x = moving ? Math.sin(t * 10) * 0.8 : 0;
  u.right.rotation.x = -u.left.rotation.x;
  u.wave = Math.max(0, u.wave - dt);
  u.right.rotation.z = u.wave ? 2.4 + Math.sin(t * 14) * 0.4 : 0;
}
function animateWorld(t) {
  palms.forEach((p, i) => p.rotation.z = Math.sin(t * 1.3 + i) * 0.06);
  for (const w of waters) {
    const a = w.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setY(i, Math.sin(t * 2 + a.getX(i) + a.getZ(i) * 0.6) * 0.08);
    a.needsUpdate = true;
  }
}
