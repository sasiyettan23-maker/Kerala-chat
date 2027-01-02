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

// ---------- Map: long Kerala strip, sea on the west, winding highway ----------
const roadX = z => 26 * Math.sin(z / 55) + 9 * Math.sin(z / 23);
{ // rounded island with slanted edges
  const s = new THREE.Shape(), w = 150, h = 520, r = 100;
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelThickness: 1.6, bevelSize: 5, bevelSegments: 1, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2).translate(0, -1.8, -32);
  mesh(geo, '#63ab43', 0, 0, 0).castShadow = false;
}
const waters = [];
function water(w, d, x, y, z) {
  const m = mesh(new THREE.PlaneGeometry(w, d, 16, 160).rotateX(-Math.PI / 2), '#2a9fb8', x, y, z);
  m.castShadow = false; waters.push(m);
}
water(800, 1400, 0, -1.6, -32);
box(8, 0.06, 840, '#efd595', -146, 0.01, -32);                      // sandy coast

// A ribbon that follows the road curve
function ribbon(offset, width, y, color) {
  const pts = [], idx = [];
  for (let z = -495, i = 0; z <= 432; z += 3, i++) {
    const x = roadX(z) + offset;
    pts.push(x - width / 2, y, z, x + width / 2, y, z);
    if (i) { const a = i * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setIndex(idx); g.computeVertexNormals();
  mesh(g, color, 0, 0, 0).castShadow = false;
}
ribbon(0, 10, 0.04, '#55535a');
ribbon(-4.6, 0.25, 0.06, '#ffffff');
ribbon(4.6, 0.25, 0.06, '#ffffff');
for (let z = -492; z < 430; z += 6)
  box(0.3, 0.02, 2.6, '#ffd84d', roadX(z), 0.07, z).rotation.y = Math.atan(roadX(z + 0.5) - roadX(z - 0.5));

const palms = [];
function palm(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  cyl(0.18, 0.3, 5, '#8a6240', 0, 2.5, 0, g);
  const top = new THREE.Group(); top.position.y = 5; g.add(top);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Group(); leaf.rotation.y = i * Math.PI / 3; top.add(leaf);
    box(2.4, 0.08, 0.6, '#2f8f3a', 1.2, -0.2, 0, leaf).rotation.z = -0.35;
  }
  palms.push(top);
}
const nearBoard = z => { const m = (((z + 478) % 64) + 64) % 64; return m < 7 || m > 57; }; // keep district boards clear
for (let z = -485; z < 425; z += 17) {
  palm(roadX(z) - 9, z); if (!nearBoard(z + 8)) palm(roadX(z + 8) + 9, z + 8);
  palm(-132, z); palm(134, z + 6);
}

function bench(x, z) { box(2, 0.2, 0.6, '#8b5a2b', x, 0.5, z); box(2, 0.6, 0.1, '#8b5a2b', x, 0.9, z + 0.3); }
function lamp(x, z) { cyl(0.08, 0.1, 3, '#333', x, 1.5, z); ball(0.25, '#ffd27a', x, 3.1, z); }

// Signboard standing on two wooden posts
function board(ml, en, x, z) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 144;
  const g = c.getContext('2d');
  g.fillStyle = '#0d4a35'; g.fillRect(0, 0, 384, 144);
  g.fillStyle = '#e8cf85'; g.fillRect(0, 94, 384, 50);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffe9a8'; g.font = 'bold 40px system-ui'; g.fillText(ml, 192, 50, 364);
  g.fillStyle = '#12372a'; g.font = 'bold 28px system-ui'; g.fillText(en, 192, 119, 364);
  const face = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
  for (const back of [0, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.9), face);
    m.position.set(x, 3.1, z + (back ? -0.08 : 0.08)); m.rotation.y = back * Math.PI; scene.add(m);
  }
  box(5.2, 2.1, 0.1, '#6b4226', x, 3.1, z);
  for (const s of [-2, 2]) cyl(0.13, 0.16, 3.4, '#8a5a2e', x + s, 1.7, z - 0.2);
}

// Natural water: moving ripples with light and dark waves
const ripples = [];
function ripple(geo, x, y, z) {
  geo.rotateX(-Math.PI / 2);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
  const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#bfe9ff', flatShading: true }));
  m.position.set(x, y, z); scene.add(m); ripples.push(m);
}
function pond(x, z, r) {
  ripple(new THREE.RingGeometry(0.01, r, 40, 10), x, 0.14, z);
  for (let i = 0; i < 34; i++) { // uneven muddy, stony bank
    const a = i / 34 * Math.PI * 2, k = r + 0.2 + Math.sin(i * 7) * 0.2;
    ball(0.45 + (i % 3) * 0.15, i % 4 ? '#6f5a3c' : '#8b8d84', x + Math.cos(a) * k, 0, z + Math.sin(a) * k).scale.y = 0.55;
  }
}

// Scenery for each kind of place
const glow = (x, y, z) => ball(0.18, '#ffd27a', x, y, z);
const props = {
  beach(x, z) { box(12, 0.08, 10, '#efd595', x, 0.05, z); for (const s of [-3, 3]) { cyl(0.08, 0.08, 2, '#fff', x + s, 1, z); cone(1.6, 0.7, s < 0 ? '#e4572e' : '#1d8fa8', x + s, 2.2, z); } },
  fort(x, z) { for (let i = -3; i <= 3; i++) box(1.7, i % 2 ? 2.2 : 3, 1.4, '#a9623f', x + i * 1.7, 1.4, z - 4); cyl(2, 2.3, 4, '#9a5636', x - 7, 2, z - 4); cyl(2, 2.3, 4, '#9a5636', x + 7, 2, z - 4); },
  hill(x, z) { for (const [dx, h] of [[-7, 7], [0, 11], [7, 6]]) cone(6, h, '#3f7d3a', x + dx, h / 2, z - 11); },
  water(x, z) { pond(x, z - 3, 6); },
  temple(x, z) { box(7, 2.6, 4, '#f1e2bd', x, 1.3, z - 5); for (let i = 0; i < 2; i++) cone(5 - i * 1.6, 1.6, '#a63d2f', x, 3.4 + i * 1.3, z - 5).rotation.y = Math.PI / 4; cyl(0.1, 0.1, 6, '#d4a017', x + 5, 3, z - 3); },
  town(x, z) { for (const [dx, c] of [[-4, '#f1dca7'], [3, '#d9e8d0']]) { box(4.5, 2.6, 3, c, x + dx, 1.3, z - 5); cone(3.6, 1.6, '#a63d2f', x + dx, 3.4, z - 5); } },
  falls(x, z) { box(10, 7, 3, '#77716a', x, 3.5, z - 8); box(3, 7, 0.2, '#dff6ff', x, 3.5, z - 6.4); box(8, 0.08, 6, '#2a9fb8', x, 0.06, z - 3); },
  chaya(x, z) { box(7, 3, 3, '#d9b38c', x, 1.5, z - 6); box(8.5, 0.3, 6, '#a63d2f', x, 3.3, z - 4.6); box(5, 1, 0.8, '#6b4226', x, 0.5, z - 3.7); cyl(0.35, 0.45, 0.9, '#b87333', x + 1.5, 1.45, z - 3.7); for (const dx of [-3, 0, 3]) glow(x + dx, 2.7, z - 2); bench(x - 2, z - 1); }
};

// District: [English, Malayalam, places: [English, Malayalam, kind]], north to south
const DATA = [
  ['Kasaragod', 'കാസർഗോഡ്', 'Bekal Fort|ബേക്കൽ കോട്ട|fort,Ranipuram|റാണിപുരം|hill,Ananthapura Temple|അനന്തപുര ക്ഷേത്രം|temple'],
  ['Kannur', 'കണ്ണൂർ', 'Muzhappilangad Beach|മുഴപ്പിലങ്ങാട് ബീച്ച്|beach,St Angelo Fort|സെന്റ് ആഞ്ചലോ കോട്ട|fort,Paithalmala|പൈതൽമല|hill'],
  ['Wayanad', 'വയനാട്', 'Edakkal Caves|എടക്കൽ ഗുഹ|hill,Banasura Dam|ബാണാസുര ഡാം|water,Chembra Peak|ചെമ്പ്ര പീക്ക്|hill'],
  ['Kozhikode', 'കോഴിക്കോട്', 'Kozhikode Beach|കോഴിക്കോട് ബീച്ച്|beach,Mananchira|മാനാഞ്ചിറ|water,Beypore|ബേപ്പൂർ|water'],
  ['Malappuram', 'മലപ്പുറം', 'Karipur Airport|കരിപ്പൂർ വിമാനത്താവളം|town,Kottakkunnu|കോട്ടക്കുന്ന്|hill,Nilambur|നിലമ്പൂർ|town'],
  ['Palakkad', 'പാലക്കാട്', 'Palakkad Fort|പാലക്കാട് കോട്ട|fort,Malampuzha Dam|മലമ്പുഴ ഡാം|water,Nelliyampathy|നെല്ലിയാമ്പതി|hill'],
  ['Thrissur', 'തൃശ്ശൂർ', 'Vadakkunnathan|വടക്കുംനാഥൻ|temple,Athirappilly|അതിരപ്പിള്ളി|falls,Guruvayur|ഗുരുവായൂർ|temple'],
  ['Ernakulam', 'എറണാകുളം', 'Fort Kochi|ഫോർട്ട് കൊച്ചി|fort,Chayakada|ചായക്കട|chaya,Marine Drive|മറൈൻ ഡ്രൈവ്|water'],
  ['Idukki', 'ഇടുക്കി', 'Munnar|മൂന്നാർ|hill,Idukki Dam|ഇടുക്കി ഡാം|water,Thekkady|തേക്കടി|hill'],
  ['Kottayam', 'കോട്ടയം', 'Kumarakom|കുമരകം|water,Illikkal Kallu|ഇല്ലിക്കൽ കല്ല്|hill,Bharananganam|ഭരണങ്ങാനം|town'],
  ['Alappuzha', 'ആലപ്പുഴ', 'Punnamada|പുന്നമട|water,Alappuzha Beach|ആലപ്പുഴ ബീച്ച്|beach,Ambalappuzha|അമ്പലപ്പുഴ|temple'],
  ['Pathanamthitta', 'പത്തനംതിട്ട', 'Gavi|ഗവി|hill,Konni|കോന്നി|town,Aranmula|ആറന്മുള|temple'],
  ['Kollam', 'കൊല്ലം', 'Ashtamudi|അഷ്ടമുടി|water,Jatayu Para|ജടായുപ്പാറ|hill,Thenmala|തെന്മല|falls'],
  ['Thiruvananthapuram', 'തിരുവനന്തപുരം', 'Kovalam|കോവളം|beach,Padmanabhaswamy|പത്മനാഭസ്വാമി ക്ഷേത്രം|temple,Ponmudi|പൊന്മുടി|hill']
];
const DISTRICTS = DATA.map(([name, ml, list], i) => {
  const mid = (i - 7) * 64;
  board(`${ml} ജില്ല`, `${name} District`, roadX(mid - 30) + 9, mid - 30);
  const places = list.split(',').map((item, k) => {
    const [en, mal, kind] = item.split('|');
    const z = mid + (k - 1) * 20, side = k === 1 ? -1 : 1, x = roadX(z) + side * 27;
    box(22, 0.05, 3, '#c9a57b', roadX(z) + side * 15, 0.03, z);   // lane from the highway
    props[kind](x, z);
    lamp(x - side * 11, z + 2.5); bench(x, z + 4);
    return { name: en, ml: mal, x: x - side * 3, z: z + 1 };
  });
  return { name, ml, places };
});

// Cute chibi avatar with changeable style
const lookOf = p => ({ bottom: 'mundu', bottomColor: '#fff8e7', shirt: p.color || '#e4572e', head: 'none',
  headColor: '#c1121f', glasses: p.style === 'shades' ? 'shades' : 'none', guitar: false, ...p.look });

function dress(g, p) {
  const u = g.userData, body = u.body, L = lookOf(p);
  body.traverse(o => o.geometry?.dispose());
  body.clear();
  const limb = (x, y) => { const l = new THREE.Group(); l.position.set(x, y, 0); body.add(l); return l; };
  const pants = L.bottom === 'pants';
  [u.legL, u.legR] = [-0.18, 0.18].map(x => {
    const leg = limb(x, 0.65);
    cyl(0.12, 0.11, 0.55, pants ? L.bottomColor : '#c98d63', 0, -0.28, 0, leg);
    box(0.24, 0.14, 0.38, '#f4f4f4', 0, -0.58, 0.07, leg);            // shoes
    return leg;
  });
  if (L.bottom === 'shorts') { u.legL.children[0].material = u.legR.children[0].material = mat('#c98d63');
    for (const leg of [u.legL, u.legR]) cyl(0.14, 0.13, 0.25, L.bottomColor, 0, -0.12, 0, leg); }
  else if (L.bottom === 'saree') {
    cyl(0.33, 0.5, 0.85, L.bottomColor, 0, 0.45, 0, body); cyl(0.49, 0.5, 0.07, '#d4a017', 0, 0.08, 0, body);
    box(0.2, 0.85, 0.05, L.bottomColor, 0, 0.98, 0.36, body).rotation.z = -0.6;
  }
  else if (!pants) {
    cyl(0.34, 0.42, 0.52, L.bottomColor, 0, 0.45, 0, body);           // mundu
    cyl(0.43, 0.43, 0.07, '#d4a017', 0, 0.22, 0, body);
    if (L.bottom === 'lungi') for (const [r, y] of [[0.37, 0.6], [0.4, 0.42], [0.43, 0.23]]) cyl(r, r + 0.01, 0.05, '#f4f4f4', 0, y, 0, body);
  }
  cyl(0.29, 0.37, 0.6, L.shirt, 0, 0.97, 0, body);
  if (L.top === 'kurta') { cyl(0.37, 0.46, 0.4, L.shirt, 0, 0.53, 0, body); box(0.04, 0.45, 0.03, '#d4a017', 0, 1.02, 0.35, body); }
  if (L.top === 'jacket') { box(0.16, 0.55, 0.04, '#f4f4f4', 0, 0.97, 0.34, body); for (const x of [-0.12, 0.12]) box(0.07, 0.5, 0.05, '#222222', x, 1, 0.35, body).rotation.z = x; }
  if (L.top === 'stripes') for (const [r, y] of [[0.32, 1.14], [0.345, 0.97], [0.37, 0.8]]) cyl(r, r + 0.008, 0.06, '#fff8e7', 0, y, 0, body);
  [u.left, u.right] = [-0.42, 0.42].map(x => {
    const arm = limb(x, 1.2);
    cyl(0.11, 0.1, 0.26, L.shirt, 0, -0.12, 0, arm);
    cyl(0.08, 0.08, 0.34, '#c98d63', 0, -0.4, 0, arm);
    ball(0.1, '#c98d63', 0, -0.6, 0, arm);
    return arm;
  });
  ball(0.47, '#c98d63', 0, 1.68, 0, body);
  ball(0.49, '#1d120c', 0, 1.8, -0.09, body);                         // hair
  for (const x of [-0.17, 0.17]) {
    ball(0.065, '#111', x, 1.7, 0.45, body);
    if (L.glasses === 'specs') mesh(new THREE.TorusGeometry(0.13, 0.022, 6, 16), '#111', x, 1.7, 0.51, body);
    if (L.glasses === 'shades') box(0.27, 0.16, 0.05, '#111', x, 1.71, 0.51, body);
  }
  if (L.glasses !== 'none') box(0.12, 0.03, 0.03, '#111', 0, 1.73, 0.52, body);
  box(0.16, 0.035, 0.04, '#7a2e22', 0, 1.49, 0.45, body);             // smile
  if (L.head === 'cap') {
    mesh(new THREE.SphereGeometry(0.52, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), L.headColor, 0, 1.92, -0.04, body);
    box(0.5, 0.06, 0.35, L.headColor, 0, 1.95, 0.5, body);
  }
  if (L.head === 'hat') { cyl(0.75, 0.75, 0.05, L.headColor, 0, 2.05, -0.03, body); cyl(0.36, 0.42, 0.35, L.headColor, 0, 2.22, -0.03, body); }
  if (L.head === 'turban') for (let i = 0; i < 3; i++) cyl(0.46 - i * 0.07, 0.52 - i * 0.07, 0.13, L.headColor, 0, 1.98 + i * 0.11, -0.04, body).rotation.z = i % 2 ? 0.1 : -0.1;
  if (L.head === 'band') cyl(0.49, 0.5, 0.14, L.headColor, 0, 1.99, -0.05, body);
  if (L.head === 'jasmine') for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.5 + i / 12);                               // garland behind the hair
    ball(0.075, i % 2 ? '#ffffff' : '#f3f7d8', Math.sin(a) * 0.5, 1.82, Math.cos(a) * 0.5 - 0.09, body);
  }
  if (L.guitar) {
    const gt = limb(0, 1); gt.position.z = -0.45; gt.rotation.z = -0.6;
    for (const [r, y] of [[0.3, -0.2], [0.22, 0.14]]) cyl(r, r, 0.12, '#d9962f', 0, y, 0, gt).rotation.x = Math.PI / 2;
    box(0.09, 0.75, 0.07, '#5b3a21', 0, 0.62, 0, gt);
    ball(0.08, '#111', 0, -0.12, -0.05, gt);
  }
}

function makeAvatar(p) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  g.userData = { body, wave: 0 };
  dress(g, p); setName(g, p); scene.add(g); return g;
}
function setName(g, p) {
  g.remove(g.userData.tag);
  g.userData.tag = label(`${p.name} (${p.district})`, 0.55);
  g.userData.tag.position.y = 2.6; g.add(g.userData.tag);
}
function animateAvatar(g, t, moving, dt) {
  const u = g.userData, swing = moving ? Math.sin(t * 10) * 0.7 : 0;
  u.body.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.08 : Math.sin(t * 2) * 0.015;
  u.body.rotation.x = moving ? 0.08 : 0;
  u.legL.rotation.x = swing; u.legR.rotation.x = -swing;
  u.left.rotation.x = -swing; u.right.rotation.x = swing;
  u.wave = Math.max(0, u.wave - dt);
  u.right.rotation.z = u.wave ? 2.4 + Math.sin(t * 14) * 0.4 : 0.08;
  u.left.rotation.z = -0.08;
}
function animateWorld(t) {
  for (const m of ripples) {
    const p = m.geometry.attributes.position, c = m.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const h = Math.sin(x * 1.9 + t * 2.4) * 0.6 + Math.sin(z * 2.7 - t * 1.8) * 0.4;
      p.setY(i, h * 0.09);
      c.setXYZ(i, 0.1 + h * 0.07, 0.48 + h * 0.13, 0.62 + h * 0.13);
    }
    p.needsUpdate = c.needsUpdate = true;
  }
  palms.forEach((p, i) => p.rotation.z = Math.sin(t * 1.3 + i) * 0.06);
  for (const w of waters) {
    const a = w.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setY(i, Math.sin(t * 2 + a.getX(i) + a.getZ(i) * 0.6) * 0.08);
    a.needsUpdate = true;
  }
}

// ---------- Jumping fish and water ripples ----------
const pools = DISTRICTS.flatMap((d, i) => DATA[i][2].split(',').map((s, k) => {
  const z = (i - 7) * 64 + (k - 1) * 20;
  return s.endsWith('|water') ? { x: roadX(z) + (k === 1 ? -27 : 27), z: z - 3 } : null;
})).filter(Boolean);
const fishes = Array.from({ length: 12 }, () => {
  const g = new THREE.Group(), parts = [];
  const add = (geo, color) => {
    const m = new THREE.Mesh(geo, color ? new THREE.MeshPhongMaterial({ color, side: THREE.DoubleSide, shininess: 60 })
      : new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 100, specular: '#ffffff' }));
    g.add(m); parts.push({ geo, base: geo.attributes.position.array.slice() });
  };
  const body = new THREE.SphereGeometry(0.5, 24, 18).rotateX(Math.PI / 2), a = body.attributes.position, colors = [];
  for (let i = 0; i < a.count; i++) {
    const z = a.getZ(i) * 2, taper = z < 0 ? 1 + z * 0.7 : 1;
    a.setXYZ(i, a.getX(i) * 0.42 * taper, a.getY(i) * 0.65 * taper, z * 0.8);
    const c = new THREE.Color(a.getY(i) > 0.1 ? '#28566b' : a.getY(i) > -0.04 ? '#9fc3cc' : '#eef4f5');
    colors.push(c.r, c.g, c.b);
  }
  body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); body.computeVertexNormals(); add(body);
  const fin = pts => { // flat fin, points are [z, y]
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    return new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2);
  };
  add(fin([[-0.65, 0], [-1.15, 0.38], [-0.95, 0], [-1.15, -0.38]]), '#d9822b');
  add(fin([[0.2, 0.28], [-0.15, 0.55], [-0.4, 0.2]]), '#d9822b');
  add(fin([[0.15, -0.26], [-0.2, -0.48], [-0.15, -0.24]]), '#d9822b');
  for (const x of [-1, 1]) {
    add(new THREE.SphereGeometry(0.085, 10, 8).translate(x * 0.13, 0.07, 0.55), '#ffe9a8');
    add(new THREE.SphereGeometry(0.045, 8, 6).translate(x * 0.2, 0.07, 0.57), '#050505');
  }
  g.rotation.order = 'YXZ'; g.visible = false; scene.add(g);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
  ring.visible = false; scene.add(ring);
  return { g, ring, parts, yaw: 0, start: Math.random() * 4 };
});
function jumpFish(t) {
  const p = camera.position;
  for (const f of fishes) {
    const age = t - f.start;
    if (age > 2.5) { // choose the next jump: a nearby pool, or the sea
      f.start = t + Math.random() * 3;
      const near = pools.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 70);
      const q = near.length && Math.random() < 0.7 ? near[Math.floor(Math.random() * near.length)] : null;
      const side = p.x < 0 ? -1 : 1;
      f.x = q ? q.x + Math.random() * 8 - 4 : side * (158 + Math.random() * 25);
      f.z = q ? q.z + Math.random() * 5 - 2.5 : p.z + Math.random() * 90 - 45;
      f.y = q ? 0.1 : -1.5;
      f.yaw = Math.random() * Math.PI * 2;
      continue;
    }
    if (age < 0) { f.g.visible = f.ring.visible = false; continue; }
    const k = age / 1.1;
    f.g.visible = k < 1;
    const sx = Math.sin(f.yaw), sz = Math.cos(f.yaw), d = k * 3.6 - 1.8;
    f.g.position.set(f.x + sx * d, f.y + Math.sin(k * Math.PI) * 2.4 - 0.2, f.z + sz * d);
    f.g.rotation.y = f.yaw;
    f.g.rotation.x = -Math.atan(Math.cos(k * Math.PI) * 2.1); // nose up, then dive
    if (f.g.visible) for (const { geo, base } of f.parts) { // bend the body and swish the tail
      const a = geo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
        a.setXYZ(i, x + Math.sin(t * 16 + z * 3) * 0.2 * Math.max(0, 0.3 - z), y - z * z * 0.28 * Math.sin(k * Math.PI), z);
      }
      a.needsUpdate = true;
    }
    const r = k < 1 ? age : age - 1.1; // ripple at take-off and landing
    f.ring.visible = r < 1;
    f.ring.position.set(f.x + sx * (k < 1 ? -1.8 : 1.8), f.y + 0.05, f.z + sz * (k < 1 ? -1.8 : 1.8));
    f.ring.scale.setScalar(0.5 + r * 2.5); f.ring.material.opacity = Math.max(0, 1 - r);
  }
}
const waves = animateWorld;
animateWorld = t => { waves(t); jumpFish(t); };

// ---------- Village roads, streams (thodu), small bridges, houses, trees ----------
const lanes = [];
DISTRICTS.forEach((d, i) => {
  const mid = (i - 7) * 64;
  for (const [side, z] of [[-1, mid - 24], [1, mid]]) {
    const x0 = roadX(z), at = n => x0 + side * n;
    lanes.push({ x: at(42), z });
    box(70, 0.05, 3.2, '#8d7a62', at(40), 0.05, z);             // village road
    ripple(new THREE.PlaneGeometry(4.5, 24, 8, 40), at(50), 0.09, z); // stream
    for (const e of [-2.6, 2.6]) box(0.8, 0.3, 24, '#5f7d35', at(50 + e), 0.1, z);
    box(7, 0.16, 3.6, '#9b9388', at(50), 0.22, z);              // bridge deck
    for (const e of [-1.7, 1.7]) {
      box(7, 0.12, 0.12, '#e9e4d8', at(50), 1, z + e);
      for (let k = -3; k <= 3; k += 1.5) box(0.14, 0.8, 0.14, '#e9e4d8', at(50) + k, 0.6, z + e);
    }
    for (const [n, dz, wall] of [[63, -5, '#f1dca7'], [72, 5, '#d9e8d0'], [78, -5, '#f3c9b0']]) {
      box(4, 2.4, 3.4, wall, at(n), 1.2, z + dz);
      cone(3.4, 1.6, '#a63d2f', at(n), 3.2, z + dz).rotation.y = Math.PI / 4;
    }
  }
});
const nearLane = (x, z, w) => lanes.some(l => Math.abs(x - l.x) < 42 && Math.abs(z - l.z) < w);
// Used by the moving grass: no grass in the sea, on roads or in water
function noGrass(x, z) {
  return Math.abs(x) > 141 || z < -548 || z > 484 || Math.abs(x - roadX(z)) < 6 || nearLane(x, z, 2) ||
    lanes.some(l => Math.abs(x - l.x - Math.sign(l.x - roadX(l.z)) * 8) < 3 && Math.abs(z - l.z) < 12) ||
    pools.some(q => Math.hypot(x - q.x, z - q.z) < 7);
}
const treesNew = [], treesOld = [], treeSpots = [];
{ // trees in the empty land (same places for every player)
  let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const N = 1500, o = new THREE.Object3D();
  const make = (geo, color) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), N);
    m.frustumCulled = false; scene.add(m); return m;
  };
  let k = 0;
  const stems = make(new THREE.CylinderGeometry(0.14, 0.34, 3, 7), '#6d4a2d');
  const leaves = ['#3f9b3a', '#2f7d32', '#27692b', '#57ad45'].map(c => {
    const m = make(new THREE.IcosahedronGeometry(1.15, 0), c); m.material.flatShading = true; treesNew.push(m); return m;
  });
  treesNew.push(stems);
  const trunks = make(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6), '#7a5534');
  const crowns = make(new THREE.IcosahedronGeometry(1.6, 1), '#2f7d32');
  for (let n = 0, tries = 0; n < N && tries < 20000; tries++) {
    const x = r() * 276 - 138, z = r() * 1025 - 545, off = Math.abs(x - roadX(z));
    const inPlace = off < 46 && Math.abs((((z + 480) % 64) + 64) % 64 - 32) < 30;
    if (off < 14 || inPlace || nearLane(x, z, 10)) continue;
    const s = 0.7 + r() * 0.8;
    if (n % 10 < 3) { // new look: fewer trees, each with several leaf clumps
      o.scale.setScalar(s); o.position.set(x, 1.5 * s, z); o.rotation.set(0, n, 0); o.updateMatrix();
      stems.setMatrixAt(k, o.matrix);
      [[0, 3.6, 0, 1], [0.9, 2.9, 0.2, 0.8], [-0.8, 3, 0.5, 0.75], [-0.1, 2.8, -0.9, 0.8]].forEach(([dx, dy, dz, size], i) => {
        o.position.set(x + dx * s, dy * s, z + dz * s); o.scale.setScalar(s * size); o.rotation.set(i, n + i, 0); o.updateMatrix();
        leaves[i].setMatrixAt(k, o.matrix); leaves[i].count = k + 1;
      });
      o.rotation.set(0, 0, 0); stems.count = ++k; treeSpots.push([x, z, 0.35 * s]);
    }
    o.scale.setScalar(s); o.position.set(x, 1.2 * s, z); o.updateMatrix(); trunks.setMatrixAt(n, o.matrix);
    o.position.y = 3.1 * s; o.updateMatrix(); crowns.setMatrixAt(n, o.matrix); n++;
    trunks.count = crowns.count = n;
  }
  treesOld.push(trunks, crowns);
}

// Solid things the character and vehicles bump into: [minX, minZ, maxX, maxZ]
const solids = [];
scene.updateMatrixWorld(true);
scene.traverse(m => {
  if (!m.isMesh || m.isInstancedMesh) return;
  const b = new THREE.Box3().setFromObject(m);
  if (b.min.y < 1.5 && b.max.y > 0.6 && b.max.x - b.min.x < 30 && b.max.z - b.min.z < 30) solids.push([b.min.x, b.min.z, b.max.x, b.max.z]);
});
