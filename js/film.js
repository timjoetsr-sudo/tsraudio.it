/* Il film d'apertura: fotogrammi resi in 3D (scene/scena_film.py), uno per materia. Al primo gesto di scorrimento parte da solo e va a tempo (circa un secondo e mezzo, nei due versi, con attacco e frenata dolci) fino allo strumento di fronte, dove si accende la finestra vera.
   Lo scorrimento sceglie solo la meta (in cima o no) e non viene mai bloccato. Se la pagina si apre già scorsa, o con il movimento ridotto, si salta direttamente alla meta.
   I fotogrammi si scaricano a maglie sempre più fitte, si tengono compressi e se ne decodifica solo una finestra davanti a quello che si vede. La finestra vera e le foto d'arrivo si preparano appena la pagina è caricata. */
(() => {
  const sez = document.querySelector('[data-film]'); if (!sez) return;
  const tela = sez.querySelector('canvas'), g = tela.getContext('2d', { alpha: true }), a1 = sez.querySelector('.atto-1'), a2 = sez.querySelector('.atto-2'), casa = sez.querySelector('.vivo'), fermo = matchMedia('(prefers-reduced-motion: reduce)'), alto = matchMedia('(max-aspect-ratio: 9/10), (max-width: 760px) and (max-aspect-ratio: 1/1)');
  const VMAX = .816, ATTACCO = 4.1, FRENATA = 2.33, ANTICIPO = 24, MEMORIA = 32;      // velocità e accelerazioni in film interi al secondo: 0,2 s di attacco, 0,35 di frenata, 1,5 s in tutto. La curva forte è già nei fotogrammi
  let v = 0, ultimo = 0;      // velocità del film e ultimo fotogramma disegnato
  const FORME = { largo: { n: 127, w: 1600, h: 900 }, alto: { n: 79, w: 780, h: 1560 } }; let forma = alto.matches ? 'alto' : 'largo', F = FORME[forma], p = 0, meta = 0, giro = 0, finestra = null, arrivo = false, disegnato = '', prima = 0;
  class Pellicola {      // una materia in un formato
    constructor (m, f) { this.m = m; this.f = f; this.n = FORME[f].n; this.crudi = []; this.pronti = new Map(); this.incorso = new Set(); this.avviata = false; this.c = 0; this.buono = i => i; }
    avvia () { if (this.avviata) return; this.avviata = true; const ord = [], visti = new Set(); for (const s of [32, 16, 8, 4, 2, 1]) for (let i = 0; i < this.n; i += s) { const k = Math.min(i, this.n - 1); if (!visti.has(k)) { visti.add(k); ord.push(k); } } ord.splice(1, 0, this.n - 1); const coda = [...new Set(ord.map(this.buono))]; const tira = async () => { while (coda.length) { const i = coda.shift(); try { const r = await fetch(`film/${this.m}_${this.f}_${String(i).padStart(3, '0')}.webp`); if (r.ok) { this.crudi[i] = await r.blob(); chiedi(true); } } catch {} } }; for (let i = 0; i < 6; i++) tira(); }
    vicino (i) { for (let d = 0; d < this.n; d++) { if (this.crudi[i - d]) return i - d; if (this.crudi[i + d]) return i + d; } return -1; }
    async apri (i) { if (this.pronti.has(i) || this.incorso.has(i) || !this.crudi[i]) return; this.incorso.add(i); try { const b = await createImageBitmap(this.crudi[i]); this.pronti.set(i, b); if (this.pronti.size > MEMORIA) { const c = this.c, l = [...this.pronti.keys()].sort((a, z) => Math.abs(z - c) - Math.abs(a - c))[0]; this.pronti.get(l).close(); this.pronti.delete(l); } chiedi(true); } catch {} this.incorso.delete(i); }
    anticipa (x, verso) { const base = Math.round(x); this.c = x; for (let k = 0; k <= ANTICIPO; k++) { const i = base + verso * k; if (i >= 0 && i < this.n) this.apri(this.buono(i)); } }
    ha (i) { return this.pronti.get(this.buono(i)); }
    prendi (x, verso) { this.anticipa(x, verso); if (!this.pronti.size) { const q = this.vicino(Math.round(x)); if (q >= 0) this.apri(q); } }
  }
  const casse = {}, pellicola = m => casse[m + forma] = casse[m + forma] || new Pellicola(m, forma);
  const liscia = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function misura () { const f = alto.matches ? 'alto' : 'largo'; if (f !== forma) { forma = f; F = FORME[f]; disegnato = ''; ultimo = 0; arrivo = false; sez.querySelectorAll('.arrivo').forEach(i => i.remove()); avvia(); } const r = tela.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.min(F.w, Math.round(r.width * d)); if (tela.width !== w) { tela.width = w; tela.height = Math.round(w * F.h / F.w); disegnato = ''; } }
  function dove () { const y = -sez.getBoundingClientRect().top; return y > 6 ? 1 : y < 3 ? 0 : meta; }      // due stati, con un po' di gioco in mezzo: basta un gesto piccolo
  function prepara () {      // foto d'arrivo e finestra vera, ferma finché non è accesa
    if (!arrivo) { arrivo = true; for (const q of ['n', 'p']) { const i = new Image(); i.alt = ''; i.className = 'arrivo ' + q; i.src = `img/arrivo_${q}_${forma}.webp`; casa.before(i); i.decode().then(() => i.classList.add('ok')).catch(() => i.remove()); } }
    if (!finestra && window.vivo) finestra = vivo(casa, { pronta: () => chiedi() });
  }
  function mostra () {
    const x = p * (F.n - 1), i = Math.round(x), m = window.materia ? materia.m : 0, verso = meta > p || (meta === p && !p) ? 1 : -1;
    if (i > 0) {
      const notte = m < .999 ? pellicola('n') : null, giorno = m > .001 ? (pellicola('p').avvia(), pellicola('p')) : null; notte?.prendi(x, verso); giorno?.prendi(x, verso);
      // si disegna solo andando avanti verso il fotogramma voluto: se non è pronto si prende quello più vicino fra lui e l'ultimo disegnato, mai oltre e mai indietro
      let k = i; const passo = ultimo > i ? 1 : -1, pronto = q => (!notte || notte.ha(q)) && (!giorno || giorno.ha(q)); while (k !== ultimo && !pronto(k)) k += passo;
      const chiave = k + forma + m.toFixed(3);
      if (chiave !== disegnato && pronto(k)) { g.globalAlpha = 1; g.clearRect(0, 0, tela.width, tela.height); if (notte) g.drawImage(notte.ha(k), 0, 0, tela.width, tela.height); if (giorno) { g.globalAlpha = notte ? m : 1; g.drawImage(giorno.ha(k), 0, 0, tela.width, tela.height); } sez.classList.add('gira'); disegnato = chiave; ultimo = k; }
    } else { sez.classList.remove('gira'); disegnato = ''; ultimo = 0; if (!meta) { if (m < .999) pellicola('n').anticipa(0, 1); if (m > .001) pellicola('p').anticipa(0, 1); } }      // fermi in cima resta la foto ad alta definizione, con i primi fotogrammi già pronti
    if (p) prepara();
    sez.classList.toggle('fine', p >= .94);
    const s1 = 1 - liscia(0, .2, p), s2 = liscia(.55, .93, p); a1.style.setProperty('--a1', s1); a1.style.setProperty('--y1', `${-40 * (1 - s1)}px`); a2.style.setProperty('--a2', s2); a1.setAttribute('aria-hidden', s1 < .02); a2.setAttribute('aria-hidden', s2 < .02); a1.inert = s1 < .02; a2.inert = s2 < .02;
    const acceso = p >= .975 && finestra && finestra.pronta; casa.classList.toggle('acceso', !!acceso); casa.inert = !acceso; if (finestra) finestra.attiva(!!acceso);
  }
  function passo (ora) { giro = 0; const dt = prima ? Math.min(.1, Math.max(0, (ora - prima) / 1000)) : .016; prima = ora; if (fermo.matches) { p = meta; v = 0; } else if (p !== meta) { const d = meta - p, voluta = Math.sign(d) * Math.min(VMAX, Math.sqrt(2 * FRENATA * Math.abs(d))); v += Math.max(-ATTACCO * dt, Math.min(ATTACCO * dt, voluta - v)); p += v * dt; if ((v * d > 0 && (meta - p) * d <= 0) || (Math.abs(meta - p) < .001 && Math.abs(v) < .15)) { p = meta; v = 0; } else if (p < 0 || p > 1) { p = p < 0 ? 0 : 1; v = 0; } }      // se si cambia idea a metà, riparte da dove è e con la velocità che ha
    mostra(); if (p !== meta && !fermo.matches) giro = requestAnimationFrame(passo); else prima = 0; }
  const chiedi = () => { if (!giro) giro = requestAnimationFrame(passo); };
  const avvia = () => { const m = window.materia ? materia.m : 0; if (m < .999) pellicola('n').avvia(); if (m > .001) pellicola('p').avvia(); };
  casa.querySelector('.prova')?.addEventListener('click', () => { const l = casa.classList.toggle('libero'); casa.querySelector('.prova span').textContent = l ? 'Fatto' : 'Tocca per provare'; });
  let toccata = false, caricata = 0; for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, () => { toccata = true; }, { passive: true, once: true });
  addEventListener('scroll', () => { meta = dove(); if (!toccata && (!caricata || performance.now() - caricata < 700)) { p = meta; v = 0; } chiedi(); }, { passive: true });      // ripristino e ancore all'apertura: niente film addEventListener('resize', () => { misura(); meta = dove(); chiedi(); }); document.addEventListener('materia', chiedi);
  document.querySelector('.fader')?.addEventListener('pointerenter', () => pellicola('p').avvia(), { once: true });
  // le luci si accendono quando le foto sono pronte: prima si vede solo lo strumento al buio
  const accendi = () => sez.classList.add('accesa'); Promise.race([Promise.all([...sez.querySelectorAll('.quadro > picture img')].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2600))]).then(() => requestAnimationFrame(accendi));
  misura(); meta = p = dove(); mostra(); const parti = () => { caricata = performance.now(); (window.requestIdleCallback || (f => setTimeout(f, 200)))(() => { avvia(); prepara(); }, { timeout: 800 }); }; if (document.readyState === 'complete') parti(); else addEventListener('load', parti);
  window.film = { vai: q => { meta = p = q; v = 0; mostra(); }, get pronti () { return pellicola(materia.m > .5 ? 'p' : 'n').crudi.filter(Boolean).length; } };
})();
