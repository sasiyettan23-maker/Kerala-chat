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
  auto(g, c, w) {                             // Kerala style three wheeler
    const black = paint('#141416'), yellow = paint('#f5b800');
    curvy([[-1.25, .4], [.55, .4], [.75, 1.05, .8, .5], [-.55, 1.05], [-.7, 1.3], [-1.25, 1.2, -1.2, 1.35], [-1.25, .4, -1.4, .8]], 1.3, black, g);
    curvy([[.75, .55], [1.3, .7, 1.2, .45], [1.05, 1.35, 1.35, 1.05], [.75, 1.4], [.75, .55]], .7, black, g);
    curvy([[-1.3, 1.95], [.95, 1.95], [.55, 2.25, 1, 2.2], [-.9, 2.3], [-1.3, 1.95, -1.35, 2.28]], 1.3, yellow, g);
    for (const x of [-.69, .69]) {
      curvy([[-1.2, .95], [.55, .95], [.55, 1.08], [-1.2, 1.08]], .02, yellow, g).position.x = x;
      tube([x * .6, 1.2, 1.02], [x * .85, 2, .9], .045, black, g);
      for (const z of [-.45, -1.22]) tube([x, 1.05, z], [x, 2, z], .045, black, g);
    }
    const glass = paint('#8fc3e0'); glass.transparent = true; glass.opacity = .55;
    part(new THREE.BoxGeometry(1.05, .65, .04), glass, 0, 1.64, .97, g).rotation.x = -.12;
    part(new THREE.BoxGeometry(1.2, .75, .08), black, 0, 1.55, -1.28, g);
    curvy([[-1.05, 1.12], [-.6, 1.12], [-.6, 1.25], [-1.05, 1.25]], 1, '#5a1f1f', g);
    tube([-.35, 1.3, .65], [.35, 1.3, .65], .035, '#222', g);
    oval(.15, .15, .08, '#fff6c2', 0, 1.08, 1.43, g);
    oval(.2, .1, .42, black, 0, .68, 1.32, g);
    wheel(.24, .1, 0, 1.32, g, w); for (const x of [-.74, .74]) wheel(.26, .11, x, -.8, g, w);
    lights(.48, .8, .62, -1.42, g);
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

// Full view of Kerala from the sky, and smooth rotating follow camera while driving
const marker = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff2d2d' }));
marker.visible = false; scene.add(marker);
const names = DISTRICTS.map((d, i) => {
  const s = label(d.ml, 13); s.position.set(i % 2 ? 40 : -40, 20, (i - 7) * 64); s.visible = false; scene.add(s); return s;
});

const draw = renderer.render.bind(renderer);
const smoothCam = new THREE.Vector3();
const smoothLook = new THREE.Vector3();

renderer.render = (s, c) => {
  const flying = avatar && alt > 3;
  const riding = avatar && !!me?.ride;

  c.far = topView ? 1500 : flying ? 500 : 300;
  c.updateProjectionMatrix();
  scene.fog.near = topView ? 1400 : flying ? 150 : 50;
  scene.fog.far = topView ? 1500 : flying ? 450 : 130;
  c.up.set(0, topView ? 0 : 1, topView ? -1 : 0);

  marker.visible = topView;
  names.forEach(n => n.visible = topView);

  if (topView) {
    marker.position.set(avatar.position.x, 12, avatar.position.z);
    c.position.set(0, 850, -32);
    c.lookAt(0, 0, -32);
  } else if (riding) {
    const p = avatar.position;
    const angle = avatar.rotation.y;
    const dist = me.ride.type === 'heli' ? 14 : 9.5;
    const height = me.ride.type === 'heli' ? 6.5 : 4.2;

    smoothCam.set(
      p.x - Math.sin(angle) * dist,
      p.y + height,
      p.z - Math.cos(angle) * dist
    );
    c.position.lerp(smoothCam, 0.12);

    smoothLook.set(
      p.x + Math.sin(angle) * 4,
      p.y + 1.5,
      p.z + Math.cos(angle) * 4
    );
    c.lookAt(smoothLook);
  }

  draw(s, c);
};

// Buttons
function button(text, parent, onclick) {
  const b = document.createElement('button'); b.textContent = text; b.className = 'glass';
  if (onclick) b.onclick = onclick;
  parent.append(b); return b;
}
button('🗺️ കേരളം', $('actions'), () => topView = !topView);
for (const [text, way] of [['▲ മുകളിലേക്ക്', 1], ['▼ താഴേക്ക്', -1]]) {
  const b = button(text, $('actions'));
  b.style.touchAction = 'none';
  b.onpointerdown = () => lift = way;
  b.onpointerup = b.onpointerleave = b.onpointercancel = () => lift = 0;
  setInterval(() => b.hidden = me?.ride?.type !== 'heli', 300);
}
// ---------- Parked vehicles: walk up, ride, leave; they return home ----------
const NAMES = { car: 'കാർ', auto: 'ഓട്ടോ', scooter: 'സ്കൂട്ടർ', bike: 'ബൈക്ക്', cycle: 'സൈക്കിൾ', heli: 'Helicopter' };
const PAINTS = ['#b3001b', '#0b4fb3', '#0f7a4d', '#c7ccd1', '#1c1c22', '#d98a00', '#6a1b9a'];
const KINDS = ['scooter', 'auto', 'car', 'bike', 'cycle'];
const spots = [];
function addSpot(type, x, z, r) {
  spots.push({ type, color: PAINTS[spots.length % PAINTS.length], home: { x, z, r }, at: { x, z, r }, model: null });
}
DISTRICTS.forEach((d, i) => {
  const mid = (i - 7) * 64;
  [-10, 10, 30].forEach((dz, k) => {
    const z = mid + dz;
    addSpot(KINDS[(i * 3 + k) % 5], roadX(z) + (k === 1 ? -6.8 : 6.8), z, Math.atan(roadX(z + .5) - roadX(z - .5)));
  });
  if ([1, 4, 7, 13].includes(i)) {            // helipads
    const z = mid - 26, x = roadX(z) - 15;
    part(new THREE.CylinderGeometry(4.5, 4.5, .06, 32), '#d9d9d9', x, .05, z, scene);
    part(new THREE.TorusGeometry(3.6, .14, 6, 40), '#f2b705', x, .1, z, scene).rotation.x = Math.PI / 2;
    addSpot('heli', x, z, 0);
  }
});

function floating(text, style, onclick) {
  const b = button(text, $('hud'), onclick);
  b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);white-space:nowrap;z-index:3;' + style;
  b.hidden = true; return b;
}
let near = null;
const sync = () => socket.emit('ride', { ride: me.ride, drop: me.drop });
const goBtn = floating('', 'bottom:245px;background:#fdf6e3;color:#12372a;font-weight:bold', () => {
  if (!near) return;
  const i = spots.indexOf(near);
  avatar.position.set(near.at.x, 0, near.at.z); avatar.rotation.y = near.at.r;
  me.ride = { type: near.type, color: near.color, spot: i }; me.drop = null;
  lift = 0; goBtn.hidden = true; sync();
});
const offBtn = floating('🚶 ഇറങ്ങുക', 'bottom:190px', () => {
  if (alt > 1) return alert('ആദ്യം helicopter താഴെ ഇറക്കൂ (▼)');
  const p = avatar.position;
  me.drop = { spot: me.ride.spot, x: p.x, z: p.z, r: avatar.rotation.y };
  me.ride = null; lift = 0;
  p.x += p.x > 80 ? -3 : 3; offBtn.hidden = true; sync();
});

setInterval(() => {
  if (!avatar) return;
  const p = avatar.position, far = a => Math.hypot(a.x - p.x, a.z - p.z);
  if (me.drop && far(me.drop) > 25) { me.drop = null; sync(); } // you left: it goes home
  const everyone = [me, ...Object.values(others).map(o => o.p)];
  near = null;
  spots.forEach((s, i) => {
    const used = everyone.some(q => q.ride?.spot === i);
    s.at = everyone.find(q => q.drop?.spot === i)?.drop || s.home;
    const show = !used && (topView ? false : far(s.at) < 110);
    if (show && !s.model) {
      s.model = new THREE.Group(); scene.add(s.model);
      BUILD[s.type](s.model, paint(s.color), [], {});
    }
    if (s.model) {
      s.model.visible = show; s.model.position.set(s.at.x, 0, s.at.z); s.model.rotation.y = s.at.r;
    }
    if (show && far(s.at) < (s.type === 'heli' ? 6 : 4.5) && (!near || far(s.at) < far(near.at))) near = s;
  });
  goBtn.hidden = !near || !!me.ride;
  if (near) goBtn.textContent = `${NAMES[near.type]} ഓടിക്കണോ? പോകാം ▶`;
  offBtn.hidden = !me.ride;
}, 200);
