import type { Call } from './calls.js';
import { EMOJIS } from './emojis.js';
import { callNoMenu, guardar, participantes, site, type Estado, type Pessoa } from './estado.js';
import { MAX_TIMES, MIN_TIMES, nomesDosTimes } from './sorteio.js';

const CORAL = 0xf0503f;
const AMARELO = 0xf5b21a;
export const SEM_CALL = 'nenhuma';
export interface Opcao { label: string; value: string; default?: boolean }

const plural = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
export const escapar = (s: string) => s.replace(/[\\*_~`|<>[\]()#@:]/g, '\\$&');
const mostrar = (p: Pessoa) => ('id' in p ? `<@${p.id}>` : escapar(p.nome));
const cortar = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
const autor = (e: Estado) => ({ name: 'Sorteco', url: guardar(e), icon_url: `${site()}sorteco.png?v=2` });
const linha = (...components: object[]) => ({ type: 1, components });
type Emoji = keyof typeof EMOJIS;
const botao = (custom_id: string, label: string, style: number, emoji?: Emoji) =>
  ({ type: 2, custom_id, label, style, ...(emoji && { emoji: { id: EMOJIS[emoji], name: emoji } }) });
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
  const atual = e.call ?? SEM_CALL;
  const todos = callNoMenu(e);
  const marcados = todos ? pessoas.flatMap((p) => ('id' in p ? [p.id] : [])) : e.extras;
  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      author: autor(e),
      title: 'Bora sortear os times?',
      color: CORAL,
      description: cortar(`**${plural(pessoas.length)} no sorteio**\n${lista}${fora}`, 4000),
      fields: [{ name: 'Times', value: comEmojis(nomes.map((n, i) => doTime(i) + escapar(n)).join('\u2003'), 1024) }],
      footer: { text: 'Alguém não está no servidor? Use Adicionar por nome.\nQuem abriu o painel e quem está na call podem mexer.' },
    }],
    components: [
      linha({ type: 3, custom_id: 'call', placeholder: 'Escolha a call', options: opcoes.map((o) => ({ label: o.label, value: o.value, default: o.value === atual })) }),
      linha({ type: 5, custom_id: 'extras', placeholder: todos ? 'Quem vai jogar' : 'Adicionar membros do servidor', min_values: 0, max_values: 25, default_values: padrao(marcados) }),
      linha({ type: 3, custom_id: 'times', options: Array.from({ length: MAX_TIMES - MIN_TIMES + 1 }, (_, i) => ({ label: `${i + MIN_TIMES} times`, value: String(i + MIN_TIMES), default: i + MIN_TIMES === e.times })) }),
      linha(botao('sortear', 'Sortear', 3, 'dado'), botao('livres', 'Adicionar por nome', 2), botao('nomes', 'Nomes dos times', 2), ...(todos ? [] : [botao('fora', 'Quem não joga', 2)]), botao('cancelar', 'Cancelar', 4)),
    ],
  };
}

/** Títulos do Markdown deixam times e nomes grandes; com muita gente, os nomes voltam ao tamanho normal. */
const MUITA_GENTE = 30;

export function resultado(e: Estado, grupos: Pessoa[][], quem: string) {
  const nomes = nomesDosTimes(e.nomes, e.times);
  const grande = grupos.flat().length <= MUITA_GENTE ? '### ' : '';
  const times = grupos.map((g, i) => `## ${doTime(i)}${escapar(nomes[i]!)} (${g.length})\n${grande}${g.map(mostrar).join(' • ')}`);
  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      author: autor(e),
      color: AMARELO,
      description: comEmojis(`# ${icone('sorteco_feliz')}Times sorteados!\n${times.join('\n')}`, 4096),
      image: { url: `${site()}resultado.png?v=2` },
      footer: { text: `Sorteado por ${quem}` }, // só o nome: uma menção aqui parece mais um jogador
    }],
    components: [linha(botao('sortear', 'Sortear de novo', 1, 'dado'), botao('ajustar', 'Ajustar', 2))],
  };
}

const janela = (custom_id: string, title: string, label: string, description: string, component: object) =>
  ({ custom_id, title, components: [{ type: 18, label, description, component }] });

export const janelas = {
  livres: (e: Estado) => janela('livres', 'Adicionar por nome', 'Quem mais vai jogar?', 'Para quem não está no servidor. Um nome por linha; apague a linha para tirar.',
    { type: 4, custom_id: 'valor', style: 2, required: false, max_length: 1000, value: e.livres.join('\n'), placeholder: 'Primo do Caio\nAna' }),
  nomes: (e: Estado) => janela('nomes', 'Nomes dos times', 'Como os times se chamam?', 'Um por linha. Os que faltarem viram Time 1, Time 2...',
    { type: 4, custom_id: 'valor', style: 2, required: false, max_length: 600, value: e.nomes.join('\n'), placeholder: 'Lobos\nCorujas' }),
  fora: (e: Estado) => janela('fora', 'Quem não joga', 'Quem fica fora deste sorteio?', 'Para tirar um nome livre, use Adicionar por nome.',
    { type: 5, custom_id: 'valor', required: false, min_values: 0, max_values: 25, default_values: padrao(e.fora) }),
};
