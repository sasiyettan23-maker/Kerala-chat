// Village pocket roads, arched bridges over swimmable streams, helicopter side art, friend seats
(() => {
const decks = [];
[1, 3, 5, 8, 10, 12].forEach((i, n) => {
  const z0 = (i - 7) * 64 + 28, side = n % 2 ? 1 : -1, x0 = roadX(z0);
  const zAt = d => z0 + 6 * Math.sin(d / 12), bx = x0 + side * 48, bz = zAt(48);
  for (let d = 5; d < 88; d += 2) {
    if (Math.abs(d + 1 - 48) < 7) continue;               // the bridge goes here
    const a = zAt(d), b = zAt(d + 2);
    box(Math.hypot(2, b - a) + 0.3, 0.05, 3.6, '#8d7b66', x0 + side * (d + 1), 0.08, (a + b) / 2)
      .rotation.y = -side * Math.atan2(b - a, 2);
  }
  ripple(new THREE.PlaneGeometry(10, 24, 10, 24), bx, 0.12, bz);
  for (const k of [-7, 0, 7]) pools.push({ x: bx, z: bz + k });
  const h = dx => 2.3 * Math.cos(Math.min(1, Math.abs(dx) / 7.5) * Math.PI / 2);
  for (let dx = -7; dx <= 7; dx++) {
    const tilt = Math.atan((h(dx + 0.5) - h(dx - 0.5)));
    box(1.15, 0.25, 3.8, '#b5654a', bx + dx, h(dx) - 0.05, bz).rotation.z = tilt;
    for (const s of [-1.8, 1.8]) {
      box(1.15, 0.14, 0.18, '#f1e6cf', bx + dx, h(dx) + 0.85, bz + s).rotation.z = tilt;
      box(0.16, 0.85, 0.16, '#f1e6cf', bx + dx, h(dx) + 0.42, bz + s);
    }
  }
  decks.push({ x: bx, z: bz, h });
});

// Helicopter: names and windows that follow the curve of the body
const glassMat = new THREE.MeshPhongMaterial({ color: '#9fd8f5', transparent: true, opacity: 0.75, shininess: 120, side: THREE.DoubleSide });
const heli = BUILD.heli;
BUILD.heli = (g, c, w, u) => {
  heli(g, c, w, u);
  const group = g.children[g.children.length - 1], art = group.children[0].material;
  group.children.forEach(m => m.visible = false);          // remove the floating flat boards
  g.updateWorldMatrix(true, true);
  const targets = [], box3 = new THREE.Box3(), ray = new THREE.Raycaster();
  for (const ch of g.children) if (ch !== group && ch !== u?.rotor) ch.traverseVisible(m => m.isMesh && targets.push(m));
  const inv = g.matrixWorld.clone().invert();
  targets.forEach(m => { m.geometry.computeBoundingBox(); box3.union(m.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld))); });
  const H = box3.max.y - box3.min.y;
  const wrap = (wd, ht, up, cz, mat, s) => {
    const geo = new THREE.PlaneGeometry(wd, ht, 16, 6), pos = geo.attributes.position;
    let last = 0.9;
    for (let k = 0; k < pos.count; k++) {
      const y = box3.min.y + H * up + pos.getY(k), z = cz - s * pos.getX(k);
      ray.set(new THREE.Vector3(s * 6, y, z).applyMatrix4(g.matrixWorld),
        new THREE.Vector3(-s, 0, 0).transformDirection(g.matrixWorld));
      const hit = ray.intersectObjects(targets, false)[0];
      if (hit) last = Math.abs(g.worldToLocal(hit.point.clone()).x);
      pos.setXYZ(k, s * (last + 0.015), y, z);
    }
    geo.computeVertexNormals(); group.add(new THREE.Mesh(geo, mat));
  };
  for (const s of [-1, 1]) { wrap(1.7, 0.55, 0.4, 0.1, art, s); wrap(1.2, 0.48, 0.64, 0.45, glassMat, s); }
};

// Friends riding along
const SEATS = { car: [[.45, .1], [-.45, -.7], [.45, -.7]], auto: [[-.4, -.8], [.4, -.8]], heli: [[.5, .6], [-.5, -.3], [.5, -.3]],
  bike: [[0, -.8]], scooter: [[0, -.8]], cycle: [[0, -.75]] };
const find = id => id === socket.id ? { a: avatar, p: me } : others[id];
const ridersOf = id => [me, ...Object.values(others).map(o => o.p)].filter(q => q.ride?.host === id);
const prev = animateAvatar;
animateAvatar = (g, t, moving, dt) => {
  const p = g === avatar ? me : Object.values(others).find(o => o.a === g)?.p;
  const host = p?.ride?.host && find(p.ride.host), ride = host?.p.ride;
  const u = g.userData, at = g.position;
  if (ride && SEATS[ride.type]) {
    prev(g, t, false, dt);
    const ids = ridersOf(p.ride.host).map(q => q === me ? socket.id : q.id).sort();
    const seats = SEATS[ride.type], s = seats[Math.max(0, ids.indexOf(g === avatar ? socket.id : p.id)) % seats.length];
    const r = host.a.rotation.y;
    at.set(host.a.position.x + s[0] * Math.cos(r) + s[1] * Math.sin(r), host.a.position.y,
      host.a.position.z - s[0] * Math.sin(r) + s[1] * Math.cos(r));
    g.rotation.y = r; vy = 0; u.seated = true;
    u.body.visible = !['car', 'heli'].includes(ride.type);
    u.body.position.set(0, 0.4, 0); u.legL.rotation.x = u.legR.rotation.x = -1.3;
    return;
  }
  if (u.seated) { u.seated = false; u.body.visible = true; u.body.position.set(0, 0, 0); }
  const d = decks.find(d => Math.abs(at.x - d.x) < 7.5 && Math.abs(at.z - d.z) < 1.8);
  // step on from either end only, so swimmers can pass underneath
  u.deck = !!d && !u.type?.startsWith('heli') && (u.deck || d.h(at.x - d.x) < 0.9);
  if (u.deck) { at.y = Math.max(at.y, d.h(at.x - d.x)); if (g === avatar) vy = Math.max(vy, 0); }
  prev(g, t, moving, dt);
};

const board = floating('', 'bottom:300px;background:#fdf6e3;color:#12372a;font-weight:bold', () => {
  if (!board.host) return;
  me.ride = { type: 'pass', color: '', spot: -1, host: board.host }; me.drop = null; sync();
});
const leave = () => {
  me.ride = null; avatar.position.x += 2.5; sync();
};
const getOff = offBtn.onclick;
offBtn.onclick = e => me.ride?.host ? leave() : getOff?.call(offBtn, e);
setInterval(() => {
  if (!avatar) return;
  if (me.ride?.host) { const h = find(me.ride.host)?.p.ride; if (!h || !SEATS[h.type]) leave(); }
  const near = !me.ride && Object.entries(others).find(([id, o]) => SEATS[o.p.ride?.type] &&
    o.a.position.distanceTo(avatar.position) < 6 && ridersOf(id).length < SEATS[o.p.ride.type].length);
  board.host = near && near[0];
  board.hidden = !near;
  if (near) board.textContent = '🧑‍🤝‍🧑 Ride with ' + (near[1].p.name || 'friend');
}, 250);
})();
