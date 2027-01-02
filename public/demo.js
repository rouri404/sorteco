// O Discord de exemplo: os mesmos passos e textos do bot, com pessoas inventadas. Nada se mexe até alguém clicar.
import { dividirDeNovo } from './sorteio.js?v=11';

// O bot responde no idioma do Discord de quem usa; aqui, no da página.
const en = document.documentElement.lang === 'en', T = (pt, ingles) => (en ? ingles : pt);

const raiz = document.getElementById('demo'), calmo = matchMedia('(prefers-reduced-motion: reduce)');
const CALLS = T(['Sala geral', 'Sala 2', 'Sala 3', 'Sala 4'], ['Lounge', 'Room 2', 'Room 3', 'Room 4']);
const GENTE = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu', 'Fê', 'Gabi'];
/** Dado e fundo de cada foto. Coral e amarelo ficam de fora: são as cores dos times. */
const FOTOS = [[6, '#ffdceb'], [5, '#d3ecfd'], [8, '#ffe6cf'], [3, '#c9f1ed'], [9, '#e0e3fb'], [7, '#e4f3cd'], [4, '#e2d9ff']];
const TRACOS = {
  som: 'M4 9v6h4l5 4V5L8 9zM17 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13', canal: 'M10 3 8 21M16 3l-2 18M4 8.5h17M3 15.5h17', seta: 'M5 9l7 7 7-7', xis: 'M6 6l12 12M18 6 6 18',
  olho: 'M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', certo: 'M5 12.5l4.5 4.5L19 7.5',
};

const el = (tag, props = {}, ...filhos) => { const { dados, ...resto } = props, e = Object.assign(document.createElement(tag), resto); Object.assign(e.dataset, dados); e.append(...filhos.flat().filter((f) => f != null)); return e; };
const traco = (nome) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${TRACOS[nome]}"/>`; return s; };
const emoji = (nome) => el('img', { className: 'dc-e', src: `/img/emoji/${nome}.webp`, width: 22, height: 22, alt: '' });
const foto = (nome) => { const [dado, fundo] = FOTOS[GENTE.indexOf(nome)], f = el('span', { className: 'dc-foto' }, emoji(`time_${dado}`)); f.style.background = fundo; return f; };
const mencao = (nome) => el('span', { className: 'dc-m' }, `@${nome}`);
const entre = (lista, meio) => lista.flatMap((x, i) => (i ? [meio, x] : [x]));
const espera = (ms) => new Promise((r) => setTimeout(r, calmo.matches ? 0 : ms));
const soa = (tipo, quantos = 0) => dispatchEvent(new CustomEvent('sorteco:demo', { detail: { tipo, quantos } }));
const ultimo = (lista) => lista[lista.length - 1];

const onde = new Map(GENTE.map((n) => [n, 0]));
const linhasDeGente = new Map(GENTE.map((n) => [n, el('li', {}, foto(n), n)]));
const calls = CALLS.map((nome) => el('section', {}, el('p', {}, traco('som'), nome), el('ul', { ariaLabel: T(`Quem está em ${nome}`, `Who is in ${nome}`) })));
const canal = el('div', { className: 'dc-msgs' }), leitor = el('p', { className: 'dc-leitor', role: 'status' });
let ocupado = false;

/* ---------- calls: cada pessoa desliza da call onde estava até a nova ---------- */
function acomodar() { calls.forEach((c, i) => c.lastChild.replaceChildren(...GENTE.filter((n) => onde.get(n) === i).map((n) => linhasDeGente.get(n)))); }
/** `idas`: [nome, call]. Só transform, para não pesar; quem viaja passa por cima dos outros. */
async function viajar(idas) {
  const saem = idas.filter(([n, para]) => onde.get(n) !== para), pecas = [...calls.map((c) => c.firstChild), ...linhasDeGente.values()];
  if (!saem.length) return;
  const antes = pecas.map((p) => p.getBoundingClientRect());
  for (const [n, para] of saem) onde.set(n, para);
  acomodar();
  soa('mover', saem.length);
  if (calmo.matches) return;
  const vez = new Map(saem.map(([n], i) => [linhasDeGente.get(n), i]));
  await Promise.allSettled(pecas.map((p, i) => {
    const agora = p.getBoundingClientRect(), x = antes[i].x - agora.x, y = antes[i].y - agora.y, k = vez.get(p);
    if (!x && !y) return null;
    const viaja = k !== undefined;
    p.classList.toggle('viaja', viaja);
    const a = p.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: viaja ? 560 : 420, delay: viaja ? k * 70 : 0, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
    return a.finished.finally(() => p.classList.remove('viaja'));
  }));
}

/* ---------- mensagens ---------- */
const botao = (texto, tipo, diz, acao, icone) => el('button', { type: 'button', className: `dc-bt ${tipo}`, dados: { diz }, onclick: (e) => usar(e, acao) }, icone && emoji(icone), el('span', {}, texto));
/** Enquanto o bot trabalha, o Discord troca o texto do botão por três pontinhos. */
async function usar(e, acao) {
  if (ocupado) return;
  const b = e.currentTarget, teclado = e.detail === 0;
  ocupado = true; b.classList.add('pensa'); b.setAttribute('aria-busy', 'true');
  await espera(420);
  try { const nova = await acao(); if (teclado) nova?.querySelector('.dc-bt')?.focus({ preventScroll: true }); }
  finally { ocupado = false; b.classList.remove('pensa'); b.removeAttribute('aria-busy'); }
}
const descer = (suave = true) => canal.scrollTo({ top: canal.scrollHeight, behavior: suave && !calmo.matches ? 'smooth' : 'auto' });

function moldura(m, ...corpo) {
  const hora = m.hora.toLocaleTimeString(T('pt-BR', 'en-US'), { hour: '2-digit', minute: '2-digit' });
  return el('div', { className: `dc-msg${m.privada ? ' privada' : ''}` },
    el('div', { className: 'dc-usou' }, ...(m.comando ? [foto('Ana'), el('span', {}, 'Ana'), T('usou', 'used'), el('code', {}, T('/sortear', '/draw'))] : [el('img', { src: '/sorteco.png', width: 16, height: 16, alt: '' }), el('span', { className: 'dc-app' }, 'APP'), 'Sorteco'])),
    el('img', { className: 'dc-perfil', src: '/sorteco.png', width: 40, height: 40, alt: '' }),
    el('div', { className: 'dc-quem' }, el('b', {}, 'Sorteco'), el('span', { className: 'dc-app' }, 'APP'), el('time', {}, hora)),
    ...corpo, m.editada ? el('div', { className: 'dc-ed' }, T('(editado)', '(edited)')) : null);
}
/** Publica uma mensagem ou troca o conteúdo da que já existe, como o bot faz. */
function mostrar(m, corpo) {
  const nova = moldura(m, ...corpo), velha = m.peca, embaixo = canal.scrollHeight - canal.scrollTop - canal.clientHeight < 80;
  m.peca = nova;
  if (velha) velha.replaceWith(nova);
  else { canal.append(nova); while (canal.children.length > 6) canal.firstChild.remove(); if (!calmo.matches && canal.children.length > 1) nova.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.22, 1, .36, 1)' }); }
  if (!velha || embaixo) descer(canal.children.length > 1);
  dispatchEvent(new Event('sorteco:tela')); // o ponteiro da página confere o que ficou embaixo dele
  return nova;
}
function avisar(texto) {
  const m = { hora: new Date(), privada: true };
  leitor.textContent = texto;
  return mostrar(m, [el('div', {}, texto), el('div', { className: 'dc-so' }, traco('olho'), T('Só você pode ver esta mensagem •', 'Only you can see this •'), el('button', { type: 'button', dados: { diz: T('some com o aviso', 'hides the notice') }, onclick: () => m.peca.remove() }, T('Ignorar mensagem', 'Dismiss message')))]);
}

/* ---------- menus do painel ---------- */
let aberto = null;
function fechar(foco) { if (!aberto) return; const { caixa, topo, aoFechar } = aberto; aberto = null; caixa.classList.remove('aberta'); topo.setAttribute('aria-expanded', 'false'); if (foco) topo.focus({ preventScroll: true }); aoFechar?.(); }
function menu(rotulo, diz, conteudo, itens, { varios, aoFechar } = {}) {
  const topo = el('button', { type: 'button', className: 'dc-topo', ariaLabel: rotulo, dados: { diz } }), lista = el('div', { className: 'dc-lista', role: 'listbox', ariaLabel: rotulo, ariaMultiSelectable: varios ? 'true' : 'false' }, itens);
  const caixa = el('div', { className: 'dc-menu' }, topo, conteudo, traco('seta'), lista);
  topo.setAttribute('aria-expanded', 'false'); topo.setAttribute('aria-haspopup', 'listbox');
  topo.onclick = () => { const era = aberto?.caixa === caixa; fechar(); if (era || ocupado) return; aberto = { caixa, topo, aoFechar }; caixa.classList.add('aberta'); topo.setAttribute('aria-expanded', 'true');
    lista.classList.toggle('cima', canal.getBoundingClientRect().bottom - caixa.getBoundingClientRect().bottom < lista.offsetHeight + 8); (itens.find((i) => i.ariaSelected === 'true') ?? itens[0]).focus({ preventScroll: true }); };
  lista.onkeydown = (e) => { const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!passo) return; e.preventDefault(); itens[(itens.indexOf(document.activeElement) + passo + itens.length) % itens.length].focus(); };
  return caixa;
}
addEventListener('click', (e) => { if (aberto && !e.composedPath().includes(aberto.caixa)) fechar(); });
raiz.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto) { e.stopPropagation(); fechar(true); } });
const opcao = (marcada, diz, ...dentro) => { const o = el('button', { type: 'button', ariaSelected: String(marcada), dados: { diz } }, ...dentro); o.setAttribute('role', 'option'); return o; };

/* ---------- painel ---------- */
function painel(m) {
  const jogam = GENTE.filter((n) => !m.fora.has(n)), n = jogam.length;
  const refaz = (seletor) => { painel(m); if (seletor) m.peca.querySelector(seletor)?.focus({ preventScroll: true }); };
  const texto = el('div', { className: 'dc-texto' });
  const resumo = () => {
    const vao = GENTE.filter((p) => !m.fora.has(p));
    texto.replaceChildren(el('div', { className: 'dc-t3' }, T('Bora sortear os times?', 'Ready to draw the teams?')), el('b', {}, T(`${vao.length} ${vao.length === 1 ? 'pessoa' : 'pessoas'} no sorteio`, `${vao.length} ${vao.length === 1 ? 'person' : 'people'} in the draw`)), el('br'), ...(vao.length ? entre(vao.map(mencao), ', ') : [T('Ninguém ainda. Escolha uma call ou adicione pessoas.', 'Nobody yet. Choose a voice channel or add people.')]),
      ...(m.fora.size ? [el('div', { className: 'dc-fora' }, el('b', {}, T('Não vão jogar: ', 'Not playing: ')), ...entre(GENTE.filter((p) => m.fora.has(p)).map(mencao), ', '))] : []));
  };
  resumo();
  const fichas = el('span', { className: 'dc-fichas' }, jogam.length ? jogam.map((p) => el('span', { className: 'dc-ficha' }, foto(p), p, el('button', { type: 'button', ariaLabel: T(`Tirar ${p}`, `Remove ${p}`), dados: { diz: T(`${p} só assiste`, `${p} just watches`) }, onclick: () => { if (ocupado) return; m.fora.add(p); fechar(); refaz('.dc-topo'); } }, traco('xis')))) : el('span', { className: 'dc-vazio' }, T('Quem vai jogar', 'Who’s playing')));
  const pessoas = GENTE.map((p) => { const o = opcao(!m.fora.has(p), '', foto(p), p, el('i', {}, traco('certo'))); o.onclick = () => { const fica = m.fora.has(p); if (fica) m.fora.delete(p); else m.fora.add(p); o.ariaSelected = String(fica); resumo(); }; return o; });
  const quantos = [2, 3, 4].map((q) => { const o = opcao(q === m.times, '', `${q} ${T('times', 'teams')}`); o.onclick = () => { m.times = q; fechar(); refaz('.dc-menu.times .dc-topo'); }; return o; });
  const quem = menu(T(`Quem vai jogar, ${n} de ${GENTE.length}`, `Who plays, ${n} of ${GENTE.length}`), T('escolhe quem joga', 'picks who plays'), fichas, pessoas, { varios: true, aoFechar: () => { const foco = m.peca.contains(document.activeElement) && document.activeElement.matches('.dc-topo'); refaz(foco && '.dc-topo'); } });
  const times = menu(T(`Quantos times, ${m.times} agora`, `How many teams, ${m.times} now`), T('muda quantos times', 'changes how many teams'), el('span', { className: 'dc-valor' }, `${m.times} ${T('times', 'teams')}`), quantos);
  times.classList.add('times');
  return mostrar(m, [
    el('div', { className: 'dc-cartao coral' }, texto,
      el('div', { className: 'dc-campo' }, el('b', {}, T('Times', 'Teams')), Array.from({ length: m.times }, (_, i) => el('span', {}, emoji(`time_${i + 1}`), ` ${T('Time', 'Team')} ${i + 1}`))),
      el('div', { className: 'dc-pe' }, T('Quem abriu o painel e quem está na call podem mexer.', 'Whoever opened the panel and anyone in the voice channel can change it.'))),
    quem, times,
    el('div', { className: 'dc-acoes' }, botao(T('Sortear', 'Draw'), 'verde', T('embaralha todo mundo', 'shuffles everyone'), () => (m.antes ? sortear(m) : sortear(m, m)), 'dado'),
      m.antes ? botao(T('Cancelar', 'Cancel'), 'vermelho', T('volta para os times', 'back to the teams'), () => voltar(m), 'cancelar') : null),
  ]);
}

/* ---------- resultado ---------- */
/** O painel vira o resultado; sortear de novo publica outro e mantém o anterior à vista, sem botões. */
function sortear(de, m = { times: de.times, fora: new Set(de.fora), hora: new Date() }) {
  const jogam = GENTE.filter((n) => !de.fora.has(n)), faltam = de.times - jogam.length;
  if (faltam > 0) return avisar(T(`${faltam === 1 ? 'Falta 1 pessoa' : `Faltam ${faltam} pessoas`} para sortear ${de.times} times.`, `You need ${faltam} more ${faltam === 1 ? 'person' : 'people'} to draw ${de.times} teams.`));
  m.grupos = dividirDeNovo(jogam, de.times, (de.antes ?? de).grupos ?? []);
  // só o resultado mais recente tem botões; o anterior fica como registro
  if (de.antes) { de.antes.velho = true; voltar(de); } else if (m !== de) { de.velho = true; resultado(de); }
  m.separados = false; m.editada = m === de;
  const peca = resultado(m);
  if (!calmo.matches) peca.querySelectorAll('.dc-time .dc-m').forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: 60 + i * 45, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }));
  leitor.textContent = `${T('Times sorteados', 'Teams drawn')}. ${m.grupos.map((g, i) => `${T('Time', 'Team')} ${i + 1}: ${g.join(', ')}`).join('. ')}.`;
  soa('sorteio');
  return peca;
}
async function mover(m, separar) {
  await viajar(m.grupos.flatMap((g, i) => g.map((n) => [n, separar ? i : 0])));
  m.separados = separar; m.editada = true;
  leitor.textContent = separar ? `${T('Times separados', 'Teams split up')}. ${m.grupos.map((_, i) => `${T('Time', 'Team')} ${i + 1}: ${CALLS[i]}`).join(', ')}.` : T(`Todo mundo de volta em ${CALLS[0]}.`, `Everyone is back in ${CALLS[0]}.`);
  return resultado(m);
}
/** Ajustar troca o resultado pelo painel na mesma mensagem; voltar desfaz isso. */
function ajustar(m) { return painel({ times: m.times, fora: new Set(m.fora), hora: m.hora, comando: m.comando, peca: m.peca, editada: true, antes: m }); }
function voltar(m) { m.antes.peca = m.peca; m.antes.editada = true; return resultado(m.antes); }
function resultado(m) {
  return mostrar(m, [
    el('div', { className: 'dc-cartao amarelo' },
      el('div', { className: 'dc-t1' }, emoji('sorteco_feliz'), T(' Times sorteados!', ' Teams drawn!')),
      el('div', { className: 'dc-times' }, m.grupos.map((g, i) => el('div', { className: 'dc-time' }, el('b', {}, emoji(`time_${i + 1}`), ` ${T('Time', 'Team')} ${i + 1} (${g.length})`),
        m.separados ? el('div', {}, el('span', { className: 'dc-m sala' }, traco('som'), CALLS[i])) : null, g.map((n) => el('div', {}, mencao(n)))))),
      el('img', { className: 'dc-imagem', src: '/img/resultado.webp', width: 864, height: 216, alt: '' }),
      el('div', { className: 'dc-pe' }, T('Sorteado por Ana', 'Drawn by Ana'))),
    m.velho ? null : el('div', { className: 'dc-acoes' }, botao(T('Sortear de novo', 'Draw again'), 'azul', T('embaralha outra vez', 'shuffles again'), () => sortear(m), 'dado'),
      m.separados ? null : botao(T('Mover para as calls', 'Move to voice channels'), 'cinza', T('separa os times', 'splits the teams up'), () => mover(m, true), 'mover'),
      [...onde.values()].some(Boolean) ? botao(T('Juntar todos', 'Bring everyone back'), 'cinza', T('traz todo mundo de volta', 'brings everyone back'), () => mover(m, false), 'juntar') : null,
      botao(T('Ajustar', 'Adjust'), 'cinza', T('muda quem joga', 'changes who plays'), () => ajustar(m), 'ajustar')),
  ]);
}

raiz.replaceChildren(
  el('div', { className: 'dc-calls' }, calls),
  el('div', { className: 'dc-canal' }, el('div', { className: 'dc-nome' }, traco('canal'), T('sorteio', 'teams')), canal), leitor);
acomodar();
painel({ times: 2, fora: new Set(), comando: true, hora: new Date() });

// um único aceno do botão, na primeira vez que ele aparece
const olho = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return;
  olho.disconnect();
  if (!calmo.matches) canal.querySelector('.dc-bt.verde')?.classList.add('acena');
}, { threshold: .7 });
olho.observe(raiz);
