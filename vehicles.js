// Curvy metallic vehicles, flying helicopter and full Kerala view
const sky = document.createElement('canvas'); sky.width = 256; sky.height = 128;
const sg = sky.getContext('2d');
[['#8fc7ff', 0, 50], ['#ffffff', 50, 14], ['#5d7f4a', 64, 64]].forEach(([c, y, h]) => { sg.fillStyle = c; sg.fillRect(0, y, 256, h); });
const envMap = new THREE.CanvasTexture(sky); envMap.mapping = THREE.EquirectangularReflectionMapping;
const paint = c => new THREE.MeshPhongMaterial({ color: c, specular: '#ffffff', shininess: 110, envMap, combine: THREE.MixOperation, reflectivity: 0.35 });

function part(geo, material, x, y, z, parent) {
  const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
  m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
}
// A smooth side outline, given width and rounded edges. Points: [z, y] or [z, y, curveZ, curveY]
function curvy(points, width, material, parent) {
  const s = new THREE.Shape(); s.moveTo(points[0][0], points[0][1]);
  for (const [a, b, c, d] of points.slice(1)) c === undefined ? s.lineTo(a, b) : s.quadraticCurveTo(c, d, a, b);
  const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 5, curveSegments: 16 });
  geo.translate(0, 0, -width / 2); geo.rotateY(-Math.PI / 2);
  return part(geo, material, 0, 0, 0, parent);
}
function oval(rx, ry, rz, material, x, y, z, parent) {
  const m = part(new THREE.SphereGeometry(1, 24, 16), material, x, y, z, parent); m.scale.set(rx, ry, rz); return m;
}
function wheel(r, tube, x, z, parent, wheels) {
  const w = new THREE.Group(); w.position.set(x, r + tube, z); parent.add(w); wheels.push(w);
  part(new THREE.TorusGeometry(r, tube, 10, 24), '#17171a', 0, 0, 0, w).rotation.y = Math.PI / 2;
  const chrome = paint('#cfd6dd');
  part(new THREE.CylinderGeometry(r * 0.22, r * 0.22, tube * 2.2, 12), chrome, 0, 0, 0, w).rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.03, r * 1.9, 0.03), chrome, 0, 0, 0, w).rotation.x = i * Math.PI / 4;
}
function tube(a, b, radius, material, parent) {
  const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from);
  const m = part(new THREE.CylinderGeometry(radius, radius, dir.length(), 8), material, 0, 0, 0, parent);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}
const lights = (x, y, front, back, p) => [-x, x].forEach(s => {
  oval(0.14, 0.1, 0.07, '#fff6c2', s, y, front, p); oval(0.13, 0.08, 0.06, '#e01b24', s, y, back, p);
});

const BUILD = {
  car(g, c, w) {
    curvy([[-1.9, .45], [1.8, .45], [2, .8, 2.1, .5], [.9, 1.15, 1.9, 1.1], [-1.4, 1.15], [-1.9, .45, -2.1, 1.1]], 1.5, c, g);
    curvy([[-1.3, 1.2], [.85, 1.2], [.1, 1.85, .55, 1.8], [-.7, 1.85], [-1.3, 1.2, -1.2, 1.75]], 1.25, paint('#1b2a38'), g);
    oval(.68, .1, .6, c, 0, 1.92, -.3, g);
    for (const x of [-.82, .82]) for (const z of [-1.25, 1.3]) wheel(.34, .12, x, z, g, w);
    lights(.55, .85, 2.02, -2, g);
  },
  auto(g, c, w) {
    curvy([[-1.2, .45], [1, .45], [1.45, 1, 1.5, .5], [.95, 1.5, 1.3, 1.4], [-1.2, 1], [-1.2, .45]], 1.25, c, g);
    curvy([[-1.3, 1.9], [1, 1.9], [-.2, 2.3, .8, 2.35], [-1.3, 1.9, -1.3, 2.3]], 1.25, paint('#f2b705'), g);
    for (const x of [-.65, .65]) for (const z of [-1.2, .8]) tube([x, 1, z], [x, 2, z], .05, c, g);
    part(new THREE.BoxGeometry(1.15, .55, .05), paint('#7fb4d8'), 0, 1.72, .95, g);
    wheel(.26, .1, 0, 1.3, g, w); for (const x of [-.72, .72]) wheel(.28, .1, x, -.85, g, w);
    lights(.4, 1, 1.45, -1.33, g);
  },
  scooter(g, c, w) {
    curvy([[-.9, .5], [-.05, .5], [-.15, .85, .1, .8], [-.8, .9], [-.9, .5, -1.15, .8]], .36, c, g);
    curvy([[.45, .4], [.75, .45], [.62, 1.3, .95, .8], [.45, 1.25], [.45, .4, .65, .8]], .32, c, g);
    curvy([[-.2, .36], [.5, .36], [.5, .46], [-.2, .46]], .34, '#222', g);
    oval(.2, .07, .42, '#1a1a1a', 0, .98, -.42, g);
    tube([-.34, 1.38, .52], [.34, 1.38, .52], .045, '#222', g);
    oval(.11, .11, .09, '#fff6c2', 0, 1.34, .66, g);
    for (const z of [-.68, .82]) wheel(.22, .09, 0, z, g, w);
  },
  bike(g, c, w) {
    for (const z of [-.85, .95]) wheel(.34, .09, 0, z, g, w);
    oval(.26, .24, .48, c, 0, .98, .22, g); oval(.19, .08, .5, '#141414', 0, .93, -.38, g);
    oval(.18, .14, .34, c, 0, .9, -.82, g); oval(.24, .24, .3, paint('#8d949c'), 0, .55, .08, g);
    for (const x of [-.16, .16]) tube([x, .43, .95], [x, 1.25, .62], .045, paint('#d8dee4'), g);
    tube([0, .5, .05], [0, .43, -.85], .06, '#222', g);
    tube([-.38, 1.3, .6], [.38, 1.3, .6], .04, '#222', g);
    tube([.2, .45, .1], [.22, .5, -1.1], .07, paint('#d8dee4'), g);
    oval(.14, .14, .11, '#fff6c2', 0, 1.14, .76, g);
  },
  cycle(g, c, w) {
    for (const z of [-.7, .7]) wheel(.38, .04, 0, z, g, w);
    const P = [0, .45, -.05], S = [0, .95, -.3], H = [0, 1.05, .48], B = [0, .42, -.7], F = [0, .42, .7];
    for (const [a, b] of [[P, S], [P, H], [S, H], [P, B], [S, B], [H, F], [H, [0, 1.25, .42]]]) tube(a, b, .035, c, g);
    tube([-.3, 1.25, .42], [.3, 1.25, .42], .03, '#222', g);
    oval(.11, .05, .2, '#141414', 0, 1, -.3, g);
  },
  heli(g, c, w, u) {
    oval(1, .95, 1.6, c, 0, 1.45, .2, g); oval(.82, .72, 1, paint('#1b3550'), 0, 1.6, 1, g);
    const boom = part(new THREE.CylinderGeometry(.32, .1, 2.8, 14), c, 0, 1.65, -2.4, g); boom.rotation.x = Math.PI / 2;
    curvy([[-4.2, 1.5], [-3.6, 1.6], [-3.9, 2.7], [-4.3, 2.7], [-4.2, 1.5, -4, 2]], .06, c, g);
    for (const x of [-.75, .75]) {
      tube([x, .15, -1.1], [x, .15, 1.4], .07, paint('#cfd6dd'), g);
      for (const z of [-.5, .8]) tube([x, .15, z], [x * .6, .8, z], .05, '#333', g);
    }
    tube([0, 2.3, 0], [0, 2.75, 0], .09, '#333', g);
    u.rotor = new THREE.Group(); u.rotor.position.y = 2.78; g.add(u.rotor);
    for (const a of [0, Math.PI / 2]) part(new THREE.BoxGeometry(6.4, .05, .24), '#2b2f36', 0, 0, 0, u.rotor).rotation.y = a;
    u.tail = new THREE.Group(); u.tail.position.set(.16, 1.75, -3.85); g.add(u.tail);
    for (const a of [0, Math.PI / 2]) part(new THREE.BoxGeometry(.04, 1.1, .1), '#2b2f36', 0, 0, 0, u.tail).rotation.x = a;
  }
};
const SPEED = { cycle: 1.6, scooter: 2.2, auto: 2, bike: 2.8, car: 3, heli: 4 };
const RIDER = ['cycle', 'scooter', 'bike']; // character stays visible on these
let alt = 0, lift = 0, lastPos, topView = false;

function setRide(g, ride) {
  const u = g.userData, key = ride ? ride.type + ride.color : '';
  if (u.rideKey === key) return;
  u.rideKey = key;
  if (u.vehicle) { u.vehicle.traverse(o => o.geometry?.dispose()); g.remove(u.vehicle); }
  u.vehicle = u.rotor = u.tail = null; u.wheels = []; u.type = '';
  u.body.visible = true; u.body.position.z = 0; u.tag.position.y = 2.6;
  if (!ride || !BUILD[ride.type]) return;
  u.type = ride.type; u.vehicle = new THREE.Group(); g.add(u.vehicle);
  BUILD[ride.type](u.vehicle, paint(ride.color), u.wheels, u);
}

const walk = animateAvatar;
animateAvatar = (g, t, moving, dt) => {
  walk(g, t, moving, dt);
  const mine = g === avatar;
  const ride = mine ? me.ride : Object.values(others).find(o => o.a === g)?.p.ride;
  setRide(g, ride);
  const u = g.userData;
  if (!u.type) { if (mine) lastPos = null; return; }
  if (moving) u.wheels.forEach(w => w.rotation.x += dt * 14);
  if (u.rotor) { u.rotor.rotation.y += dt * 25; u.tail.rotation.x += dt * 30; }
  u.tag.position.y = u.type === 'heli' ? 3.8 : 3;
  u.body.visible = RIDER.includes(u.type);
  if (u.body.visible) {                       // sitting pose
    u.body.position.set(0, u.type === 'cycle' ? 0.42 : 0.38, -0.3); u.body.rotation.x = 0.15;
    const pedal = u.type === 'cycle' && moving ? Math.sin(t * 9) * 0.45 : 0;
    u.legL.rotation.x = -1.1 + pedal; u.legR.rotation.x = -1.1 - pedal;
    u.left.rotation.x = u.right.rotation.x = -1.15;
  }
  if (!mine) return;
  const p = avatar.position;                  // go faster than walking
  if (lastPos && Math.hypot(p.x - lastPos.x, p.z - lastPos.z) < 1) {
    const k = SPEED[u.type] - 1;
    p.x = Math.min(88, Math.max(-88, p.x + (p.x - lastPos.x) * k));
    p.z = Math.min(425, Math.max(-490, p.z + (p.z - lastPos.z) * k));
  }
  alt = u.type === 'heli' ? Math.min(70, Math.max(0, alt + lift * 14 * dt)) : 0;
  p.y = alt; vy = 0;
  lastPos = p.clone();
};

// Full view of Kerala from the sky, and a wider view while flying
const marker = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff2d2d' }));
marker.visible = false; scene.add(marker);
const names = DISTRICTS.map((d, i) => {
  const s = label(d.ml, 13); s.position.set(i % 2 ? 40 : -40, 20, (i - 7) * 64); s.visible = false; scene.add(s); return s;
});
const draw = renderer.render.bind(renderer);
renderer.render = (s, c) => {
  const flying = avatar && alt > 3;
  c.far = topView ? 1500 : flying ? 500 : 300; c.updateProjectionMatrix();
  scene.fog.near = topView ? 1400 : flying ? 150 : 50; scene.fog.far = topView ? 1500 : flying ? 450 : 130;
  c.up.set(0, topView ? 0 : 1, topView ? -1 : 0);
  marker.visible = topView; names.forEach(n => n.visible = topView);
  if (topView) {
    marker.position.set(avatar.position.x, 12, avatar.position.z);
    c.position.set(0, 850, -32); c.lookAt(0, 0, -32);
  }
  draw(s, c);
};

// Buttons
function button(text, parent, onclick) {
  const b = document.createElement('button'); b.textContent = text; b.className = 'glass';
  if (onclick) b.onclick = onclick;
  parent.append(b); return b;
}
const sheet = document.createElement('div'); sheet.className = 'glass sheet'; sheet.hidden = true; $('hud').append(sheet);
let color = '#b3001b';
function choose(type) {
  if (alt > 1) return alert('ആദ്യം helicopter താഴെ ഇറക്കൂ (▼)');
  me.ride = type ? { type, color } : null; lift = 0; sheet.hidden = true;
  socket.emit('ride', me.ride);
}
function openSheet() {
  sheet.replaceChildren(); sheet.hidden = false;
  const row = () => { const r = document.createElement('div'); r.className = 'row'; sheet.append(r); return r; };
  const colors = row();
  for (const c of ['#b3001b', '#0b4fb3', '#0f7a4d', '#c7ccd1', '#1c1c22', '#d98a00', '#6a1b9a']) {
    const b = button('', colors, () => { color = c; openSheet(); });
    b.className = 'swatch' + (c === color ? ' on' : ''); b.style.background = c;
  }
  const list = row();
  [['car', '🚗 കാർ'], ['auto', '🛺 ഓട്ടോ'], ['scooter', '🛵 സ്കൂട്ടർ'], ['bike', '🏍️ ബൈക്ക്'], ['cycle', '🚲 സൈക്കിൾ'], ['heli', '🚁 Helicopter'], ['', '🚶 ഇറങ്ങുക']]
    .forEach(([type, text]) => button(text, list, () => choose(type)));
  button('Close', sheet, () => sheet.hidden = true);
}
button('🚗 വാഹനം', $('actions'), openSheet);
button('🗺️ കേരളം', $('actions'), () => topView = !topView);
for (const [text, way] of [['▲ മുകളിലേക്ക്', 1], ['▼ താഴേക്ക്', -1]]) {
  const b = button(text, $('actions'));
  b.style.touchAction = 'none';
  b.onpointerdown = () => lift = way;
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => lift = 0;
  setInterval(() => b.hidden = me?.ride?.type !== 'heli', 300);
}
