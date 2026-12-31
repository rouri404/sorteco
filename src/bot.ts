import { soEste } from './ativos.js';
import { callsOcupadas, esquecer, lerServidor, pessoasNaCall, reunir } from './calls.js';
import { api, ErroDaApi } from './discord.js';
import { callNoMenu, callsDoSorteio, gruposDe, guardar, participantes, recuperar, separadosNoJogo, type Antes, type Estado, type Mudanca, type Pessoa } from './estado.js';
import { conferirBot, conferirQuemMove, escolherSalas, largarSalasAlheias, levar, ondeEstao } from './mudanca.js';
import { aplicarPedido, lerTimes } from './pedido.js';
import { dividirDeNovo, ErroDeUso, lerNomesLivres, linhas, nomesDosTimes } from './sorteio.js';
import { ASSINATURA, comoEstava, FAZENDO, janelas, lerGrupos, ocupado, opcoesDeCall, painel, resultado, SEM_CALL, type Opcao } from './telas.js';

/** Só os campos usados das interações do Discord. */
export interface Interacao {
  id?: string;
  type: number;
  token: string;
  application_id: string;
  guild_id?: string;
  channel_id?: string;
  member?: { user: { id: string; username?: string; global_name?: string | null }; nick?: string | null; roles: string[] };
  message?: { id?: string; embeds: { url?: string; description?: string; author?: { url?: string }; footer?: { text: string } }[]; components?: { components?: { custom_id?: string; options?: Opcao[] }[] }[] };
  data?: {
    name?: string;
    options?: { name: string; value?: unknown }[];
    custom_id?: string;
    values?: string[];
    components?: { component?: { value?: string; values?: string[] } }[];
  };
}
type Resposta = { type: number; data?: unknown };
type Mais = (tarefa: Promise<unknown>) => void;

/** Todos abrem o mesmo painel. Registrados em scripts/registrar-comando.mjs. */
const COMANDOS = new Set(['start', 'sortear']);
const PRIVADA = 64;
const aviso = (content: string): Resposta => ({ type: 4, data: { content, flags: PRIVADA } });
const nomeDe = (m: NonNullable<Interacao['member']>) => m.nick ?? m.user.global_name ?? m.user.username ?? 'alguém';
/** Mensagens antigas guardam o estado na linha do autor, que saiu do cartão, e os times só no texto. */
function estadoDe(i: Interacao): Estado {
  const cartao = i.message?.embeds[0], e = recuperar(cartao?.url ?? cartao?.author?.url);
  if (!e.grupos.length && !ehPainel(i)) e.grupos = lerGrupos(cartao?.description ?? '', e);
  return e;
}
const menuDeCalls = (i: Interacao) => i.message?.components?.flatMap((l) => l.components ?? []).find((c) => c.custom_id === 'call');
const ehPainel = (i: Interacao) => menuDeCalls(i) !== undefined;
const opcoesDe = (i: Interacao) => menuDeCalls(i)?.options ?? opcoesDeCall([]);

/** Responde na hora (o Discord dá 3 s) e deixa o trabalho demorado para `mais`. Devolve null quando a própria tarefa responde ao Discord. */
export function responder(i: Interacao, mais: Mais): Resposta | null {
  if (i.type === 1) return { type: 1 };
  if (!i.guild_id || !i.member) return aviso('Eu só funciono dentro de um servidor.');
  try {
    if (i.type === 2 && COMANDOS.has(i.data?.name ?? '')) {
      mais(comAviso(i, () => abrir(i)));
      return { type: 5 };
    }
    const acao = i.data?.custom_id;
    if (i.type === 3 && (acao === 'livres' || acao === 'nomes' || acao === 'fora' || acao === 'separar')) return { type: 9, data: janelas[acao](estadoDe(i)) };
    if (i.type === 3 && acao && acao in FAZENDO) {
      if (acao === 'ajustar' && ehPainel(i)) return { type: 6 }; // dois cliques seguidos: o primeiro já abriu
      const e = estadoDe(i);
      mais(comAviso(i, () => mostrandoQueFaz(i, e, acao)));
      return null;
    }
    if (i.type === 3 || i.type === 5) {
      mais(comAviso(i, () => mexer(i)));
      return { type: 6 };
    }
  } catch (erro) {
    if (erro instanceof ErroDeUso) return aviso(erro.message);
    throw erro;
  }
  return aviso('Não conheço esse comando.');
}

type Mensagem = { id?: string };
const editar = (i: Interacao, corpo: unknown) => api<Mensagem>('PATCH', `/webhooks/${i.application_id}/${i.token}/messages/@original`, corpo);
const publicar = (i: Interacao, corpo: unknown) => api<Mensagem>('POST', `/webhooks/${i.application_id}/${i.token}`, corpo);

/** Os botões que a mensagem tinha quando a pessoa clicou. */
const botoesDe = (i: Interacao, e: Estado) => (ehPainel(i) ? painel(e, opcoesDe(i)) : resultado(e, gruposDe(e), '', mudancaDe(i))).components;

/**
 * Desabilita os botões e mostra "Sorteando…" antes de trabalhar, para ninguém achar que o bot travou.
 * Espera o Discord confirmar esse aviso: se ele chegasse depois do resultado, os botões ficariam presos.
 */
async function mostrandoQueFaz(i: Interacao, e: Estado, acao: string) {
  const antes = botoesDe(i, e);
  // quem abriu o painel sempre pode mexer, então a leitura da call já começa junto; se falhar, mexer() tenta e explica
  if (e.call && i.member!.user.id === e.dono) lerServidor(i.guild_id!).catch(() => {});
  await api('POST', `/interactions/${i.id}/${i.token}/callback`, { type: 7, data: { components: ocupado(antes, acao) } });
  try {
    await mexer(i);
  } catch (erro) {
    await editar(i, { components: antes }).catch((e2) => console.error('Botões não voltaram', e2));
    throw erro;
  }
}

async function comAviso(i: Interacao, tarefa: () => Promise<unknown>) {
  try {
    await tarefa();
  } catch (erro) {
    if (!(erro instanceof ErroDeUso)) console.error('Falha na interação', i.data?.name ?? i.data?.custom_id, erro);
    const content = erro instanceof ErroDeUso ? erro.message : 'Algo deu errado por aqui. Tente de novo em alguns segundos.';
    // no /start a resposta ainda está pendente, então ela mesma vira o aviso
    await (i.type === 2 ? editar(i, { content }) : publicar(i, { content, flags: PRIVADA })).catch((e) => console.error('Aviso não enviado', e));
  }
}

const temBotao = (i: Interacao, id: string) => !!i.message?.components?.some((l) => l.components?.some((c) => c.custom_id === id));
/** Quem sorteou, tirado do rodapé do resultado. */
const quemSorteou = (i: Interacao) => i.message?.embeds[0]?.footer?.text.split('\n')[0]!.replace(ASSINATURA, '') ?? nomeDe(i.member!);
/** Só mostra as calls dos times quem já os moveu. O botão Juntar não basta: ele também aparece num sorteio novo com o pessoal ainda espalhado. */
const mudancaDe = (i: Interacao): Mudanca => (!/<#\d/.test(JSON.stringify(i.message?.embeds ?? [])) ? 'nenhuma' : temBotao(i, 'mover') ? 'incompleta' : 'feita');

/** Divide quem está no estado, anota os times nele e devolve o resultado pronto. */
function sortear(e: Estado, quem: string, anterior: Pessoa[][] = []) {
  nomesDosTimes(e.nomes, e.times);
  delete e.antes;
  const todos = participantes(e), separados = new Set(separadosNoJogo(e));
  const grupos = dividirDeNovo(todos, e.times, anterior, (p) => 'id' in p && separados.has(p.id));
  e.grupos = grupos.map((g) => g.map((p) => todos.indexOf(p)));
  return resultado(e, grupos, quem);
}

async function abrir(i: Interacao) {
  const membro = i.member!;
  const calls = callsOcupadas(await lerServidor(i.guild_id!), membro);
  const minha = calls.find((c) => c.pessoas.includes(membro.user.id));
  const e: Estado = { dono: membro.user.id, call: minha?.id ?? null, naCall: minha?.pessoas ?? [], extras: [], livres: [], fora: [], times: 2, nomes: [], grupos: [], salas: [], separados: [] };
  const opcoes = i.data?.options ?? [];
  const abrirPainel = async () => soEste(i.channel_id, (await editar(i, painel(e, opcoesDeCall(calls)))).id, e, false);
  if (!opcoes.length) return abrirPainel();
  // com qualquer opção no comando, sorteia direto; se não der, o painel abre já preenchido
  const { problemas, recados } = aplicarPedido(opcoes, e, calls);
  const privado = (content: string) => publicar(i, { content, flags: PRIVADA, allowed_mentions: { parse: [] } });
  try {
    if (problemas.length) throw new ErroDeUso(problemas.join('\n'));
    const { id } = await editar(i, sortear(e, nomeDe(membro)));
    await soEste(i.channel_id, id, e, true);
  } catch (erro) {
    if (!(erro instanceof ErroDeUso)) throw erro;
    await abrirPainel();
    return privado(`${erro.message}${problemas.length > 1 ? '\n' : ' '}${e.call ? 'Ajuste aqui no painel.' : 'Entre em uma call ou escolha uma no painel.'}`);
  }
  if (recados.length) await privado(recados.join('\n'));
}

async function conferirAcesso(i: Interacao, e: Estado) {
  const eu = i.member!.user.id;
  if (eu === e.dono) return;
  const calls = [...callsDoSorteio(e), ...(e.antes ? callsDoSorteio(e.antes.estado) : [])]; // quem ajustou precisa conseguir voltar
  if (calls.length) {
    const voz = await api<{ channel_id: string | null }>('GET', `/guilds/${i.guild_id}/voice-states/${eu}`).catch((erro) => {
      if (erro instanceof ErroDaApi && erro.status === 404) return null; // não está em call
      throw erro;
    });
    if (voz?.channel_id && calls.includes(voz.channel_id)) return; // vale também a call para onde o time foi
  }
  throw new ErroDeUso('Só quem abriu o painel ou está na call escolhida pode mexer aqui. Use **/sortear** para abrir o seu.');
}

const PRAZO = 45_000; // a função inteira tem 60 s

/** Lê o servidor com todo mundo do sorteio na call de origem, mesmo que os times já estejam separados. */
async function lerReunido(i: Interacao, e: Estado) {
  const s = await lerServidor(i.guild_id!);
  largarSalasAlheias(s, e);
  return reunir(s, e.call, e.salas);
}

/** Leva cada time para a sua call, ou traz todo mundo de volta, e mostra isso no próprio resultado. */
async function mudar(i: Interacao, e: Estado, separar: boolean) {
  const servidor = i.guild_id!, { user: { id: eu }, roles } = i.member!;
  const grupos = gruposDe(e);
  if (!e.call || !grupos.length) throw new ErroDeUso('Não sei quem está em cada time deste sorteio. Clique em **Sortear de novo**.');
  const fim = Date.now() + PRAZO;
  const s = await lerServidor(servidor);
  largarSalasAlheias(s, e);
  conferirQuemMove(s, e, eu, roles);
  const onde = ondeEstao(s, e);
  if (!separar) conferirBot(s, e.call, i.application_id);
  const salas = separar ? escolherSalas(s, e, i.application_id, eu, roles) : [];
  const ids = grupos.map((g) => g.flatMap((p) => ('id' in p ? [p.id] : [])));
  const idas = ids.flatMap((g, t) => g.map((id) => ({ id, para: separar ? salas[t]! : e.call! }))).filter(({ id, para }) => onde.has(id) && onde.get(id) !== para);
  guardar({ ...e, salas }); // se não couber na mensagem, avisa antes de mover alguém
  const { ficaram } = await levar(servidor, idas, fim);
  esquecer(servidor);

  if (separar) e.salas = salas;
  else if (!ficaram.length) e.salas = [];
  await editar(i, resultado(e, grupos, quemSorteou(i), !e.salas.length ? 'nenhuma' : !separar ? mudancaDe(i) : ficaram.length ? 'incompleta' : 'feita'));
  const ausentes = separar ? ids.flat().filter((id) => !onde.has(id)) : [];
  const lista = (g: string[]) => g.map((id) => `<@${id}>`).join(', ');
  const recados = [
    ficaram.length && `Não consegui mover: ${lista(ficaram)}. Clique de novo para tentar outra vez.`,
    ausentes.length && `Fora da call do sorteio, então não movi: ${lista(ausentes)}.`,
  ].filter(Boolean);
  // se só o recado falhar, os botões novos ficam: a mudança já aconteceu
  if (recados.length) await publicar(i, { content: recados.join('\n'), flags: PRIVADA, allowed_mentions: { parse: [] } }).catch((erro) => console.error('Recado não enviado', erro));
}

async function mexer(i: Interacao) {
  const e = estadoDe(i);
  const acao = i.data?.custom_id;
  if (acao === 'mover' || acao === 'juntar') return mudar(i, e, acao === 'mover'); // tem regra própria de quem pode
  await conferirAcesso(i, e);
  const valores = i.data?.values ?? [];
  const campo = i.data?.components?.[0]?.component;
  let recado = '';

  switch (acao) {
    case 'sortear': {
      const antes = e.antes, anterior = gruposDe(antes?.estado ?? e); // antes de reler a call, que muda as posições
      if (e.call) e.naCall = pessoasNaCall(await lerReunido(i, e), e.call); // alguém pode ter entrado ou saído
      const times = sortear(e, nomeDe(i.member!), anterior);
      if (ehPainel(i) && !antes) { // o painel vira o resultado
        await editar(i, times);
        return soEste(i.channel_id, i.message?.id, e, true);
      }
      // já havia um resultado: ele continua à vista, mas sem botões, para só o mais recente poder ser usado
      const { id } = await publicar(i, times);
      await editar(i, { ...(antes && comoEstava(antes)), components: [] });
      await soEste(i.channel_id, id, e, true, i.message?.id);
      return;
    }
    case 'cancelar':
      if (e.antes) return void (await editar(i, comoEstava(e.antes)));
      await api('DELETE', `/webhooks/${i.application_id}/${i.token}/messages/@original`);
      return;
    case 'ajustar': {
      if (!e.grupos.length) throw new ErroDeUso('Este resultado é antigo e não consigo mais ajustar. Use **/sortear** para abrir um painel novo.');
      const antes: Antes = { estado: structuredClone(e), quem: quemSorteou(i), mudanca: mudancaDe(i) };
      const calls = callsOcupadas(await lerReunido(i, e), i.member!);
      const call = calls.find((c) => c.id === e.call);
      e.call = call?.id ?? null;
      e.naCall = call?.pessoas ?? [];
      if (!e.call) e.salas = [];
      await editar(i, painel({ ...e, antes }, opcoesDeCall(calls))); // o próprio resultado vira o painel, para nunca empilhar mensagens
      await soEste(i.channel_id, i.message?.id, e, false);
      return;
    }
    case 'call': {
      const id = valores[0];
      const conhecida = opcoesDe(i).some((o) => o.value === id);
      if (!id || !conhecida) throw new ErroDeUso('Essa call não está neste painel.');
      e.call = id === SEM_CALL ? null : id;
      e.salas = []; // os times estavam espalhados a partir da outra call
      e.naCall = e.call ? pessoasNaCall(await lerServidor(i.guild_id!), e.call) : [];
      if (e.call && !e.naCall.length) recado = 'Essa call ficou vazia.';
      break;
    }
    case 'extras': {
      if (callNoMenu(e)) {
        // o menu mostra todo mundo: quem é da call e foi desmarcado não joga
        e.extras = valores.filter((id) => !e.naCall.includes(id));
        e.fora = e.naCall.filter((id) => !valores.includes(id));
      } else {
        e.extras = valores;
        e.fora = e.fora.filter((id) => !valores.includes(id)); // adicionar de novo desfaz o "não joga"
      }
      break;
    }
    case 'times': {
      e.times = lerTimes(valores[0]);
      break;
    }
    case 'livres': {
      const { nomes, repetidos } = lerNomesLivres(campo?.value ?? '');
      e.livres = nomes;
      if (repetidos.length) recado = 'Tirei os nomes repetidos da lista.';
      break;
    }
    case 'nomes': {
      const nomes = linhas(campo?.value ?? '');
      nomesDosTimes(nomes, e.times);
      if (nomes.length > e.times) recado = `Usei só os ${e.times} primeiros nomes, um para cada time.`;
      e.nomes = nomes.slice(0, e.times);
      break;
    }
    case 'separar': {
      const jogam = new Set(participantes(e).flatMap((p) => ('id' in p ? [p.id] : []))), escolhidos = campo?.values ?? [];
      e.separados = escolhidos.filter((id) => jogam.has(id));
      if (e.separados.length < escolhidos.length) recado = 'Só dá para separar quem está no sorteio. Tirei os outros da lista.';
      if (e.separados.length === 1) { e.separados = []; recado = 'Marque pelo menos 2 pessoas que estão no sorteio para eu separar.'; }
      break;
    }
    case 'fora':
      e.fora = campo?.values ?? [];
      e.extras = e.extras.filter((id) => !e.fora.includes(id));
      break;
    default:
      throw new ErroDeUso('Não conheço esse botão.');
  }
  await editar(i, painel(e, opcoesDe(i)));
  if (recado) await publicar(i, { content: recado, flags: PRIVADA });
}
