import type { Call } from './calls.js';
import { participantes, type Estado } from './estado.js';
import { ErroDeUso, lerNomesLivres, linhas, MAX_TIMES, MIN_TIMES, nomesDosTimes } from './sorteio.js';

const MAX_IDS = 25; // o mesmo limite dos menus do painel
const MENCAO = /<@!?(\d{17,20})>/g;

/** Vírgula, ponto e vírgula e quebra de linha separam os itens; menções podem vir grudadas. */
function ler(texto: string) {
  const ids = [...new Set([...texto.matchAll(MENCAO)].map((m) => m[1]!))];
  const soltos = linhas(texto.replace(MENCAO, '\n').replace(/[,;]/g, '\n')).map((s) => s.replace(/^@\s*/, '')).filter(Boolean);
  return { ids, soltos };
}

export function lerTimes(valor: unknown): number {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < MIN_TIMES || n > MAX_TIMES) throw new ErroDeUso('Quantidade de times inválida.');
  return n;
}

/**
 * Passa as opções do comando para o estado. Aproveita tudo o que der e devolve o resto em palavras:
 * `problemas` impedem o sorteio direto, e o painel abre para corrigir; `recados` só avisam.
 */
export function aplicarPedido(opcoes: { name: string; value?: unknown }[], e: Estado, calls: Call[]) {
  const problemas: string[] = [], recados: string[] = [];
  const opcao = (nome: string) => opcoes.find((o) => o.name === nome)?.value;
  const texto = (nome: string) => String(opcao(nome) ?? '');
  const tentar = (f: () => void) => { try { f(); } catch (erro) { if (!(erro instanceof ErroDeUso)) throw erro; problemas.push(erro.message); } };
  const marcados = (nome: string) => {
    const { ids, soltos } = ler(texto(nome));
    if (soltos.length) problemas.push(`Em **${nome}**, marque cada pessoa com @. Não reconheci: ${soltos.join(', ').replace(/[\\*_~`|<>[\]()#@:]/g, '\\$&').slice(0, 200)}.`);
    if (ids.length > MAX_IDS) problemas.push(`Em **${nome}**, cabem até ${MAX_IDS} pessoas.`);
    return ids.slice(0, MAX_IDS);
  };

  const nomes = ler(texto('nomes')).soltos;
  if (opcao('times') !== undefined) tentar(() => { e.times = lerTimes(opcao('times')); });
  else if (nomes.length) e.times = Math.min(MAX_TIMES, Math.max(MIN_TIMES, nomes.length)); // dois nomes, dois times
  if (nomes.length) tentar(() => {
    nomesDosTimes(nomes, e.times);
    if (nomes.length > e.times) recados.push(`Usei só os ${e.times} primeiros nomes, um para cada time.`);
    e.nomes = nomes.slice(0, e.times);
  });

  if (opcao('call') !== undefined) {
    const call = calls.find((c) => c.id === opcao('call'));
    e.call = call?.id ?? null;
    e.naCall = call?.pessoas ?? [];
    if (!call) problemas.push('Não vi ninguém na call que você escolheu.');
  }

  const entram = ler(texto('adicionar'));
  if (entram.soltos.some((s) => /^<@&\d+>$/.test(s))) {
    problemas.push('Em **adicionar**, marque as pessoas uma a uma. Cargos não funcionam.');
    entram.soltos = entram.soltos.filter((s) => !/^<@&\d+>$/.test(s));
  }
  if (entram.ids.length > MAX_IDS) problemas.push(`Em **adicionar**, cabem até ${MAX_IDS} pessoas.`);
  e.extras = entram.ids.slice(0, MAX_IDS).filter((id) => !e.naCall.includes(id));
  tentar(() => {
    const { nomes: livres, repetidos } = lerNomesLivres(entram.soltos.join('\n'));
    e.livres = livres;
    if (repetidos.length) recados.push('Tirei os nomes repetidos da lista.');
  });

  e.fora = marcados('fora');
  e.extras = e.extras.filter((id) => !e.fora.includes(id));

  if (opcao('separar') !== undefined) {
    const jogam = new Set(participantes(e).flatMap((p) => ('id' in p ? [p.id] : []))), pedidos = marcados('separar');
    e.separados = pedidos.filter((id) => jogam.has(id));
    if (e.separados.length < pedidos.length) problemas.push('Só dá para separar quem está no sorteio.');
    else if (pedidos.length < 2) problemas.push('Em **separar**, marque pelo menos 2 pessoas.');
    if (e.separados.length === 1) e.separados = [];
    if (e.separados.length > e.times) recados.push('Você separou mais pessoas que times, então algumas caíram juntas.');
  }
  return { problemas, recados };
}
