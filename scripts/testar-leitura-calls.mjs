// Teste: dá para ler quem está nas calls com uma conexão rápida ao Gateway?
// Uso: node --env-file=.env scripts/testar-leitura-calls.mjs
// Cada execução gasta 1 das 1.000 conexões diárias do bot.
const { DISCORD_BOT_TOKEN: token, DISCORD_GUILD_ID: guildId, DISCORD_APPLICATION_ID: appId, DISCORD_PUBLIC_KEY: key } = process.env;
const formato = {
  DISCORD_APPLICATION_ID: /^\d{17,20}$/.test(appId ?? ''),
  DISCORD_PUBLIC_KEY: /^[0-9a-f]{64}$/i.test(key ?? ''),
  DISCORD_BOT_TOKEN: /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token ?? ''),
  DISCORD_GUILD_ID: /^\d{17,20}$/.test(guildId ?? ''),
};
console.log('Formato dos valores:', formato);
if (Object.values(formato).includes(false)) process.exit(1);

const api = async (path) => {
  const r = await fetch(`https://discord.com/api/v10${path}`, { headers: { Authorization: `Bot ${token}` } });
  if (!r.ok) throw new Error(`${path.replace(/\d{17,20}/g, '<id>')}: HTTP ${r.status}`);
  return r.json();
};
const app = await api('/applications/@me');
console.log('ID confere:', app.id === appId, '| chave pública confere:', app.verify_key === key);
const gw = await api('/gateway/bot');
console.log('Conexões restantes hoje:', gw.session_start_limit.remaining, 'de', gw.session_start_limit.total);
await api(`/guilds/${guildId}`);
console.log('Bot está no servidor: true');

const inicio = performance.now();
const guild = await new Promise((resolve, reject) => {
  const ws = new WebSocket(`${gw.url}/?v=10&encoding=json`);
  const fim = setTimeout(() => { ws.close(); reject(new Error('Tempo esgotado (15 s)')); }, 15_000);
  ws.onclose = (e) => { clearTimeout(fim); reject(new Error(`Conexão fechada: ${e.code} ${e.reason}`)); };
  ws.onmessage = ({ data }) => {
    const { op, t, d } = JSON.parse(data);
    // Guilds (1 << 0) + GuildVoiceStates (1 << 7)
    if (op === 10) ws.send(JSON.stringify({ op: 2, d: { token, intents: 1 | (1 << 7), properties: { os: 'linux', browser: 'sorteco', device: 'sorteco' } } }));
    if (op === 9) { ws.close(); reject(new Error('Sessão recusada (opcode 9)')); }
    if (t === 'GUILD_CREATE' && d.id === guildId) { clearTimeout(fim); resolve(d); ws.close(1000); }
  };
});
console.log(`Leitura pelo Gateway: ${Math.round(performance.now() - inicio)} ms`);

const estados = guild.voice_states ?? [];
const membros = new Map(guild.members.map((m) => [m.user.id, m]));
const calls = guild.channels.filter((c) => c.type === 2);
console.log('Calls no servidor:', calls.length, '| pessoas em call:', estados.length);
console.log('Com dados de membro no evento:', estados.filter((v) => v.member || membros.has(v.user_id)).length, 'de', estados.length);
calls.map((c) => estados.filter((v) => v.channel_id === c.id).length).filter(Boolean).forEach((n, i) => console.log(`  Call ocupada ${i + 1}: ${n} pessoa(s)`));
