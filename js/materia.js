/* La materia del sito: 0 = nanotubi di carbonio, 1 = ceramica bianca. La muove il fader del logo, come in NUCLEO; film, campo e finestra viva leggono da qui. */
(() => {
  const R = document.documentElement, SOGLIA = .56, fermo = matchMedia('(prefers-reduced-motion: reduce)');      // sopra la soglia il fondo è abbastanza chiaro da volere l'inchiostro scuro
  const leggi = () => { try { const v = parseFloat(localStorage.getItem('materia')); return v >= 0 && v <= 1 ? v : 0; } catch { return 0; } };
  let m = leggi(), meta = m, V = 0, giro = 0, prima = 0;
  const M = window.materia = { get m () { return m; }, get meta () { return meta; }, imposta, vai };
  function veste () { R.style.setProperty('--m', m.toFixed(4)); R.classList.toggle('chiaro', m >= SOGLIA); R.classList.toggle('solo-p', m >= .999); if (tema) tema.content = m >= SOGLIA ? '#d2d0cd' : '#000000'; fader && fader.disegna(); document.dispatchEvent(new CustomEvent('materia', { detail: m })); }
  const ricorda = () => { try { localStorage.setItem('materia', meta.toFixed(3)); } catch {} };
  function imposta (q) { q = Math.min(1, Math.max(0, q)); if (Math.abs(q - m) < .0004 && meta === q) return; m = meta = q; V = 0; veste(); ricorda(); }      // subito: chi trascina decide il ritmo
  function vai (q) { meta = Math.min(1, Math.max(0, q)); ricorda(); if (fermo.matches) return imposta(meta); if (!giro) { prima = 0; giro = requestAnimationFrame(passo); } }
  function passo (ora) {      // una molla senza rimbalzo, la stessa del plugin
    const dt = prima ? Math.min(.05, (ora - prima) / 1000) : .016; prima = ora; const W = fader && fader.tiene ? 14 : 5; for (let n = Math.ceil(dt / .006), h = dt / n, i = 0; i < n; i++) { V += (W * W * (meta - m) - 2 * W * V) * h; m += V * h; }
    if (Math.abs(meta - m) < .0015 && Math.abs(V) < .02) { m = meta; V = 0; giro = 0; } else giro = requestAnimationFrame(passo); m = Math.min(1, Math.max(0, m)); veste();
  }
  const tema = document.querySelector('meta[name=theme-color]');
  const nome = q => q <= .02 ? 'Nanotubi di carbonio' : q >= .98 ? 'Ceramica bianca' : `Fusione: ${Math.round(q * 100)} % ceramica`;
  const fader = (() => {
    const F = document.querySelector('.fader'); if (!F) return null; const cassa = F.querySelector('.pollice'), detto = document.querySelector('.materia'), CORSA = 58, calamita = q => q < .06 ? 0 : q > .94 ? 1 : q; let y0 = 0, t0 = 0, strada = 0, capo = 1, spinta = 0; const o = { tiene: false, disegna };
    function disegna () { const t = o.tiene ? meta : m; cassa.setAttribute('transform', `translate(0 ${(14 + 274 * t + spinta).toFixed(1)})`); F.setAttribute('aria-valuenow', Math.round(meta * 100)); F.setAttribute('aria-valuetext', nome(meta)); if (detto) detto.textContent = nome(meta); }
    F.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); F.setPointerCapture(e.pointerId); F.classList.add('preso'); o.tiene = true; y0 = e.clientY; t0 = m; meta = m; capo = m > .5 ? 0 : 1; strada = 0; spinta = 0; });
    F.addEventListener('pointermove', e => { if (!o.tiene) return; const d = e.clientY - y0; strada = Math.max(strada, Math.abs(d)); if (strada >= 3) vai(calamita(Math.min(1, Math.max(0, t0 + d / CORSA)))); });
    const lascia = () => { if (!o.tiene) return; o.tiene = false; F.classList.remove('preso'); vai(strada < 3 ? capo : meta); disegna(); }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => F.addEventListener(t, lascia));
    F.addEventListener('keydown', e => { const d = { ArrowDown: .1, ArrowRight: .1, ArrowUp: -.1, ArrowLeft: -.1, PageDown: .25, PageUp: -.25 }[e.key], c = meta > .5 ? 0 : 1, q = d !== undefined ? calamita(meta + d) : { Home: 0, End: 1, Enter: c, ' ': c }[e.key]; if (q === undefined) return; e.preventDefault(); vai(q); });
    // una volta sola il fader si fa notare: scende di un soffio e torna su
    if (detto && !fermo.matches && m === 0 && !sessionStorage.getItem('fader')) setTimeout(() => { if (o.tiene || m) return; sessionStorage.setItem('fader', 1); detto.classList.add('mostra'); let t = 0; const g = setInterval(() => { t += 1 / 60; spinta = 54 * Math.sin(Math.min(1, t / 1.1) * Math.PI) ** 2; disegna(); if (t >= 1.1 || o.tiene) { clearInterval(g); spinta = 0; disegna(); setTimeout(() => detto.classList.remove('mostra'), 2200); } }, 1000 / 60); }, 3800);
    return o;
  })();
  // ---- il fader grande della prima pagina: la grafica segue --m da sola, qui passano solo i gesti
  document.querySelectorAll('[data-fusione]').forEach(c => {
    const scrivi = () => { if (document.activeElement !== c || !c.matches(':active')) c.value = Math.round(m * 100); c.setAttribute('aria-valuetext', nome(meta)); };
    c.addEventListener('input', () => { const q = c.value / 100; imposta(q < .03 ? 0 : q > .97 ? 1 : q); }); document.addEventListener('materia', scrivi); scrivi();
  });
  document.querySelectorAll('[data-fondi]').forEach(b => b.addEventListener('click', () => vai(+b.dataset.fondi)));
  veste();

  // ---- testata e menu
  const testa = document.querySelector('.testa'), apri = document.querySelector('.apri'), voci = document.querySelector('.voci');
  if (testa) { const f = () => testa.classList.toggle('ferma', scrollY > 24); f(); addEventListener('scroll', f, { passive: true }); }
  if (apri && voci) {
    const stretto = matchMedia('(max-width: 900px)'), metti = si => { testa.classList.toggle('aperto', si); apri.setAttribute('aria-expanded', si); apri.textContent = si ? 'Chiudi' : 'Menu'; document.body.style.overflow = si ? 'hidden' : ''; };
    apri.addEventListener('click', () => metti(!testa.classList.contains('aperto'))); voci.addEventListener('click', e => e.target.closest('a') && metti(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && testa.classList.contains('aperto')) { metti(false); apri.focus(); } }); stretto.addEventListener('change', () => metti(false));
  }
  // ---- la firma in fondo si scrive quando ci arrivi, un tubo dopo l'altro
  const firma = document.querySelector('.firma');
  if (firma && !fermo.matches && 'IntersectionObserver' in window) { firma.classList.add('attesa'); new IntersectionObserver((v, o) => { if (v[0].isIntersecting) { o.disconnect(); firma.classList.remove('attesa'); firma.classList.add('scrive'); } }, { threshold: .35 }).observe(firma); }
})();
