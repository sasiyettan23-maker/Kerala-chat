// ===== ഫ്രണ്ട്സ്: സെർച്ച്, ആഡ്, ലിസ്റ്റ്, അടുത്തേക്ക് പോകൽ =====
(() => {
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  let myKey = '', myTag = '', saidHello = '';
  let list = {};            // { ഐഡി: പേര് }
  let online = {};          // { ഐഡി: { sid, name } }
  const requests = {};      // വന്ന റിക്വസ്റ്റുകൾ
  const sent = new Set();   // അയച്ച റിക്വസ്റ്റുകൾ

  const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const btn = make('button', { className: 'glass', textContent: '👥 ഫ്രണ്ട്സ്' });
  $('actions').prepend(btn);

  const box = make('div', { className: 'glass sheet', hidden: true });
  box.style.maxHeight = '70vh';
  const title = make('b');
  const search = make('input', { placeholder: '🔍 പേര് അല്ലെങ്കിൽ ഐഡി', maxLength: 20 });
  const results = make('div'), asks = make('div'), mine = make('div');
  const close = make('button', { textContent: 'അടയ്ക്കുക' });
  box.append(title, search, results, asks, mine, close);
  $('hud').append(box);

  function row(parent, text, ...buttons) {
    const r = make('div');
    r.style.cssText = 'display:flex;gap:6px;align-items:center;margin:4px 0';
    const s = make('span', { textContent: text });
    s.style.flex = '1';
    r.append(s, ...buttons.map(([label, action]) => make('button', { textContent: label, onclick: action })));
    parent.append(r);
  }
  const head = (parent, text) => parent.append(make('b', { textContent: text }));
  const store = () => save('friends:' + myKey, list);

  function draw() {
    const n = Object.keys(requests).length;
    btn.textContent = '👥 ഫ്രണ്ട്സ്' + (n ? ` (${n})` : '');
    title.textContent = 'എൻ്റെ ഐഡി: ' + (myTag || '...');

    asks.replaceChildren();
    if (n) head(asks, 'റിക്വസ്റ്റുകൾ');
    for (const [tag, name] of Object.entries(requests))
      row(asks, `${name} #${tag}`,
        ['✔', () => { socket.emit('friend_accept', tag); delete requests[tag]; draw(); }],
        ['✖', () => { delete requests[tag]; draw(); }]);

    mine.replaceChildren();
    head(mine, 'എൻ്റെ ഫ്രണ്ട്സ്');
    const all = Object.entries(list);
    if (!all.length) row(mine, 'ഇതുവരെ ആരുമില്ല');
    for (const [tag, name] of all) {
      const on = online[tag];
      const buttons = on ? [['പോകാം', () => goTo(on.sid)]] : [];
      buttons.push(['✖', e => {
        if (e.target.textContent === '✖') { e.target.textContent = 'ഒഴിവാക്കണോ?'; return; }
        socket.emit('friend_remove', tag);
        delete list[tag]; store(); draw();
      }]);
      row(mine, `${on ? '🟢' : '⚪'} ${on ? on.name : name}`, ...buttons);
    }
  }

  function goTo(sid) {
    const o = others[sid];
    if (!o) return;
    if (me.ride) return alert('ആദ്യം വണ്ടിയിൽ നിന്ന് ഇറങ്ങൂ.');
    const x = o.p.x + 2, z = o.p.z;
    avatar.position.set(x, 0, z);
    vy = 0;
    me.district = o.p.district;
    setName(avatar, me);
    showMe();
    socket.emit('state', { x, y: 0, z, district: me.district });
    box.hidden = true;
  }

  function doSearch() {
    const q = search.value.trim();
    if (!q) return results.replaceChildren();
    socket.emit('friend_search', q, found => {
      if (q !== search.value.trim()) return;
      results.replaceChildren();
      head(results, 'സെർച്ച് ഫലം (ഓൺലൈനിൽ ഉള്ളവർ)');
      if (!found.length) row(results, 'ആരെയും കണ്ടില്ല');
      for (const f of found) {
        const label = `${f.name} #${f.tag}`;
        if (list[f.tag]) row(results, label + ' ✔');
        else if (sent.has(f.tag)) row(results, label + ' (അയച്ചു)');
        else row(results, label, ['Add Friend', () => {
          socket.emit('friend_request', f.tag); sent.add(f.tag); doSearch();
        }]);
      }
    });
  }

  function refresh() {
    socket.emit('friend_status', Object.keys(list), found => {
      online = found;
      for (const [tag, f] of Object.entries(found)) if (list[tag] !== f.name) { list[tag] = f.name; store(); }
      draw();
    });
  }

  function hello() {
    if (!joined || !socket.connected || saidHello === socket.id) return;
    saidHello = socket.id;
    const user = firebase.auth().currentUser;
    myKey = user ? user.uid : load('friendKey');
    if (!myKey) {
      myKey = Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      save('friendKey', myKey);
    }
    list = load('friends:' + myKey) || list;
    socket.emit('hello', myKey, tag => { myTag = tag; refresh(); });
  }

  socket.on('friend_request', ({ tag, name }) => { requests[tag] = name; draw(); });
  socket.on('friend_added', ({ tag, name }) => {
    list[tag] = name; delete requests[tag]; sent.delete(tag); store(); refresh(); doSearch();
  });
  socket.on('friend_removed', tag => { delete list[tag]; store(); draw(); });

  let typing;
  search.oninput = () => { clearTimeout(typing); typing = setTimeout(doSearch, 300); };
  btn.onclick = () => { box.hidden = !box.hidden; if (!box.hidden) { draw(); refresh(); } };
  close.onclick = () => box.hidden = true;

  setInterval(() => { hello(); if (!box.hidden) refresh(); }, 2000);
})();
