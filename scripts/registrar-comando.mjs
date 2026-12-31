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
const opcao = (type, name, emIngles, description, descricaoEmIngles, limites) =>
  ({ type, name, description, required: false, name_localizations: ingles(emIngles), description_localizations: ingles(descricaoEmIngles), ...limites });
const comum = {
  type: 1,
  description: 'Sorteia times com quem está na call',
  description_localizations: ingles('Split the people in your voice channel into random teams'),
  integration_types: [0], // instalado em servidores
  contexts: [0], // usado dentro de servidores
  // todas opcionais; com qualquer uma, o sorteio sai direto, sem abrir o painel. Lidas em src/pedido.ts
  options: [
    opcao(4, 'times', 'teams', 'Quantos times, de 2 a 10', 'How many teams, from 2 to 10', { min_value: 2, max_value: 10 }),
    opcao(3, 'nomes', 'names', 'Nomes dos times, separados por vírgula: Lobos, Corujas', 'Team names, separated by commas: Wolves, Owls', { max_length: 600 }),
    opcao(7, 'call', 'voice', 'Call do sorteio. Sem isto, vale a sua', 'Voice channel to draw from. Yours by default', { channel_types: [2] }),
    opcao(3, 'adicionar', 'add', 'Quem mais joga: marque com @ ou escreva nomes separados por vírgula', 'Who else plays: @mention them or type names separated by commas', { max_length: 1000 }),
    opcao(3, 'fora', 'out', 'Quem está na call mas não joga: marque com @', 'Who is in the call but not playing: @mention them', { max_length: 1000 }),
    opcao(3, 'separar', 'split', 'Quem não pode cair no mesmo time: marque com @', 'Who must not end up on the same team: @mention them', { max_length: 1000 }),
  ],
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
