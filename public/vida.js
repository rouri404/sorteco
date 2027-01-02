// O que faz a página reagir: abertura, Sorteco que olha e joga o dado, e som opcional. O sorteio de verdade fica no sorteio.js.
import './paginas.js?v=2';

const calmo = matchMedia('(prefers-reduced-motion: reduce)'), $ = (s, r = document) => r.querySelector(s);
const lim = (x, a, b) => Math.max(a, Math.min(b, x)), espera = (ms) => new Promise((r) => setTimeout(r, ms));
const guarda = { le: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, poe: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento, vale só agora */ } } };

/* ---------- som: sintetizado na hora, desligado até alguém ligar ---------- */
let ctx = null, ligado = false;
function toca(f) { if (!ligado) return; ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); f(ctx.currentTime + .005); }
function estalo(t, freq = 1800, vol = .25, dur = .03, saida = ctx.destination) {
  const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
  const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = freq * (.94 + Math.random() * .12); q.Q.value = 1.1; g.gain.value = vol * 2.4; s.connect(q).connect(g).connect(saida); s.start(t);
}
function nota(t, midi, vol = .1, dur = .7) {
  const o = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(), f = 440 * 2 ** ((midi - 69) / 12);
  o.frequency.value = f; m.frequency.value = f * 2; mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(1, t + .25); m.connect(mg).connect(o.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(ctx.destination); for (const x of [o, m]) { x.start(t); x.stop(t + dur); }
}
const SONS = { desce: (t) => { estalo(t, 1500, .22); estalo(t, 320, .3, .05); }, sobe: (t) => estalo(t, 2600, .12, .02), joga: (t) => estalo(t, 700, .25, .07), pega: (t) => { estalo(t, 900, .4, .04); estalo(t + .035, 1300, .2, .03); } };
const raiz = document.documentElement, en = raiz.lang === 'en';
/** O mesmo texto nos dois idiomas do site. */
const T = (pt, ingles) => (en ? ingles : pt);
addEventListener('load', () => requestAnimationFrame(() => raiz.classList.add('macio')), { once: true });

/* ---------- teclas do topo: folha de 14x10 quadros. Colunas 0-3 afundam, 4-13 reagem ao mouse; a cambalhota troca o estado ---------- */
function tecla3d(nome, base, aoMudar) {
  const b = $(`[data-tecla=${nome}]`); if (!b) return null;
  const i = b.firstElementChild; let v = false, sobre = false, virar = false, girando = 0, col = 0, relogio = 0;
  const pinta = (linha, c) => { col = c; i.style.backgroundPosition = `${c / 13 * 100}% ${linha / 9 * 100}%`; };
  const roda = (linha, cols, ms, fim) => { clearTimeout(relogio); const passo = () => { if (!cols.length) { relogio = 0; fim?.(); return; } pinta(linha, cols.shift()); relogio = setTimeout(passo, ms); }; passo(); };
  const linha = () => base + (v ? 1 : 0), faixa = (a, z) => Array.from({ length: Math.abs(z - a) + 1 }, (_, k) => a + k * Math.sign(z - a));
  const solta = () => roda(linha(), [2, 1, 0], 24);
  const entra = () => { sobre = true; if (!calmo.matches && !girando) roda(linha(), faixa(4, 13), 38); };
  const sai = () => { if (!sobre) return; sobre = false; if (!calmo.matches && !girando) { if (col > 3) roda(linha(), [...faixa(col, 4).filter((c) => c % 2 === 0), 0], 24); else if (col) solta(); } };
  const gira = () => { const c = girando ? col : v ? 0 : 13; girando = 1; roda(base + 2, faixa(c, v ? 13 : 0), 34, () => { girando = 0; solta(); }); };
  b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && entra()); b.addEventListener('pointerleave', sai);
  b.addEventListener('focus', () => b.matches(':focus-visible') && entra()); b.addEventListener('blur', sai);
  b.addEventListener('pointerdown', () => { toca(SONS.desce); if (!calmo.matches && !girando) roda(linha(), [1, 2, 3], 20); });
  for (const e of ['pointerup', 'pointercancel']) b.addEventListener(e, () => { if (!calmo.matches && !girando) solta(); });
  b.addEventListener('click', (e) => { toca(SONS.sobe); virar = !calmo.matches && !!aoMudar && !outraAba(e); aoMudar?.(!v, b, e); });
  return (novo) => { v = novo; if (b.matches('button')) b.setAttribute('aria-pressed', v); if (virar) { virar = false; gira(); } else pinta(linha(), 0); };
}
/* ---------- idioma: leva para a outra versão o ponto da página e, no sorteio.js, a lista e o resultado ---------- */
let indo = false;
const outraAba = (e) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
const leva = { le: (k) => { try { const v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return JSON.parse(v); } catch { return null; } }, poe: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento, começa do topo */ } } };
const trechos = () => [...document.querySelectorAll('main:not([hidden]) :is(section, .problema)[id]')];
function trocaIdioma(href) {
  const e = trechos().findLast((x) => x.getBoundingClientRect().top <= innerHeight * .3), r = e?.getBoundingClientRect();
  leva.poe('sorteco:posicao', { id: e?.id, parte: e ? -r.top / r.height : scrollY / (raiz.scrollHeight - innerHeight || 1) });
  dispatchEvent(new Event('sorteco:idioma')); location.replace(href); // sem deixar a outra versão no histórico: voltar continua voltando de página
}
{ const p = leva.le('sorteco:posicao'), e = p?.id && document.getElementById(p.id), r = e?.getBoundingClientRect();
  if (p) scrollTo({ top: e ? r.top + scrollY + p.parte * r.height : p.parte * (raiz.scrollHeight - innerHeight), behavior: 'instant' }); }
addEventListener('click', (e) => {
  const a = e.target.closest?.('a[hreflang]'); if (!a) return;
  guarda.poe('sorteco:idioma', a.hreflang === 'en' ? 'en' : 'pt'); // a escolha vale para as próximas visitas
  if (!e.defaultPrevented && !e.button && !outraAba(e)) { e.preventDefault(); trocaIdioma(a.href); }
});
let teclado = false;
function ligaTeclas() {
if (teclado || !$('.teclas')) return; teclado = true;
const poeSom = tecla3d('som', 0, (v) => { ligado = v; poeSom(v); guarda.poe('sorteco:som', v ? '1' : ''); if (v) toca((t) => { nota(t, 77); nota(t + .09, 84); }); });
tecla3d('github', 6);
// a tecla mostra o idioma da página: vira e só então a outra versão abre, já no mesmo ponto
const poeIdioma = tecla3d('idioma', 7, (v, b, e) => {
  if (outraAba(e)) return;
  e.preventDefault(); if (indo) return; indo = true;
  toca((t) => { nota(t, v ? 74 : 81, .07); nota(t + .1, v ? 81 : 74, .07); }); poeIdioma(v); setTimeout(() => trocaIdioma(b.href), calmo.matches ? 0 : 520);
});
poeIdioma?.(en); addEventListener('pageshow', (e) => { if (e.persisted) { indo = false; poeIdioma?.(en); } });
const poeTema = tecla3d('tema', 3, (v, b) => {
  const troca = () => { raiz.dataset.tema = v ? 'escuro' : 'claro'; poeTema(v); }; guarda.poe('sorteco:tema', v ? 'escuro' : 'claro'); toca((t) => { nota(t, v ? 72 : 77, .07); nota(t + .1, v ? 65 : 84, .07); }); dispatchEvent(new CustomEvent('sorteco:tema', { detail: v }));
  if (!document.startViewTransition || calmo.matches) { troca(); return; }
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(troca).ready.then(() => raiz.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 520, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
});
if (poeSom) {
  ligado = guarda.le('sorteco:som') === '1'; poeSom(ligado); poeTema(raiz.dataset.tema === 'escuro');
  const tecla = (e) => e.target.closest?.('.botao, .passo button');
  addEventListener('pointerdown', (e) => tecla(e) && toca(SONS.desce)); addEventListener('pointerup', (e) => tecla(e) && toca(SONS.sobe));
  // no Discord de exemplo: um estalo por pessoa que muda de call
  addEventListener('sorteco:demo', ({ detail: { tipo, quantos } }) => toca((t) => { if (tipo === 'sorteio') [65, 72, 77].forEach((n, i) => nota(t + i * .07, n, .08, .9)); else for (let i = 0; i < quantos; i++) estalo(t + .28 + i * .07, 1100 + i * 120, .22, .035); }));
}
}

/* ---------- abertura ---------- */
const entrada = $('.entrada');
async function abertura() {
  let pula; const fim = new Promise((r) => { pula = r; }); const nomes = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu', 'Fê'], b = $('b', entrada);
  for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, pula, { once: true, passive: true });
  const passa = async () => { for (const n of nomes) { b.textContent = n; await espera(125); } b.textContent = T('Quem?', 'Who?'); await espera(330); };
  await Promise.race([passa(), fim]); entrada.classList.add('abre-se'); await espera(560); raiz.classList.remove('entrando'); entrada.remove();
}
if (raiz.classList.contains('entrando') && entrada) { guarda.poe('sorteco:visto', '1'); abertura(); } else entrada?.remove();

/* ---------- o que só existe na página inicial: roda uma vez, quando ela aparece ---------- */
let caixa = null, observa = () => {};
function montaInicio() {
if (caixa || !$('.mascote')) return; caixa = $('.mascote');
/* sorteio com som */
{
  const arena = $('#arena'); let antes = false, mesa = null;
  // os estalos abrem espaço aos poucos enquanto os dados giram, e cada dado bate quando chega ao time
  addEventListener('sorteco:sorteio', ({ detail: chegadas }) => toca((t) => {
    mesa = ctx.createGain(); mesa.connect(ctx.destination); const ultima = chegadas.at(-1), gira = chegadas.length < 4 ? ultima - .25 : chegadas[0] - .1; // com pouca gente, o giro preenche a espera entre as chegadas
    for (let q = 0, i = 0; q < gira; q += .075 + .006 * i, i++) estalo(t + q + Math.random() * .02, 900 + Math.min(i, 11) * 90, .1 + Math.min(i, 11) * .008, .03, mesa);
    const vol = Math.max(.12, .26 - chegadas.length * .006); for (const c of chegadas) estalo(t + c, 1100 + 500 * (c - chegadas[0]) / (ultima - chegadas[0] || 1), vol, .045, mesa);
  }));
  if (arena) new MutationObserver(() => { const s = arena.classList.contains('sorteando'); if (s === antes) return; antes = s;
    if (s) return; if (mesa) { mesa.gain.setTargetAtTime(0, ctx.currentTime, .01); mesa = null; } // quem pula a animação não ouve o resto dela
    toca((t) => [65, 72, 77, 81].forEach((n, i) => nota(t + i * .07, n, .09, 1.1)));
  }).observe(arena, { attributes: true, attributeFilter: ['class'] });
}
/* ---------- cena em laço: um arquivo por tema, só roda à vista; parada, fica a foto ---------- */
{ const f = $('#filme'), b = f?.querySelector('button');
  if (f) {
    let laco = null, perto = false, parada = false; const tema = () => (document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro');
    const ajusta = () => {
      b.hidden = calmo.matches; if (calmo.matches) f.classList.remove('rodando');
      if (calmo.matches || !perto) { laco?.pause(); return; }
      if (!laco) { laco = document.createElement('video'); laco.className = 'ciclo'; laco.muted = laco.loop = laco.playsInline = true; laco.setAttribute('aria-hidden', 'true'); laco.tabIndex = -1; laco.disablePictureInPicture = true; laco.addEventListener('loadeddata', () => f.classList.add('rodando')); f.append(laco); }
      const src = `/video/ciclo-${tema()}.mp4`; if (laco.getAttribute('src') !== src) { const t = laco.currentTime || 0; f.classList.remove('rodando'); laco.src = src; laco.currentTime = t; } else if (laco.readyState > 1) f.classList.add('rodando');
      if (parada) laco.pause(); else laco.play().catch(() => {});
    };
    new IntersectionObserver(([e]) => { perto = e.isIntersecting; ajusta(); }, { rootMargin: '200px' }).observe(f);
    new MutationObserver(ajusta).observe(document.documentElement, { attributeFilter: ['data-tema'] }); calmo.addEventListener('change', ajusta);
    b.addEventListener('click', () => { parada = !parada; b.classList.toggle('parada', parada); b.setAttribute('aria-label', parada ? T('Continuar animação', 'Play animation') : T('Pausar animação', 'Pause animation')); ajusta(); });
  } }

/* ---------- contador: o número entra pelo lado da tecla usada ---------- */
{ const t = $('#times'); let antes = Number(t?.value); const ver = () => { const v = Number(t.value); if (v !== antes && !calmo.matches) t.animate([{ paddingTop: v > antes ? '26px' : 0, paddingBottom: v > antes ? 0 : '26px', color: '#0c6d57' }, { padding: 0, color: '#23f0bc' }], { duration: 160, easing: 'ease-out' }); antes = v; };
  if (t) for (const [e, q] of [['#menos', 'click'], ['#mais', 'click'], ['#times', 'change']]) $(e).addEventListener(q, () => setTimeout(ver)); }
for (const b of ['#sortear', '#outro']) observa($(b));
const vai = () => acorda().catch(() => { /* sem as peças, fica a foto */ }); if (document.readyState === 'complete') vai(); else addEventListener('load', vai, { once: true });
}

/* ---------- ponteiro com mola, só com mouse de verdade ---------- */
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !calmo.matches) {
  const diz = (e) => { const b = e.closest('a, button, .vivo .dado'); if (!b || b.disabled) return ''; if (b.dataset.diz !== undefined) return b.dataset.diz;
    if (b.matches('.dado')) return T('rola o dado', 'rolls the die'); if (b.matches('[href="/adicionar"]')) return T('abre o Discord', 'opens Discord');
    if (b.id === 'sortear' || b.id === 'outro') return $('.arena.sorteando') ? T('pula o suspense', 'skips the suspense') : T('embaralha todo mundo', 'shuffles everyone'); if (b.id === 'copiar') return T('pronto para colar', 'ready to paste');
    if (b.id === 'mais') return T('mais um time', 'one more team'); if (b.id === 'menos') return T('menos um time', 'one team less'); if (b.matches('.pausa')) return b.matches('.parada') ? T('solta os dados', 'lets the dice go') : T('congela tudo', 'freezes it all');
    if (b.matches('[data-tecla=github]')) return T('espia o código', 'peeks at the code'); if (b.matches('[hreflang]')) return T('read in English', 'ler em português'); if (b.matches('.tecla')) { const liga = b.getAttribute('aria-pressed') !== 'true'; return b.dataset.tecla === 'som' ? (liga ? T('liga o som', 'sound on') : T('desliga o som', 'sound off')) : (liga ? T('apaga a luz', 'lights off') : T('acende a luz', 'lights on')); } return ''; };
  const p = document.createElement('div'); p.className = 'ponteiro'; p.setAttribute('aria-hidden', 'true');
  p.innerHTML = '<span></span>'; document.body.append(p); // a seta em si é o cursor, no vida.css
  const rot = p.lastChild; let x = 0, y = 0, px = 0, py = 0, vx = 0, vy = 0, quadro = 0, t0 = 0, dentro = '', sobre = null;
  const anda = (t) => { const dt = Math.max(0, Math.min(.032, (t - t0) / 1000)); t0 = t; vx += ((x - px) * 520 - vx * 32) * dt; vy += ((y - py) * 520 - vy * 32) * dt; px += vx * dt; py += vy * dt;
    p.style.transform = `translate(${x}px, ${y}px)`; rot.style.transform = `translate(${px - x}px, ${py - y}px) rotate(${Math.max(-14, Math.min(14, vx * .012))}deg)`;
    quadro = dentro || Math.abs(vx) + Math.abs(vy) > 2 ? requestAnimationFrame(anda) : 0; };
  const nativo = 'textarea, input, select'; // nesses, o cursor do sistema ajuda mais
  const muda = () => { const vivo = !!sobre?.isConnected && !sobre.closest(nativo), novo = vivo ? diz(sobre) : ''; if (novo && !dentro) { px = x; py = y; vx = vy = 0; }
    if (novo) { rot.textContent = novo; p.classList.toggle('vira', x > innerWidth - 230); } dentro = novo; p.classList.toggle('fala', !!novo);
    p.style.transform = `translate(${x}px, ${y}px)`; if (novo && !quadro) { t0 = performance.now(); quadro = requestAnimationFrame(anda); } };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; x = e.clientX; y = e.clientY; sobre = e.target; muda(); }, { passive: true });
  const confere = () => { if (sobre) { sobre = document.elementFromPoint(x, y); muda(); } };
  addEventListener('scroll', confere, { passive: true, capture: true }); addEventListener('sorteco:tela', confere);
  addEventListener('click', () => setTimeout(muda, 60));
  document.documentElement.addEventListener('pointerleave', () => { sobre = null; muda(); });
  const troca = new MutationObserver(() => muda()); // o botão muda de função sozinho quando o sorteio acaba, mesmo com o mouse parado
  observa = (b) => troca.observe(b, { childList: true, characterData: true, subtree: true });
}

/* ---------- regras: cada dado rola uma vez até o seu número quando aparece, e de novo sob o mouse ---------- */
function regras3d(quadros) {
  const olho = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { olho.unobserve(e.target); e.target.rola(); } }, { threshold: .6 });
  document.querySelectorAll('#faces > li').forEach((li, n) => {
    const d = document.createElement('i'); d.className = 'rola'; d.setAttribute('aria-hidden', 'true'); let rodando = false;
    const pinta = (q) => { d.style.backgroundPosition = `${q / (quadros - 1) * 100}% ${n / 5 * 100}%`; };
    d.rola = () => {
      if (rodando) return; if (calmo.matches) { pinta(quadros - 1); return; } rodando = true; const t0 = performance.now() + (n % 3) * 90, DURA = 620;
      const passo = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / DURA)); pinta(Math.min(quadros - 1, Math.floor(u * quadros))); d.style.transform = u < 1 ? `translateY(${-88 * u * (1 - u)}px)` : ''; if (u < 1) requestAnimationFrame(passo); else rodando = false; }; requestAnimationFrame(passo);
    };
    pinta(quadros - 1); li.querySelector('svg').replaceWith(d); li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') d.rola(); }); olho.observe(d);
  });
}

async function acorda() {
  const P = await (await fetch('/vivo/pecas.json')).json(), pasta = '/vivo/', COL = P.colunas, LIN = 3, JOGA = 14;
  const imagens = await Promise.all(['corpo', 'cabeca', 'braco', 'dado'].map(async (n) => { const i = new Image(); i.src = `${pasta}${n}.webp`; await i.decode(); return i; }));
  const vivo = document.createElement('div'); vivo.className = 'vivo';
  const camada = (n, tag = 'div') => { const e = document.createElement(tag); e.className = n; const [x, y, X, Y] = P.corte[n]; Object.assign(e.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${(X - x) * 100}%`, height: `${(Y - y) * 100}%` }); return e; };
  const folha = (e, n, cols, lins) => { e.style.backgroundImage = `url(${pasta}${n}.webp)`; e.style.backgroundSize = `${cols * 100}% ${lins * 100}%`; let u = -1; return (c, l) => { const k = l * cols + c; if (k !== u) { u = k; e.style.backgroundPosition = `${cols > 1 ? c / (cols - 1) * 100 : 0}% ${lins > 1 ? l / (lins - 1) * 100 : 0}%`; } }; };
  const corpo = imagens[0]; corpo.className = 'corpo'; corpo.alt = '';
  const cabeca = camada('cabeca'), braco = camada('braco'), dado = camada('dado', 'button'), face = document.createElement('i'); dado.type = 'button'; dado.append(face); dado.setAttribute('aria-label', T('Rolar o dado do Sorteco', 'Roll Sorteco’s die'));
  const vira = folha(cabeca, 'cabeca', COL, LIN), mexe = folha(braco, 'braco', P.palma.length, 1), mostra = folha(face, 'dado', JOGA, 6);
  const NS = 'http://www.w3.org/2000/svg', rosto = document.createElementNS(NS, 'svg'); rosto.setAttribute('viewBox', '0 0 1 1'); rosto.setAttribute('class', 'rosto'); rosto.setAttribute('aria-hidden', 'true');
  rosto.innerHTML = '<g><ellipse/><ellipse/><path d="M-.165 .025Q0 .325 .165 .025"/><path d="M-.165 .025Q0 .325 .165 .025"/><path d="M-.15 -.21Q0 -.38 .15 -.21"/><path class="riso" d="M-.17 -.2A.17 .17 0 0 1 .17 -.2Z"/><ellipse cx="0" cy="-.27" rx=".062" ry=".07"/></g>';
  const plano = rosto.firstChild, [oe, od, fe, fd, linha, riso, susto] = plano.children;
  vivo.append(corpo, cabeca, rosto, dado, braco);
  const deu = document.createElement('div'); deu.className = 'deu'; deu.setAttribute('role', 'status'); deu.textContent = matchMedia('(hover: none)').matches ? T('Toque no dado', 'Tap the die') : T('Clique no dado', 'Click the die'); caixa.append(vivo, deu);

  let numero = 5, jogada = null, gx = 0, gy = 0, vx = 0, vy = 0, alvo = null, visto = performance.now(), humor = 'calmo', ate = 0, proxPisca = visto + 2400, noAr = true, ultimo = visto, pedido = 0;
  const animo = (h, ms) => { humor = h; ate = performance.now() + ms; };
  const segue = (e) => { const r = caixa.getBoundingClientRect(), cx = r.left + r.width * .5, cy = r.top + r.height * .36; alvo = [lim((e.clientX - cx) / Math.min(innerWidth * .42, 620), -1, 1), lim((e.clientY - cy) / 420, -1, 1)]; visto = performance.now(); if (humor === 'sono') { humor = 'calmo'; animo('susto', 420); } };
  addEventListener('pointermove', segue, { passive: true }); addEventListener('pointerdown', segue, { passive: true }); addEventListener('keydown', () => { visto = performance.now(); if (humor === 'sono') humor = 'calmo'; });

  const centro = P.dadoCentro, lado = P.corte.dado[2] - P.corte.dado[0];
  function poeDado(dx, dy) { dado.style.transform = `translate(${dx / lado * 100}%, ${dy / lado * 100}%)`; }
  function rolar() {
    if (jogada) return; const v = new Uint32Array(1), teto = 2 ** 32 - 2 ** 32 % 6; do crypto.getRandomValues(v); while (v[0] >= teto);
    const n = v[0] % 6 + 1; deu.textContent = ''; visto = performance.now();
    if (calmo.matches) { numero = n; mostra(JOGA - 1, n - 1); conta(n); return; }
    toca(SONS.joga); jogada = { t: performance.now(), n, pegou: false }; animo('susto', 900);
  }
  function conta(n) {
    const f = document.createElement('strong'); f.textContent = T(`Deu ${n}`, `It’s a ${n}`); deu.replaceChildren(f);
    if (n === 1) { deu.append(T('Um time só não vale. Role de novo', 'One team won’t do. Roll again')); return; }
    const a = document.createElement('a'); a.href = '#sorteio'; a.textContent = T(`Sortear ${n} times`, `Draw ${n} teams`); a.addEventListener('click', () => { const t = $('#times'); t.value = n; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); }); deu.append(a);
  }
  dado.addEventListener('click', rolar);
  addEventListener('sorteco:tema', ({ detail: escuro }) => { visto = performance.now(); animo(escuro ? 'soneca' : 'susto', escuro ? 1100 : 600); });

  function desenha(olhoX, olhoY, abre) {
    const c = Math.round((gx + 1) / 2 * (COL - 1)), l = Math.round(gy + 1), [ox, oy, ax, ay, bx, by] = P.rosto[l * COL + c]; vira(c, l);
    plano.setAttribute('transform', `matrix(${ax * 2} ${ay * 2} ${bx * 2} ${by * 2} ${ox} ${oy})`);
    const feliz = humor === 'feliz', pisc = humor === 'pisca', on = (e, v) => { e.style.display = v ? '' : 'none'; };
    [oe, od].forEach((e, i) => { const x = (i ? .33 : -.33) + olhoX * .07; e.setAttribute('cx', x); e.setAttribute('cy', .1 + olhoY * .05); e.setAttribute('rx', humor === 'susto' ? .172 : .16); e.setAttribute('ry', Math.max(.024, .166 * abre * (humor === 'susto' ? 1.12 : 1))); });
    on(oe, !feliz); on(od, !feliz && !pisc); on(fe, feliz); on(fd, feliz || pisc); fe.setAttribute('transform', 'translate(-.33 0)'); fd.setAttribute('transform', 'translate(.33 0)');
    on(linha, humor !== 'feliz' && humor !== 'susto'); on(riso, feliz); on(susto, humor === 'susto');
  }
  // a hora do quadro pode ser um pouco anterior à do clique: nenhuma conta aqui pode ficar negativa
  function quadro(agora) {
    pedido = 0; const dt = lim((agora - ultimo) / 1000, 0, .04); ultimo = agora; let px = -.28, py = 0, abre = 1;
    if (jogada) {
      const u = Math.max(0, agora - jogada.t) / 1000, SOLTA = .15, VOO = .82, K = P.palma.length - 1;
      if (u < SOLTA) { const k = Math.min(2, Math.floor(u / SOLTA * 3)); mexe(k, 0); poeDado(P.palma[k][0] - centro[0], P.palma[k][1] - centro[1]); }
      else if (u < SOLTA + VOO) {
        const v = (u - SOLTA) / VOO; mexe(v < .06 ? 3 : v < .3 ? 4 : v < .5 ? 5 : 0, 0); const alto = 4 * .33 * v * (1 - v); poeDado(0, -alto); mostra(Math.min(JOGA - 1, Math.floor(v * JOGA)), jogada.n - 1); px = -.75; py = lim(.55 - alto * 4.6, -1, 1);
      } else {
        if (!jogada.pegou) { jogada.pegou = true; toca(SONS.pega); numero = jogada.n; mostra(JOGA - 1, numero - 1); animo(numero === 1 ? 'susto' : 'feliz', 1100); conta(numero); if (numero > 1) toca((t) => { nota(t + .06, 72 + numero, .08); nota(t + .15, 77 + numero, .08); }); }
        const w = u - SOLTA - VOO, k = w < .05 ? 1 : w < .13 ? 2 : w < .2 ? 1 : 0; mexe(k, 0); poeDado(P.palma[k][0] - centro[0], P.palma[k][1] - centro[1]); px = -.6; py = .5; if (w > .24) { jogada = null; mexe(0, 0); poeDado(0, 0); }
      }
    } else {
      if (alvo && agora - visto < 9000) [px, py] = alvo;
      if (humor === 'feliz' && agora > ate) animo('pisca', 520); else if (humor !== 'sono' && agora > ate) humor = 'calmo';
      if (agora - visto > 22000 && humor === 'calmo') humor = 'sono';
      if (humor === 'soneca') { py = .6; abre = 0; }
      if (humor === 'sono') { px = -.35; py = .75; abre = 0; }
    }
    // mola amortecida: chega sem balançar
    vx += ((px - gx) * 70 - vx * 13) * dt; vy += ((py - gy) * 70 - vy * 13) * dt; gx = lim(gx + vx * dt, -1, 1); gy = lim(gy + vy * dt, -1, 1);
    if (agora > proxPisca) { const b = (agora - proxPisca) / 170; if (b >= 1) proxPisca = agora + 2200 + Math.random() * 3200; else abre *= Math.abs(1 - 2 * b); }
    desenha(lim(px - gx, -1, 1) + px * .35, -lim(py - gy, -1, 1) - py * .35, abre); if (noAr && !document.hidden) pedido = requestAnimationFrame(quadro);
  }
  const retoma = () => { if (!pedido && noAr && !document.hidden && !calmo.matches) { ultimo = performance.now(); pedido = requestAnimationFrame(quadro); } };
  mexe(0, 0); mostra(JOGA - 1, 4); poeDado(0, 0); gx = -.28; humor = 'pisca'; ate = performance.now() + 900; desenha(0, 0, 1); caixa.classList.add('pronto');
  new IntersectionObserver(([e]) => { noAr = e.isIntersecting; retoma(); }).observe(caixa); document.addEventListener('visibilitychange', retoma); calmo.addEventListener('change', retoma); retoma();
  caixa.dataset.pronto = '1';
  regras3d(JOGA);
}

const monta = () => { ligaTeclas(); montaInicio(); };
monta(); addEventListener('sorteco:pagina', monta);
