// Profile button and wardrobe
const COLORS = ['#e4572e', '#c1121f', '#e9a319', '#2f8f3a', '#1d6fb8', '#7b2d8b', '#e85d9e', '#222222', '#fff8e7', '#00a6a6', '#8b1e3f', '#0b3d91', '#ff7b00', '#9ad14b', '#8a5a2e', '#9aa0a6'];
const ITEMS = [
  ['top', 'Top', [['shirt', 'Shirt'], ['kurta', 'Kurta'], ['jacket', 'Jacket'], ['stripes', 'Stripes']]],
  ['shirt', 'Top colour', COLORS],
  ['bottom', 'Wear', [['mundu', 'Mundu'], ['pants', 'Pants'], ['lungi', 'Lungi'], ['shorts', 'Shorts'], ['saree', 'Saree']]],
  ['bottomColor', 'Bottom colour', COLORS],
  ['head', 'Head', [['none', 'Nothing'], ['cap', 'Cap'], ['band', 'Headband'], ['jasmine', 'Mullapoo'], ['hat', 'Hat'], ['turban', 'Turban']]],
  ['headColor', 'Head item colour', COLORS],
  ['glasses', 'Glasses', [['none', 'None'], ['specs', 'Specs'], ['shades', 'Sunglasses']]],
  ['guitar', 'Guitar', [[false, 'No'], [true, 'Yes']]]
];

function changeStyle(key, value) {
  me.look = { ...lookOf(me), [key]: value };
  dress(avatar, me);
  socket.emit('look', me.look);
  try { localStorage.setItem('look', JSON.stringify(me.look)); } catch {}
  drawWardrobe();
}
function drawWardrobe() {
  const now = { top: 'shirt', ...lookOf(me) }, top = $('wardrobe').scrollTop;
  $('options').replaceChildren(...ITEMS.map(([key, title, choices]) => {
    const row = document.createElement('div'); row.className = 'row';
    row.append(Object.assign(document.createElement('b'), { textContent: title }));
    for (const c of choices) {
      const [value, text] = Array.isArray(c) ? c : [c, ''];
      const b = document.createElement('button'); b.textContent = text;
      if (!text) { b.className = 'swatch'; b.style.background = value; }
      if (now[key] === value) b.classList.add('on');
      b.onclick = () => changeStyle(key, value);
      row.append(b);
    }
    return row;
  }));
  $('wardrobe').scrollTop = top;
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
  try {
    const saved = JSON.parse(localStorage.getItem('look'));
    if (saved) { me.look = saved; dress(avatar, me); socket.emit('look', saved); }
  } catch {}
};

socket.on('look', ({ id, look }) => {
  const o = others[id];
  if (o) { o.p.look = look; dress(o.a, o.p); }
});

// ---------- Girl / boy, new clothes, bags, caps, hair, moustache, beard ----------
const EXTRA = { gender: 'boy', top: 'shirt', bag: 'none', bagColor: '#8a5a2e', hair: 'short', moustache: 'none', beard: 'none' };
const GOLD = '#d4a017', SKIN = '#c98d63', HAIR = '#1d120c';
const SKIRTS = ['davani', 'setmundu', 'skirt', 'frock'];
const baseDress = dress;
dress = (g, p) => {
  const L = { ...EXTRA, ...lookOf(p) }, saved = p.look;
  const baggy = L.bottom === 'baggy' || L.bottom === 'cargo';
  p.look = { ...L,
    bottom: SKIRTS.includes(L.bottom) ? 'shorts' : baggy || L.bottom === 'jeans' || L.bottom === 'leggings' ? 'pants' : L.bottom,
    head: L.head === 'sidecap' || L.head === 'backcap' ? 'cap' : L.head };
  baseDress(g, p); p.look = saved;
  const u = g.userData, b = u.body, c = L.shirt, d = L.bottomColor;
  const tube = (r1, r2, h, col, y, at = b) => cyl(r1, r2, h, col, 0, y, 0, at);
  const bit = (w, h, t, col, x, y, z, tilt = 0) => { const m = box(w, h, t, col, x, y, z, b); m.rotation.z = tilt; return m; };
  if (baggy) for (const leg of [u.legL, u.legR]) {
    tube(0.15, 0.2, 0.56, d, -0.27, leg);
    if (L.bottom === 'cargo') box(0.1, 0.16, 0.2, d, 0.19, -0.25, 0, leg);
  }
  if (SKIRTS.includes(L.bottom)) {
    const cream = L.bottom === 'setmundu' ? '#fff8e7' : d, short = L.bottom === 'skirt';
    tube(0.34, short ? 0.46 : 0.54, short ? 0.4 : 0.72, cream, short ? 0.55 : 0.4);
    if (!short) tube(0.53, 0.55, 0.08, GOLD, 0.08);
  }
  if (L.bottom === 'davani' || L.bottom === 'setmundu') { // the drape over one shoulder
    const col = L.bottom === 'setmundu' ? '#fff8e7' : d === c ? GOLD : d;
    bit(0.22, 0.9, 0.04, col, 0, 0.96, 0.37, -0.6); bit(0.04, 0.9, 0.05, GOLD, 0.09, 1.02, 0.375, -0.6);
    bit(0.24, 0.75, 0.04, col, -0.2, 0.9, -0.37);
  }
  if (L.top === 'croptop') tube(0.345, 0.365, 0.2, SKIN, 0.77);
  if (L.top === 'kurti') { tube(0.37, 0.5, 0.55, c, 0.48); tube(0.49, 0.51, 0.05, GOLD, 0.23); }
  if (L.top === 'sherwani') { tube(0.37, 0.47, 0.6, c, 0.45); for (let y = 0.6; y < 1.2; y += 0.14) ball(0.035, GOLD, 0, y, 0.39, b); }
  if (L.top === 'tshirt') { tube(0.2, 0.2, 0.05, '#ffffff', 1.27); bit(0.2, 0.2, 0.03, '#ffffff', 0, 1.02, 0.34); }
  if (L.top === 'formal') { bit(0.08, 0.45, 0.03, '#222222', 0, 1, 0.35); for (const x of [-0.09, 0.09]) bit(0.14, 0.08, 0.04, '#ffffff', x, 1.23, 0.32, x * 4); }
  if (L.top === 'check') { for (const x of [-0.15, 0, 0.15]) bit(0.03, 0.55, 0.02, '#ffffff', x, 0.97, 0.35); for (const y of [0.85, 1.05]) tube(0.345, 0.35, 0.025, '#222222', y); }
  if (L.top === 'hoodie') { ball(0.27, c, 0, 1.25, -0.3, b); bit(0.34, 0.18, 0.05, '#222222', 0, 0.82, 0.35); }
  if (L.top === 'jersey') { tube(0.33, 0.34, 0.1, '#ffffff', 1.05); for (const a of [u.left, u.right]) tube(0.115, 0.115, 0.07, '#ffffff', -0.22, a); }
  if (L.hair === 'long') bit(0.7, 0.85, 0.18, HAIR, 0, 1.35, -0.42);
  if (L.hair === 'bun') ball(0.23, HAIR, 0, 1.85, -0.55, b);
  if (L.hair === 'pony') { ball(0.16, HAIR, 0, 1.9, -0.55, b); bit(0.18, 0.7, 0.16, HAIR, 0, 1.5, -0.62); }
  if (L.hair === 'curly') for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; ball(0.15, HAIR, Math.sin(a) * 0.4, 2.02 + (i % 2) * 0.1, Math.cos(a) * 0.3 - 0.12, b); }
  if (L.hair === 'spiky') for (let i = -2; i <= 2; i++) cone(0.11, 0.35, HAIR, i * 0.14, 2.3 - Math.abs(i) * 0.05, 0, b).rotation.z = -i * 0.25;
  if (L.head === 'sidecap' || L.head === 'backcap') { // turn the cap's brim
    const brim = b.children.find(m => m.geometry?.parameters?.width === 0.5 && m.geometry.parameters.depth === 0.35);
    if (brim && L.head === 'backcap') brim.position.z = -0.6;
    if (brim) if (L.head === 'sidecap') { brim.position.set(0.52, 1.95, 0); brim.rotation.y = Math.PI / 2; }
  }
  if (L.gender === 'girl') for (const x of [-0.47, 0.47]) ball(0.055, GOLD, x, 1.55, 0.05, b);
  if (L.moustache !== 'none') for (const s of [-1, 1]) {
    bit(L.moustache === 'thick' ? 0.19 : 0.15, L.moustache === 'thick' ? 0.08 : 0.035, 0.05, HAIR, s * 0.09, 1.56, 0.47, -s * 0.15);
    if (L.moustache === 'curled') bit(0.04, 0.11, 0.04, HAIR, s * 0.18, 1.6, 0.45, -s * 0.4);
  }
  if (L.beard === 'goatee') bit(0.16, 0.13, 0.08, HAIR, 0, 1.35, 0.4);
  if (L.beard === 'full') { bit(0.46, 0.17, 0.12, HAIR, 0, 1.34, 0.36); for (const s of [-1, 1]) bit(0.09, 0.3, 0.14, HAIR, s * 0.31, 1.49, 0.32, s * 0.35); }
  if (L.bag === 'backpack') { bit(0.5, 0.6, 0.25, L.bagColor, 0, 0.98, -0.45); for (const x of [-0.2, 0.2]) bit(0.07, 0.5, 0.03, L.bagColor, x, 1.02, 0.36); }
  if (L.bag === 'side') { bit(0.06, 0.95, 0.04, L.bagColor, 0, 0.95, 0.39, 0.7); bit(0.16, 0.34, 0.38, L.bagColor, 0.5, 0.62, 0); }
  if (L.bag === 'hand') { box(0.14, 0.26, 0.34, L.bagColor, 0, -0.84, 0, u.left); box(0.03, 0.2, 0.16, GOLD, 0, -0.66, 0, u.left); }
};

const TOPS = {
  boy: 'shirt:Shirt,tshirt:T-shirt,formal:Formal,check:Check shirt,stripes:Stripes,hoodie:Hoodie,jersey:Jersey,jacket:Jacket,kurta:Kurta,sherwani:Sherwani',
  girl: 'shirt:Blouse / Top,croptop:Crop top,kurti:Kurti,tshirt:T-shirt,jacket:Jacket,hoodie:Hoodie,stripes:Stripes'
};
const BOTTOMS = {
  boy: 'mundu:Mundu,lungi:Lungi,pants:Pants,jeans:Jeans,baggy:Baggy pant,cargo:Cargo,shorts:Shorts',
  girl: 'davani:Davani,setmundu:Set mundu,saree:Saree,skirt:Short skirt,frock:Long skirt,leggings:Leggings,jeans:Jeans,baggy:Baggy pant'
};
const list = s => s.split(',').map(x => x.split(':'));
const choices = key => ITEMS.find(i => i[0] === key)[2];
ITEMS.unshift(['gender', 'Character', list('boy:Boy,girl:Girl')]);
choices('head').push(['sidecap', 'Side cap'], ['backcap', 'Back cap']);
ITEMS.push(['bag', 'Bag', list('none:None,backpack:Backpack,side:Side bag,hand:Hand bag')], ['bagColor', 'Bag colour', COLORS],
  ['hair', 'Hair style', list('short:Short,spiky:Spiky,curly:Curly,long:Long,pony:Ponytail,bun:Bun')],
  ['moustache', 'Moustache', list('none:None,thin:Thin,thick:Thick,curled:Curled')], ['beard', 'Beard', list('none:None,goatee:Goatee,full:Full')]);
const baseDraw = drawWardrobe;
drawWardrobe = () => {
  me.look = { ...EXTRA, ...lookOf(me) };
  const g = me.look.gender;
  ITEMS.find(i => i[0] === 'top')[2] = list(TOPS[g]);
  ITEMS.find(i => i[0] === 'bottom')[2] = list(BOTTOMS[g]);
  baseDraw();
};
const baseChange = changeStyle;
changeStyle = (key, value) => {
  if (key === 'gender') me.look = { ...EXTRA, ...lookOf(me), moustache: 'none', beard: 'none',
    ...(value === 'girl' ? { top: 'shirt', bottom: 'davani', bottomColor: '#2f8f3a', hair: 'long', head: 'none' }
      : { top: 'shirt', bottom: 'mundu', bottomColor: '#fff8e7', hair: 'short', head: 'none' }) };
  baseChange(key, value);
};
