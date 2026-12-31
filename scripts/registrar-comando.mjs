// Registra /start e /sortear em todos os servidores e configura o botão "Adicionar" do perfil.
// Quem usa o Discord em inglês vê /sortear como /draw; o bot recebe sempre "sortear".
const { DISCORD_BOT_TOKEN: token, DISCORD_GUILD_ID: servidor, DISCORD_APPLICATION_ID: app } = process.env;

async function chamar(metodo, caminho, corpo) {
  const r = await fetch(`https://discord.com/api/v10${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(`${metodo} ${caminho.split('/')[1]}: ${r.status} ${await r.text()}`);
  return r.json();
}

const ingles = (texto) => ({ 'en-US': texto, 'en-GB': texto });
const comum = {
  type: 1,
  description: 'Sorteia times com quem está na call',
  description_localizations: ingles('Split the people in your voice channel into random teams'),
  integration_types: [0], // instalado em servidores
  contexts: [0], // usado dentro de servidores
  options: [{
    type: 4, name: 'times', min_value: 2, max_value: 10, required: false,
    description: 'Quantos times. Preencha para sortear direto, sem abrir o painel',
    name_localizations: ingles('teams'),
    description_localizations: ingles('How many teams. Fill it in to draw right away, without the panel'),
  }],
};
const comandos = await chamar('PUT', `/applications/${app}/commands`, [
  { ...comum, name: 'start' },
  { ...comum, name: 'sortear', name_localizations: ingles('draw') },
]);
console.log('Registrados em todos os servidores:', comandos.map((c) => `/${c.name}`).join(', '));

// sem isto, os comandos antigos, só do servidor de testes, apareceriam em dobro
if (servidor) await chamar('PUT', `/applications/${app}/guilds/${servidor}/commands`, []);

const oauth2_install_params = { scopes: ['bot', 'applications.commands'], permissions: '17826816' }; // ver canais, conectar e mover membros
await chamar('PATCH', '/applications/@me', { integration_types_config: { 0: { oauth2_install_params } } });
console.log('Botão "Adicionar" do perfil configurado');
