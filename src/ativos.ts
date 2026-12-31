import { getCache } from '@vercel/functions';
import { api, ErroDaApi } from './discord.js';
import { recuperar, type Estado } from './estado.js';
import { comoEstava, CORAL } from './telas.js';

/** Uma mensagem do bot que ainda tem botões. Só IDs: nada do que foi sorteado fica aqui. */
interface Ativo { id: string; dono: string; call: string | null }
const UM_DIA = 86_400;
const MAX = 20; // por canal
// o cache é compartilhado com outros projetos da conta, daí o prefixo
const memoria = () => getCache({ namespace: 'sorteco' });

/**
 * Anota que esta mensagem é a que vale e tira os botões das outras, para haver um só sorteio aberto por pessoa no canal.
 * Um resultado novo também encerra os sorteios da mesma call feitos por outra pessoa.
 * Sem banco e sem ler o canal: se o cache perder a anotação, os botões antigos só continuam lá.
 */
export async function soEste(canal: string | undefined, id: string | undefined, e: Estado, sorteou: boolean, jaSemBotoes?: string): Promise<void> {
  if (!canal || !id) return;
  try {
    const chave = `ativos:${canal}`, lista = ((await memoria().get(chave)) as Ativo[] | null) ?? [];
    const outros = lista.filter((a) => a.id !== id && a.id !== jaSemBotoes);
    const encerra = (a: Ativo) => a.dono === e.dono || (sorteou && !!e.call && a.call === e.call);
    await memoria().set(chave, [...outros.filter((a) => !encerra(a)), { id, dono: e.dono, call: e.call }].slice(-MAX), { ttl: UM_DIA, name: 'sorteios abertos' });
    await Promise.all(outros.filter(encerra).map((a) => encerrar(canal, a.id)));
  } catch (erro) {
    console.error('Sorteios antigos não foram encerrados', erro); // o sorteio em si já saiu
  }
}

/** O resultado fica como registro, sem botões. Um painel que veio de Ajustar volta a ser resultado, e um que nunca sorteou some. */
async function encerrar(canal: string, id: string): Promise<void> {
  const caminho = `/channels/${canal}/messages/${id}`;
  try {
    const m = await api<{ embeds?: { url?: string; color?: number }[] }>('PATCH', caminho, { components: [] });
    const cartao = m.embeds?.[0];
    if (cartao?.color !== CORAL) return;
    const { antes } = recuperar(cartao.url);
    await (antes ? api('PATCH', caminho, { ...comoEstava(antes), components: [] }) : api('DELETE', caminho));
  } catch (erro) {
    if (erro instanceof ErroDaApi && erro.status === 404) return; // já foi apagada
    console.error('Sorteio antigo não foi encerrado', erro);
  }
}
