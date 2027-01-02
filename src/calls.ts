import type { APIGuildMember, GatewayGuildCreateDispatchData } from 'discord-api-types/v10';
import { api } from './discord.js';
import { ErroDeUso } from './sorteio.js';

export interface Call { id: string; nome: string; pessoas: string[] }
export type Servidor = Pick<GatewayGuildCreateDispatchData, 'id' | 'afk_channel_id' | 'owner_id' | 'roles' | 'channels' | 'voice_states' | 'members'>;

const RESERVA = 50; // passar do limite diário faz o Discord trocar o token
const VALIDADE = 4_000;
const ADMIN = 1n << 3n;
export const VER = 1n << 10n;
export const CONECTAR = 1n << 20n;
export const MOVER = 1n << 24n;
const ESCONDIDO = 1 << 17; // o Discord troca o nome dos canais que o bot não pode ver por "___hidden___"
const GUILDS_E_VOZ = 1 | (1 << 7);

/** Conecta, recebe o retrato do servidor e desconecta. */
function conectar(url: string, servidor: string): Promise<Servidor> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${url}/?v=10&encoding=json`);
    const fim = (acao: () => void) => { clearTimeout(prazo); acao(); ws.close(1000); };
    const prazo = setTimeout(() => fim(() => reject(new Error('gateway: tempo esgotado'))), 10_000);
    ws.onerror = () => fim(() => reject(new Error('gateway: falha de conexão')));
    ws.onclose = (e) => { clearTimeout(prazo); reject(new Error(`gateway: fechado (${e.code})`)); };
    ws.onmessage = ({ data }) => {
      const { op, t, d } = JSON.parse(String(data));
      if (op === 10) ws.send(JSON.stringify({ op: 2, d: { token: process.env.DISCORD_BOT_TOKEN, intents: GUILDS_E_VOZ, properties: { os: 'linux', browser: 'sorteco', device: 'sorteco' } } }));
      else if (op === 9) fim(() => reject(new Error('gateway: sessão recusada')));
      else if (t === 'GUILD_CREATE' && d.id === servidor) {
        fim(() => (d.unavailable ? reject(new Error('gateway: servidor indisponível')) : resolve(d)));
      }
    };
  });
}

async function ler(servidor: string): Promise<Servidor> {
  const gw = await api<{ url: string; session_start_limit: { remaining: number } }>('GET', '/gateway/bot');
  if (gw.session_start_limit.remaining <= RESERVA) throw new ErroDeUso('Já fiz sorteios demais hoje. Tente de novo amanhã.', 'I’ve done too many draws today. Try again tomorrow.');
  try {
    return await conectar(gw.url, servidor);
  } catch (erro) {
    console.warn('Nova tentativa de leitura:', (erro as Error).message);
    await new Promise((r) => setTimeout(r, 5_500)); // o Discord aceita uma conexão a cada 5 s
    return conectar(gw.url, servidor);
  }
}

const POR_SERVIDOR = 100; // por dia, para um servidor não gastar as conexões de todos
const DIA = 86_400_000;
const usos = new Map<string, { desde: number; total: number }>();

/** Contagem aproximada: vive na memória da função, sem banco. */
export function contarUso(servidor: string, agora = Date.now()): void {
  const atual = usos.get(servidor);
  const uso = atual && agora - atual.desde < DIA ? atual : { desde: agora, total: 0 };
  if (uso.total >= POR_SERVIDOR) throw new ErroDeUso('Este servidor já fez muitos sorteios hoje. Tente de novo mais tarde.', 'This server has done a lot of draws today. Try again later.');
  uso.total++;
  usos.set(servidor, uso);
}

const recentes = new Map<string, { ate: number; dados: Promise<Servidor> }>();
export async function lerServidor(servidor: string): Promise<Servidor> {
  const salvo = recentes.get(servidor);
  if (salvo && salvo.ate > Date.now()) return salvo.dados;
  contarUso(servidor);
  const dados = ler(servidor);
  recentes.set(servidor, { ate: Date.now() + VALIDADE, dados });
  const largar = () => { if (recentes.get(servidor)?.dados === dados) recentes.delete(servidor); };
  dados.catch(largar);
  setTimeout(largar, VALIDADE).unref(); // não guarda dados de membros à toa
  return dados;
}

/** Depois de mover alguém, a leitura guardada já não vale. */
export const esquecer = (servidor: string) => void recentes.delete(servidor);

/** Aplica a ordem de permissões do Discord: cargos, @everyone, cargos do canal, membro. */
export function pode(s: Pick<Servidor, 'id' | 'owner_id' | 'roles'>, canal: { permission_overwrites?: { id: string; type: number; allow: string; deny: string }[] }, membro: string, cargos: string[], pedidas: bigint): boolean {
  if (membro === s.owner_id) return true;
  const meus = new Set([s.id, ...cargos]);
  let p = s.roles.filter((r) => meus.has(r.id)).reduce((t, r) => t | BigInt(r.permissions), 0n);
  if (p & ADMIN) return true;
  const regras = canal.permission_overwrites ?? [];
  const aplicar = (lista: typeof regras) => {
    p &= ~lista.reduce((t, o) => t | BigInt(o.deny), 0n);
    p |= lista.reduce((t, o) => t | BigInt(o.allow), 0n);
  };
  aplicar(regras.filter((o) => o.id === s.id));
  aplicar(regras.filter((o) => o.type === 0 && o.id !== s.id && meus.has(o.id)));
  aplicar(regras.filter((o) => o.type === 1 && o.id === membro));
  return (p & pedidas) === pedidas;
}

/** Trata quem foi movido como se ainda estivesse na call do sorteio, para ninguém sumir da lista. */
export function reunir(s: Servidor, call: string | null, salas: string[]): Servidor {
  if (!call || !salas.length) return s;
  return { ...s, voice_states: s.voice_states.map((v) => (v.channel_id && salas.includes(v.channel_id) ? { ...v, channel_id: call } : v)) };
}

/** Quem está na call, sem os bots: eles só entram no sorteio se alguém os escolher no menu. */
export function pessoasNaCall(s: Servidor, call: string): string[] {
  const bots = new Set(s.members.filter((m) => m.user.bot).map((m) => m.user.id));
  return s.voice_states
    .filter((v) => v.channel_id === call && !v.member?.user.bot && !bots.has(v.user_id))
    .map((v) => v.user_id);
}

/** Calls com pessoas: a de quem pediu primeiro, depois da mais cheia para a mais vazia. */
export function callsOcupadas(s: Servidor, membro: Pick<APIGuildMember, 'roles'> & { user: { id: string } }): Call[] {
  const eu = membro.user.id;
  return s.channels
    .filter((c) => c.type === 2)
    .map((c) => ({
      canal: c,
      id: c.id,
      nome: Number(c.flags) & ESCONDIDO ? '' : c.name ?? '', // sem nome, o menu diz que é privada
      pessoas: pessoasNaCall(s, c.id),
    }))
    .filter((c) => c.pessoas.length > 0 && (c.pessoas.includes(eu) || pode(s, c.canal as never, eu, membro.roles, VER)))
    .sort((a, b) => Number(b.pessoas.includes(eu)) - Number(a.pessoas.includes(eu)) || b.pessoas.length - a.pessoas.length)
    .map(({ id, nome, pessoas }) => ({ id, nome, pessoas }));
}
