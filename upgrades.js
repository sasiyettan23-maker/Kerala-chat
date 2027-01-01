// ===== New look: trees, collision, car paint, teleport effect, side bar =====
(() => {
  const on = {};
  function toggle(key, text, apply) {
    try { on[key] = localStorage.getItem('up-' + key) !== 'off'; } catch { on[key] = true; }
    const b = document.createElement('button');
    const show = () => { b.textContent = `${text}: ${on[key] ? 'ON' : 'OFF'}`; apply?.(on[key]); };
    b.onclick = () => { on[key] = !on[key]; try { localStorage.setItem('up-' + key, on[key] ? 'on' : 'off'); } catch {} show(); };
    $('profile').insertBefore(b, $('profile').querySelector('[data-close]'));
    show();
  }
  const decals = [];
  toggle('trees', '🌳 New trees', v => { treesNew.forEach(m => m.visible = v); treesOld.forEach(m => m.visible = !v); });
  toggle('solid', '🧱 Collision');
  toggle('paint', '🎨 Vehicle names', v => decals.forEach(d => d.group.visible = v));
  toggle('fx', '✨ Teleport effect');

  // ----- Vehicle names (the vehicle shape is not changed) -----
  const textures = [];
  function art(text, stripes) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const g = c.getContext('2d'), map = new THREE.CanvasTexture(c);
    const paint = () => {
      g.clearRect(0, 0, 512, 192);
      if (stripes) ['#ffd34d', '#ffffff', '#ff6a2b'].forEach((col, i) => {
        g.strokeStyle = col; g.lineWidth = 8; g.beginPath();
        g.moveTo(10, 140 + i * 13); g.bezierCurveTo(160, 190 + i * 6, 340, 110 + i * 13, 502, 130 + i * 13); g.stroke();
      });
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.font = '80px Pacifico, cursive'; g.lineWidth = 12; g.strokeStyle = '#12372a'; g.fillStyle = '#ffe9a8';
      const y = stripes ? 82 : 96;
      g.strokeText(text, 256, y, 490); g.fillText(text, 256, y, 490);
      map.needsUpdate = true;
    };
    paint(); textures.push(paint);
    return new THREE.MeshBasicMaterial({ map, transparent: true });
  }
  document.fonts.load('80px Pacifico').then(() => textures.forEach(p => p())).catch(() => {});
  const side = art('Sasiyettans', true), roof = art('Kerala Hangouts'), back = art('Sasiyettans');
  const plane = (w, h, m, group) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); group.add(p); return p; };
  const REAR = { auto: [1.2, 0.45], scooter: [0.85, 0.32], bike: [0.85, 0.32], cycle: [0.75, 0.28] };

  for (const type of ['car', 'auto', 'scooter', 'bike', 'cycle', 'heli']) {
    const build = BUILD[type];
    BUILD[type] = (g, c, w, u) => {
      build(g, c, w, u);
      const group = new THREE.Group(); group.visible = on.paint; g.add(group);
      const d = { type, parent: g, group, skip: u?.rotor };
      if (REAR[type]) {
        d.rear = plane(...REAR[type], back, group); d.rear.rotation.y = Math.PI;
      } else {
        d.left = plane(1.9, 0.7, side, group); d.left.rotation.y = -Math.PI / 2;
        d.right = plane(1.9, 0.7, side, group); d.right.rotation.y = Math.PI / 2;
        if (type === 'car') { d.top = plane(1.4, 0.55, roof, group); d.top.rotation.set(-Math.PI / 2, 0, Math.PI); }
      }
      decals.push(d); fit(d);
    };
  }
  // Place names on whatever is visible now (old shape or ready-made model)
  function fit(d) {
    d.parent.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(d.parent.matrixWorld).invert(), box = new THREE.Box3();
    for (const child of d.parent.children) if (child !== d.group && child !== d.skip) child.traverseVisible(m => {
      if (!m.isMesh) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
    });
    if (box.isEmpty()) return;
    const h = box.max.y - box.min.y;
    if (d.rear) d.rear.position.set(0, box.min.y + h * 0.5, box.min.z - 0.02);
    else {
      d.left.position.set(box.min.x - 0.02, box.min.y + h * 0.42, 0);
      d.right.position.set(box.max.x + 0.02, box.min.y + h * 0.42, 0);
      d.top?.position.set(0, box.max.y + 0.03, -0.3);
    }
  }
  setInterval(() => decals.forEach(d => d.parent.parent && fit(d)), 2000);

  // ----- Dance steps: 4 beats per loop, with arms, legs and hips -----
  // Each step: left arm x,z | right arm x,z | left leg x,z | right leg x,z | body side, turn, tilt, lean
  const STEPS = {
    Kuthu:    ['-2.3,-.5,-1.2,.9,0,-.35,-.7,.2,-.15,-.3,.15,.2', '-1.2,-.9,-2.3,.5,-.7,-.2,0,.35,.15,.3,-.15,.2', '-2.6,-.9,-2.6,.9,0,-.4,0,.4,0,0,0,.3', '-.5,-1.4,-.5,1.4,-.5,-.25,0,.25,0,.5,.1,0'],
    Disco:    ['0,-.5,-.3,2.7,0,-.2,0,.1,-.12,.3,.15,0', '-.9,-.2,-1.2,-.5,0,-.1,0,.2,.12,-.3,-.15,.1', '-.3,-2.7,0,.5,0,-.1,0,.2,.12,-.3,-.15,0', '-1.2,.5,-.9,.2,0,-.2,0,.1,-.12,.3,.15,.1'],
    Sway:     ['0,-1.9,0,.9,0,0,0,.25,-.25,.15,.25,0', '-.9,-.3,-.9,.3,0,0,0,0,0,0,0,.05', '0,-.9,0,1.9,0,-.25,0,0,.25,-.15,-.25,0', '-.9,-.3,-.9,.3,0,0,0,0,0,0,0,.05'],
    Bhangra:  ['0,-2.7,0,2.7,-1,0,0,.15,-.1,.2,.15,0', '0,-2.2,0,2.2,0,-.15,0,.15,0,0,0,.1', '0,-2.7,0,2.7,0,-.15,-1,0,.1,-.2,-.15,0', '0,-2.2,0,2.2,0,-.15,0,.15,0,0,0,.1'],
    Kaikotti: ['-1.5,.45,-1.5,-.45,-.4,0,0,0,0,-.6,.12,.25', '-.9,-.9,-.9,.9,0,0,0,0,0,0,0,0', '-1.5,.45,-1.5,-.45,0,0,-.4,0,0,.6,-.12,.25', '-2.8,.3,-2.8,-.3,0,0,0,0,0,0,0,-.05'],
    Robot:    ['-1.6,0,0,.1,0,0,0,0,0,.6,0,0', '-1.6,0,-1.6,0,-.5,0,0,0,0,0,0,.15', '0,-.1,-1.6,0,0,0,0,0,0,-.6,0,0', '0,-1.5,0,1.5,0,0,-.5,0,0,0,0,-.1'],
    Twist:    ['-.9,-.6,-.9,.2,0,-.15,0,.15,.08,.8,.1,0', '-.9,-.2,-.9,.6,0,.15,0,-.15,-.08,-.8,-.1,.15', '-1.4,-.6,-.4,.2,0,-.15,0,.15,.08,.8,.1,0', '-.4,-.2,-1.4,.6,0,.15,0,-.15,-.08,-.8,-.1,.15'],
    Nagin:    ['-2.9,.35,-2.9,-.35,0,0,0,0,-.35,.2,.3,0', '-2.5,.45,-2.5,-.45,0,0,0,0,0,0,0,.3', '-2.9,.35,-2.9,-.35,0,0,0,0,.35,-.2,-.3,0', '-2.5,.45,-2.5,-.45,0,0,0,0,0,0,0,.3']
  };
  for (const n in STEPS) STEPS[n] = STEPS[n].map(s => s.split(',').map(Number));
  toggle('dance', '🕺 New dance steps');

  const animate = animateAvatar;
  animateAvatar = (g, t, moving, dt) => {
    const u = g.userData;
    u.legL.rotation.z = u.legR.rotation.z = 0;
    animate(g, t, moving, dt);
    const a = u.act;
    if (!on.dance || u.type || a?.kind !== 'dance' || !STEPS[a.name]) { u.pose = null; return; }
    const beat = performance.now() / 500, i = Math.floor(beat) % 4, f = beat % 1;
    let k = Math.min(1, f / (a.name === 'Robot' ? 0.2 : 0.65)); k = k * k * (3 - 2 * k);
    const from = STEPS[a.name][(i + 3) % 4], to = STEPS[a.name][i];
    const goal = to.map((v, n) => from[n] + (v - from[n]) * k);
    u.pose = u.pose || goal.map(() => 0);
    const p = u.pose = u.pose.map((v, n) => v + (goal[n] - v) * Math.min(1, dt * 18));
    u.left.rotation.x = p[0]; u.left.rotation.z = p[1]; u.right.rotation.x = p[2]; u.right.rotation.z = p[3];
    u.legL.rotation.x = p[4]; u.legL.rotation.z = p[5]; u.legR.rotation.x = p[6]; u.legR.rotation.z = p[7];
    const b = u.body;
    b.position.x = p[8]; b.rotation.y = p[9]; b.rotation.z = p[10]; b.rotation.x = p[11];
    b.position.y = a.name === 'Robot' ? 0 : Math.sin(Math.PI * f) * (a.name === 'Bhangra' || a.name === 'Kuthu' ? 0.28 : 0.1);
  };

  // ----- Collision and teleport effect -----
  const hit = (x, z, r) =>
    solids.some(b => x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) ||
    (on.trees && treeSpots.some(t => Math.hypot(x - t[0], z - t[1]) < t[2] + r));

  let last = null, fly = null;
  window.teleportFx = () => { if (on.fx && avatar) fly = { from: avatar.position.clone(), start: performance.now() }; };
  const go = teleport;
  teleport = (d, p) => { window.teleportFx(); go(d, p); };

  scene.onBeforeRender = (r, s, c) => {
    if (!fly) return;
    c.far = 900; c.updateProjectionMatrix();
    scene.fog.near = 600; scene.fog.far = 900;
  };

  const draw = renderer.render.bind(renderer);
  renderer.render = (s, c) => {
    if (avatar) {
      const p = avatar.position, type = me.ride?.type, r = type ? 1.3 : 0.45;
      if (on.solid && type !== 'heli' && last && Math.hypot(p.x - last.x, p.z - last.z) < 6 &&
          hit(p.x, p.z, r) && !hit(last.x, last.z, r)) {
        if (!hit(p.x, last.z, r)) p.z = last.z;
        else if (!hit(last.x, p.z, r)) p.x = last.x;
        else { p.x = last.x; p.z = last.z; }
      }
      last = { x: p.x, z: p.z };
      if (fly) {
        const t = (performance.now() - fly.start) / 1800;
        if (t >= 1) { fly = null; c.updateProjectionMatrix(); }
        else {
          const k = t * t * (3 - 2 * t), high = Math.sin(Math.PI * t) * 220;
          const x = fly.from.x + (p.x - fly.from.x) * k, z = fly.from.z + (p.z - fly.from.z) * k;
          c.position.x += x - p.x; c.position.z += z - p.z; c.position.y += high;
          c.lookAt(x, 1.5, z);
        }
      }
    }
    draw(s, c);
  };

  // ----- Icon-only side bar and nicer drive card -----
  $('actions').append($('profileBtn'), $('chatBtn'));
  $('mapBtn').textContent = '🧭';
  const iconsOnly = () => {
    for (const b of $('actions').querySelectorAll('button')) {
      const icon = b.textContent.replace(/[^\p{Extended_Pictographic}\uFE0F\u200D\d▲▼]/gu, '');
      if (icon && icon !== b.textContent) b.textContent = icon;
    }
  };
  iconsOnly();
  new MutationObserver(iconsOnly).observe($('actions'), { subtree: true, childList: true, characterData: true });

  goBtn.id = 'driveCard';
  document.head.insertAdjacentHTML('beforeend', `<style>
#actions{display:flex!important;flex-direction:column;flex-wrap:wrap-reverse;align-content:flex-start;gap:6px;max-height:72vh}
#actions button{background:rgba(12,60,48,.65)!important;width:52px!important;height:52px!important;min-height:52px!important;padding:0!important;margin:0!important;font-size:25px!important;border-radius:50%!important}
#driveCard{left:50%!important;transform:translateX(-50%)!important;bottom:200px!important;padding:14px 22px!important;font-size:17px!important;font-weight:bold;
color:#fff!important;background:linear-gradient(135deg,#0f7a4d,#0d4a35)!important;border:2px solid #ffd96a!important;border-radius:22px!important;box-shadow:0 8px 24px #0007}
</style>`);
})();
