import { del, get, put } from '@vercel/blob';
import { getCache } from '@vercel/functions';

export type Idioma = 'pt' | 'en';
/** O mesmo texto nos dois idiomas do bot. */
export interface Texto { pt: string; en: string }
export const t = (pt: string, en: string): Texto => ({ pt, en });
/** Junta vários textos em um, na mesma ordem. */
export const juntar = (textos: Texto[], meio: string): Texto => t(textos.map((x) => x.pt).join(meio), textos.map((x) => x.en).join(meio));
/** Escolhe entre o texto em português e o em inglês. */
export const em = (idioma: Idioma | undefined) => <T>(pt: T, en: T): T => (idioma === 'en' ? en : pt);
/** O Discord manda o idioma do aplicativo de quem usou. Quem usa outro idioma vê português, como nos comandos. */
export const doDiscord = (locale: string | undefined): Idioma => (locale?.startsWith('en') ? 'en' : 'pt');

// O idioma fixo de um servidor é a única coisa que o bot guarda de verdade: um arquivo com "pt" ou "en", sem nada de pessoas.
const caminho = (servidor: string) => `idiomas/${servidor}`;
const memoria = () => getCache({ namespace: 'sorteco' });
const UMA_HORA = 3600;
const temOnde = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const valido = (v: unknown): Idioma | null => (v === 'pt' || v === 'en' ? v : null);

/** O idioma que o servidor fixou, ou null no automático. Uma falha aqui nunca impede o sorteio. */
export async function idiomaFixo(servidor: string): Promise<Idioma | null> {
  if (!temOnde()) return null;
  try {
    const salvo = await memoria().get(`idioma:${servidor}`).catch(() => null);
    if (salvo) return valido(salvo);
    const arquivo = await get(caminho(servidor), { access: 'private', useCache: false, abortSignal: AbortSignal.timeout(3_000) });
    const idioma = arquivo?.stream ? valido((await new Response(arquivo.stream).text()).trim()) : null;
    await lembrar(servidor, idioma);
    return idioma;
  } catch (erro) {
    console.error('Idioma do servidor não foi lido', erro);
    return null;
  }
}

/** Se dá para ler o armazenamento, sem passar pelo cache. Para /saude: idiomaFixo esconde a falha e segue no automático. */
export const armazenamentoResponde = async () => temOnde() && get(caminho('saude'), { access: 'private', useCache: false, abortSignal: AbortSignal.timeout(3_000) }).then(() => true, (erro) => (console.error('Armazenamento não respondeu', erro), false));

/** Fixa o idioma do servidor. Com null, apaga a escolha e volta ao automático. */
export async function fixarIdioma(servidor: string, idioma: Idioma | null): Promise<void> {
  if (!temOnde()) throw new Error('Falta ligar um Vercel Blob ao projeto.');
  const abortSignal = AbortSignal.timeout(8_000);
  if (idioma) await put(caminho(servidor), idioma, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'text/plain', abortSignal });
  else await del(caminho(servidor), { abortSignal });
  await lembrar(servidor, idioma);
}
const lembrar = (servidor: string, idioma: Idioma | null) => memoria().set(`idioma:${servidor}`, idioma ?? 'auto', { ttl: UMA_HORA, name: 'idioma do servidor' }).catch((erro) => console.error('Idioma não entrou no cache', erro));
