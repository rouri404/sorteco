// Registra /start, /sortear, /ajuda e /idioma em todos os servidores e configura a descrição e o botão "Adicionar" do perfil.
// Quem usa o Discord em inglês vê /draw, /help e /language, com as opções também em inglês; o bot recebe sempre os nomes em português.
import { EMOJIS } from '../src/emojis.ts';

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
const onde = {
  type: 1,
  integration_types: [0], // instalado em servidores
  contexts: [0], // usado dentro de servidores
};
const comum = {
  ...onde,
  description: 'Sorteia times com quem está na call',
  description_localizations: ingles('Split the people in your voice channel into random teams'),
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
  { ...onde, name: 'ajuda', name_localizations: ingles('help'), description: 'Mostra como usar o Sorteco, só para você', description_localizations: ingles('Show how to use Sorteco, only to you') },
  {
    ...onde, name: 'idioma', name_localizations: ingles('language'), description: 'Fixa o idioma do Sorteco neste servidor', description_localizations: ingles('Set a fixed language for Sorteco on this server'),
    default_member_permissions: '32', // só aparece para quem pode gerenciar o servidor
    options: [{ ...opcao(3, 'idioma', 'language', 'Em que idioma eu falo aqui', 'Which language I speak here'), required: true, choices: [
      { name: 'Português', value: 'pt' }, { name: 'English', value: 'en' },
      { name: 'Automático: o do Discord de quem abre o sorteio', name_localizations: ingles('Automatic: the Discord language of whoever opens the draw'), value: 'auto' },
    ] }],
  },
]);
console.log('Registrados em todos os servidores:', comandos.map((c) => `/${c.name}`).join(', '));

// sem isto, os comandos antigos, só do servidor de testes, apareceriam em dobro
if (servidor) await chamar('PUT', `/applications/${app}/guilds/${servidor}/commands`, []);

const oauth2_install_params = { scopes: ['bot', 'applications.commands'], permissions: '17826816' }; // ver canais, conectar e mover membros
// "Sobre mim": o Discord aceita um texto só, de até 400 caracteres, então ele vai nos dois idiomas
const emoji = (nome) => `<:${nome}:${EMOJIS[nome]}>`;
const description = `${emoji('sorteco_feliz')} Quem joga com quem? Deixa comigo: sorteio times com quem está na sua call! Use \`/sortear\`.

${emoji('time_1')} Who plays with whom? Leave it to me: I split your voice channel into random teams! Use \`/draw\`.

${emoji('time_2')} Idioma: \`/idioma\` · Language: \`/language\`

${emoji('time_3')} https://sorteco.cotoo.dev`;
if (description.length > 400) throw new Error(`A descrição tem ${description.length} caracteres; o máximo é 400.`);
await chamar('PATCH', '/applications/@me', { description, integration_types_config: { 0: { oauth2_install_params } } });
console.log('Descrição e botão "Adicionar" do perfil configurados');
