import { callsOcupadas, lerServidor, pessoasNaCall } from './calls.js';
import { api, ErroDaApi } from './discord.js';
import { callNoMenu, participantes, recuperar, type Estado } from './estado.js';
import { dividir, ErroDeUso, lerNomesLivres, linhas, MAX_TIMES, nomesDosTimes } from './sorteio.js';
import { janelas, opcoesDeCall, painel, resultado, SEM_CALL, type Opcao } from './telas.js';

/** Só os campos usados das interações do Discord. */
export interface Interacao {
  type: number;
  token: string;
  application_id: string;
  guild_id?: string;
  member?: { user: { id: string; username?: string; global_name?: string | null }; nick?: string | null; roles: string[] };
  message?: { embeds: { url?: string; author?: { url?: string } }[]; components?: { components?: { custom_id?: string; options?: Opcao[] }[] }[] };
  data?: {
    name?: string;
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
/** Mensagens antigas guardam o estado na linha do autor, que saiu do cartão. */
const estadoDe = (i: Interacao) => recuperar(i.message?.embeds[0]?.url ?? i.message?.embeds[0]?.author?.url);
const menuDeCalls = (i: Interacao) => i.message?.components?.flatMap((l) => l.components ?? []).find((c) => c.custom_id === 'call');
const ehPainel = (i: Interacao) => menuDeCalls(i) !== undefined;
const opcoesDe = (i: Interacao) => menuDeCalls(i)?.options ?? opcoesDeCall([]);

/** Responde na hora (o Discord dá 3 s) e deixa o trabalho demorado para `mais`. */
export function responder(i: Interacao, mais: Mais): Resposta {
  if (i.type === 1) return { type: 1 };
  if (!i.guild_id || !i.member) return aviso('Eu só funciono dentro de um servidor.');
  try {
    if (i.type === 2 && COMANDOS.has(i.data?.name ?? '')) {
      mais(comAviso(i, () => abrir(i)));
      return { type: 5 };
    }
    const acao = i.data?.custom_id;
    if (i.type === 3 && (acao === 'livres' || acao === 'nomes' || acao === 'fora')) return { type: 9, data: janelas[acao](estadoDe(i)) };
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

const editar = (i: Interacao, corpo: unknown) => api('PATCH', `/webhooks/${i.application_id}/${i.token}/messages/@original`, corpo);
const publicar = (i: Interacao, corpo: unknown) => api('POST', `/webhooks/${i.application_id}/${i.token}`, corpo);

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

async function abrir(i: Interacao) {
  const membro = i.member!;
  const calls = callsOcupadas(await lerServidor(i.guild_id!), membro);
  const minha = calls.find((c) => c.pessoas.includes(membro.user.id));
  const e: Estado = { dono: membro.user.id, call: minha?.id ?? null, naCall: minha?.pessoas ?? [], extras: [], livres: [], fora: [], times: 2, nomes: [] };
  await editar(i, painel(e, opcoesDeCall(calls)));
}

async function conferirAcesso(i: Interacao, e: Estado) {
  const eu = i.member!.user.id;
  if (eu === e.dono) return;
  if (e.call) {
    const voz = await api<{ channel_id: string | null }>('GET', `/guilds/${i.guild_id}/voice-states/${eu}`).catch((erro) => {
      if (erro instanceof ErroDaApi && erro.status === 404) return null; // não está em call
      throw erro;
    });
    if (voz?.channel_id === e.call) return;
  }
  throw new ErroDeUso('Só quem abriu o painel ou está na call escolhida pode mexer aqui. Use **/sortear** para abrir o seu.');
}

const lerCall = async (i: Interacao, id: string) => pessoasNaCall(await lerServidor(i.guild_id!), id);

async function mexer(i: Interacao) {
  const e = estadoDe(i);
  await conferirAcesso(i, e);
  const valores = i.data?.values ?? [];
  const campo = i.data?.components?.[0]?.component;
  let recado = '';

  switch (i.data?.custom_id) {
    case 'sortear': {
      if (e.call) e.naCall = await lerCall(i, e.call); // alguém pode ter entrado ou saído
      nomesDosTimes(e.nomes, e.times);
      const times = resultado(e, dividir(participantes(e), e.times), nomeDe(i.member!));
      // o painel vira o resultado; sortear de novo publica outro e mantém o anterior à vista
      await (ehPainel(i) ? editar(i, times) : publicar(i, times));
      return;
    }
    case 'cancelar':
      await api('DELETE', `/webhooks/${i.application_id}/${i.token}/messages/@original`);
      return;
    case 'ajustar': {
      const calls = callsOcupadas(await lerServidor(i.guild_id!), i.member!);
      const call = calls.find((c) => c.id === e.call);
      e.call = call?.id ?? null;
      e.naCall = call?.pessoas ?? [];
      await publicar(i, painel(e, opcoesDeCall(calls)));
      return;
    }
    case 'call': {
      const id = valores[0];
      const conhecida = opcoesDe(i).some((o) => o.value === id);
      if (!id || !conhecida) throw new ErroDeUso('Essa call não está neste painel.');
      e.call = id === SEM_CALL ? null : id;
      e.naCall = e.call ? await lerCall(i, e.call) : [];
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
      const n = Number(valores[0]);
      if (!Number.isInteger(n) || n < 2 || n > MAX_TIMES) throw new ErroDeUso('Quantidade de times inválida.');
      e.times = n;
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
