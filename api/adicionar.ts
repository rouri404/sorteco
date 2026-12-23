const VER_CANAIS = '1024';

/** Leva à tela do Discord que adiciona o bot a um servidor. */
export function GET(): Response {
  const id = process.env.DISCORD_APPLICATION_ID;
  if (!id) throw new Error('Falta a variável DISCORD_APPLICATION_ID.');
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({ client_id: id, scope: 'bot applications.commands', permissions: VER_CANAIS, integration_type: '0' }).toString();
  return new Response(null, { status: 302, headers: { Location: url.href, 'Cache-Control': 'no-store' } });
}
