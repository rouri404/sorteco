import type { Call } from './calls.js';
import { EMOJIS } from './emojis.js';
import { callNoMenu, guardar, participantes, gruposDe, separadosNoJogo, site, type Antes, type Estado, type Mudanca, type Pessoa } from './estado.js';
import { MAX_TIMES, MIN_TIMES, nomesDosTimes } from './sorteio.js';

/** A cor do painel. O resultado é amarelo. */
export const CORAL = 0xf0503f;
const AMARELO = 0xf5b21a;
export const SEM_CALL = 'nenhuma';
export const ASSINATURA = 'Sorteado por ';
export interface Opcao { label: string; value: string; default?: boolean }

const plural = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
export const escapar = (s: string) => s.replace(/[\\*_~`|<>[\]()#@:]/g, '\\$&');
const mostrar = (p: Pessoa) => ('id' in p ? `<@${p.id}>` : escapar(p.nome));
const cortar = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
const linha = (...components: object[]) => ({ type: 1, components });
type Emoji = keyof typeof EMOJIS;
/** Um ícone ainda não enviado ao Discord não tem ID, e um ID inválido faria a mensagem ser recusada: o botão sai só com o texto. */
const botao = (custom_id: string, label: string, style: number, emoji: string) => {
  const id = (EMOJIS as Record<string, string>)[emoji];
  return { type: 2, custom_id, label, style, ...(id && { emoji: { id, name: emoji } }) };
};
const cancelar = () => botao('cancelar', 'Cancelar', 4, 'cancelar');
const icone = (nome: Emoji) => `<:${nome}:${EMOJIS[nome]}> `;
/** Um dadinho por time, na mesma ordem de cores do site. */
const doTime = (i: number) => icone(`time_${i + 1}` as Emoji);
/** Cada emoji ocupa uns 30 caracteres: se o texto passar do limite do Discord, sai sem eles. */
const comEmojis = (texto: string, max: number) => (texto.length <= max ? texto : cortar(texto.replace(/<:\w+:\d+> /g, ''), max));
const padrao = (ids: string[]) => ids.map((id) => ({ id, type: 'user' }));

export function opcoesDeCall(calls: Call[]): Opcao[] {
  return [
    ...calls.slice(0, 24).map((c) => ({ label: cortar(`${c.nome} (${c.pessoas.length})`, 100), value: c.id })),
    { label: 'Nenhuma call: só quem eu adicionar', value: SEM_CALL },
  ];
}

export function painel(e: Estado, opcoes: Opcao[]) {
  const pessoas = participantes(e);
  const nomes = Array.from({ length: e.times }, (_, i) => e.nomes[i] ?? `Time ${i + 1}`);
  const lista = pessoas.length ? pessoas.map(mostrar).join(', ') : 'Ninguém ainda. Escolha uma call ou adicione pessoas.';
  const fora = e.fora.length ? `\n\n**Não vão jogar:** ${e.fora.map((id) => `<@${id}>`).join(', ')}` : '';
  const separados = separadosNoJogo(e);
  const espalhar = separados.length ? `\n\n**Separados entre os times:** ${separados.map((id) => `<@${id}>`).join(', ')}${separados.length > e.times ? '\nSão mais pessoas que times, então algumas vão cair juntas.' : ''}` : '';
  const atual = e.call ?? SEM_CALL;
  const todos = callNoMenu(e);
  const marcados = todos ? pessoas.flatMap((p) => ('id' in p ? [p.id] : [])) : e.extras;
  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      url: guardar({ ...e, grupos: [] }), // sem título no cartão, o endereço não aparece
      color: CORAL,
      description: cortar(`### Bora sortear os times?\n**${plural(pessoas.length)} no sorteio**\n${lista}${fora}${espalhar}`, 4000),
      fields: [{ name: 'Times', value: comEmojis(nomes.map((n, i) => doTime(i) + escapar(n)).join('\u2003'), 1024) }],
      footer: { text: 'Alguém não está no servidor? Use Adicionar nome.\nQuem abriu o painel e quem está na call podem mexer.' },
    }],
    components: [
      linha({ type: 3, custom_id: 'call', placeholder: 'Escolha a call', options: opcoes.map((o) => ({ label: o.label, value: o.value, default: o.value === atual })) }),
      linha({ type: 5, custom_id: 'extras', placeholder: todos ? 'Quem vai jogar' : 'Adicionar membros do servidor', min_values: 0, max_values: 25, default_values: padrao(marcados) }),
      linha({ type: 3, custom_id: 'times', options: Array.from({ length: MAX_TIMES - MIN_TIMES + 1 }, (_, i) => ({ label: `${i + MIN_TIMES} times`, value: String(i + MIN_TIMES), default: i + MIN_TIMES === e.times })) }),
      linha(botao('sortear', 'Sortear', 3, 'dado'), botao('livres', 'Adicionar nome', 2, 'adicionar'), botao('nomes', 'Nomes dos times', 2, 'nomes'), botao('separar', 'Separar', 2, 'separar'), ...(todos ? [cancelar()] : [])),
      ...(todos ? [] : [linha(botao('fora', 'Quem não joga', 2, 'sorteco_dorme'), cancelar())]), // cabem 5 botões por linha
    ],
  };
}

/** Um time por coluna e um nome por linha, para cada um se achar de relance. Com muita gente, os nomes voltam a ficar em texto corrido. */
const MUITA_GENTE = 30;

/** Mover só aparece se alguém do sorteio estava na call, e Juntar, se há gente espalhada. Com a mudança pela metade, ou num sorteio novo antes de juntar, aparecem os dois. */
export function resultado(e: Estado, grupos: Pessoa[][], quem: string, mudanca: Mudanca = 'nenhuma') {
  const mover = mudanca !== 'feita' && e.call !== null && grupos.flat().some((p) => 'id' in p && e.naCall.includes(p.id));
  const onde = (i: number) => (mudanca !== 'nenhuma' && e.salas[i] ? `<#${e.salas[i]}>\n` : '');
  const separados = separadosNoJogo(e).length;
  const nomes = nomesDosTimes(e.nomes, e.times);
  const titulo = `# ${icone('sorteco_feliz')}Times sorteados!`;
  const colunas = grupos.map((g, i) => ({ name: `${doTime(i)}${escapar(nomes[i]!)} (${g.length})`, value: onde(i) + g.map(mostrar).join('\n'), inline: true }));
  const cabe = grupos.flat().length <= MUITA_GENTE && colunas.every((c) => c.value.length <= 1024);
  const corrido = grupos.map((g, i) => `## ${doTime(i)}${escapar(nomes[i]!)} (${g.length})\n${onde(i)}${g.map(mostrar).join(' • ')}`);
  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      url: guardar(e),
      color: AMARELO,
      ...(cabe ? { description: titulo, fields: colunas } : { description: comEmojis(`${titulo}\n${corrido.join('\n')}`, 4096), fields: [] }),
      image: { url: `${site()}resultado.png?v=2` },
      // só o nome: uma menção aqui parece mais um jogador. A segunda linha avisa que a divisão não foi toda ao acaso
      footer: { text: `${ASSINATURA}${quem}${separados ? `\n${separados} pessoas foram separadas entre os times` : ''}` },
    }],
    components: [linha(botao('sortear', 'Sortear de novo', 1, 'dado'), ...(mover ? [botao('mover', 'Mover para as calls', 2, 'mover')] : []), ...(mudanca === 'nenhuma' && !e.salas.some(Boolean) ? [] : [botao('juntar', 'Juntar todos', 2, 'juntar')]), botao('ajustar', 'Ajustar', 2, 'ajustar'))],
  };
}

/** O resultado como estava antes de Ajustar. */
export const comoEstava = ({ estado, quem, mudanca }: Antes) => resultado(estado, gruposDe(estado), quem, mudanca);

/** O que o botão clicado diz enquanto o bot trabalha. São as ações que podem levar mais de um instante. */
export const FAZENDO: Record<string, string> = { sortear: 'Sorteando…', mover: 'Movendo…', juntar: 'Juntando…', ajustar: 'Abrindo…' };
/** Os mesmos botões e menus, todos desabilitados. */
export const ocupado = (linhas: { components: object[] }[], acao: string) => linhas.map((l) => ({
  ...l, components: l.components.map((c) => ({ ...c, disabled: true, ...('custom_id' in c && c.custom_id === acao && { label: FAZENDO[acao] }) })),
}));

/** Resultados antigos não guardavam os times no estado, mas eles estão escritos na mensagem. Vazio se o texto não bater com quem jogou. */
export function lerGrupos(texto: string, e: Estado): number[][] {
  const posicao = new Map(participantes(e).map((p, i) => [mostrar(p), i]));
  const grupos = texto.split(/^## /m).slice(1).map((t) => t.split('\n').slice(1).join('\n').replace(/^### /gm, '').trim().split(' • ').map((nome) => posicao.get(nome) ?? -1));
  const todos = new Set(grupos.flat());
  return grupos.length === e.times && !todos.has(-1) && todos.size === posicao.size && grupos.flat().length === posicao.size ? grupos : [];
}

const janela = (custom_id: string, title: string, label: string, description: string, component: object) =>
  ({ custom_id, title, components: [{ type: 18, label, description, component }] });

export const janelas = {
  livres: (e: Estado) => janela('livres', 'Adicionar nome', 'Quem mais vai jogar?', 'Para quem não está no servidor. Um nome por linha; apague a linha para tirar.',
    { type: 4, custom_id: 'valor', style: 2, required: false, max_length: 1000, value: e.livres.join('\n'), placeholder: 'Primo do Caio\nAna' }),
  nomes: (e: Estado) => janela('nomes', 'Nomes dos times', 'Como os times se chamam?', 'Um por linha. Os que faltarem viram Time 1, Time 2...',
    { type: 4, custom_id: 'valor', style: 2, required: false, max_length: 600, value: e.nomes.join('\n'), placeholder: 'Lobos\nCorujas' }),
  separar: (e: Estado) => janela('separar', 'Separar', 'Quem não pode cair no mesmo time?', 'Bom para equilibrar: marque os mais fortes, e eles se dividem por igual. Só membros do servidor.',
    { type: 5, custom_id: 'valor', required: false, min_values: 0, max_values: 25, default_values: padrao(e.separados.slice(0, 25)) }),
  fora: (e: Estado) => janela('fora', 'Quem não joga', 'Quem fica fora deste sorteio?', 'Para tirar um nome livre, use Adicionar nome.',
    { type: 5, custom_id: 'valor', required: false, min_values: 0, max_values: 25, default_values: padrao(e.fora) }),
};
