// ===== ബാറ്ററി സേവർ: ഫോൺ ചൂടാകുന്നതും ചാർജ് തീരുന്നതും കുറയ്ക്കാൻ =====
(() => {
  let on = true, last = 0;
  try { on = localStorage.getItem('batterySaver') !== 'off'; } catch {}

  const draw = renderer.render.bind(renderer);
  renderer.render = (s, c) => {
    if (on) {
      const now = performance.now();
      if (now - last < 1000 / 30 - 4) return; // സെക്കൻഡിൽ 30 ഫ്രെയിം മാത്രം
      last = now;
    }
    draw(s, c);
  };

  const button = document.createElement('button');
  function apply() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, on ? 1 : 1.5));
    renderer.setSize(innerWidth, innerHeight);
    sun.castShadow = !on; // നിഴൽ ഓഫ്
    button.textContent = on ? '🔋 Battery Saver: ON' : '🔋 Battery Saver: OFF';
  }
  button.onclick = () => {
    on = !on;
    try { localStorage.setItem('batterySaver', on ? 'on' : 'off'); } catch {}
    apply();
  };
  $('profile').insertBefore(button, $('profile').querySelector('[data-close]'));
  apply();
})();
