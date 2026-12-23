import { deflateRawSync, inflateRawSync } from 'node:zlib';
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
}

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

export function guardar(e: Estado): string {
  const dados = [1, id36(e.dono), e.call && id36(e.call), e.naCall.map(id36).join(' '), e.extras.map(id36).join(' '), e.fora.map(id36).join(' '), e.livres, e.times, e.nomes];
  const url = `${site()}#${deflateRawSync(JSON.stringify(dados), { level: 9 }).toString('base64url')}`;
  if (url.length > LIMITE_URL) throw new ErroDeUso('É gente demais para um sorteio só. Tire alguns nomes ou escolha uma call menor.');
  return url;
}

export function recuperar(url: string | undefined): Estado {
  const codigo = url?.split('#')[1];
  if (!codigo) throw new ErroDeUso('Não consegui ler este painel. Use **/sortear** para abrir outro.');
  const [, dono, call, naCall, extras, fora, livres, times, nomes] = JSON.parse(inflateRawSync(Buffer.from(codigo, 'base64url')).toString());
  const ids = (s: string) => (s ? s.split(' ').map(deId36) : []);
  return { dono: deId36(dono), call: call && deId36(call), naCall: ids(naCall), extras: ids(extras), fora: ids(fora), livres, times, nomes };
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
