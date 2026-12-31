import { PERMISSOES } from '../src/mudanca.js';

/** Leva à tela do Discord que adiciona o bot a um servidor. Com ?servidor=ID, ele já vem escolhido. */
export function GET(pedido: Request): Response {
  const id = process.env.DISCORD_APPLICATION_ID;
  if (!id) throw new Error('Falta a variável DISCORD_APPLICATION_ID.');
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({ client_id: id, scope: 'bot applications.commands', permissions: PERMISSOES, integration_type: '0' }).toString();
  const servidor = new URL(pedido.url).searchParams.get('servidor');
  if (servidor && /^\d{17,20}$/.test(servidor)) url.searchParams.set('guild_id', servidor);
  return new Response(null, { status: 302, headers: { Location: url.href, 'Cache-Control': 'no-store' } });
}
