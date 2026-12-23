// Registra o /start só no servidor de DISCORD_GUILD_ID.
const { DISCORD_BOT_TOKEN: token, DISCORD_GUILD_ID: servidor, DISCORD_APPLICATION_ID: app } = process.env;
const r = await fetch(`https://discord.com/api/v10/applications/${app}/guilds/${servidor}/commands`, {
  method: 'PUT',
  headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify([{ name: 'start', type: 1, description: 'Sorteia times com quem está na call' }]),
});
console.log(r.ok ? `Registrado: ${(await r.json()).map((c) => `/${c.name}`).join(', ')}` : `Falhou: ${r.status} ${await r.text()}`);
process.exit(r.ok ? 0 : 1);
