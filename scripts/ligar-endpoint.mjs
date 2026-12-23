// Diz ao Discord para onde enviar o /start e os cliques. Rode depois que o DNS de SITE_URL funcionar.
const { DISCORD_BOT_TOKEN: token, SITE_URL: site } = process.env;
const r = await fetch('https://discord.com/api/v10/applications/@me', {
  method: 'PATCH',
  headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ interactions_endpoint_url: new URL('/api/interactions', site).href }),
});
const corpo = await r.json();
console.log(r.ok ? `Ligado: ${corpo.interactions_endpoint_url}` : `Falhou: ${r.status} ${JSON.stringify(corpo)}`);
process.exit(r.ok ? 0 : 1);
