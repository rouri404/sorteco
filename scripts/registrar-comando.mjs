// Registra /start e /sortear só no servidor de DISCORD_GUILD_ID.
// Quem usa o Discord em inglês vê /sortear como /draw; o bot recebe sempre "sortear".
const description = 'Sorteia times com quem está na call';
const ingles = (texto) => ({ 'en-US': texto, 'en-GB': texto });
const description_localizations = ingles('Split the people in your voice channel into random teams');
const { DISCORD_BOT_TOKEN: token, DISCORD_GUILD_ID: servidor, DISCORD_APPLICATION_ID: app } = process.env;
const r = await fetch(`https://discord.com/api/v10/applications/${app}/guilds/${servidor}/commands`, {
  method: 'PUT',
  headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify([
    { name: 'start', type: 1, description, description_localizations },
    { name: 'sortear', type: 1, description, description_localizations, name_localizations: ingles('draw') },
  ]),
});
console.log(r.ok ? `Registrado: ${(await r.json()).map((c) => `/${c.name}`).join(', ')}` : `Falhou: ${r.status} ${await r.text()}`);
process.exit(r.ok ? 0 : 1);
