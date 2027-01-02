import type { Call } from './calls.js';
import { EMOJIS } from './emojis.js';
import { em, t, type Idioma, type Texto } from './idioma.js';
import { callNoMenu, guardar, participantes, gruposDe, separadosNoJogo, site, type Antes, type Estado, type Mudanca, type Pessoa } from './estado.js';
import { MAX_TIMES, MIN_TIMES, nomePadrao, nomesDosTimes } from './sorteio.js';

/** A cor do painel. O resultado é amarelo. */
export const CORAL = 0xf0503f;
const AMARELO = 0xf5b21a;
export const SEM_CALL = 'nenhuma';
/** O começo do rodapé do resultado, nos dois idiomas. */
export const ASSINATURA = /^(Sorteado por|Drawn by) /;
export interface Opcao { label: string; value: string; default?: boolean }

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
const icone = (nome: Emoji) => `<:${nome}:${EMOJIS[nome]}> `;
/** Um dadinho por time, na mesma ordem de cores do site. */
const doTime = (i: number) => icone(`time_${i + 1}` as Emoji);
/** Cada emoji ocupa uns 30 caracteres: se o texto passar do limite do Discord, sai sem eles. */
const comEmojis = (texto: string, max: number) => (texto.length <= max ? texto : cortar(texto.replace(/<:\w+:\d+> /g, ''), max));
const padrao = (ids: string[]) => ids.map((id) => ({ id, type: 'user' }));

export function opcoesDeCall(calls: Call[], idioma?: Idioma): Opcao[] {
  const L = em(idioma);
  return [
    ...calls.slice(0, 24).map((c) => ({ label: cortar(`${c.nome || L('Call privada', 'Private voice channel')} (${c.pessoas.length})`, 100), value: c.id })),
    { label: L('Nenhuma call: só quem eu adicionar', 'No voice channel: only who I add'), value: SEM_CALL },
  ];
}

export function painel(e: Estado, opcoes: Opcao[]) {
  const L = em(e.idioma), cancelar = () => botao('cancelar', L('Cancelar', 'Cancel'), 4, 'cancelar');
  const pessoas = participantes(e), n = pessoas.length;
  const nomes = Array.from({ length: e.times }, (_, i) => e.nomes[i] ?? nomePadrao(i, e.idioma));
  const lista = pessoas.length ? pessoas.map(mostrar).join(', ') : L('Ninguém ainda. Escolha uma call ou adicione pessoas.', 'Nobody yet. Choose a voice channel or add people.');
  const fora = e.fora.length ? `\n\n**${L('Não vão jogar', 'Not playing')}:** ${e.fora.map((id) => `<@${id}>`).join(', ')}` : '';
  const separados = separadosNoJogo(e);
  const espalhar = separados.length ? `\n\n**${L('Separados entre os times', 'Split across the teams')}:** ${separados.map((id) => `<@${id}>`).join(', ')}${separados.length > e.times ? L('\nSão mais pessoas que times, então algumas vão cair juntas.', '\nThat’s more people than teams, so some will end up together.') : ''}` : '';
  const atual = e.call ?? SEM_CALL;
  const todos = callNoMenu(e);
  const marcados = todos ? pessoas.flatMap((p) => ('id' in p ? [p.id] : [])) : e.extras;
  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      url: guardar({ ...e, grupos: [] }), // sem título no cartão, o endereço não aparece
      color: CORAL,
      description: cortar(`### ${L('Bora sortear os times?', 'Ready to draw the teams?')}\n**${L(`${n} ${n === 1 ? 'pessoa' : 'pessoas'} no sorteio`, `${n} ${n === 1 ? 'person' : 'people'} in the draw`)}**\n${lista}${fora}${espalhar}`, 4000),
      fields: [{ name: L('Times', 'Teams'), value: comEmojis(nomes.map((n, i) => doTime(i) + escapar(n)).join('\u2003'), 1024) }],
      footer: { text: L('Alguém não está no servidor? Use Adicionar nome.\nQuem abriu o painel e quem está na call podem mexer.', 'Someone isn’t on the server? Use Add name.\nWhoever opened the panel and anyone in the voice channel can change it.') },
    }],
    components: [
      linha({ type: 3, custom_id: 'call', placeholder: L('Escolha a call', 'Choose a voice channel'), options: opcoes.map((o) => ({ label: o.label, value: o.value, default: o.value === atual })) }),
      linha({ type: 5, custom_id: 'extras', placeholder: todos ? L('Quem vai jogar', 'Who’s playing') : L('Adicionar membros do servidor', 'Add server members'), min_values: 0, max_values: 25, default_values: padrao(marcados) }),
      linha({ type: 3, custom_id: 'times', options: Array.from({ length: MAX_TIMES - MIN_TIMES + 1 }, (_, i) => ({ label: `${i + MIN_TIMES} ${L('times', 'teams')}`, value: String(i + MIN_TIMES), default: i + MIN_TIMES === e.times })) }),
      linha(botao('sortear', L('Sortear', 'Draw'), 3, 'dado'), botao('livres', L('Adicionar nome', 'Add name'), 2, 'adicionar'), botao('nomes', L('Nomes dos times', 'Team names'), 2, 'nomes'), botao('separar', L('Separar', 'Split'), 2, 'separar'), ...(todos ? [cancelar()] : [])),
      ...(todos ? [] : [linha(botao('fora', L('Quem não joga', 'Who’s out'), 2, 'sorteco_dorme'), cancelar())]), // cabem 5 botões por linha
    ],
  };
}

/** Um time por coluna e um nome por linha, para cada um se achar de relance. Com muita gente, os nomes voltam a ficar em texto corrido. */
const MUITA_GENTE = 30;

/** Mover só aparece se alguém do sorteio estava na call, e Juntar, se há gente espalhada. Com a mudança pela metade, ou num sorteio novo antes de juntar, aparecem os dois. */
export function resultado(e: Estado, grupos: Pessoa[][], quem: string, mudanca: Mudanca = 'nenhuma') {
  const L = em(e.idioma);
  const mover = mudanca !== 'feita' && e.call !== null && grupos.flat().some((p) => 'id' in p && e.naCall.includes(p.id));
  const onde = (i: number) => (mudanca !== 'nenhuma' && e.salas[i] ? `<#${e.salas[i]}>\n` : '');
  const separados = separadosNoJogo(e).length;
  const nomes = nomesDosTimes(e.nomes, e.times, e.idioma);
  const titulo = `# ${icone('sorteco_feliz')}${L('Times sorteados!', 'Teams drawn!')}`;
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
      footer: { text: `${L('Sorteado por', 'Drawn by')} ${quem}${separados ? L(`\n${separados} pessoas foram separadas entre os times`, `\n${separados} people were split across the teams`) : ''}` },
    }],
    components: [linha(botao('sortear', L('Sortear de novo', 'Draw again'), 1, 'dado'), ...(mover ? [botao('mover', L('Mover para as calls', 'Move to voice channels'), 2, 'mover')] : []), ...(mudanca === 'nenhuma' && !e.salas.some(Boolean) ? [] : [botao('juntar', L('Juntar todos', 'Bring everyone back'), 2, 'juntar')]), botao('ajustar', L('Ajustar', 'Adjust'), 2, 'ajustar'))],
  };
}

/** O resultado como estava antes de Ajustar. */
export const comoEstava = ({ estado, quem, mudanca }: Antes) => resultado(estado, gruposDe(estado), quem, mudanca);

/** O que o botão clicado diz enquanto o bot trabalha. São as ações que podem levar mais de um instante. */
export const FAZENDO: Record<string, Texto> = { sortear: t('Sorteando…', 'Drawing…'), mover: t('Movendo…', 'Moving…'), juntar: t('Juntando…', 'Gathering…'), ajustar: t('Abrindo…', 'Opening…') };
/** Os mesmos botões e menus, todos desabilitados. */
export const ocupado = (linhas: { components: object[] }[], acao: string, idioma: Idioma = 'pt') => linhas.map((l) => ({
  ...l, components: l.components.map((c) => ({ ...c, disabled: true, ...('custom_id' in c && c.custom_id === acao && { label: FAZENDO[acao]![idioma] }) })),
}));

/** Resultados antigos não guardavam os times no estado, mas eles estão escritos na mensagem. Vazio se o texto não bater com quem jogou. */
export function lerGrupos(texto: string, e: Estado): number[][] {
  const posicao = new Map(participantes(e).map((p, i) => [mostrar(p), i]));
  const grupos = texto.split(/^## /m).slice(1).map((t) => t.split('\n').slice(1).join('\n').replace(/^### /gm, '').trim().split(' • ').map((nome) => posicao.get(nome) ?? -1));
  const todos = new Set(grupos.flat());
  return grupos.length === e.times && !todos.has(-1) && todos.size === posicao.size && grupos.flat().length === posicao.size ? grupos : [];
}

/** O resumo do /ajuda. */
export function ajuda(idioma: Idioma) {
  const L = em(idioma), pagina = L('ajuda', 'en/help');
  const link = (label: string, destino: string) => ({ type: 2, style: 5, label, url: site() + destino });
  const description = L([
    '### Como usar o Sorteco',
    '1. Entre em uma call e use **/sortear**.',
    '2. Confira quem joga e quantos times você quer.',
    '3. Clique em **Sortear**. Os times aparecem neste canal.',
    '',
    '**Com pressa?** Preencha qualquer opção e o sorteio sai direto: `/sortear times:3`',
    '',
    '**Depois do sorteio**',
    '**Mover para as calls** leva cada time para uma call, **Juntar todos** traz todo mundo de volta, e **Ajustar** muda quem joga.',
  ], [
    '### How to use Sorteco',
    '1. Join a voice channel and use **/draw**.',
    '2. Check who is playing and how many teams you want.',
    '3. Click **Draw**. The teams show up in this channel.',
    '',
    '**In a hurry?** Fill in any option and the draw happens right away: `/draw teams:3`',
    '',
    '**After the draw**',
    '**Move to voice channels** sends each team to its own channel, **Bring everyone back** undoes it, and **Adjust** changes who plays.',
  ]).join('\n');
  const text = L('/start faz o mesmo que /sortear. Quem administra o servidor pode fixar o idioma com /idioma.', '/start does the same as /draw. Server admins can set a fixed language with /language.');
  return {
    embeds: [{ color: CORAL, description, footer: { text } }],
    components: [linha(link(L('Ver a ajuda completa', 'See the full guide'), pagina), link(L('Algo não funcionou?', 'Something not working?'), `${pagina}#problemas`))],
  };
}

/** A confirmação do /idioma, já no idioma novo. */
export const idiomaMudou = (fixo: Idioma | null) => (fixo
  ? t('Pronto! A partir de agora eu falo **português** neste servidor, seja qual for o idioma do Discord de cada pessoa. Os sorteios que já estão no canal não mudam.\nSó o nome dos comandos continua seguindo o aplicativo de cada um: `/sortear` em português e `/draw` em inglês.',
    'Done! From now on I speak **English** on this server, whatever language each person uses on Discord. Draws already in the channel don’t change.\nOnly the command names still follow each person’s app: `/draw` in English and `/sortear` in Portuguese.')
  : t('Pronto! Voltei ao automático: cada sorteio sai no idioma do Discord de quem abrir.', 'Done! Back to automatic: each draw uses the Discord language of whoever opens it.'));

const janela = (custom_id: string, title: string, label: string, description: string, component: object) =>
  ({ custom_id, title, components: [{ type: 18, label, description, component }] });

/** Só quem clicou vê a janela, então ela pode estar em um idioma diferente do painel. */
export const janelas = {
  livres: (e: Estado, L = em(e.idioma)) => janela('livres', L('Adicionar nome', 'Add name'), L('Quem mais vai jogar?', 'Who else is playing?'), L('Para quem não está no servidor. Um nome por linha; apague a linha para tirar.', 'For people who aren’t on the server. One name per line; delete the line to remove.'),
    { type: 4, custom_id: 'valor', style: 2, required: false, max_length: 1000, value: e.livres.join('\n'), placeholder: L('Primo do Caio\nAna', 'Caio’s cousin\nAna') }),
  nomes: (e: Estado, L = em(e.idioma)) => janela('nomes', L('Nomes dos times', 'Team names'), L('Como os times se chamam?', 'What are the teams called?'), L('Um por linha. Os que faltarem viram Time 1, Time 2...', 'One per line. Missing ones become Team 1, Team 2...'),
    { type: 4, custom_id: 'valor', style: 2, required: false, max_length: 600, value: e.nomes.join('\n'), placeholder: L('Lobos\nCorujas', 'Wolves\nOwls') }),
  separar: (e: Estado, L = em(e.idioma)) => janela('separar', L('Separar', 'Split'), L('Quem não pode cair no mesmo time?', 'Who can’t be on the same team?'), L('Bom para equilibrar: marque os mais fortes, e eles se dividem por igual. Só membros do servidor.', 'Good for balance: pick the best players and they spread out evenly. Server members only.'),
    { type: 5, custom_id: 'valor', required: false, min_values: 0, max_values: 25, default_values: padrao(e.separados.slice(0, 25)) }),
  fora: (e: Estado, L = em(e.idioma)) => janela('fora', L('Quem não joga', 'Who’s out'), L('Quem fica fora deste sorteio?', 'Who sits out this draw?'), L('Para tirar um nome livre, use Adicionar nome.', 'To remove a typed name, use Add name.'),
    { type: 5, custom_id: 'valor', required: false, min_values: 0, max_values: 25, default_values: padrao(e.fora) }),
};
