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
  toggle('paint', '🎨 Car graphics', v => decals.forEach(d => d.group.visible = v));
  toggle('fx', '✨ Teleport effect');

  // ----- Car and auto graphics (the vehicle shape is not changed) -----
  function art(lines, stripes) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    if (stripes) ['#ffd34d', '#ffffff', '#ff6a2b'].forEach((col, i) => {
      g.strokeStyle = col; g.lineWidth = 10; g.beginPath();
      g.moveTo(0, 150 + i * 14); g.bezierCurveTo(160, 190 + i * 8, 320, 100 + i * 14, 512, 130 + i * 14); g.stroke();
    });
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = 'bold italic 76px system-ui'; g.lineWidth = 12; g.strokeStyle = '#12372a'; g.fillStyle = '#ffe9a8';
    lines.forEach((t, i) => {
      const y = 96 + (i - (lines.length - 1) / 2) * 86 - (stripes ? 20 : 0);
      g.strokeText(t, 256, y, 490); g.fillText(t, 256, y, 490);
    });
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true });
  }
  const side = art(['ശശിയേട്ടൻസ്'], true), roof = art(['കേരള', 'ഹാങ്ഔട്ട്സ്']), back = art(['ശശിയേട്ടൻസ്']);
  const plane = (w, h, m, group) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); group.add(p); return p; };

  for (const type of ['car', 'auto']) {
    const build = BUILD[type];
    BUILD[type] = (g, c, w, u) => {
      build(g, c, w, u);
      const group = new THREE.Group(); group.visible = on.paint; g.add(group);
      const d = { type, parent: g, group };
      if (type === 'car') {
        d.left = plane(1.9, 0.7, side, group); d.left.rotation.y = -Math.PI / 2;
        d.right = plane(1.9, 0.7, side, group); d.right.rotation.y = Math.PI / 2;
        d.top = plane(1.1, 0.8, roof, group); d.top.rotation.set(-Math.PI / 2, 0, Math.PI);
      } else {
        d.rear = plane(1.2, 0.45, back, group); d.rear.rotation.y = Math.PI;
      }
      decals.push(d); fit(d);
    };
  }
  // Place graphics on whatever is visible now (old shape or ready-made model)
  function fit(d) {
    d.parent.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(d.parent.matrixWorld).invert(), box = new THREE.Box3();
    for (const child of d.parent.children) if (child !== d.group) child.traverseVisible(m => {
      if (!m.isMesh) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
    });
    if (box.isEmpty()) return;
    const h = box.max.y - box.min.y;
    if (d.type === 'car') {
      d.left.position.set(box.min.x - 0.02, box.min.y + h * 0.42, 0);
      d.right.position.set(box.max.x + 0.02, box.min.y + h * 0.42, 0);
      d.top.position.set(0, box.max.y + 0.03, -0.3);
    } else d.rear.position.set(0, box.min.y + h * 0.45, box.min.z - 0.02);
  }
  setInterval(() => decals.forEach(d => d.parent.parent && fit(d)), 2000);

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
#actions button{width:52px!important;height:52px!important;min-height:52px!important;padding:0!important;margin:0!important;font-size:25px!important;border-radius:50%!important}
#driveCard{left:50%!important;transform:translateX(-50%)!important;bottom:200px!important;padding:14px 22px!important;font-size:17px!important;font-weight:bold;
color:#fff!important;background:linear-gradient(135deg,#0f7a4d,#0d4a35)!important;border:2px solid #ffd96a!important;border-radius:22px!important;box-shadow:0 8px 24px #0007}
</style>`);
})();
