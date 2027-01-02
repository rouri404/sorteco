import { deflateRawSync, inflateRawSync } from 'node:zlib';
import type { Idioma } from './idioma.js';
import { ErroDeUso } from './sorteio.js';

/** Tudo o que o painel precisa lembrar. Viaja na própria mensagem, sem banco. */
export interface Estado {
  dono: string;
  call: string | null;
  naCall: string[];
  extras: string[];
  livres: string[];
  fora: string[];
  times: number;
  nomes: string[];
  /** Só no resultado: quem caiu em cada time, pela posição em participantes(). */
  grupos: number[][];
  /** Para onde cada time foi movido; vazio se o time não precisou de call. */
  salas: string[];
  /** Quem não deve cair no mesmo time. */
  separados: string[];
  /** O idioma da mensagem, decidido por quem abriu. Mensagens antigas não têm: são em português. */
  idioma?: Idioma;
  /** O servidor fixou o idioma, então os avisos particulares também seguem ele. */
  fixo?: boolean;
  /** Só no painel aberto por Ajustar: o resultado que estava na mensagem, para poder voltar. */
  antes?: Antes;
}
export type Mudanca = 'nenhuma' | 'feita' | 'incompleta';
export interface Antes { estado: Estado; quem: string; mudanca: Mudanca }
const MUDANCAS: Mudanca[] = ['nenhuma', 'feita', 'incompleta'];

/** Endereço público do bot, de SITE_URL, sempre terminando em barra. */
export function site(): string {
  const url = process.env.SITE_URL;
  if (!url) throw new Error('Falta a variável SITE_URL.');
  return new URL('/', url).href;
}

const LIMITE_URL = 2048;
const id36 = (id: string) => BigInt(id).toString(36);
const deId36 = (s: string) => {
  let n = 0n;
  for (const c of s) n = n * 36n + BigInt(parseInt(c, 36));
  return n.toString();
};

/** 0: português automático, 1: inglês automático, 2 e 3: os mesmos, fixados pelo servidor. */
const falas = (e: Estado) => Number(e.idioma === 'en') + 2 * Number(!!e.fixo);
const empacotar = (e: Estado): unknown[] => [1, id36(e.dono), e.call && id36(e.call), e.naCall.map(id36).join(' '), e.extras.map(id36).join(' '), e.fora.map(id36).join(' '), e.livres, e.times, e.nomes, e.grupos, e.salas.map((s) => s && id36(s)), e.separados.map(id36).join(' '), ...(e.antes ? [[empacotar({ ...e.antes.estado, antes: undefined }), e.antes.quem, MUDANCAS.indexOf(e.antes.mudanca)]] : falas(e) ? [0] : []), ...(falas(e) ? [falas(e)] : [])];

export function guardar(e: Estado): string {
  const url = `${site()}#${deflateRawSync(JSON.stringify(empacotar(e)), { level: 9 }).toString('base64url')}`;
  if (url.length > LIMITE_URL) throw new ErroDeUso('É gente demais para um sorteio só. Tire alguns nomes ou escolha uma call menor.', 'That’s too many people for one draw. Take some names out or choose a smaller voice channel.');
  return url;
}

export function recuperar(url: string | undefined): Estado {
  const codigo = url?.split('#')[1];
  if (!codigo) throw new ErroDeUso('Não consegui ler este painel. Use **/sortear** para abrir outro.', 'I couldn’t read this panel. Use **/draw** to open another one.');
  return desempacotar(JSON.parse(inflateRawSync(Buffer.from(codigo, 'base64url')).toString()));
}

function desempacotar([, dono, call, naCall, extras, fora, livres, times, nomes, grupos, salas, separados, antes, fala = 0]: any[]): Estado {
  const ids = (s: string) => (s ? s.split(' ').map(deId36) : []);
  return { dono: deId36(dono), call: call && deId36(call), naCall: ids(naCall), extras: ids(extras), fora: ids(fora), livres, times, nomes, grupos: grupos ?? [], salas: (salas ?? []).map((s: string) => s && deId36(s)), separados: ids(separados), ...(fala % 2 && { idioma: 'en' as const }), ...(fala > 1 && { fixo: true }), ...(antes && { antes: { estado: desempacotar(antes[0]), quem: antes[1], mudanca: MUDANCAS[antes[2]]! } }) }; // mensagens antigas não têm os últimos
}

const MAX_NO_MENU = 25; // limite do Discord

/** O menu de membros traz a call inteira marcada, se couber. Senão, traz só os adicionados à parte. */
export const callNoMenu = (e: Estado) => new Set([...e.naCall, ...e.extras]).size <= MAX_NO_MENU;

export type Pessoa = { id: string } | { nome: string };

export function participantes(e: Estado): Pessoa[] {
  const fora = new Set(e.fora);
  const ids = [...new Set([...e.naCall, ...e.extras])].filter((id) => !fora.has(id));
  return [...ids.map((id) => ({ id })), ...e.livres.map((nome) => ({ nome }))];
}

/** Quem foi separado e vai mesmo jogar. Uma pessoa só não tem de quem se separar. */
export function separadosNoJogo(e: Estado): string[] {
  const jogam = new Set(participantes(e).flatMap((p) => ('id' in p ? [p.id] : [])));
  const ids = e.separados.filter((id) => jogam.has(id));
  return ids.length > 1 ? ids : [];
}

/** Os times que estão no resultado. Vazio no painel e em mensagens antigas. */
export function gruposDe(e: Estado): Pessoa[][] {
  const todos = participantes(e);
  return e.grupos.map((g) => g.flatMap((n) => todos[n] ?? []));
}

/** Todas as calls em que o sorteio está espalhado: a escolhida e as que receberam os times. */
export const callsDoSorteio = (e: Estado) => [...new Set([e.call, ...e.salas])].filter((id): id is string => !!id);
