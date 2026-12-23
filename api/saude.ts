import { api } from '../src/discord.js';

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
  return Response.json({ ok, ...itens }, { status: ok ? 200 : 503, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60' } });
}
