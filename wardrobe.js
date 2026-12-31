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
