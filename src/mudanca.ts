import { CONECTAR, MOVER, pessoasNaCall, pode, VER, type Servidor } from './calls.js';
import { api, ErroDaApi } from './discord.js';
import { callsDoSorteio, gruposDe, site, type Estado } from './estado.js';
import { chave, ErroDeUso, nomesDosTimes } from './sorteio.js';

/** Ver canais, Conectar e Mover membros: tudo o que o bot pede ao entrar em um servidor. */
export const PERMISSOES = String(VER | CONECTAR | MOVER);
const VOZ = 2;

const cargosDe = (s: Servidor, id: string) =>
  s.members.find((m) => m.user.id === id)?.roles ?? s.voice_states.find((v) => v.user_id === id)?.member?.roles ?? [];

export const semPermissao = (servidor: string) => new ErroDeUso(
  `Para mover as pessoas, preciso das permissões **Conectar** e **Mover membros** nas calls. Quem administra o servidor pode [liberar aqui](<${site()}adicionar?servidor=${servidor}>).`);

/**
 * As calls dos times só contam enquanto alguém do sorteio estiver nelas. Se o grupo já voltou por conta própria,
 * quem entrou lá depois não tem nada a ver com um resultado antigo.
 */
export function largarSalasAlheias(s: Servidor, e: Estado): void {
  const nossos = new Set([...e.naCall, ...e.extras]);
  e.salas = e.salas.map((sala) => (sala && (sala === e.call || pessoasNaCall(s, sala).some((id) => nossos.has(id))) ? sala : ''));
}

/** Em que call do sorteio cada pessoa está agora. Quem está em outra call não aparece, e o bot não mexe com ela. */
export function ondeEstao(s: Servidor, e: Estado): Map<string, string> {
  return new Map(callsDoSorteio(e).flatMap((call) => pessoasNaCall(s, call).map((id) => [id, call] as const)));
}

/** Estar na call basta. De fora, só quem já poderia mover as pessoas pelo próprio Discord. */
export function conferirQuemMove(s: Servidor, e: Estado, quem: string, cargos: string[]): void {
  if (ondeEstao(s, e).has(quem)) return;
  const origem = s.channels.find((c) => c.id === e.call);
  if (!origem || !pode(s, origem as never, quem, cargos, VER | MOVER)) throw new ErroDeUso('Só quem está na call do sorteio pode mover as pessoas.');
}

/**
 * Escolhe a call de cada time, sem perguntar nada: primeiro a que tem o nome do time, depois a que ele já usava,
 * depois a própria call do sorteio e, por fim, as vazias mais próximas dela.
 */
export function escolherSalas(s: Servidor, e: Estado, bot: string, quem: string, cargos: string[]): string[] {
  const onde = ondeEstao(s, e);
  const origem = s.channels.find((c) => c.id === e.call);
  if (!origem || !onde.size) throw new ErroDeUso('Ninguém deste sorteio está na call agora.');
  if (!pode(s, origem as never, bot, cargosDe(s, bot), VER | MOVER)) throw semPermissao(s.id);

  const tamanhos = gruposDe(e).map((g) => g.filter((p) => 'id' in p && onde.has(p.id)).length);
  if (!tamanhos.some(Boolean)) throw new ErroDeUso('Ninguém deste sorteio está na call agora.');
  const nossas = new Set(callsDoSorteio(e));
  const gente = [...onde.keys()].map((id) => ({ id, cargos: cargosDe(s, id) })).concat({ id: quem, cargos });
  const lugar = (c: Servidor['channels'][number]) => c as { id: string; name?: string; parent_id?: string | null; position?: number; user_limit?: number };
  const longe = (c: Servidor['channels'][number]) =>
    (lugar(c).parent_id === lugar(origem).parent_id ? 0 : 1000) + Math.abs((lugar(c).position ?? 0) - (lugar(origem).position ?? 0));

  const vagas = s.channels
    .filter((c) => c.type === VOZ && c.id !== s.afk_channel_id && (nossas.has(c.id) || !pessoasNaCall(s, c.id).length))
    .filter((c) => pode(s, c as never, bot, cargosDe(s, bot), VER | CONECTAR | MOVER))
    // uma call que alguém do grupo não pode abrir sozinho não serve: o bot não dá acesso a lugar fechado
    .filter((c) => c.id === e.call || gente.every((p) => pode(s, c as never, p.id, p.cargos, VER | CONECTAR)))
    .sort((a, b) => longe(a) - longe(b))
    .map(lugar);

  const nomes = nomesDosTimes(e.nomes, e.times);
  const salas = tamanhos.map(() => '');
  const preferencias: ((c: ReturnType<typeof lugar>, time: number) => boolean)[] = [
    (c, t) => chave(c.name ?? '') === chave(nomes[t]!),
    (c, t) => c.id === e.salas[t],
    (c) => c.id === e.call,
    () => true,
  ];
  for (const serve of preferencias) tamanhos.forEach((tamanho, t) => {
    if (!tamanho || salas[t]) return;
    const n = vagas.findIndex((c) => (!c.user_limit || c.user_limit >= tamanho) && serve(c, t));
    if (n >= 0) salas[t] = vagas.splice(n, 1)[0]!.id;
  });

  const faltam = tamanhos.filter((tamanho, t) => tamanho && !salas[t]).length;
  if (faltam) throw new ErroDeUso(`${faltam === 1 ? 'Falta 1 call vazia' : `Faltam ${faltam} calls vazias`} para separar os times. Crie ${faltam === 1 ? 'uma' : 'mais'} que todo mundo possa abrir e clique de novo.`);
  return salas;
}

const FORA_DE_CALL = 40032;
const POR_VEZ = 5;
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Move várias pessoas ao mesmo tempo, no ritmo que o Discord aceita. Devolve quem ficou para trás. */
export async function levar(servidor: string, idas: { id: string; para: string }[], fim = Date.now() + 35_000): Promise<{ foram: number; ficaram: string[] }> {
  const fila = [...idas], ficaram: string[] = [];
  let foram = 0, proibido = false, liberaEm = 0;
  const trabalhar = async () => {
    for (let ida = fila.shift(); ida; ida = fila.shift()) {
      for (;;) {
        const falta = liberaEm - Date.now();
        if (proibido || Math.max(Date.now(), liberaEm) > fim) { ficaram.push(ida.id); break; }
        if (falta > 0) { await dormir(falta); continue; }
        try {
          await api('PATCH', `/guilds/${servidor}/members/${ida.id}`, { channel_id: ida.para });
          foram++;
          break;
        } catch (erro) {
          const status = erro instanceof ErroDaApi ? erro.status : 0;
          if (status === 429) { liberaEm = Math.max(liberaEm, Date.now() + Math.max((erro as ErroDaApi).espera, 0.25) * 1000); continue; }
          if (erro instanceof ErroDaApi && erro.codigo === FORA_DE_CALL) break; // saiu da call no meio do caminho
          if (status === 403) proibido = true;
          else console.error('Não consegui mover uma pessoa', erro);
          ficaram.push(ida.id);
          break;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: POR_VEZ }, trabalhar));
  if (proibido && !foram) throw semPermissao(servidor);
  return { foram, ficaram };
}
