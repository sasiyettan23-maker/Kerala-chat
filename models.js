// Ready-made 3D models (CC0) from github.com/ChrisWu132/real-3d-models
(() => {
const BASE = 'https://raw.githubusercontent.com/ChrisWu132/real-3d-models/8048e789871e89d5044d801a0cf975e5cabfd395/glb/';
// name: [file, real height in metres]
const LIST = {
  palm: ['coconut_palm_tree', 7.5], auto: ['auto_rickshaw', 2.15], car: ['hatchback_car', 1.5],
  scooter: ['modern_commuter_scooter', 1.3], bike: ['cafe_racer_motorcycle', 1.45], cycle: ['roadster_bicycle', 1.6],
  heli: ['civilian_utility_helicopter', 2.9], boat: ['wooden_canoe', 2.9], bench: ['park_bench', 0.95],
  stall: ['market_stall', 3.5], goat: ['farm_goat', 0.85], cow: ['holstein_cow', 1.45], hen: ['farm_chicken', 0.42]
};
let on = true;
try { on = localStorage.getItem('models') !== 'off'; } catch {}
const loader = new THREE.GLTFLoader(), loaded = {};
let swaps = [];

function load(name) {
  return loaded[name] || (loaded[name] = new Promise((done, fail) => {
    const [file, height] = LIST[name];
    loader.load(BASE + file + '.glb', gltf => {
      const inner = gltf.scene, holder = new THREE.Group();
      let box = new THREE.Box3().setFromObject(inner);
      const s = height / (box.max.y - box.min.y);
      inner.scale.multiplyScalar(s);
      if (name === 'boat') inner.scale.y *= 0.35; // lower sides, like a vallam
      box = new THREE.Box3().setFromObject(inner);
      const c = box.getCenter(new THREE.Vector3());
      inner.position.x -= c.x; inner.position.z -= c.z; inner.position.y -= box.min.y;
      inner.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        o.material.metalness = 0;
        if (o.material.map) o.material.map.encoding = THREE.LinearEncoding; // match the scene's colours
      });
      holder.add(inner); done(holder);
    }, undefined, fail); // if a download fails, the old shape simply stays
  }));
}

function show(s) { s.neu.visible = on; s.old.forEach(o => o.visible = !on); }

// Put a model inside "parent" in place of the shapes in "old"
function swap(name, parent, old, set) {
  load(name).then(proto => {
    const neu = proto.clone();
    if (set) set(neu);
    parent.add(neu);
    const s = { neu, old }; swaps.push(s); show(s);
  }).catch(e => console.warn('Model not loaded:', name, e));
}

// Vehicles (parked and ridden)
for (const type of ['car', 'auto', 'scooter', 'bike', 'cycle', 'heli']) {
  const original = BUILD[type];
  if (!original) continue;
  BUILD[type] = (g, c, w, u) => {
    original(g, c, w, u);
    swap(type, g, g.children.filter(o => o !== u.rotor)); // the helicopter rotor keeps spinning
  };
}

// Bigger characters and vehicles (change SIZE to make them bigger or smaller)
const SIZE = 1.3;
const smallAvatar = makeAvatar;
makeAvatar = p => { const g = smallAvatar(p); g.scale.setScalar(SIZE); return g; }; // ridden vehicles grow with it
const build = Object.assign({}, BUILD);
for (const type in build) BUILD[type] = (g, c, w, u) => {
  build[type](g, c, w, u);
  if (g.parent === scene) g.scale.setScalar(SIZE); // parked vehicles
};

// Benches, boats and the tea stall
const meshes = scene.children.filter(o => o.isMesh);
const isBox = (o, w, h, d) => {
  const p = o.geometry.parameters;
  return o.geometry.type === 'BoxGeometry' && p.width === w && p.height === h && p.depth === d;
};
const near = (a, b, dx, dz) => Math.abs(a.position.x - b.position.x) < dx && Math.abs(a.position.z - b.position.z) < dz;

for (const m of meshes) {
  const { x, z } = m.position;
  if (isBox(m, 2, 0.2, 0.6)) {
    const back = meshes.filter(o => isBox(o, 2, 0.6, 0.1) && near(o, m, 0.1, 0.4));
    swap('bench', scene, [m, ...back], n => { n.position.set(x, 0, z); n.rotation.y = Math.PI; });
  }
  if (isBox(m, 5, 0.8, 2)) {
    const log = meshes.filter(o => o.geometry.parameters.radiusTop === 1.1 && near(o, m, 0.1, 0.1));
    swap('boat', scene, [m, ...log], n => { n.position.set(x, 0, z); n.rotation.y = Math.PI / 2; });
  }
  if (isBox(m, 7, 3, 3)) {
    const parts = meshes.filter(o => !isBox(o, 2, 0.2, 0.6) && !isBox(o, 2, 0.6, 0.1) &&
      Math.abs(o.position.x - x) < 4.4 && o.position.z - z > -1.6 && o.position.z - z < 4.2);
    swap('stall', scene, parts, n => n.position.set(x, 0, z + 1));
  }
}

// Goats, cows and hens: they still walk around as before
if (typeof animals !== 'undefined') animals.forEach((a, i) => {
  const kind = ['cow', 'goat', 'hen', 'goat', 'hen'][i % 5];
  swap(kind, a.g, [...a.g.children], n => n.scale.setScalar(1 / a.g.scale.x));
});

// Palms: detailed model only for the nearest ones, to stay smooth
const pool = [];
load('palm').then(proto => {
  for (let i = 0; i < 12; i++) { const n = proto.clone(); n.visible = false; scene.add(n); pool.push(n); }
}).catch(e => console.warn('Model not loaded: palm', e));

function palmsNearMe() {
  const p = camera.position;
  const close = !on || !pool.length ? [] : palms
    .map(top => ({ top, d: Math.hypot(top.parent.position.x - p.x, top.parent.position.z - p.z) }))
    .filter(q => q.d < 70).sort((a, b) => a.d - b.d).slice(0, pool.length);
  const used = new Set(close.map(q => q.top));
  for (const top of palms) top.parent.visible = !used.has(top);
  pool.forEach((n, i) => {
    n.visible = !!close[i];
    if (close[i]) { n.position.copy(close[i].top.parent.position); n.userData.top = close[i].top; }
  });
}
setInterval(() => {
  palmsNearMe();
  swaps = swaps.filter(s => s.neu.parent === scene || s.neu.parent?.parent); // forget removed vehicles
}, 400);
setInterval(() => pool.forEach(n => { if (n.visible) n.rotation.z = n.userData.top.rotation.z * 0.3; }), 50);

// On/off switch
const b = document.createElement('button');
b.className = 'glass';
const name = () => b.textContent = on ? '✨ 3D: On' : '✨ 3D: Off';
b.onclick = () => {
  on = !on; name(); swaps.forEach(show); palmsNearMe();
  try { localStorage.setItem('models', on ? 'on' : 'off'); } catch {}
};
name(); $('profile').insertBefore(b, $('profile').querySelector('[data-close]'));
})();
