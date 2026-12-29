/* La finestra vera di NUCLEO dentro la pagina. È la stessa interfaccia del plugin: qui al posto del motore c'è un brano di prova già misurato.
   audio/misure.bin = il brano passato dal VST3 a 5 valori di Character e 5 di Spinta; fra un valore e l'altro si interpola. */
(() => {
  const FPS = 30, ISTANTI = 206; let misure = null;
  const S0 = { character: .86, push: 4.8, quality: '4x', stereo: true, match: false, eqLow: 0, eqMid: 0, eqHigh: 0, width: 100, clipThr: 0, ceiling: -.1, monoBass: false, salto: 0, consegna: false };
  // i valori scritti nelle foto e nel film (gli stessi della modalità ?foto del plugin): la finestra si accende con questi e poi scivola verso quelli del brano
  const FOTO = { inL: -10.56, inR: -10.56, outL: -3.84, outR: -3.84, gr: 2.64, breve: -8.8, integrata: -7.9, truePeak: -.2 }, FERMI = .15, SCIVOLA = 1.6;
  window.vivo = function (casa, opz = {}) {
    const S = { ...S0, ...opz.stato }; let W = null, giro = 0, ultimo = 0, pronta = false, visto = -1, somma = 0, conta = 0, breve = 0, picco = -60, t0 = performance.now(), attiva = false, anima = 0, inFusione = 0, acceso = 0;
    const cornice = document.createElement('iframe'); cornice.title = 'Finestra di NUCLEO 1.5.0, da provare con il mouse o la tastiera'; cornice.src = `vivo/index.html?v=1513a048&tema=${window.materia ? materia.m : 0}`; cornice.setAttribute('scrolling', 'no'); cornice.tabIndex = -1;
    const manda = (n, d) => W && W.nucleoSente && W.nucleoSente(n, d);
    const fondi = () => { visto = materia.m; inFusione++; W.NUCLEO.fondi(visto).finally(() => inFusione--); };
    const dice = (n, d) => { if (n === 'nucleoReady') { W = cornice.contentWindow; manda('nucleoState', S); pronta = true; if (W.NUCLEO && window.materia) fondi(); if (!attiva) mettiInPosa(); opz.pronta && opz.pronta(); chiedi(); } else if (n === 'nucleoParam') { Object.assign(S, d); azzera(); opz.cambia && opz.cambia(d); } else if (n === 'nucleoAzzera') azzera(); };
    const vecchio = window.nucleoDice; window.nucleoDice = (n, d) => { vecchio && vecchio(n, d); dice(n, d); };
    const azzera = () => { somma = 0; conta = 0; picco = -60; };
    let posa = 0; const inPosa = () => manda('nucleoMeters', { ...FOTO, matchDb: 0, salto: 0, saltoStato: 0 }), mettiInPosa = () => { clearInterval(posa); if (!pronta) return; inPosa(); posa = setInterval(() => { if (!document.hidden) inPosa(); }, 100); };
    casa.prepend(cornice); if (!misure) misure = fetch('audio/misure.bin').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => new Uint8Array(b)).catch(() => null); let dati = null; misure.then(d => { dati = d; });
    const leggi = (k, q) => { const c = Math.min(3.999, Math.max(0, S.character * 4)), s = Math.min(3.999, Math.max(0, (S.consegna ? 0 : S.push) / 3)), i = Math.floor(c), j = Math.floor(s), a = c - i, b = s - j, v = (x, y) => dati[((x * 5 + y) * ISTANTI + k) * 4 + q]; return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; };
    function passo (ora) {
      giro = 0; if (!attiva || document.hidden) return; giro = requestAnimationFrame(passo); if (!pronta) return;
      // la materia va nei due versi: il fader del plugin muove il sito, quello del sito muove il plugin
      const P = W.NUCLEO.tema(); if (Math.abs(materia.m - visto) > .0008) fondi(); else if (!inFusione && Math.abs(P - visto) > .0008) { visto = P; materia.imposta(P); visto = materia.m; }
      if (ora - ultimo < 1000 / FPS - 2) return; ultimo = ora; if (!acceso) acceso = ora; const q = Math.min(1, Math.max(0, ((ora - acceso) / 1000 - FERMI) / SCIVOLA)), w = q * q * (3 - 2 * q); if (!dati || !w) { inPosa(); return; } const k = Math.floor((ora - t0) / 1000 * FPS) % ISTANTI, inn = leggi(k, 0) / 255 * 48 - 48, out = Math.min(leggi(k, 1) / 255 * 48 - 48, S.consegna ? -3 : S.ceiling), gr = S.consegna ? 0 : leggi(k, 2) / 255 * 12, e = 10 ** ((leggi(k, 3) / 255 * 40 - 40) / 10);
      breve = breve ? breve + (e - breve) * .03 : e; somma += e; conta++; picco = Math.max(picco, out); const l = 10 * Math.log10(breve), i = 10 * Math.log10(somma / conta); const tra = (k, z) => FOTO[k] + (z - FOTO[k]) * w; manda('nucleoMeters', { inL: tra('inL', inn), inR: tra('inR', inn), outL: tra('outL', out), outR: tra('outR', out), gr: tra('gr', gr), breve: tra('breve', l), integrata: tra('integrata', i), truePeak: tra('truePeak', picco), matchDb: S.match ? -(S.push + 2) : 0, salto: 0, saltoStato: S.salto > .05 ? 1 : 0 });
    }
    const chiedi = () => { if (!giro && attiva) giro = requestAnimationFrame(passo); };
    document.addEventListener('visibilitychange', chiedi);
    return { cornice, attiva (si) { if (attiva === si) return; attiva = si; if (si) { clearInterval(posa); acceso = 0; azzera(); breve = 0; t0 = performance.now(); } else mettiInPosa(); cornice.tabIndex = si ? 0 : -1; chiedi(); }, get pronta () { return pronta; }, stato: S,
      porta (k, v, ms = 900) { if (!pronta) return; cancelAnimationFrame(anima); const da = W.NUCLEO.state()[k]; if (typeof v !== 'number') { W.NUCLEO.set(k, v); return; } const t = performance.now(), via = o => { const q = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (o - t) / ms), l = q * q * (3 - 2 * q); W.NUCLEO.set(k, da + (v - da) * l); if (q < 1) anima = requestAnimationFrame(via); }; anima = requestAnimationFrame(via); } };
  };
  // ---- pagina di NUCLEO: ogni comando si fa vedere sulla finestra
  const com = document.querySelector('[data-comandi]'); if (!com) return; const casa = com.querySelector('.vivo'), v = vivo(casa, { pronta: () => com.classList.add('pronta') });
  new IntersectionObserver(q => v.attiva(q[0].isIntersecting)).observe(casa); casa.querySelector('.prova')?.addEventListener('click', () => { const l = casa.classList.toggle('libero'); casa.querySelector('.prova span').textContent = l ? 'Fatto' : 'Tocca per provare'; });
  com.querySelectorAll('button[data-porta]').forEach(b => b.addEventListener('click', () => { const [k, a, z] = JSON.parse(b.dataset.porta), su = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', su); if (k === 'materia') return materia.vai(su ? 1 : 0); v.porta(k, su ? a : z); }));
})();
