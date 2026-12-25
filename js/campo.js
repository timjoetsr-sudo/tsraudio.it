/* Il campo: ogni asta è una banda di frequenza in un istante del brano di prova. Altezza = livello; il filo acceso sopra = quello che il processore ha tolto.
   I dati vengono dall'audio vero (audio/campo.bin, 411 istanti per 72 bande): le stesse tre versioni che si ascoltano. WebGL 2, nessuna libreria. */
(() => {
  const sez = document.querySelector('[data-campo]'); if (!sez) return;
  const tela = sez.querySelector('canvas'), ISTANTI = 411, BANDE = 72, FPS = 60, DURATA = ISTANTI / FPS, ADESSO = 20, Z0 = 6.4;      // ADESSO = la riga che suona in questo istante; davanti a lei le aste sono già quello che sta per arrivare
  const fermo = matchMedia('(prefers-reduced-motion: reduce)'), piccolo = matchMedia('(max-width: 760px)');
  const gl = tela.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) { sez.classList.add('senza-gl'); }
  const modi = ['originale', 'limiter', 'nucleo']; let modo = 2, pesi = [0, 0, 1], dati = null, visibile = false, giro = 0, T = 0, orologio = 0, larga = 0, alta = 0, dpr = 1;
  const punta = { x: 0, y: 0, mx: 0, my: 0, su: 0, forza: 0, X: 0, Z: 0 };

  const TESTA = `#version 300 es
precision highp float; precision highp sampler2D;
uniform mat4 uVP; uniform sampler2D uD; uniform vec4 uF; uniform vec3 uW, uTocco; uniform float uT, uM; uniform vec3 uOcchio;
const float NT = ${ISTANTI}.0, ADESSO = ${ADESSO}.0;
float orlo(float u){ return smoothstep(0.,.10,u)*smoothstep(1.,.90,u); }
vec2 leggi(vec2 c){ // c = colonna e riga; restituisce livello d'origine e quanto e' stato tolto (0..1 = 12 dB)
  float u=(c.x+.5)/uF.x; vec3 d=texture(uD,vec2(u,(uT+(ADESSO-c.y)*2.)/NT)).rgb; return vec2(d.r, d.g*uW.y+d.b*uW.z); }
float forma(float l){ return .06+4.3*pow(l,1.8); }
float smorza(vec2 c){ float r=c.y/uF.y; return mix(1.,.45,smoothstep(.25,1.,r))*mix(.55,1.,orlo((c.x+.5)/uF.x)); }
float prima(vec2 c){ return forma(leggi(c).x)*smorza(c); }
float dopo(vec2 c){ vec2 d=leggi(c); return max(.06,forma(d.x)-d.y*4.4*smoothstep(.05,.40,d.x))*smorza(c); }
float caso(vec2 c,float k){ return fract(sin(dot(c,vec2(12.9898,78.233))+k)*43758.5453)-.5; }
vec3 posto(vec2 c){ vec2 g=c; float q=smoothstep(.12,.55,c.y/uF.y); c+=vec2(caso(g,0.),caso(g,3.7))*q*.95;      // lontano le file si sciolgono appena: una griglia perfetta farebbe disegni che non ci sono (moire')
  return vec3((c.x-(uF.x-1.)*.5)*uF.z,0.,${Z0.toFixed(1)}-c.y*uF.w); }
`;
  const V1 = TESTA + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aI;
out vec3 vP,vN; out float vH,vA,vS; flat out float vR;
void main(){ float h=dopo(aI); vec3 o=posto(aI); float d=length(o.xz-uTocco.xy); float giu=uTocco.z*exp(-d*d/2.2); h=max(.06,h*(1.-.62*giu));
  float a=(dopo(aI+vec2(1,0))+dopo(aI-vec2(1,0))+dopo(aI+vec2(0,1.))+dopo(aI-vec2(0,1.)))*.25; float r=uF.z*.30;
  vec3 p=o+vec3(aP.x*r,aP.y*h,aP.z*r); vP=p; vN=aN; vH=h; vA=a; vS=aP.y*h; vR=aI.y/uF.y; gl_Position=uVP*vec4(p,1.);
  }`;
  const F1 = `#version 300 es
precision highp float; in vec3 vP,vN; in float vH,vA,vS; flat in float vR; uniform vec3 uOcchio; uniform float uM,uBordo; uniform vec4 uF; out vec4 fuori;
float telo(vec3 o,vec3 r,vec3 c,vec3 n,vec3 u,vec2 m,float s){ float k=dot(r,n); if(abs(k)<1e-4) return 0.; float t=dot(c-o,n)/k; if(t<=0.) return 0.; vec3 q=o+r*t-c; vec3 v=cross(n,u); vec2 p=abs(vec2(dot(q,u),dot(q,v)))/m; return smoothstep(1.,1.-s,p.x)*smoothstep(1.,1.-s,p.y); }
vec3 studio(vec3 o,vec3 r){ r.y=abs(r.y); vec3 l=vec3(0);
  l+=vec3(1.,.985,.96)*5.2*telo(o,r,vec3(-9.,17.,-46.),normalize(vec3(.15,-.35,.92)),vec3(1.,0.,0.),vec2(34.,11.),.9);
  l+=vec3(1.,.99,.97)*3.0*telo(o,r,vec3(-30.,8.,4.),normalize(vec3(1.,-.10,-.1)),vec3(0.,0.,1.),vec2(9.,12.),.8);
  l+=vec3(.95,.98,1.)*2.2*telo(o,r,vec3(32.,9.,0.),normalize(vec3(-1.,-.12,.1)),vec3(0.,0.,1.),vec2(6.,12.),.8);
  l+=vec3(.02)+vec3(.05)*r.y+uM*(vec3(.50,.49,.475)+vec3(.35)*r.y); return l; }
void main(){ vec3 n=normalize(vN),v=normalize(uOcchio-vP),r=reflect(-v,n); float f=pow(1.-max(dot(n,v),0.),5.);
  vec3 f0=mix(vec3(.150,.150,.155),vec3(.747,.708,.659),uM); vec3 F=f0+(1.-f0)*f*.55;
  vec3 c=studio(vP,r)*F; c+=mix(vec3(.004),vec3(.05,.048,.045),uM)*(.6+.8*max(n.y,0.));
  float fondo=smoothstep(vA-1.5,vA+.10,vS); float ora=exp(-pow((vR*uF.y-${ADESSO}.)*.9,2.)); c*=mix(.02+.10*uM,1.,fondo); float testa=smoothstep(.45,.9,n.y); c*=1.+testa*mix(1.6,.25,uM)*smoothstep(.05,1.8,vH); c+=testa*ora*mix(vec3(.9,.88,.84),vec3(.30,.10,.02),uM)*(.25+.75*smoothstep(.05,1.4,vH)); c*=mix(1.,.55,smoothstep(.2,1.,vR));
  float x=abs(vP.x)/(uF.x*.5*uF.z); float a=(1.-smoothstep(.55,1.,vR))*(1.-smoothstep(uBordo,1.,x));
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); fuori=vec4(c*a,a); }`;
  const V2 = TESTA + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aI; out float vA,vY; out vec3 vN,vP;
void main(){ float a=prima(aI),b=dopo(aI),q=a-b; vec3 o=posto(aI); float d=length(o.xz-uTocco.xy); b*=1.-.62*uTocco.z*exp(-d*d/2.2); a=b+q; float r=uF.z*mix(.085,.13,smoothstep(.93,.96,aP.y))*smoothstep(.04,.2,q);
  vec3 p=o+vec3(aP.x*r,mix(b+.05,a,aP.y),aP.z*r); vP=p; vN=aN; vY=aP.y; vA=smoothstep(.04,.45,q)*(1.-smoothstep(.45,.98,aI.y/uF.y)); gl_Position=uVP*vec4(p,1.); }`;
  const F2 = `#version 300 es
precision highp float; in float vA,vY; in vec3 vN,vP; uniform vec3 uTinta,uOcchio; uniform float uM,uCopre; out vec4 fuori;
void main(){ float k=.55+.45*max(dot(normalize(vN),normalize(uOcchio-vP)),0.); float a=vA*mix(.35,1.,vY*vY); vec3 c=uTinta*k; fuori=vec4(c*a,a*uCopre); }`;

  const V3 = `#version 300 es
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec4 uF; out vec2 vU; void main(){ vU=aP; gl_Position=uVP*vec4((aP.x-.5)*uF.x*uF.z,-.01,${Z0.toFixed(1)}-aP.y*uF.y*uF.w,1.); }`, F3 = `#version 300 es
precision highp float; in vec2 vU; uniform float uM; out vec4 fuori; void main(){ float a=(1.-smoothstep(.55,1.,vU.y))*(1.-smoothstep(.62,1.,abs(vU.x-.5)*2.)); vec3 c=mix(vec3(0.),vec3(.40,.39,.375),uM); fuori=vec4(c*a,a); }`;
  let P3, U3, vaoP, P1, P2, vao, nIst = 0, nVert = 0, U1, U2, F = [176, 92, .150, .27];
  const compila = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return [p, u]; };
  function prepara () {
    [P1, U1] = compila(V1, F1); [P3, U3] = compila(V3, F3); vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP); const bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); [P2, U2] = compila(V2, F2); if (piccolo.matches) F = [100, 62, .172, .34];
    const L = 10, v = [], cer = i => [Math.cos(i / L * 2 * Math.PI), Math.sin(i / L * 2 * Math.PI)], sm = .82;       // tubo a dieci lati con lo spigolo della testa smussato
    for (let i = 0; i < L; i++) { const [a, b] = cer(i), [c, d] = cer(i + 1), lato = [[a, 0, b, a, 0, b], [c, 0, d, c, 0, d], [c, 1, d, c, 0, d], [a, 0, b, a, 0, b], [c, 1, d, c, 0, d], [a, 1, b, a, 0, b]]; lato.forEach(q => v.push(...q)); [[a * 1, 1, b * 1], [c * 1, 1, d * 1], [0, 1, 0]].forEach(([x, y, z]) => v.push(x * (x || z ? 1 : 0), y, z, x * .25, 1, z * .25)); }
    nVert = v.length / 6; vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, true, 24, 12);
    const ist = []; for (let r = F[1] - 1; r >= 0; r--) for (let c = 0; c < F[0]; c++) ist.push(c, r); nIst = ist.length / 2;      // dal fondo in avanti: la dissolvenza lontana si somma giusta
    const bi = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bi); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ist), gl.STATIC_DRAW); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);
    const n = ISTANTI * BANDE, px = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { px[i * 4] = dati[i]; px[i * 4 + 1] = dati[n + i]; px[i * 4 + 2] = dati[2 * n + i]; px[i * 4 + 3] = 255; }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, BANDE, ISTANTI, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  // ---- macchina
  const sott = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norma = a => { const l = Math.hypot(...a); return a.map(q => q / l); }, vett = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let occhio = [0, 0, 0], VP = new Float32Array(16);
  function macchina () {
    const asp = larga / alta, st = piccolo.matches; const base = st ? [-1.8, 9.6, 15.5] : [-3.4, 8.2, 14.2], mira = st ? [0, .2, -5] : [.3, .5, -6.2]; occhio = [base[0] + punta.mx * 2.6, base[1] - punta.my * 1.4, base[2]];
    const z = norma(sott(occhio, mira)), x = norma(vett([0, 1, 0], z)), y = vett(z, x), f = 1 / Math.tan((st ? 52 : Math.max(30, Math.min(46, 76 / asp))) * Math.PI / 360), n = 1, l = 120, V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -punto(x, occhio), -punto(y, occhio), -punto(z, occhio), 1], Q = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0];
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += Q[k * 4 + r] * V[c * 4 + k]; VP[c * 4 + r] = s; }
    if (punta.su) { const nx = punta.x * 2 - 1, ny = 1 - punta.y * 2, d = norma([x[0] * nx * asp / f + y[0] * ny / f - z[0], x[1] * nx * asp / f + y[1] * ny / f - z[1], x[2] * nx * asp / f + y[2] * ny / f - z[2]]), k = (1.4 - occhio[1]) / d[1]; if (k > 0) { punta.X = occhio[0] + d[0] * k; punta.Z = occhio[2] + d[2] * k; } }
  }
  const proietta = (x, y, z) => { const q = i => VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i], w = q(3); return [(q(0) / w * .5 + .5) * larga, (.5 - q(1) / w * .5) * alta, w]; };
  // ---- etichette: quattro frequenze lungo il bordo davanti
  const segni = [...sez.querySelectorAll('[data-hz]')].map(e => [e, Math.log(e.dataset.hz / 32) / Math.log(16000 / 32)]);
  function etichette () { segni.forEach(([e, u]) => { const [x, y] = proietta((u - .5) * (F[0] - 1) * F[2], 0, Z0 - (ADESSO - 6) * F[3]); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`; e.style.opacity = x > 24 && x < larga - 24 ? 1 : 0; }); }
  function misura () { const r = tela.getBoundingClientRect(); larga = r.width; alta = r.height; dpr = Math.min(devicePixelRatio || 1, piccolo.matches ? 2 : 1.75); tela.width = Math.round(larga * dpr); tela.height = Math.round(alta * dpr); if (gl) gl.viewport(0, 0, tela.width, tela.height); }
  // ---- numero dal vivo: quanto ha perso il resto del mix, da 500 Hz in su, in media nell'ultima battuta (4 tempi a 140 bpm)
  const numero = sez.querySelector('[data-calo]'), DA = Math.ceil(Math.log(500 / 32) / Math.log(500) * BANDE), BATTUTA = Math.round(240 / 140 * FPS); let ultimoNumero = 0, medie = null;
  function conta () { const n = ISTANTI * BANDE; medie = [1, 2].map(q => { const c = Float32Array.from({ length: ISTANTI }, (_, i) => { let s = 0, p = 0; for (let b = DA; b < BANDE; b++) { const l = dati[i * BANDE + b]; if (l < 40) continue; s += l * l * dati[q * n + i * BANDE + b]; p += l * l; } return p ? s / p / 255 * 12 : 0; }); return c.map((_, i) => { let s = 0; for (let k = 0; k < BATTUTA; k++) s += c[(i - k + ISTANTI) % ISTANTI]; return s / BATTUTA; }); }); }
  const calo = t => { const i = Math.floor(t * FPS) % ISTANTI; return pesi[1] * medie[0][i] + pesi[2] * medie[1][i]; };

  function disegna () {
    if (!dati || !gl) return; macchina(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const M = window.materia ? window.materia.m : 0;
    gl.useProgram(P3); gl.bindVertexArray(vaoP); gl.uniformMatrix4fv(U3.uVP, false, VP); gl.uniform4f(U3.uF, ...F); gl.uniform1f(U3.uM, M); gl.depthMask(false); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.bindVertexArray(vao);
    const comuni = (p, u) => { gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform4f(u.uF, ...F); gl.uniform3f(u.uW, ...pesi); gl.uniform1f(u.uT, T * FPS); gl.uniform3f(u.uTocco, punta.X, punta.Z, punta.forza); gl.uniform1i(u.uD, 0); if (u.uM) gl.uniform1f(u.uM, M); if (u.uOcchio) gl.uniform3f(u.uOcchio, ...occhio); };
    comuni(P1, U1); gl.uniform1f(U1.uBordo, .62); gl.drawArraysInstanced(gl.TRIANGLES, 0, nVert, nIst);
    const k = pesi[1] / Math.max(.001, pesi[1] + pesi[2]), a = M > .65 ? [.80, .24, .05] : [1, .42, .16], b = M > .65 ? [.05, .42, .58] : [.55, .90, 1]; comuni(P2, U2); gl.uniform1f(U2.uCopre, .55 + .45 * M); gl.uniform3f(U2.uTinta, ...a.map((q, i) => q * k + b[i] * (1 - k))); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLES, 0, nVert, nIst); gl.depthMask(true); etichette();
  }
  function passo (ora) {
    giro = 0; if (!visibile || document.hidden) { orologio = 0; return; }
    const dt = orologio ? Math.min(.05, (ora - orologio) / 1000) : 0; orologio = ora; T = suono.va() ? suono.tempo() : T + (fermo.matches ? 0 : dt); let muove = !fermo.matches;
    modi.forEach((_, i) => { const m = i === modo ? 1 : 0; if (Math.abs(pesi[i] - m) > .002) { pesi[i] += (m - pesi[i]) * (1 - Math.exp(-dt * 7)); muove = true; } else pesi[i] = m; });
    const e = 1 - Math.exp(-dt * 4); punta.mx += ((punta.su ? punta.x - .5 : 0) - punta.mx) * e; punta.my += ((punta.su ? punta.y - .5 : 0) - punta.my) * e; punta.forza += ((punta.su && !fermo.matches ? 1 : 0) - punta.forza) * (1 - Math.exp(-dt * 6));
    disegna(); if (numero && ora - ultimoNumero > 120) { ultimoNumero = ora; const c = calo(T); numero.textContent = c < .05 ? '0,0' : '\u2212' + c.toFixed(1).replace('.', ','); }
    if (muove || suono.va()) giro = requestAnimationFrame(passo);
  }
  const chiedi = () => { if (!giro && visibile && dati) giro = requestAnimationFrame(passo); };

  // ---- ascolto: le tre versioni partono insieme e restano al campione, il selettore cambia solo quale si sente
  const suono = (() => {
    const tasto = sez.querySelector('[data-ascolta]'), detto = sez.querySelector('[data-stato]'); let ctx = null, buf = null, guad = [], fonti = [], inizio = 0, acceso = false, carico = false;
    const cambia = q => { acceso = q; tasto.setAttribute('aria-pressed', q); tasto.querySelector('span').textContent = q ? 'Ferma' : 'Ascolta'; sez.classList.toggle('suona', q); };
    async function carica () { const f = await Promise.all(modi.map(async n => { const r = await fetch(`audio/${n}.flac`); if (!r.ok) throw new Error(r.status); return ctx.decodeAudioData(await r.arrayBuffer()); })); buf = f; }
    async function avvia () {
      if (carico) return; carico = true; tasto.classList.add('carica');
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); await ctx.resume(); if (!buf) await carica(); const t = ctx.currentTime + .06; inizio = t - (T % DURATA); const usc = ctx.createGain(); usc.gain.setValueAtTime(0, t); usc.gain.linearRampToValueAtTime(1, t + .12); usc.connect(ctx.destination); guad = []; fonti = buf.map((b, i) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopEnd = Math.min(b.duration, DURATA + .01); g.gain.value = i === modo ? 1 : 0; s.connect(g).connect(usc); s.start(t, (T % DURATA) % s.loopEnd); guad.push(g); return s; }); fonti.uscita = usc; cambia(true); if (detto) detto.textContent = ''; chiedi(); }
      catch (e) { if (detto) detto.textContent = 'Audio non caricato. Controlla la connessione e premi di nuovo Ascolta.'; }
      carico = false; tasto.classList.remove('carica');
    }
    function ferma () { if (!acceso) return; T = tempo(); const t = ctx.currentTime; fonti.uscita.gain.setTargetAtTime(0, t, .03); fonti.forEach(s => s.stop(t + .2)); cambia(false); chiedi(); }
    const tempo = () => Math.max(0, ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - inizio);
    const scegli = () => { if (acceso) guad.forEach((g, i) => g.gain.setTargetAtTime(i === modo ? 1 : 0, ctx.currentTime, .012)); };
    if (tasto) tasto.addEventListener('click', () => acceso ? ferma() : avvia()); document.addEventListener('visibilitychange', () => { if (document.hidden) ferma(); });
    return { va: () => acceso, tempo, scegli, ferma };
  })();
  const nota = sez.querySelector('[data-nota]'), testi = nota ? JSON.parse(nota.dataset.nota) : [];
  sez.querySelectorAll('input[name=modo]').forEach(i => i.addEventListener('change', () => { modo = modi.indexOf(i.value); sez.dataset.modo = i.value; suono.scegli(); if (nota) nota.textContent = testi[modo]; chiedi(); }));
  tela.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = tela.getBoundingClientRect(); punta.x = (e.clientX - r.left) / r.width; punta.y = (e.clientY - r.top) / r.height; punta.su = 1; chiedi(); }); tela.addEventListener('pointerleave', () => { punta.su = 0; chiedi(); });
  addEventListener('resize', () => { misura(); disegna(); }); document.addEventListener('materia', chiedi);
  new IntersectionObserver(v => { visibile = v[0].isIntersecting; if (visibile) { misura(); chiedi(); } else if (suono.va()) suono.ferma(); }, { rootMargin: '10% 0px' }).observe(tela);
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); sez.classList.add('senza-gl'); });
  const pronto = fetch('audio/campo.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { dati = new Uint8Array(b); conta(); if (gl) { prepara(); misura(); } T = 1.05; chiedi(); }).catch(e => { sez.classList.add('senza-gl'); console.error('campo', e); });
  window.campo = { pronto, vai: t => { T = t; disegna(); }, modo: m => { modo = m; pesi = [0, 0, 0]; pesi[m] = 1; disegna(); } };
})();
