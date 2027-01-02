import { CONECTAR, MOVER, pessoasNaCall, pode, VER, type Servidor } from './calls.js';
import { api, ErroDaApi } from './discord.js';
import { callsDoSorteio, gruposDe, site, type Estado } from './estado.js';
import { chave, ErroDeUso, nomePadrao, nomesDosTimes } from './sorteio.js';

/** Ver canais, Conectar e Mover membros: tudo o que o bot pede ao entrar em um servidor. */
export const PERMISSOES = String(VER | CONECTAR | MOVER);
const VOZ = 2;

const cargosDe = (s: Servidor, id: string) =>
  s.members.find((m) => m.user.id === id)?.roles ?? s.voice_states.find((v) => v.user_id === id)?.member?.roles ?? [];

export const semPermissao = (servidor: string) => new ErroDeUso(
  `Para mover as pessoas, preciso das permissões **Conectar** e **Mover membros** nas calls. Quem administra o servidor pode [liberar aqui](<${site()}adicionar?servidor=${servidor}>).`,
  `To move people, I need the **Connect** and **Move Members** permissions in the voice channels. A server admin can [allow it here](<${site()}adicionar?servidor=${servidor}>).`);

const PRECISA = [[VER, 'Ver canal', 'View Channel'], [CONECTAR, 'Conectar', 'Connect'], [MOVER, 'Mover membros', 'Move Members']] as const;

/**
 * Confere se o bot pode tirar e colocar gente na call. As regras da própria call valem mais que o cargo:
 * em uma call fechada, liberar o servidor de novo não adianta, então o aviso diz o que mudar nela.
 */
export function conferirBot(s: Servidor, call: string, bot: string): void {
  const canal = s.channels.find((c) => c.id === call), cargos = cargosDe(s, bot);
  if (!canal) return;
  const nega = (p: bigint) => !pode(s, canal as never, bot, cargos, p);
  // sem ver a call, o bot também não recebe as outras regras dela: melhor pedir tudo de uma vez
  const falta = PRECISA.filter(([p]) => nega(VER) || nega(p));
  if (!falta.length) return;
  if (!pode(s, {}, bot, cargos, VER | CONECTAR | MOVER)) throw semPermissao(s.id);
  const lista = (idioma: string, nomes: string[]) => new Intl.ListFormat(idioma).format(nomes.map((n) => `**${n}**`));
  throw new ErroDeUso(`A call <#${call}> é fechada para mim, então não consigo mover ninguém de lá nem para lá. Quem administra o servidor pode abrir **Editar canal → Permissões** nela, adicionar o cargo **Sorteco** e liberar ${lista('pt-BR', falta.map(([, pt]) => pt))}. Outra saída é fazer o sorteio em uma call aberta. [Ver o passo a passo](<${site()}ajuda#call-privada>)`,
    `The voice channel <#${call}> is closed to me, so I can’t move anyone out of it or into it. A server admin can open **Edit Channel → Permissions** there, add the **Sorteco** role and allow ${lista('en', falta.map(([, , en]) => en))}. Or run the draw in an open voice channel. [See the steps](<${site()}en/help#call-privada>)`);
}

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
  if (!origem || !pode(s, origem as never, quem, cargos, VER | MOVER)) throw new ErroDeUso('Só quem está na call do sorteio pode mover as pessoas.', 'Only people in the draw’s voice channel can move everyone.');
}

/**
 * Escolhe a call de cada time, sem perguntar nada: primeiro a que tem o nome do time, depois a que ele já usava,
 * depois a própria call do sorteio e, por fim, as vazias mais próximas dela.
 */
export function escolherSalas(s: Servidor, e: Estado, bot: string, quem: string, cargos: string[]): string[] {
  const onde = ondeEstao(s, e);
  const origem = s.channels.find((c) => c.id === e.call);
  if (!origem || !onde.size) throw new ErroDeUso('Ninguém deste sorteio está na call agora.', 'Nobody from this draw is in the voice channel right now.');
  conferirBot(s, origem.id, bot);

  const tamanhos = gruposDe(e).map((g) => g.filter((p) => 'id' in p && onde.has(p.id)).length);
  if (!tamanhos.some(Boolean)) throw new ErroDeUso('Ninguém deste sorteio está na call agora.', 'Nobody from this draw is in the voice channel right now.');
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

  // "Time 1" e "Team 1" valem igual: a call fixa serve a sorteios nos dois idiomas
  const nomes = nomesDosTimes(e.nomes, e.times, e.idioma).map((n, i) => (e.nomes[i] ? [n] : [nomePadrao(i, 'pt'), nomePadrao(i, 'en')]).map(chave));
  const salas = tamanhos.map(() => '');
  const preferencias: ((c: ReturnType<typeof lugar>, time: number) => boolean)[] = [
    (c, t) => nomes[t]!.includes(chave(c.name ?? '')),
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
  if (faltam) throw new ErroDeUso(`${faltam === 1 ? 'Falta 1 call vazia' : `Faltam ${faltam} calls vazias`} para separar os times. Crie ${faltam === 1 ? 'uma' : 'mais'} que todo mundo possa abrir e clique de novo.`,
    `${faltam === 1 ? '1 more empty voice channel is' : `${faltam} more empty voice channels are`} needed to split the teams. Create ${faltam === 1 ? 'one' : 'them'} where everyone can join and click again.`);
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
          console.error('Não consegui mover uma pessoa', erro);
          ficaram.push(ida.id);
          break;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: POR_VEZ }, trabalhar));
  // as permissões já foram conferidas antes: aqui o link para liberar não ajudaria
  if (proibido && !foram) throw new ErroDeUso('O Discord não me deixou mover ninguém. Confira se o cargo **Sorteco** pode **Conectar** e **Mover membros** nas calls do sorteio.', 'Discord didn’t let me move anyone. Check that the **Sorteco** role can **Connect** and **Move Members** in the draw’s voice channels.');
  return { foram, ficaram };
}
