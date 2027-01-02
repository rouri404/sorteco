import { getCache } from '@vercel/functions';
import { api } from '../src/discord.js';
import { armazenamentoResponde } from '../src/idioma.js';

const POUCAS_CONEXOES = 200;

/** Diz se o bot está pronto para uso. Público: só devolve sim ou não para cada item. */
export async function GET(): Promise<Response> {
  const itens = { discord: false, endereco: false, conexoes: false };
  try {
    const [app, gw] = await Promise.all([
      api<{ interactions_endpoint_url: string | null }>('GET', '/applications/@me'),
      api<{ session_start_limit: { remaining: number } }>('GET', '/gateway/bot'),
    ]);
    itens.discord = true;
    itens.endereco = app.interactions_endpoint_url === new URL('/api/interactions', process.env.SITE_URL).href;
    itens.conexoes = gw.session_start_limit.remaining > POUCAS_CONEXOES;
  } catch (erro) {
    console.error('Falha na verificação de saúde', erro);
  }
  const ok = Object.values(itens).every(Boolean);
  // se a anotação da última verificação ainda existe. Não entra no ok: sem ela, o bot só deixa de encerrar os sorteios antigos
  const cache = getCache({ namespace: 'sorteco' }), memoria = (await cache.get('saude').catch(() => null)) === true;
  await cache.set('saude', true, { ttl: 86_400 }).catch(() => {});
  // também fora do ok: sem o armazenamento, o bot segue no idioma automático
  const idioma = await armazenamentoResponde();
  return Response.json({ ok, ...itens, memoria, idioma }, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } });
}
