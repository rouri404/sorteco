// O mesmo sorteio do bot: lista embaralhada por inteiro e times com no máximo 1 pessoa de diferença.
const MIN = 2, MAX = 10, MAX_PESSOAS = 25, MAX_NOME = 32, MAX_TIME = 50;
const CORES = ['#f0503f', '#f5b21a', '#1fb8ae', '#7a5be0', '#4fb4f0', '#ff86b8', '#8cc63f', '#ff8a2b', '#6478e0', '#b9774f'];
const $ = (id) => document.getElementById(id);
const en = document.documentElement.lang === 'en', T = (pt, ingles) => (en ? ingles : pt); // a página existe nos dois idiomas
const arena = $('arena'), nomes = $('nomes'), times = $('times'), equipes = $('equipes'), recado = $('recado');
const palco = $('palco'), levar = $('levar'), copia = $('copia'), textoTimes = $('texto-times');
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

class ErroDeUso extends Error { constructor(texto, campo) { super(texto); this.campo = campo; } }
const chave = (s) => s.normalize('NFC').toLocaleLowerCase('pt-BR');
const linhas = (s) => s.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
const pessoas = (n) => T(`${n} ${n === 1 ? 'pessoa' : 'pessoas'}`, `${n} ${n === 1 ? 'person' : 'people'}`);

/** Inteiro de 0 a max - 1, descartando a sobra que favoreceria os primeiros. */
function inteiro(max) {
  const limite = 2 ** 32 - (2 ** 32 % max), v = new Uint32Array(1);
  do crypto.getRandomValues(v); while (v[0] >= limite);
  return v[0] % max;
}
function embaralhar(lista) {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) { const j = inteiro(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}
export function dividir(lista, n) {
  const grupos = Array.from({ length: n }, () => []);
  embaralhar(lista).forEach((p, i) => grupos[i % n].push(p));
  return embaralhar(grupos); // também sorteia quem fica com uma pessoa a mais
}
/** Sortear de novo não repete a divisão anterior. Com uma pessoa por time só existe uma, daí o limite. */
export function dividirDeNovo(lista, n, anterior) {
  const resumo = (g) => JSON.stringify(g.map((t) => JSON.stringify([...t].sort())).sort()), antes = resumo(anterior);
  let grupos = dividir(lista, n);
  for (let i = 0; i < 40 && resumo(grupos) === antes; i++) grupos = dividir(lista, n);
  return grupos;
}

function lerNomes() {
  const mapa = new Map(), todos = linhas(nomes.value);
  for (const n of todos) if (!mapa.has(chave(n))) mapa.set(chave(n), n);
  return { lista: [...mapa.values()], repetidos: todos.length - mapa.size };
}
function lerPedido() {
  const { lista } = lerNomes(), n = Number(times.value);
  if (!Number.isInteger(n) || n < MIN || n > MAX) throw new ErroDeUso(T(`Escolha de ${MIN} a ${MAX} times`, `Choose ${MIN} to ${MAX} teams`), times);
  if (lista.some((p) => [...p].length > MAX_NOME)) throw new ErroDeUso(T(`Cada nome pode ter até ${MAX_NOME} caracteres`, `Names can have up to ${MAX_NOME} characters`), nomes);
  if (lista.length > MAX_PESSOAS) throw new ErroDeUso(T(`Dá para escrever até ${MAX_PESSOAS} nomes`, `You can write up to ${MAX_PESSOAS} names`), nomes);
  const faltam = n - lista.length;
  if (faltam > 0) throw new ErroDeUso(T(`${faltam === 1 ? 'Falta 1 pessoa' : `Faltam ${faltam} pessoas`} para sortear ${n} times`, `You need ${faltam} more ${faltam === 1 ? 'person' : 'people'} for ${n} teams`), nomes);
  const dados = linhas(equipes.value), titulos = Array.from({ length: n }, (_, i) => dados[i] ?? T(`Time ${i + 1}`, `Team ${i + 1}`));
  if (titulos.some((t) => [...t].length > MAX_TIME)) throw new ErroDeUso(T(`Cada nome de time pode ter até ${MAX_TIME} caracteres`, `Team names can have up to ${MAX_TIME} characters`), equipes);
  if (new Set(titulos.map(chave)).size < n) throw new ErroDeUso(T('Dois times estão com o mesmo nome', 'Two teams have the same name'), equipes);
  return { lista, n, titulos };
}

const criar = (tag, texto) => { const e = document.createElement(tag); if (texto != null) e.textContent = texto; return e; };
const pecas = new Map(); // o mesmo dadinho acompanha a pessoa do monte até o time
const curva = 'cubic-bezier(.22, 1, .36, 1)';
let rodada = null; // animações do sorteio em andamento
let festa = []; // animações da comemoração
let resultado = null; // o que está na tela, para copiar
let fim = -Infinity; // quando o último resultado apareceu

/** Cada dado ganha uma pose um pouco diferente. As imagens não têm texto, então podem ser espelhadas. */
function figura(i, classe, pose) {
  const img = Object.assign(new Image(210, 190), { src: `/img/dado-${i}.webp`, alt: '', className: classe });
  img.style.transform = `rotate(${[-4, 5, 2, -6, 4, -2, 7][pose % 7]}deg) scaleX(${pose % 2 ? -1 : 1})`;
  return img;
}
/** Dado branco, ou da cor do time com o branco guardado por cima para a animação. */
function peca(nome, pose, time = 0) {
  let li = pecas.get(nome);
  if (!li) {
    li = criar('li');
    li.append(criar('div'), criar('span', nome));
    pecas.set(nome, li);
  }
  if (time) {
    const velha = li.querySelector('.cor'); // ao sortear de novo, a cor antiga some aos poucos
    if (velha) velha.className = 'velha';
    li.firstChild.replaceChildren(...[figura(time, 'cor', pose), li.querySelector('.branco'), velha].filter(Boolean));
  }
  else li.firstChild.replaceChildren(figura(0, 'branco', pose));
  return li;
}
/** Centro e largura de cada dado na tela, já contando a animação em curso. */
function lugares() {
  return new Map([...pecas].filter(([, li]) => li.isConnected).map(([n, li]) => {
    const d = li.firstChild.getBoundingClientRect(), e = li.getBoundingClientRect().width / li.offsetWidth;
    return [n, { x: d.x + d.width / 2, y: d.y + d.height / 2, w: li.firstChild.offsetWidth * e }];
  }));
}
const levarDe = (de, para, escala = de.w / para.w) => `translate(${de.x - para.x}px, ${de.y - para.y}px) scale(${escala})`;

/** Escolhe o maior dado, e as colunas, que cabem na altura do formulário (ou da tela, no celular). */
function ajustar() {
  const quadro = palco.firstElementChild;
  if (!quadro?.matches('.quadro')) return;
  const n = quadro.children.length, emTimes = quadro.matches('.times'), form = $('form');
  const ladoALado = form.offsetTop === arena.offsetTop, estilo = getComputedStyle(arena);
  const altura = (ladoALado ? Math.max(560, form.offsetHeight) : innerHeight * .85)
    - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom) - (emTimes ? levar.offsetHeight + parseFloat(estilo.rowGap) : 0);
  const colunas = Array.from({ length: n }, (_, i) => n - i)
    .filter((c) => c === 1 || (palco.clientWidth - (c - 1) * 16) / c >= 148)
    .sort((a, b) => (n % a > 0) - (n % b > 0) || b - a);
  const cabe = (d, c) => d <= (palco.clientWidth - (c - 1) * 24) / c;
  const aplicar = (d, c) => {
    quadro.style.setProperty('--dado', `${d}px`);
    quadro.style.setProperty('--colunas', c);
    quadro.classList.toggle('miudo', d < 88 || (c > 1 && palco.clientWidth / c < 220));
    return quadro.offsetHeight;
  };
  let menor = { h: Infinity };
  for (const d of emTimes ? [160, 144, 128, 112, 96, 88, 80, 72, 64] : [128, 112, 96, 88, 80, 72, 64]) {
    for (const c of colunas) {
      if (!cabe(d, c)) continue;
      const h = aplicar(d, c);
      if (h <= altura) return;
      if (h < menor.h) menor = { h, d, c };
    }
  }
  aplicar(menor.d, menor.c);
}

function avisar(texto, campo) {
  recado.textContent = texto;
  recado.classList.toggle('erro', !!campo);
  for (const c of [nomes, times, equipes]) c.toggleAttribute('aria-invalid', false);
  campo?.setAttribute('aria-invalid', 'true');
}
function rotular(texto) { $('sortear').textContent = texto; $('outro').textContent = texto; }
/** Para tudo o que estiver se mexendo. A página já está no estado final, então não há o que desfazer. */
function parar() {
  [...(rodada ?? []), ...festa].forEach((a) => a.cancel());
  rodada = null; festa = [];
  arena.classList.remove('sorteando');
  arena.querySelector('.confete')?.remove();
  copia.textContent = ''; textoTimes.hidden = true;
}

function monte() {
  const { lista, repetidos } = lerNomes(), antes = lugares();
  parar();
  resultado = null; fim = -Infinity; levar.hidden = true;
  for (const n of [...pecas.keys()]) if (!lista.includes(n)) pecas.delete(n);
  rotular(T('Sortear', 'Draw'));
  const sobram = linhas(equipes.value).length - Number(times.value);
  avisar(T(`${pessoas(lista.length)} no sorteio${repetidos ? ', sem contar os repetidos' : ''}`, `${pessoas(lista.length)} in the draw${repetidos ? ', not counting repeats' : ''}`)
    + (sobram > 0 ? T(`. ${sobram === 1 ? '1 nome de time fica' : `${sobram} nomes de time ficam`} de fora`, `. ${sobram} team ${sobram === 1 ? 'name is' : 'names are'} left out`) : ''));
  if (!lista.length) { palco.replaceChildren(Object.assign(criar('p', T('Escreva os nomes e eles aparecem aqui', 'Write the names and they show up here')), { className: 'vazia' })); return; }
  const quadro = Object.assign(criar('div'), { className: 'quadro monte' }), ul = criar('ul');
  ul.append(...lista.slice(0, MAX_PESSOAS).map((n, i) => peca(n, i)));
  quadro.append(ul);
  palco.replaceChildren(quadro);
  ajustar();
  if (calmo.matches) return;
  for (const [n, d] of lugares()) {
    const a = antes.get(n);
    if (a && (a.x !== d.x || a.y !== d.y)) pecas.get(n).animate([{ transform: levarDe(a, d) }, { transform: 'none' }], { duration: 350, easing: curva });
  }
}

function sortear() {
  if (rodada) return pular();
  if (performance.now() - fim < 400) return; // o segundo clique de um clique duplo não joga o resultado fora
  let p;
  try { p = lerPedido(); } catch (e) {
    if (!(e instanceof ErroDeUso)) throw e;
    monte(); avisar(e.message, e.campo); e.campo.focus();
    return;
  }
  const grupos = dividirDeNovo(p.lista, p.n, resultado?.map((t) => t.gente) ?? []), antes = lugares(), repete = resultado?.length === p.n; // o resultado nasce aqui; a animação só conta a história
  exibir(grupos, p.titulos);
  const centro = mostrarArena();
  if (calmo.matches) return concluir();
  arena.classList.add('sorteando');
  rotular(T('Ver o resultado', 'Show the result'));
  animar(grupos, antes, centro, repete);
}
/** Põe os times na tela, já no estado final. */
function exibir(grupos, titulos) {
  parar();
  resultado = grupos.map((g, i) => ({ titulo: titulos[i], gente: g }));
  avisar('');
  const quadro = Object.assign(criar('div'), { className: 'quadro times' });
  quadro.append(...grupos.map((g, i) => {
    const s = criar('section'), h = criar('h3', titulos[i]), ul = criar('ul');
    s.style.setProperty('--cor', CORES[i]);
    h.append(criar('span', pessoas(g.length)));
    ul.append(...g.map((n, k) => peca(n, i + k, i + 1)));
    s.append(h, ul);
    return s;
  }));
  levar.hidden = false;
  palco.replaceChildren(quadro);
  ajustar();
}

/** Traz a arena para a tela, se preciso, e devolve o meio da parte que ficará visível. */
function mostrarArena() {
  const r = arena.getBoundingClientRect(), tela = innerHeight;
  let topo = Math.max(r.top, 0), base = Math.min(r.bottom, tela);
  if (base - topo < Math.min(r.height, tela) * .7) {
    arena.scrollIntoView({ block: 'start', behavior: calmo.matches ? 'auto' : 'smooth' });
    topo = r.top; base = r.top + Math.min(r.height, tela - 12);
  }
  return { x: r.x + r.width / 2, y: (topo + base) / 2 };
}

/** Tempos em ms. As saídas dividem uma janela fixa, então a duração não cresce com a lista. */
const AGITA = 350, JUNTA = 700, SAI = 1250, JANELA = 800, VOO = 450, FIM = SAI + JANELA + VOO;
function animar(grupos, antes, centro, repete) {
  const anims = rodada = [], depois = lugares();
  const mexer = (e, quadros, opcoes) => anims.push(e.animate(quadros, { fill: 'backwards', ...opcoes }));
  const fila = []; // uma pessoa de cada time por vez
  for (let k = 0; grupos.some((g) => k < g.length); k++) for (const g of grupos) if (k < g.length) fila.push(g[k]);
  const total = fila.length, raio = Math.min(palco.clientWidth / 2 - 36, 24 * Math.sqrt(total) + 28 + (total <= 8 ? 24 : 0));

  if (!repete) palco.querySelectorAll('h3').forEach((h) => mexer(h, [{ opacity: 0 }, { opacity: 1 }], { delay: AGITA, duration: 350 }));
  fila.forEach((nome, k) => {
    const li = pecas.get(nome), [caixa, rotulo] = li.children, [cor, branco, velha] = caixa.children;
    const para = depois.get(nome), de = antes.get(nome) ?? para;
    const sai = SAI + (total > 1 ? JANELA * k / (total - 1) : 0), chega = sai + VOO;
    const naRoda = (t) => { // o monte gira enquanto espera, como um globo de sorteio
      const r = raio * Math.sqrt((k + .5) / total), a = k * 2.4 + (t - AGITA) / 150;
      return levarDe({ x: centro.x + r * Math.cos(a), y: centro.y + r * .7 * Math.sin(a) }, para, Math.min(1, (total <= 8 ? 100 : 72) / para.w));
    };
    const parado = levarDe(de, para), voo = [{ transform: parado, offset: 0 }, { transform: parado, offset: AGITA / chega, easing: 'cubic-bezier(.5, 0, .5, 1)' }];
    for (let t = JUNTA; t < sai; t += 50) voo.push({ transform: naRoda(t), offset: t / chega });
    voo.push({ transform: naRoda(sai), offset: sai / chega, easing: 'cubic-bezier(.45, 0, .2, 1)' }, { transform: 'none', offset: 1 });
    mexer(li, voo, { duration: chega });

    const passos = Math.round(chega / 90), giro = k % 2 ? 9 : -9;
    mexer(caixa, Array.from({ length: passos + 1 }, (_, i) => ({ transform: `rotate(${i && i < passos ? (i % 2 ? giro : -giro) : 0}deg)` })), { duration: chega });
    mexer(caixa, [{ transform: 'scale(1.16, .84)' }, { transform: 'scale(.94, 1.08)' }, { transform: 'none' }], { delay: chega, duration: 320, easing: 'ease-out', fill: 'none' });
    mexer(cor, [{ opacity: 0 }, { opacity: 1 }], { delay: chega - 50, duration: 50 });
    mexer(branco, [{ opacity: 1 }, { opacity: 0 }], { delay: chega - 30, duration: 90 });
    if (velha) mexer(velha, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
    mexer(rotulo, [{ opacity: 1 }, { opacity: 0, offset: 250 / (chega + 150) }, { opacity: 0, offset: chega / (chega + 150) }, { opacity: 1 }], { duration: chega + 150 });
  });
  dispatchEvent(new CustomEvent('sorteco:sorteio', { detail: fila.map((_, k) => (SAI + (total > 1 ? JANELA * k / (total - 1) : 0) + VOO) / 1000) })); // o som acompanha as chegadas
  const relogio = arena.animate([{ opacity: 1 }, { opacity: 1 }], FIM + 150);
  anims.push(relogio);
  relogio.finished.then(() => { if (rodada === anims) concluir(true); }, () => {}); // cancelar não é erro
}
function pular() {
  rodada.forEach((a) => a.finish());
  concluir(true);
}
function concluir(comFesta) {
  rodada = null; fim = performance.now();
  arena.classList.remove('sorteando');
  rotular(T('Sortear de novo', 'Draw again'));
  const total = resultado.reduce((s, t) => s + t.gente.length, 0);
  const visivel = criar('span', T(`Pronto, ${pessoas(total)} em ${resultado.length} times`, `Done, ${pessoas(total)} in ${resultado.length} teams`));
  visivel.setAttribute('aria-hidden', 'true'); // o leitor de tela recebe a versão completa, uma vez só
  recado.replaceChildren(visivel, Object.assign(criar('span', `${T('Times sorteados', 'Teams drawn')}. ${resultado.map((t) => `${t.titulo}: ${t.gente.join(', ')}`).join('. ')}.`), { className: 'so-leitor' }));
  if (comFesta && !calmo.matches) comemorar();
}

/** Um pulinho de cada dado e confete nas cores dos times, atrás dos nomes. Aqui o acaso é só enfeite. */
function comemorar() {
  const area = arena.getBoundingClientRect(), papel = criar('div');
  papel.className = 'confete'; papel.setAttribute('aria-hidden', 'true');
  arena.append(papel);
  const secoes = [...palco.querySelectorAll('section')], cada = Math.max(6, Math.round(48 / secoes.length));
  const entre = (a, b) => a + Math.random() * (b - a);
  secoes.forEach((s, i) => {
    const r = s.getBoundingClientRect();
    s.querySelectorAll('li div').forEach((d, k) => festa.push(d.animate([{ transform: 'none' }, { transform: 'translateY(-16px)', easing: 'ease-in' }, { transform: 'none' }], { delay: k * 40, duration: 380, easing: 'ease-out' })));
    for (let k = 0; k < cada; k++) {
      const c = criar('i'), x = entre(-.55, .55) * r.width, sobe = entre(60, 170), giro = entre(-540, 540);
      c.style.cssText = `background: ${CORES[i]}; left: ${r.x - area.x + r.width / 2}px; top: ${r.y - area.y + Math.min(r.height / 2, 200)}px`;
      papel.append(c);
      festa.push(c.animate([
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.15, .7, .4, 1)' },
        { transform: `translate(${x * .7}px, ${-sobe}px) rotate(${giro * .5}deg)`, opacity: 1, offset: .35, easing: 'cubic-bezier(.5, 0, .8, .6)' },
        { transform: `translate(${x}px, ${entre(120, 260)}px) rotate(${giro}deg)`, opacity: 0 },
      ], { duration: entre(1100, 1600) }));
    }
  });
  const minha = festa;
  Promise.allSettled(minha.map((a) => a.finished)).then(() => { if (festa === minha) { festa = []; papel.remove(); } });
}

let voltaCopiar = 0;
async function copiar() {
  const texto = resultado.map((t) => `${t.titulo} (${t.gente.length})\n${t.gente.join(', ')}`).join('\n\n'), deste = resultado;
  copia.textContent = '';
  let deu = true;
  try { await navigator.clipboard.writeText(texto); } catch { deu = false; } // sem permissão ou sem suporte
  if (resultado !== deste || rodada) return;
  textoTimes.hidden = deu;
  if (deu) { const b = $('copiar'); clearTimeout(voltaCopiar); b.textContent = T('Copiado', 'Copied'); b.classList.add('feito'); voltaCopiar = setTimeout(() => { b.textContent = T('Copiar times', 'Copy teams'); b.classList.remove('feito'); }, 1800); }
  copia.textContent = deu ? T('Times copiados. Agora é só colar na conversa.', 'Teams copied. Now just paste them in the chat.') : T('Não deu para copiar sozinho. O texto está selecionado aqui embaixo, é só copiar.', 'Couldn’t copy by itself. The text is selected below, just copy it.');
  if (!deu) { textoTimes.value = texto; textoTimes.focus(); textoTimes.select(); }
}

function limites() { $('menos').disabled = Number(times.value) <= MIN; $('mais').disabled = Number(times.value) >= MAX; }
function passo(d) { times.value = Math.min(MAX, Math.max(MIN, (Number(times.value) || MIN) + d)); limites(); monte(); }
$('menos').addEventListener('click', () => passo(-1));
$('mais').addEventListener('click', () => passo(1));
times.addEventListener('input', () => { limites(); monte(); });
nomes.addEventListener('input', monte);
/** O campo cresce com os nomes, e escrever um nome a mais já pede mais um time. */
let ditos = 0;
function lerEquipes() {
  const antes = ditos;
  ditos = linhas(equipes.value).length;
  equipes.rows = Math.min(MAX, Math.max(2, equipes.value.split('\n').length));
  if (ditos > antes && ditos > Number(times.value) && Number(times.value) < MAX) {
    times.value = Math.min(MAX, ditos); limites();
    times.dispatchEvent(new Event('change'));
  }
  monte();
}
equipes.addEventListener('input', lerEquipes);
$('form').addEventListener('submit', (e) => { e.preventDefault(); sortear(); });
palco.addEventListener('click', () => { if (rodada) pular(); });
$('copiar').addEventListener('click', copiar);
calmo.addEventListener('change', () => { if (rodada) pular(); });
let largura = innerWidth;
for (const ev of ['resize', 'sorteco:pagina']) addEventListener(ev, () => { // só a largura importa: no celular, a altura muda a cada rolagem
  if (innerWidth === largura || !arena.offsetParent) return; // em outra página do site, espera voltar
  largura = innerWidth;
  if (rodada) pular();
  ajustar();
});
document.fonts.ready.then(() => { if (!rodada) ajustar(); });
// ao trocar de idioma, a lista e o resultado vão junto; os nomes padrão dos times mudam com a página
const MALA = 'sorteco:lista';
addEventListener('sorteco:idioma', () => { try { sessionStorage.setItem(MALA, JSON.stringify({ nomes: nomes.value, times: times.value, equipes: equipes.value, grupos: resultado?.map((t) => t.gente) })); } catch { /* sem armazenamento, começa do zero */ } });
let mala = null;
try { mala = JSON.parse(sessionStorage.getItem(MALA)); sessionStorage.removeItem(MALA); } catch { /* idem */ }
if (mala) { nomes.value = mala.nomes; times.value = mala.times; equipes.value = mala.equipes; ditos = linhas(mala.equipes).length; } // ditos: nomes que já estavam lá não pedem mais times
limites();
lerEquipes();
if (mala?.grupos) try { exibir(mala.grupos, lerPedido().titulos); concluir(); } catch (e) { if (!(e instanceof ErroDeUso)) throw e; monte(); }
CORES.forEach((_, i) => { new Image().src = `/img/dado-${i + 1}.webp`; }); // já deixa os times carregados
