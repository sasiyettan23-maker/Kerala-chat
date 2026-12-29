import * as THREE from 'three';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = id => document.getElementById(id);

// ---------- Visual quality switches + lightweight per-frame profiler ----------
const perf = { water: 0, local: 0, remote: 0, camera: 0, render: 0, labels: 0 };
const perfSamples = Object.fromEntries(Object.keys(perf).map(k => [k, 0]));
let perfFrames = 0, perfUiClock = 0;
function setVisualFlag(key, value) {
  visualSettings[key] = value ? 1 : 0;
  for (const u of surfaceUniforms) {
    if (key === 'noise') u.gkNoiseOn.value = visualSettings[key];
    if (key === 'normal') u.gkNormalOn.value = visualSettings[key];
    if (key === 'roughness') u.gkRoughOn.value = visualSettings[key];
  }
  if (key === 'noise') waterUniforms.gkNoiseOn.value = visualSettings[key];
  if (key === 'normal') waterUniforms.gkNormalOn.value = visualSettings[key];
  if (key === 'roughness') waterUniforms.gkRoughOn.value = visualSettings[key];
}
function setupVisualControls() {
  const toggle = $('visualBtn'), panel = $('visualPanel');
  if (!toggle || !panel) return;
  toggle.onclick = () => { panel.hidden = !panel.hidden; };
  for (const key of ['noise','normal','roughness']) {
    const input = $('fx-' + key);
    input.addEventListener('change', () => setVisualFlag(key, input.checked));
  }
  $('perfBtn').onclick = () => { $('perfPanel').hidden = !$('perfPanel').hidden; };
}
setupVisualControls();
function recordPerf(key, start) { perfSamples[key] += performance.now() - start; }
function updatePerfPanel(dt) {
  perfFrames++;
  perfUiClock += dt;
  if (perfUiClock < .5) return;
  const fps = perfFrames / perfUiClock;
  const rows = Object.keys(perfSamples).map(k => ({ name:k, ms:perfSamples[k]/perfFrames })).sort((a,b)=>b.ms-a.ms);
  $('fpsValue').textContent = `${fps.toFixed(0)} FPS`;
  $('perfRows').replaceChildren(...rows.map(row => {
    const div=document.createElement('div'); div.className='perf-row';
    const label=document.createElement('span'); label.textContent=row.name;
    const value=document.createElement('b'); value.textContent=`${row.ms.toFixed(3)} ms`;
    div.append(label,value); return div;
  }));
  for (const k of Object.keys(perfSamples)) perfSamples[k]=0;
  perfFrames=0; perfUiClock=0;
}

const DISTRICTS = ['Thiruvananthapuram','Kollam','Pathanamthitta','Alappuzha','Kottayam','Idukki','Ernakulam','Thrissur','Palakkad','Malappuram','Kozhikode','Wayanad','Kannur','Kasaragod'];
DISTRICTS.forEach(d => $('district').add(new Option(d)));

// ---------- Renderer, sky, sunset light ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const labels = new CSS2DRenderer();
Object.assign(labels.domElement.style, { position: 'fixed', top: 0, pointerEvents: 'none' });
document.body.append(labels.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f7b277');
scene.fog = new THREE.Fog('#f7b277', 60, 140);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); labels.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight('#ffe8c2', '#3d6b3a', 1.6));
const sun = new THREE.DirectionalLight('#ffb35c', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 120 });
scene.add(sun, sun.target);

// ---------- Shape helpers ----------
const mats = {};
const visualSettings = { noise: 1, normal: 1, roughness: 1 };
const surfaceUniforms = [];
function materialProfile(hex) {
  const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl);
  if (hsl.h > .18 && hsl.h < .43 && hsl.s > .25) return { roughness: .9, kind: 1 }; // foliage
  if (hsl.h < .08 && hsl.s > .25) return { roughness: .78, kind: 2 }; // wood / clay
  if (hsl.s < .16 && hsl.l < .42) return { roughness: .94, kind: 3 }; // asphalt / dark stone
  if (hsl.s < .2) return { roughness: .88, kind: 4 }; // stone / concrete
  return { roughness: .86, kind: 5 }; // painted / fabric-like surfaces
}
const surfaceShader = /* glsl */`
  varying vec3 vGKWorldPos;
  float gkHash(vec3 p) { p = fract(p * 0.3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float gkNoise(vec3 p) {
    vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(gkHash(i),gkHash(i+vec3(1,0,0)),f.x),mix(gkHash(i+vec3(0,1,0)),gkHash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(gkHash(i+vec3(0,0,1)),gkHash(i+vec3(1,0,1)),f.x),mix(gkHash(i+vec3(0,1,1)),gkHash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float gkFbm(vec3 p) {
    float n=0.0, a=.56; n += gkNoise(p)*a; p*=2.03; a*=.5; n += gkNoise(p)*a;
    p*=2.07; a*=.5; n += gkNoise(p)*a; return n/(.56+.28+.14);
  }
`;
const surfaceNoiseFunctions = surfaceShader.replace('varying vec3 vGKWorldPos;','');
function decorateMaterial(material, profile) {
  const uniforms = {
    gkNoiseOn: { value: visualSettings.noise }, gkNormalOn: { value: visualSettings.normal },
    gkRoughOn: { value: visualSettings.roughness }, gkBaseRough: { value: profile.roughness },
    gkKind: { value: profile.kind }, gkTime: { value: 0 }
  };
  surfaceUniforms.push(uniforms);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGKWorldPos;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGKWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${surfaceShader}\nuniform float gkNoiseOn; uniform float gkNormalOn; uniform float gkRoughOn; uniform float gkBaseRough; uniform float gkKind;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float gkBroad = gkFbm(vGKWorldPos * .105);
      float gkMedium = gkFbm(vGKWorldPos * .62 + 19.7);
      float gkFine = gkFbm(vGKWorldPos * 3.7 + 43.1);
      float gkWear = smoothstep(.28,.72,gkBroad*.58 + gkMedium*.42);
      float gkDistanceFade = 1.0 - smoothstep(28.0, 92.0, distance(cameraPosition, vGKWorldPos));
      float gkMaterialTint = (gkBroad-.5)*.18 + (gkMedium-.5)*.095 + (gkFine-.5)*.035;
      float gkDamp = smoothstep(.62,.83,gkFbm(vGKWorldPos*.19+vec3(11.0,4.0,8.0)));
      diffuseColor.rgb *= 1.0 + gkNoiseOn * gkDistanceFade * (gkMaterialTint - gkWear*.018);
      if (gkKind < 1.5) diffuseColor.rgb *= 1.0 + gkNoiseOn * gkDistanceFade * (gkMedium-.5)*.18;
      if (gkKind > 1.5 && gkKind < 3.5) diffuseColor.rgb *= 1.0 - gkNoiseOn * gkDistanceFade * gkWear*.045;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float gkRoughNoise = (gkBroad-.5)*.18 + (gkMedium-.5)*.13 + (gkFine-.5)*.055;
      float gkDampPatch = smoothstep(.64,.86,gkFbm(vGKWorldPos*.22+vec3(6.0,17.0,2.0)));
      roughnessFactor = clamp(gkBaseRough + gkRoughOn*gkDistanceFade*(gkRoughNoise - gkDampPatch*.18), .08, .99);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float gkMicro = gkFbm(vGKWorldPos*5.8+vec3(3.0,9.0,2.0));
      float gkSlopeX = dFdx(gkMicro), gkSlopeY = dFdy(gkMicro);
      normal = normalize(normal + gkNormalOn * gkDistanceFade * vec3(-gkSlopeX*1.8, -gkSlopeY*1.8, 0.0));
    `);
  };
  material.customProgramCacheKey = () => 'gk-surface-v3';
  return material;
}
const mat = c => mats[c] ||= decorateMaterial(new THREE.MeshStandardMaterial({ color: c, flatShading: true, ...materialProfile(c) }), materialProfile(c));
function mesh(g, c, x, y, z, parent) {
  const m = new THREE.Mesh(g, mat(c));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
const cyl = (a, b, h, c, x, y, z, p, s = 8) => mesh(new THREE.CylinderGeometry(a, b, h, s), c, x, y, z, p);
const ball = (r, c, x, y, z, p) => mesh(new THREE.IcosahedronGeometry(r, 1), c, x, y, z, p);

// ---------- Land and water ----------
const riverX = z => 30 + 8 * Math.sin(z / 18);
const ground = new THREE.PlaneGeometry(160, 160, 160, 160).rotateX(-Math.PI / 2);
const pos = ground.attributes.position, cols = [];
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i), d = Math.abs(x - riverX(z));
  if (d < 6) pos.setY(i, -1.6);
  const c = new THREE.Color(d < 8 ? '#bda16d' : '#548d42');
  cols.push(c.r, c.g, c.b);
}
ground.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
ground.computeVertexNormals();
const landMaterial = decorateMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), { roughness: .92, kind: 1 });
land.receiveShadow = true; land.material = landMaterial; scene.add(land);
const waterGeometry = new THREE.PlaneGeometry(160, 160, 80, 80);
const waterMaterial = new THREE.MeshStandardMaterial({ color: '#2c8f95', roughness: .24, metalness: .08, flatShading: true });
const waterUniforms = { gkTime: { value: 0 }, gkNoiseOn: { value: 1 }, gkNormalOn: { value: 1 }, gkRoughOn: { value: 1 } };
waterMaterial.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, waterUniforms);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float gkTime; varying vec3 vGKWaterWorld; varying float vGKWave;');
  shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float gkWave = sin(transformed.x*.8 + gkTime*1.6)*.08 + cos(transformed.y*.6 + gkTime)*.08;
    transformed.z += gkWave; vGKWave = gkWave;
    vGKWaterWorld = (modelMatrix * vec4(transformed,1.0)).xyz;
  `);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vGKWaterWorld; varying float vGKWave; uniform float gkNoiseOn; uniform float gkNormalOn; uniform float gkRoughOn;
    ${surfaceNoiseFunctions}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float wBroad=gkFbm(vGKWaterWorld*.08), wMid=gkFbm(vGKWaterWorld*.48+13.0), wFine=gkFbm(vGKWaterWorld*2.2+29.0);
    float wFade=1.0-smoothstep(35.0,105.0,distance(cameraPosition,vGKWaterWorld));
    diffuseColor.rgb *= 1.0 + gkNoiseOn*wFade*((wBroad-.5)*.12+(wMid-.5)*.06+(wFine-.5)*.025);
  `);
  shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    float wDamp=smoothstep(.58,.82,gkFbm(vGKWaterWorld*.16+vec3(4.0,2.0,9.0)));
    roughnessFactor=clamp(roughnessFactor+gkRoughOn*wFade*((wMid-.5)*.07-wDamp*.08),.08,.48);
  `);
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    normal=normalize(normal+gkNormalOn*wFade*vec3(-dFdx(vGKWave)*1.2,-dFdy(vGKWave)*1.2,0.0));
  `);
};
waterMaterial.customProgramCacheKey = () => 'gk-water-gpu-v2';
const water = new THREE.Mesh(waterGeometry, waterMaterial);
water.rotation.x = -Math.PI / 2; water.position.y = -.6; scene.add(water);

// ---------- Village ----------
const village = new THREE.Group();
const solids = [[0, -12, 1.6]]; // [x, z, radius] you cannot walk through
box(100, .06, 6, '#444449', -30, .03, 14, village);
for (let x = -78; x < 20; x += 5) box(2.2, .02, .2, '#ffffff', x, .08, 14, village);
// Arched wooden bridge
const arch = x => 1.6 * Math.cos((x - 30) / 8 * Math.PI / 2);
for (let x = 22.5; x < 38; x++) {
  box(1.05, .3, 6, '#8b5a2b', x, arch(x) - .15, 0, village);
  for (const z of [-3, 3]) { box(.2, 1, .2, '#5c3a1c', x, arch(x) + .5, z, village); box(1.05, .15, .15, '#5c3a1c', x, arch(x) + 1, z, village); }
}
// Chayakada (tea shop)
const shop = new THREE.Group(); shop.position.set(-18, 0, -2); village.add(shop);
for (const x of [-3, 3]) for (const z of [-2, 2]) cyl(.12, .12, 3, '#6b4223', x, 1.5, z, shop);
box(6, 2.6, .2, '#8b5a2b', 0, 1.3, -2, shop);
box(5, 1.1, .8, '#a06a35', 0, .55, 1, shop);
for (let i = -2; i <= 2; i++) cyl(.11, .08, .3, '#c9772f', i * .5, 1.26, 1.1, shop);
for (const s of [-1, 1]) {
  const roof = new THREE.Group(); roof.position.set(0, 3.5, s * 1.3); roof.rotation.x = s * .4; shop.add(roof);
  box(7, .15, 3, '#b4482f', 0, 0, 0, roof);
  for (let x = -3.3; x < 3.5; x += .6) box(.2, .12, 3, '#8f3322', x, .12, 0, roof);
}
for (const x of [-2, 2]) { box(2.2, .15, .6, '#6b4223', x, .55, 3, shop); box(2, .5, .15, '#4a2d17', x, .25, 3, shop); }
const lamp = new THREE.Mesh(new THREE.SphereGeometry(.25), new THREE.MeshBasicMaterial({ color: '#ffd36b' }));
lamp.position.set(-15.5, 2.5, .3);
const glow = new THREE.PointLight('#ffb03a', 20, 14); glow.position.copy(lamp.position);
scene.add(lamp, glow);
solids.push([-20, -1, 1], [-18, -1, 1], [-16, -1, 1], [-20, -4, 1.2], [-18, -4, 1.2], [-16, -4, 1.2]);
// KSRTC waiting shed
box(7, 3, .3, '#c22f26', -20, 1.5, 22, village);
box(7.8, .3, 3.4, '#f2c21b', -20, 3.1, 20.8, village);
for (const x of [-23.3, -16.7]) cyl(.12, .12, 3, '#f2c21b', x, 1.5, 19.4, village);
box(6, .2, .8, '#f2c21b', -20, .6, 21.4, village);
for (let x = -23; x <= -17; x += 2) solids.push([x, 22, 1]);
// Aalthara (banyan platform)
cyl(6, 6.2, .5, '#9a948a', 0, .25, -12, village, 16);
cyl(4, 4, .5, '#b5afa4', 0, .75, -12, village, 16);
cyl(1.1, 1.5, 6, '#6e4a2c', 0, 4, -12, village);
for (let i = 0; i < 9; i++) {
  const a = i * .7;
  ball(2.6, i % 2 ? '#2f6b2f' : '#3c7f34', Math.cos(a) * (i ? 3.5 : 0), 7.5 + (i % 3) * .6, -12 + Math.sin(a) * (i ? 3.5 : 0), village);
  cyl(.06, .06, 5, '#7a5a3a', Math.cos(a) * 3, 4.5, -12 + Math.sin(a) * 3, village, 4);
}
// Coconut palms and bananas. Seeded so every player sees the same map.
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let n = 0; n < 90;) {
  const x = rnd() * 150 - 75, z = rnd() * 150 - 75;
  if (Math.abs(x - riverX(z)) < 8 || Math.abs(z - 14) < 10 || Math.hypot(x, z + 4) < 16 || Math.hypot(x + 18, z + 2) < 9) continue;
  const tree = new THREE.Group(); tree.position.set(x, 0, z); village.add(tree);
  const palm = n++ < 55, h = palm ? 6 + rnd() * 3 : 1.8;
  cyl(.18, .32, h, palm ? '#8a6a45' : '#7fa848', 0, h / 2, 0, tree, 6);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Group(); leaf.position.y = h; leaf.rotation.set(0, i * Math.PI / 3, 0); tree.add(leaf);
    box(palm ? 3 : 1.8, .06, palm ? .7 : .8, palm ? '#2e7d32' : '#66bb3a', palm ? 1.4 : .8, 0, 0, leaf).rotation.z = palm ? -.35 : .5;
  }
  if (palm) for (let i = 0; i < 3; i++) ball(.25, '#6d8b23', Math.cos(i * 2) * .3, h - .3, Math.sin(i * 2) * .3, tree);
  solids.push([x, z, .4]);
}
// Merge the scenery by colour so phones run smoothly
village.updateMatrixWorld(true);
const bins = new Map();
village.traverse(o => {
  if (!o.isMesh) return;
  if (!bins.has(o.material)) bins.set(o.material, []);
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
  bins.get(o.material).push(g.applyMatrix4(o.matrixWorld));
});
for (const [m, list] of bins) {
  const merged = new THREE.Mesh(mergeGeometries(list), m);
  merged.castShadow = merged.receiveShadow = true; scene.add(merged);
}
function sign(text, x, y, z) {
  const d = document.createElement('div'); d.className = 'tag'; d.innerHTML = '<b></b>'; d.firstChild.textContent = text;
  const o = new CSS2DObject(d); o.position.set(x, y, z); scene.add(o);
}
sign('☕ ചായക്കട', -18, 4.8, -2); sign('🚌 KSRTC ബസ് സ്റ്റോപ്പ്', -20, 4, 21); sign('🌳 ആൽത്തറ', 0, 11.5, -12);

const onBridge = (x, z) => Math.abs(z) < 2.9 && Math.abs(x - 30) < 8;
function heightAt(x, z) {
  if (onBridge(x, z)) return arch(x);
  const d = Math.hypot(x, z + 12);
  return d < 4 ? 1 : d < 6 ? .5 : 0;
}
const blocked = (x, z) => Math.abs(x) > 77 || Math.abs(z) > 77 || (!onBridge(x, z) && Math.abs(x - riverX(z)) < 6) ||
  solids.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .3);

// ---------- Characters ----------
function makePlayer(p) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const lower = ['#f5f0e1', '#2c5aa0', '#3b5573', '#222222'][p.style], mundu = p.style < 2;
  const limb = (x, y, len, c) => {
    const g = new THREE.Group(); g.position.set(x, y, 0); body.add(g);
    box(.24, len, .26, c, 0, -len / 2, 0, g); return g;
  };
  const legs = [-.18, .18].map(x => limb(x, .95, .95, mundu ? p.skin : lower));
  let skirt;
  if (mundu) {
    skirt = new THREE.Group(); body.add(skirt);
    cyl(.34, .44, .75, lower, 0, .68, 0, skirt);
    cyl(.44, .45, .08, '#d4a017', 0, .33, 0, skirt);
  }
  box(.72, .8, .42, p.shirt, 0, 1.38, 0, body);
  const arms = [-.49, .49].map(x => limb(x, 1.74, .75, p.skin));
  arms.forEach(a => box(.28, .32, .3, p.shirt, 0, -.14, 0, a));
  ball(.33, p.skin, 0, 2.1, 0, body);
  ball(.34, '#1c1310', 0, 2.22, -.07, body);
  for (const x of [-.11, .11]) box(.07, .07, .04, '#111111', x, 2.11, .31, body);
  const el = document.createElement('div'); el.className = 'tag';
  const bubble = el.appendChild(document.createElement('div')); bubble.className = 'bubble'; bubble.hidden = true;
  el.appendChild(document.createElement('b')).textContent = `${p.name} (${p.district})`;
  const label = new CSS2DObject(el); label.center.set(.5, 1); label.position.y = 2.7; root.add(label);
  root.position.set(p.x, p.y, p.z); scene.add(root);
  return { ...p, root, body, legs, arms, skirt, label, bubble, target: root.position.clone() };
}
function animate(a, moving, t) {
  const swing = moving ? Math.sin(t * 11) * .7 : 0, e = moving ? 0 : a.e;
  a.body.position.y = e === 3 ? -.7 : e === 2 ? Math.abs(Math.sin(t * 7)) * .25 : 0;
  a.body.rotation.y = e === 2 ? Math.sin(t * 3.5) * .6 : 0;
  a.legs.forEach((l, i) => l.rotation.x = e === 3 ? -1.5 : i ? -swing : swing);
  a.arms.forEach((m, i) => {
    const side = i ? 1 : -1;
    m.rotation.x = e === 4 ? -1.3 : i ? swing : -swing;
    m.rotation.z = e === 4 ? -side * .5 : e === 2 ? side * (2.3 + Math.sin(t * 7) * .5) : e === 1 && i ? 2.6 + Math.sin(t * 10) * .4 : 0;
  });
  if (a.skirt) a.skirt.visible = e !== 3;
}

// ---------- Multiplayer ----------
const socket = io();
const others = new Map();
let me, profile, near = false;
socket.on('connect', () => me && socket.emit('join', { ...profile, x: me.root.position.x, z: me.root.position.z }));
socket.on('init', list => { [...others.keys()].forEach(remove); list.forEach(add); refresh(); });
socket.on('joined', p => { add(p); refresh(); });
socket.on('left', id => { remove(id); refresh(); });
socket.on('moved', p => { const o = others.get(p.id); if (o) { o.target.set(p.x, p.y, p.z); o.r = p.r; o.e = p.e; } });
function add(p) { remove(p.id); others.set(p.id, makePlayer(p)); }
function remove(id) {
  const o = others.get(id); if (!o) return;
  o.root.remove(o.label); scene.remove(o.root); others.delete(id); hangUp(id);
}
function refresh() {
  $('count').textContent = others.size + 1;
  $('list').replaceChildren(...[...others.values()].map(o => {
    const row = document.createElement('div'), b = document.createElement('button');
    row.append(`${o.name}, ${o.district}`, b); b.textContent = 'Teleport';
    b.onclick = () => {
      const { x, z } = o.target, side = blocked(x + 1.5, z) ? 0 : 1.5;
      me.root.position.set(x + side, heightAt(x + side, z), z); $('list').hidden = true;
    };
    return row;
  }));
  if (!others.size) $('list').textContent = 'No one else is here yet. Share the link with a friend.';
}
$('enter').onclick = () => {
  profile = { name: $('name').value.trim() || 'Guest', district: $('district').value, shirt: $('shirt').value,
    skin: $('skin').value, style: +$('style').value, x: Math.random() * 6 - 3, y: 0, z: Math.random() * 4 + 2 };
  me = makePlayer({ ...profile, e: 0, r: Math.PI });
  $('login').hidden = true; $('hud').hidden = false;
  if (socket.connected) socket.emit('join', profile);
  refresh();
};

// ---------- Chat ----------
const say = text => text.trim() && socket.emit('chat', { text, near });
const send = () => { say($('text').value); $('text').value = ''; };
$('send').onclick = send;
$('text').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) send(); };
$('mode').onclick = () => { near = !near; $('mode').textContent = near ? 'Nearby chat' : 'Global chat'; };
$('fold').onclick = () => $('body').hidden = !$('body').hidden;
$('listBtn').onclick = () => $('list').hidden = !$('list').hidden;
if (matchMedia('(pointer: coarse)').matches) $('body').hidden = true;
for (const x of ['😂', '❤️', '🔥', '🙏', '☕']) {
  const b = document.createElement('button'); b.textContent = x; b.onclick = () => say(x); $('emojis').append(b);
}
socket.on('chat', m => {
  const line = document.createElement('div');
  line.textContent = `${m.near ? '📍' : '🌐'} ${m.name} (${m.district}): ${m.text}`;
  $('log').append(line);
  if ($('log').children.length > 80) $('log').firstChild.remove();
  $('log').scrollTop = 1e6;
  const p = m.id === socket.id ? me : others.get(m.id);
  if (!p) return;
  p.bubble.textContent = m.text; p.bubble.hidden = false;
  clearTimeout(p.timer); p.timer = setTimeout(() => p.bubble.hidden = true, 6000);
});

// ---------- Proximity voice (WebRTC) ----------
let mic, micOn = false;
const peers = new Map();
function peer(id) {
  if (peers.has(id)) return peers.get(id);
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  pc.audio = new Audio(); pc.audio.autoplay = true;
  mic.getTracks().forEach(t => pc.addTrack(t, mic));
  pc.ontrack = e => { pc.audio.srcObject = e.streams[0]; pc.audio.play().catch(() => {}); };
  pc.onicecandidate = e => e.candidate && socket.emit('signal', { to: id, ice: e.candidate });
  peers.set(id, pc); return pc;
}
function hangUp(id) { const pc = peers.get(id); if (pc) { pc.close(); pc.audio.srcObject = null; peers.delete(id); } }
socket.on('voice', async id => {
  if (!mic) return;
  hangUp(id);
  const pc = peer(id); await pc.setLocalDescription(await pc.createOffer());
  socket.emit('signal', { to: id, sdp: pc.localDescription });
});
socket.on('signal', async ({ from, sdp, ice }) => {
  if (!mic) return;
  try {
    if (sdp?.type === 'offer') hangUp(from);
    const pc = peer(from);
    if (ice) return await pc.addIceCandidate(ice);
    await pc.setRemoteDescription(sdp);
    if (sdp.type === 'offer') {
      await pc.setLocalDescription(await pc.createAnswer());
      socket.emit('signal', { to: from, sdp: pc.localDescription });
    }
  } catch (err) { console.warn(err); }
});
$('mic').onclick = async () => {
  try {
    if (!mic) { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); micOn = true; socket.emit('voice'); }
    else micOn = !micOn;
    mic.getTracks().forEach(t => t.enabled = micOn);
    $('mic').textContent = micOn ? '🎙️ Mic on' : '🔇 Muted';
  } catch { alert('Please allow microphone access (needs https or localhost).'); }
};

// ---------- Controls ----------
const keys = {}, stick = { x: 0, y: 0 };
let yaw = 0, pitch = .4, drag, vy = 0, jump = false, sent = '', sendClock = 0;
const emote = n => { if (me) me.e = me.e === n ? 0 : n; };
addEventListener('keydown', e => {
  if (!me || e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'Space') { jump = true; e.preventDefault(); }
  if (/^Digit[1-4]$/.test(e.code) && !e.repeat) emote(+e.code.slice(5));
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
document.querySelectorAll('[data-e]').forEach(b => b.onclick = () => emote(+b.dataset.e));
$('jump').onpointerdown = () => jump = true;
const view = renderer.domElement;
view.onpointerdown = e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; view.setPointerCapture(e.pointerId); };
view.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;
  yaw -= (e.clientX - drag.x) * .006;
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * .004, .1, 1.2);
  drag.x = e.clientX; drag.y = e.clientY;
};
view.onpointerup = view.onpointercancel = () => drag = null;
const joy = $('joy');
function steer(e) {
  const r = joy.getBoundingClientRect();
  let x = (e.clientX - r.left - 55) / 45, y = (e.clientY - r.top - 55) / 45;
  const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l;
  $('knob').style.transform = `translate(${stick.x * 32}px,${stick.y * 32}px)`;
}
joy.onpointerdown = e => { joy.setPointerCapture(e.pointerId); steer(e); };
joy.onpointermove = e => joy.hasPointerCapture(e.pointerId) && steer(e);
joy.onpointerup = joy.onpointercancel = () => { stick.x = stick.y = 0; $('knob').style.transform = ''; };

// ---------- Game loop ----------
const clock = new THREE.Clock(), focus = new THREE.Vector3(0, 1.5, 0);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  let mark = performance.now();
  waterUniforms.gkTime.value = t;
  recordPerf('water', mark);

  mark = performance.now();
  if (me) {
    const p = me.root.position;
    let ix = stick.x + !!(keys.KeyD || keys.ArrowRight) - !!(keys.KeyA || keys.ArrowLeft);
    let iz = stick.y + !!(keys.KeyS || keys.ArrowDown) - !!(keys.KeyW || keys.ArrowUp);
    const len = Math.hypot(ix, iz), moving = len > .1;
    if (moving) {
      const step = (keys.ShiftLeft ? 4 : 8) * dt / Math.max(1, len);
      const dx = (ix * Math.cos(yaw) + iz * Math.sin(yaw)) * step, dz = (iz * Math.cos(yaw) - ix * Math.sin(yaw)) * step;
      if (!blocked(p.x + dx, p.z)) p.x += dx;
      if (!blocked(p.x, p.z + dz)) p.z += dz;
      me.r = Math.atan2(dx, dz); me.e = 0;
    }
    const floor = heightAt(p.x, p.z);
    if (jump && p.y <= floor + .05) { vy = 7; me.e = 0; }
    jump = false; vy -= 18 * dt; p.y += vy * dt;
    if (p.y <= floor) { p.y = floor; vy = 0; }
    me.root.rotation.y = me.r;
    animate(me, moving, t);
    focus.set(p.x, p.y + 1.6, p.z);
    sendClock += dt;
    if (sendClock > .066) {
      sendClock = 0;
      const state = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), r: +me.r.toFixed(2), e: me.e };
      const json = JSON.stringify(state);
      if (json !== sent && socket.connected) { socket.emit('move', state); sent = json; }
    }
  }
  recordPerf('local', mark);
  mark = performance.now();
  const k = 1 - Math.exp(-12 * dt);
  for (const [id, o] of others) {
    const moving = Math.hypot(o.target.x - o.root.position.x, o.target.z - o.root.position.z) > .08;
    o.root.position.lerp(o.target, k);
    o.root.rotation.y += Math.atan2(Math.sin(o.r - o.root.rotation.y), Math.cos(o.r - o.root.rotation.y)) * k;
    animate(o, moving, t);
    const pc = peers.get(id);
    if (pc && me) {
      const d = o.root.position.distanceTo(me.root.position);
      pc.audio.muted = d > 25; pc.audio.volume = Math.max(0, 1 - d / 25);
    }
  }
  recordPerf('remote', mark);
  mark = performance.now();
  const dist = me ? 10 : 30;
  camera.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, focus.y + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(focus);
  sun.position.set(focus.x - 35, 30, focus.z + 20); sun.target.position.copy(focus);
  recordPerf('camera', mark);
  mark = performance.now(); renderer.render(scene, camera); recordPerf('render', mark);
  mark = performance.now(); labels.render(scene, camera); recordPerf('labels', mark);
  updatePerfPanel(dt);
});
