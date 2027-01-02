// Discord de mentira para ver e testar o bot sem publicar: npm run simular
// O bot é o de verdade (src/); aqui só as respostas do Discord são inventadas. Nada sai do computador.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { registerHooks } from 'node:module';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORTA = Number(process.env.PORTA ?? 4190);
const ATRASO = Number(process.env.ATRASO ?? 700); // o Discord de verdade também demora
const raiz = fileURLToPath(new URL('../../', import.meta.url));
process.env.SITE_URL = `http://localhost:${PORTA}/`;
process.env.DISCORD_BOT_TOKEN = 'simulador';
// o idioma fixo fica só na memória, em vez de ir para o Vercel Blob
process.env.BLOB_STORE_ID = 'simulador';
globalThis.arquivos = new Map();
const BLOB = `data:text/javascript,${encodeURIComponent(`const a = globalThis.arquivos;
export const put = async (c, v) => void a.set(c, v), del = async (c) => void a.delete(c), get = async (c) => (a.has(c) ? { statusCode: 200, stream: new Response(a.get(c)).body } : null);`)}`;
registerHooks({ resolve: (nome, contexto, segue) => (nome === '@vercel/blob' ? { url: BLOB, shortCircuit: true } : segue(nome, contexto)) });

const id = (n) => String(1_100_000_000_000_000_000n + BigInt(n) * 7_919_123_457n);
const NOMES = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu', 'Fê', 'Gabi', 'Hugo', 'Iara', 'João', 'Kaique', 'Lia', 'Malu', 'Nina', 'Otto', 'Pedro', 'Quel', 'Rafa', 'Sofia', 'Téo', 'Ulisses', 'Vivi', 'Will', 'Yuri', 'Zeca'];
const pessoas = Array.from({ length: 60 }, (_, i) => ({ id: id(i + 1), nome: NOMES[i % 25] + (i < 25 ? '' : ` ${Math.floor(i / 25) + 1}`), bot: false }));
const deFora = [['Léo', false], ['Tati', false], ['Robô da Música', true]].map(([nome, bot], i) => ({ id: id(900 + i), nome, bot }));
const usuarios = [...pessoas, ...deFora];
const JOGOS = id(500), PAPO = id(501);
const CALLS = [[JOGOS, 'Jogos'], [PAPO, 'Bate-papo'], [id(502), 'Sala 2'], [id(503), 'Sala 3']].map(([id, name], position) => ({ id, type: 2, name, position }));
const PODE_MOVER = String((1 << 10) + (1 << 20) + (1 << 24)), VER_E_CONECTAR = String((1 << 10) + (1 << 20)), CARGO_DO_BOT = id(600);
const sim = { podeMover: true, onde: new Map(), naCall: 7, mensagens: [], seq: 0, guilda: 0 };

const retrato = () => ({
  id: id(10_000 + sim.guilda), owner_id: id(9_999), roles: [{ id: id(10_000 + sim.guilda), permissions: VER_E_CONECTAR }, { id: CARGO_DO_BOT, permissions: sim.podeMover ? PODE_MOVER : '0' }],
  channels: CALLS,
  members: [{ user: { id: deFora[2].id, bot: true }, roles: [] }, { user: { id: 'app', bot: true }, roles: [CARGO_DO_BOT] }],
  voice_states: [
    ...pessoas.slice(0, sim.naCall).map((p) => ({ user_id: p.id, channel_id: sim.onde.get(p.id) ?? JOGOS })),
    { user_id: deFora[2].id, channel_id: JOGOS }, { user_id: deFora[0].id, channel_id: PAPO },
  ],
});

globalThis.WebSocket = class {
  constructor() { setTimeout(() => this.#manda({ op: 10, d: {} })); }
  #manda(dados) { this.onmessage?.({ data: JSON.stringify(dados) }); }
  send() { setTimeout(() => this.#manda({ op: 0, t: 'GUILD_CREATE', d: retrato() })); }
  close() {}
};

const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status });
const LIMITES = [['title', 256], ['description', 4096]];
/** Os limites que fariam o Discord recusar a mensagem. */
function conferir(m) {
  for (const e of m.embeds ?? []) {
    for (const [campo, max] of LIMITES) if ((e[campo] ?? '').length > max) return `${campo} tem ${e[campo].length} caracteres; o máximo é ${max}`;
    for (const f of e.fields ?? []) if (f.name.length > 256) return `o título de um campo tem ${f.name.length} caracteres; o máximo é 256`;
    for (const f of e.fields ?? []) if (f.value.length > 1024) return `um campo tem ${f.value.length} caracteres; o máximo é 1024`;
  }
}
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const caminho = String(url).replace('https://discord.com/api/v10', '');
  if (caminho === '/gateway/bot') return json({ url: 'ws://simulador', session_start_limit: { remaining: 999 } });
  const voz = caminho.match(/voice-states\/(\d+)$/);
  if (voz) { const v = retrato().voice_states.find((x) => x.user_id === voz[1]); return v ? json(v) : json({}, 404); }
  const ida = caminho.match(/^\/guilds\/\d+\/members\/(\d+)$/);
  if (ida && method === 'PATCH') {
    if (!sim.podeMover) return json({ code: 50013 }, 403);
    if (!retrato().voice_states.some((v) => v.user_id === ida[1])) return json({ code: 40032 }, 400);
    sim.onde.set(ida[1], JSON.parse(body).channel_id);
    return json({});
  }
  if (caminho.endsWith('/callback')) { // o bot avisa que está trabalhando
    const { msg } = JSON.parse(Buffer.from(caminho.split('/')[3], 'base64url')), m = sim.mensagens.find((x) => x.id === msg);
    if (m) Object.assign(m, JSON.parse(body).data);
    await new Promise((ok) => setTimeout(ok, ATRASO));
    return json({});
  }
  const direta = caminho.match(/^\/channels\/canal\/messages\/(\d+)$/); // o bot mexe em uma mensagem antiga dele
  if (direta) {
    const m = sim.mensagens.find((x) => x.id === Number(direta[1]));
    if (!m) return json({ code: 10008 }, 404);
    if (method === 'DELETE') sim.mensagens = sim.mensagens.filter((x) => x !== m); else Object.assign(m, JSON.parse(body), { editado: true });
    return json(m);
  }
  const gancho = caminho.match(/^\/webhooks\/\w+\/([\w-]+)(\/messages\/@original)?$/);
  if (!gancho) return json({ erro: 'fora do simulador' }, 404);
  const [, token, original] = gancho;
  const corpo = body ? JSON.parse(body) : {};
  const erro = conferir(corpo);
  if (erro) return json({ message: erro }, 400);
  const { msg, quem, comando } = JSON.parse(Buffer.from(token, 'base64url'));
  if (method === 'POST') { sim.mensagens.push({ id: ++sim.seq, quem, hora: Date.now(), resposta: true, ...corpo }); return json({ id: sim.seq }); }
  else if (method === 'DELETE') sim.mensagens = sim.mensagens.filter((m) => m.id !== msg);
  else if (original) {
    const m = sim.mensagens.find((x) => x.id === msg);
    if (m) Object.assign(m, corpo, { editado: true }); else sim.mensagens.push({ id: msg, quem, comando, hora: Date.now(), ...corpo });
    return json({ id: msg });
  }
  return json({});
};

/** Compila o src/ da main do GitHub, que é o que está no Discord. */
function compilarPublicada() {
  const pasta = join(raiz, 'node_modules/.cache/sorteco-publicada');
  rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta, { recursive: true });
  const tar = execFileSync('git', ['archive', 'origin/main', 'src', 'tsconfig.json', 'package.json'], { cwd: raiz });
  execFileSync('tar', ['-x', '-C', pasta], { input: tar });
  execFileSync(process.execPath, [join(raiz, 'node_modules/typescript/bin/tsc'), '-p', pasta, '--noEmit', 'false', '--rootDir', pasta, '--outDir', join(pasta, 'pronto')]);
  return join(pasta, 'pronto/src/bot.js');
}
const abrir = async (caminho) => (await import(`file://${caminho}`)).responder;
const versoes = { nova: await abrir(join(raiz, 'node_modules/.cache/sorteco/src/bot.js')) };
try { versoes.publicada = await abrir(compilarPublicada()); } catch (erro) { console.warn('Sem a versão publicada:', erro.message); }
const EMOJIS = (await readdir(join(raiz, 'spec/assets/emojis'))).map((f) => f.replace('.png', ''));
{ // aqui os ícones aparecem antes mesmo de serem enviados ao Discord
  const { EMOJIS: ids } = await import(`file://${join(raiz, 'node_modules/.cache/sorteco/src/emojis.js')}`);
  for (const nome of EMOJIS) ids[nome] ??= '1';
}

/** Monta a interação como o Discord faria e espera o bot terminar. */
async function interagir({ quem, tipo, msg, data, versao, locale }) {
  const u = usuarios.find((x) => x.id === quem);
  if (!u) throw new Error('pessoa desconhecida');
  sim.guilda++; // servidor "novo" a cada uso: sem cache de 4 s nem limite diário no simulador
  const comando = tipo === 2 ? data.name : undefined;
  const alvo = tipo === 2 ? ++sim.seq : msg;
  // cada uso é um servidor "novo", então a escolha do /idioma vai junto com ele
  const fixo = globalThis.arquivos.get(sim.fixo); sim.fixo = `idiomas/${id(10_000 + sim.guilda)}`; if (fixo) globalThis.arquivos.set(sim.fixo, fixo);
  const tarefas = [];
  const r = (versoes[versao] ?? versoes.nova)({
    type: tipo, locale, application_id: 'app', channel_id: 'canal', guild_id: id(10_000 + sim.guilda), data,
    token: Buffer.from(JSON.stringify({ msg: alvo, quem, comando })).toString('base64url'),
    member: { user: { id: u.id, username: u.nome, global_name: u.nome }, roles: [] },
    message: sim.mensagens.find((m) => m.id === msg),
  }, (t) => tarefas.push(t));
  await Promise.all(tarefas);
  if (!r) return {};
  if (r.type === 4) sim.mensagens.push({ id: ++sim.seq, quem, comando, hora: Date.now(), resposta: tipo !== 2, ...r.data });
  return r.type === 9 ? { janela: r.data } : {};
}

const estado = () => ({
  mensagens: sim.mensagens, naCall: sim.naCall, usuarios, emojis: EMOJIS, versoes: Object.keys(versoes),
  podeMover: sim.podeMover,
  calls: CALLS.map((c) => ({ id: c.id, nome: c.name, pessoas: retrato().voice_states.filter((v) => v.channel_id === c.id).map((v) => usuarios.find((u) => u.id === v.user_id)) })),
});

const TIPOS = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.js': 'text/javascript', '.css': 'text/css' };
async function arquivo(caminho) {
  const fixos = { '/': 'scripts/simulador/index.html', '/signika.woff2': 'scripts/simulador/signika.woff2', '/perfil.png': 'spec/assets/avatar.png' };
  const alvo = normalize(join(raiz, fixos[caminho] ?? caminho.replace(/^\/(emoji\/)?/, (_, e) => (e ? 'spec/assets/emojis/' : 'public/'))));
  if (!alvo.startsWith(raiz)) throw new Error('fora da pasta');
  return { tipo: TIPOS[extname(alvo)] ?? 'application/octet-stream', dados: await readFile(alvo) };
}

createServer(async (req, res) => {
  const manda = (status, corpo, tipo = 'application/json') => { res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store' }); res.end(corpo); };
  const { pathname } = new URL(req.url, process.env.SITE_URL);
  try {
    if (req.method === 'POST') {
      let texto = ''; for await (const c of req) texto += c;
      const corpo = JSON.parse(texto || '{}');
      let extra = {};
      if (pathname === '/api/interagir') extra = await interagir(corpo);
      else if (pathname === '/api/call') { sim.naCall = Math.min(60, Math.max(0, Number(corpo.naCall) || 0)); sim.onde.clear(); }
      else if (pathname === '/api/permissao') sim.podeMover = corpo.podeMover === true;
      else if (pathname === '/api/limpar') sim.mensagens = corpo.msg ? sim.mensagens.filter((m) => m.id !== corpo.msg) : [];
      else return manda(404, '{}');
      return manda(200, JSON.stringify({ ...estado(), ...extra }));
    }
    if (pathname === '/api/estado') return manda(200, JSON.stringify(estado()));
    const { tipo, dados } = await arquivo(decodeURIComponent(pathname));
    manda(200, dados, tipo);
  } catch (erro) {
    if (req.method === 'POST') console.error(erro);
    manda(req.method === 'POST' ? 500 : 404, JSON.stringify({ erro: String(erro.message) }));
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`Simulador em http://localhost:${PORTA}`));
