// O mesmo sorteio do bot: lista embaralhada por inteiro e times com no máximo 1 pessoa de diferença.
const MIN = 2, MAX = 10, MAX_PESSOAS = 25, MAX_NOME = 32, MAX_TIME = 50;
const CORES = ['#ff5a4c', '#ffc21a', '#1fb8ae', '#7a5be0', '#4fb4f0', '#ff86b8', '#8cc63f', '#ff8a2b', '#6478e0', '#b9774f'];
const $ = (id) => document.getElementById(id);
const arena = $('arena'), nomes = $('nomes'), times = $('times'), equipes = $('equipes'), recado = $('recado'), botao = $('sortear');
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

class ErroDeUso extends Error { constructor(texto, campo) { super(texto); this.campo = campo; } }
const chave = (s) => s.normalize('NFC').toLocaleLowerCase('pt-BR');
const linhas = (s) => s.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
const pessoas = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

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

function lerNomes() {
  const mapa = new Map(), todos = linhas(nomes.value);
  for (const n of todos) if (!mapa.has(chave(n))) mapa.set(chave(n), n);
  return { lista: [...mapa.values()], repetidos: todos.length - mapa.size };
}
function lerPedido() {
  const { lista } = lerNomes(), n = Number(times.value);
  if (!Number.isInteger(n) || n < MIN || n > MAX) throw new ErroDeUso(`Escolha de ${MIN} a ${MAX} times`, times);
  if (lista.some((p) => [...p].length > MAX_NOME)) throw new ErroDeUso(`Cada nome pode ter até ${MAX_NOME} caracteres`, nomes);
  if (lista.length > MAX_PESSOAS) throw new ErroDeUso(`Dá para escrever até ${MAX_PESSOAS} nomes`, nomes);
  const faltam = n - lista.length;
  if (faltam > 0) throw new ErroDeUso(`${faltam === 1 ? 'Falta 1 pessoa' : `Faltam ${faltam} pessoas`} para sortear ${n} times`, nomes);
  const dados = linhas(equipes.value), titulos = Array.from({ length: n }, (_, i) => dados[i] ?? `Time ${i + 1}`);
  if (titulos.some((t) => [...t].length > MAX_TIME)) throw new ErroDeUso(`Cada nome de time pode ter até ${MAX_TIME} caracteres`, equipes);
  if (new Set(titulos.map(chave)).size < n) throw new ErroDeUso('Dois times estão com o mesmo nome', equipes);
  return { lista, n, titulos };
}

const criar = (tag, texto) => { const e = document.createElement(tag); if (texto != null) e.textContent = texto; return e; };
const figura = (i) => Object.assign(new Image(210, 190), { src: `img/dado-${i}.webp`, alt: '' });
const pecas = new Map(); // o mesmo dadinho acompanha a pessoa do monte até o time

function peca(nome) {
  let li = pecas.get(nome);
  if (!li) {
    li = criar('li');
    const caixa = criar('div');
    caixa.append(figura(0));
    li.append(caixa, nome);
    pecas.set(nome, li);
  }
  return li;
}
function pintar(li, i) {
  const caixa = li.firstChild, antiga = caixa.lastChild;
  [...caixa.children].slice(0, -1).forEach((x) => x.remove());
  if (antiga.src.endsWith(`dado-${i}.webp`)) return;
  const nova = figura(i);
  nova.style.opacity = 0;
  caixa.append(nova);
  nova.getBoundingClientRect(); // fixa o ponto de partida da transição
  nova.style.opacity = 1; antiga.style.opacity = 0;
}
/** Muda o conteúdo da arena e leva cada dadinho do lugar antigo ao novo. */
function mover(montar) {
  const antes = new Map([...pecas].filter(([, li]) => li.isConnected).map(([n, li]) => [n, li.getBoundingClientRect()]));
  montar();
  if (calmo.matches) return;
  let k = 0;
  for (const [n, li] of pecas) {
    const a = antes.get(n);
    if (!a || !li.isConnected) continue;
    const d = li.getBoundingClientRect(), x = a.x + a.width / 2 - d.x - d.width / 2, y = a.y - d.y;
    if (x || y) li.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 500, delay: Math.min(k++, 12) * 30, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
  }
}

function avisar(texto, campo) {
  recado.textContent = texto;
  recado.classList.toggle('erro', !!campo);
  for (const c of [nomes, times, equipes]) c.toggleAttribute('aria-invalid', false);
  campo?.setAttribute('aria-invalid', 'true');
}
function monte() {
  const { lista, repetidos } = lerNomes();
  mover(() => {
    arena.className = `arena monte${lista.length <= 12 ? ' poucos' : ''}`;
    for (const n of [...pecas.keys()]) if (!lista.includes(n)) pecas.delete(n);
    const ul = criar('ul');
    lista.slice(0, MAX_PESSOAS).forEach((n) => { const li = peca(n); pintar(li, 0); ul.append(li); });
    arena.replaceChildren(lista.length ? ul : Object.assign(criar('p', 'Escreva os nomes e eles aparecem aqui'), { className: 'vazia' }));
  });
  botao.textContent = 'Sortear';
  avisar(`${pessoas(lista.length)} no sorteio${repetidos ? ', sem contar os repetidos' : ''}`);
}
function sortear() {
  let p;
  try { p = lerPedido(); } catch (e) {
    if (!(e instanceof ErroDeUso)) throw e;
    monte(); avisar(e.message, e.campo); e.campo.focus();
    return;
  }
  const grupos = dividir(p.lista, p.n);
  mover(() => {
    arena.className = `arena times${p.lista.length <= 12 && p.n <= 4 ? ' poucos' : ''}`;
    arena.style.setProperty('--colunas', p.n === 2 || p.n === 4 ? 2 : 3);
    arena.replaceChildren(...grupos.map((g, i) => {
      const s = criar('section'), h = criar('h3', p.titulos[i]), ul = criar('ul');
      s.style.setProperty('--cor', CORES[i]);
      h.append(criar('span', pessoas(g.length)));
      s.append(h, ul);
      g.forEach((n) => ul.append(peca(n)));
      return s;
    }));
    grupos.forEach((g, i) => g.forEach((n) => pintar(peca(n), i + 1)));
  });
  botao.textContent = 'Sortear de novo';
  avisar(`Pronto: ${grupos.map((g, i) => `${p.titulos[i]} com ${g.length}`).join(', ')}`);
  const r = arena.getBoundingClientRect();
  if (r.top > innerHeight - 200) arena.scrollIntoView({ block: 'start', behavior: calmo.matches ? 'auto' : 'smooth' });
}

function limites() { $('menos').disabled = Number(times.value) <= MIN; $('mais').disabled = Number(times.value) >= MAX; }
function passo(d) { times.value = Math.min(MAX, Math.max(MIN, (Number(times.value) || MIN) + d)); limites(); monte(); }
$('menos').addEventListener('click', () => passo(-1));
$('mais').addEventListener('click', () => passo(1));
times.addEventListener('input', () => { limites(); monte(); });
nomes.addEventListener('input', monte);
equipes.addEventListener('input', () => { if (arena.classList.contains('times')) monte(); });
$('form').addEventListener('submit', (e) => { e.preventDefault(); sortear(); });
limites();
monte();
CORES.forEach((_, i) => { new Image().src = `img/dado-${i + 1}.webp`; }); // já deixa os times carregados
