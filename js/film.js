/* Il film d'apertura: fotogrammi resi in 3D (scene/scena_film.py) legati allo scorrimento, uno per materia. All'ultimo fotogramma lo strumento è di fronte e al suo posto si accende la finestra vera.
   I fotogrammi si scaricano a maglie sempre più fitte, si tengono compressi e se ne decodifica solo una finestra attorno a quello che si vede. */
(() => {
  const sez = document.querySelector('[data-film]'); if (!sez) return;
  const tela = sez.querySelector('canvas'), g = tela.getContext('2d', { alpha: true }), a1 = sez.querySelector('.atto-1'), a2 = sez.querySelector('.atto-2'), casa = sez.querySelector('.vivo'), fermo = matchMedia('(prefers-reduced-motion: reduce)'), alto = matchMedia('(max-aspect-ratio: 9/10), (max-width: 760px) and (max-aspect-ratio: 1/1)');
  const FORME = { largo: { n: 127, w: 1600, h: 900 }, alto: { n: 79, w: 780, h: 1560 } }; let forma = alto.matches ? 'alto' : 'largo', F = FORME[forma], p = 0, meta = 0, giro = 0, finestra = null, arrivo = false, disegnato = '', prima = 0;
  class Pellicola {      // una materia in un formato
    constructor (m, f) { this.m = m; this.f = f; this.n = FORME[f].n; this.crudi = []; this.pronti = new Map(); this.incorso = new Set(); this.avviata = false; }
    avvia () { if (this.avviata) return; this.avviata = true; const ord = [], visti = new Set(); for (const s of [32, 16, 8, 4, 2, 1]) for (let i = 0; i < this.n; i += s) { const k = Math.min(i, this.n - 1); if (!visti.has(k)) { visti.add(k); ord.push(k); } } ord.splice(1, 0, this.n - 1); const coda = [...new Set(ord)]; const tira = async () => { while (coda.length) { const i = coda.shift(); try { const r = await fetch(`film/${this.m}_${this.f}_${String(i).padStart(3, '0')}.webp`); if (r.ok) { this.crudi[i] = await r.blob(); chiedi(true); } } catch {} } }; for (let i = 0; i < 6; i++) tira(); }
    vicino (i) { for (let d = 0; d < this.n; d++) { if (this.crudi[i - d]) return i - d; if (this.crudi[i + d]) return i + d; } return -1; }
    async apri (i) { if (this.pronti.has(i) || this.incorso.has(i) || !this.crudi[i]) return; this.incorso.add(i); try { const b = await createImageBitmap(this.crudi[i]); this.pronti.set(i, b); if (this.pronti.size > 26) { const c = p * (this.n - 1), l = [...this.pronti.keys()].sort((a, z) => Math.abs(z - c) - Math.abs(a - c))[0]; this.pronti.get(l).close(); this.pronti.delete(l); } chiedi(true); } catch {} this.incorso.delete(i); }
    prendi (x) { const c = Math.round(x); for (const d of [0, 1, 2, -1, 3, 4, 5, -2, 6, 7]) { const i = c + d * (meta >= p ? 1 : -1); if (i >= 0 && i < this.n) this.apri(i); } let b = -1, q = 1e9; for (const i of this.pronti.keys()) { const d = Math.abs(i - x); if (d < q) { q = d; b = i; } } if (b < 0) { const v = this.vicino(c); if (v >= 0) this.apri(v); } return b; }
    scegli (x) { const i = Math.round(x), v = this.prendi(x); return { foto: this.pronti.get(i) || this.pronti.get(v), giusta: this.pronti.has(i) }; }      // un fotogramma solo: due sfumati insieme farebbero un fantasma
  }
  const casse = {}, pellicola = m => casse[m + forma] = casse[m + forma] || new Pellicola(m, forma);
  const liscia = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function misura () { const f = alto.matches ? 'alto' : 'largo'; if (f !== forma) { forma = f; F = FORME[f]; disegnato = ''; arrivo = false; sez.querySelectorAll('.arrivo').forEach(i => i.remove()); avvia(); } const r = tela.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.min(F.w, Math.round(r.width * d)); if (tela.width !== w) { tela.width = w; tela.height = Math.round(w * F.h / F.w); disegnato = ''; } }
  function dove () { const r = sez.getBoundingClientRect(), c = r.height - innerHeight; return c > 0 ? Math.min(1, Math.max(0, -r.top / c)) : 0; }
  function mostra () {
    const t = Math.min(1, p / .86), x = t * (F.n - 1), m = window.materia ? materia.m : 0, chiave = Math.round(x) + forma + m.toFixed(3);      // l'ultimo tratto di scorrimento è fermo: lo strumento sta davanti, da provare
    const ferma = Math.round(x) === 0;      // finché si è al primo fotogramma resta la foto ad alta definizione
    if (!ferma && chiave !== disegnato) {
      const notte = m < .999 ? pellicola('n').scegli(x) : null, giorno = m > .001 ? (pellicola('p').avvia(), pellicola('p').scegli(x)) : null;
      if ((!notte || notte.foto) && (!giorno || giorno.foto)) { g.globalAlpha = 1; g.clearRect(0, 0, tela.width, tela.height); if (notte) g.drawImage(notte.foto, 0, 0, tela.width, tela.height); if (giorno) { g.globalAlpha = notte ? m : 1; g.drawImage(giorno.foto, 0, 0, tela.width, tela.height); } sez.classList.add('gira'); }      // finché manca un fotogramma resta quello di prima
      disegnato = (!notte || notte.giusta) && (!giorno || giorno.giusta) ? chiave : '';
    } else if (ferma) { sez.classList.remove('gira'); disegnato = ''; }
    if (p > .2 && !arrivo) { arrivo = true; for (const q of ['n', 'p']) { const i = new Image(); i.alt = ''; i.className = 'arrivo ' + q; i.src = `img/arrivo_${q}_${forma}.webp`; casa.before(i); i.decode().then(() => i.classList.add('ok')).catch(() => i.remove()); } }
    sez.classList.toggle('fine', p >= .862);
    const s1 = 1 - liscia(.03, .15, p), s2 = liscia(.66, .82, p); a1.style.setProperty('--a1', s1); a1.style.setProperty('--y1', `${-40 * (1 - s1)}px`); a2.style.setProperty('--a2', s2); a1.setAttribute('aria-hidden', s1 < .02); a2.setAttribute('aria-hidden', s2 < .02); a1.inert = s1 < .02; a2.inert = s2 < .02;
    if (p > .22 && !finestra && window.vivo) finestra = vivo(casa, { pronta: () => chiedi(true) });
    const acceso = p > .872 && finestra && finestra.pronta; casa.classList.toggle('acceso', !!acceso); casa.inert = !acceso; if (finestra) finestra.attiva(!!acceso);
  }
  function passo (ora) { giro = 0; const dt = prima ? Math.min(.05, (ora - prima) / 1000) : .016; prima = ora; if (fermo.matches) p = meta < .5 ? 0 : 1; else p += (meta - p) * (1 - Math.exp(-dt * 11)); if (Math.abs(meta - p) < .0004) p = meta; mostra(); if (p !== meta && !fermo.matches) giro = requestAnimationFrame(passo); else prima = 0; }
  const chiedi = () => { if (!giro) giro = requestAnimationFrame(passo); };
  const avvia = () => { const m = window.materia ? materia.m : 0; if (m < .999) pellicola('n').avvia(); if (m > .001) pellicola('p').avvia(); };
  casa.querySelector('.prova')?.addEventListener('click', () => { const l = casa.classList.toggle('libero'); casa.querySelector('.prova span').textContent = l ? 'Fatto' : 'Tocca per provare'; });
  addEventListener('scroll', () => { meta = dove(); chiedi(); }, { passive: true }); addEventListener('resize', () => { misura(); meta = dove(); chiedi(); }); document.addEventListener('materia', chiedi);
  document.querySelector('.fader')?.addEventListener('pointerenter', () => pellicola('p').avvia(), { once: true });
  // le luci si accendono quando le foto sono pronte: prima si vede solo lo strumento al buio
  const accendi = () => sez.classList.add('accesa'); Promise.race([Promise.all([...sez.querySelectorAll('.quadro > picture img')].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 2600))]).then(() => requestAnimationFrame(accendi));
  misura(); meta = p = dove(); mostra(); const parti = () => (window.requestIdleCallback || (f => setTimeout(f, 200)))(avvia); if (document.readyState === 'complete') parti(); else addEventListener('load', parti);
  window.film = { vai: q => { meta = p = q; mostra(); }, get pronti () { return pellicola(materia.m > .5 ? 'p' : 'n').crudi.filter(Boolean).length; } };
})();
