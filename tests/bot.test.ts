import { generateKeyPairSync, sign } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callsOcupadas, contarUso, esquecer, pode, reunir, VER } from '../src/calls.js';
import { assinaturaValida } from '../src/discord.js';
import { guardar, participantes, recuperar, type Estado } from '../src/estado.js';
import { escolherSalas, levar } from '../src/mudanca.js';
import { dividir, dividirDeNovo, ErroDeUso, lerNomesLivres, mesmaDivisao, nomesDosTimes } from '../src/sorteio.js';
import { opcoesDeCall, painel, resultado } from '../src/telas.js';
import { GET as saude } from '../api/saude.js';
import { responder, type Interacao } from '../src/bot.js';

const blob = vi.hoisted(() => ({ arquivos: new Map<string, string>(), leituras: 0, quebrado: false }));
vi.mock('@vercel/blob', () => {
  const confere = () => { if (blob.quebrado) throw new Error('fora do ar'); };
  return {
    get: async (c: string) => { blob.leituras++; confere(); const v = blob.arquivos.get(c); return v ? { statusCode: 200, stream: new Response(v).body } : null; },
    put: async (c: string, v: string) => { confere(); blob.arquivos.set(c, v); }, del: async (c: string) => { confere(); blob.arquivos.delete(c); },
  };
});

process.env.SITE_URL = 'https://sorteco.exemplo';
process.env.RUNTIME_CACHE_DISABLE_BUILD_CACHE = 'true'; // na Vercel há um cache de verdade durante a publicação; aqui vale o da memória
const ID = (n: number) => String(1_100_000_000_000_000_000n + BigInt(n) * 7_919_123_457n);
const base: Estado = { dono: ID(1), call: null, naCall: [], extras: [], livres: [], fora: [], times: 2, nomes: [], grupos: [], salas: [], separados: [] };

describe('sorteio', () => {
  it('não perde nem repete ninguém e difere em no máximo 1', () => {
    for (let n = 2; n <= 23; n++) for (let t = 2; t <= Math.min(n, 10); t++) {
      const todos = Array.from({ length: n }, (_, i) => i);
      const g = dividir(todos, t);
      expect(g.flat().sort((a, b) => a - b)).toEqual(todos);
      const tam = g.map((x) => x.length);
      expect(Math.max(...tam) - Math.min(...tam)).toBeLessThanOrEqual(1);
    }
  });
  it('dá chances iguais, inclusive para o time maior', () => {
    let noPrimeiro = 0, primeiroMaior = 0; const N = 20_000;
    for (let i = 0; i < N; i++) { const g = dividir([0, 1, 2], 2); if (g[0]!.includes(0)) noPrimeiro++; if (g[0]!.length === 2) primeiroMaior++; }
    expect(noPrimeiro / N).toBeCloseTo(0.5, 1); expect(primeiroMaior / N).toBeCloseTo(0.5, 1);
  });
  it('avisa quando falta gente', () => expect(() => dividir([1], 3)).toThrow('Faltam 2 pessoas'));
  it('separa por igual, sem desequilibrar os times nem favorecer ninguém', () => {
    for (let n = 2; n <= 14; n++) for (let t = 2; t <= Math.min(n, 5); t++) for (let s = 0; s <= n; s++) {
      const todos = Array.from({ length: n }, (_, i) => i), g = dividir(todos, t, (p) => p < s);
      expect(g.flat().sort((a, b) => a - b)).toEqual(todos);
      for (const conta of [g.map((x) => x.length), g.map((x) => x.filter((p) => p < s).length)]) expect(Math.max(...conta) - Math.min(...conta)).toBeLessThanOrEqual(1);
    }
    let maior = 0, primeiro = 0; const N = 20_000; // 5 pessoas, 1 e 2 separadas: a 1 não pode ir sempre para o time maior nem abrir a lista
    for (let i = 0; i < N; i++) { const g = dividir([1, 2, 3, 4, 5], 2, (p) => p < 3).find((x) => x.includes(1))!; if (g.length === 3) maior++; if (g[0] === 1) primeiro++; }
    expect(maior / N).toBeCloseTo(0.5, 1); expect(primeiro / N).toBeCloseTo(0.4167, 1);
  });
  it('sortear de novo nunca repete a divisão, mas não trava quando só existe uma', () => {
    for (let i = 0; i < 300; i++) { const g = dividir([1, 2, 3], 2); expect(mesmaDivisao(dividirDeNovo([1, 2, 3], 2, g), g)).toBe(false); }
    expect(mesmaDivisao([[1, 2], [3]], [[3], [2, 1]])).toBe(true); // só trocou o nome dos times
    expect(dividirDeNovo([1, 2], 2, [[1], [2]]).flat().sort()).toEqual([1, 2]);
  });
  it('completa os nomes e recusa repetidos', () => {
    expect(nomesDosTimes(['Lobos'], 3)).toEqual(['Lobos', 'Time 2', 'Time 3']);
    expect(() => nomesDosTimes(['time 2'], 2)).toThrow(ErroDeUso);
  });
  it('limpa os nomes livres', () => expect(lerNomesLivres(' Ana \n\nana\nZé  Bob')).toEqual({ nomes: ['Ana', 'Zé Bob'], repetidos: ['ana'] }));
});

describe('estado', () => {
  it('vai e volta sem perder nada', () => {
    const e = { ...base, call: ID(9), naCall: [ID(1), ID(2)], extras: [ID(3)], livres: ['Zé 🎲', 'a#b'], fora: [ID(2)], times: 4, nomes: ['Lobos'], grupos: [[0], [2, 1], [], []], salas: [ID(9), '', ID(10), ID(11)], separados: [ID(2), ID(3)] };
    expect(recuperar(guardar(e))).toEqual(e);
    expect(recuperar(guardar(base))).toEqual(base);
    for (const fala of [{ idioma: 'en' as const }, { fixo: true }, { idioma: 'en' as const, fixo: true }]) for (const antes of [undefined, { estado: { ...base, ...fala }, quem: 'Ana', mudanca: 'feita' as const }]) expect(recuperar(guardar({ ...e, ...fala, ...(antes && { antes }) }))).toEqual({ ...e, ...fala, ...(antes && { antes }) });
  });
  it('não repete quem está na call e foi adicionado', () =>
    expect(participantes({ ...base, naCall: [ID(1), ID(2)], extras: [ID(2)], fora: [ID(1)], livres: ['Ana'] })).toEqual([{ id: ID(2) }, { nome: 'Ana' }]));
  it('comporta uma call de 60 e recusa exagero com aviso', () => {
    const ids = (n: number) => Array.from({ length: n }, () => String(BigInt(Math.floor(Math.random() * 2 ** 52)) * 300n + 10n ** 17n));
    expect(guardar({ ...base, naCall: ids(60), times: 10, grupos: dividir(Array.from({ length: 60 }, (_, n) => n), 10), salas: ids(10) }).length).toBeLessThanOrEqual(2048);
    expect(() => guardar({ ...base, naCall: ids(400) })).toThrow(ErroDeUso);
  });
});

const servidor = {
  id: ID(100), owner_id: ID(50),
  roles: [{ id: ID(100), permissions: '1024' }, { id: ID(101), permissions: '0' }, { id: ID(102), permissions: '8' }],
  channels: [
    { id: ID(10), type: 2, name: 'Pequena' }, { id: ID(11), type: 2, name: 'Grande' }, { id: ID(12), type: 2, name: 'Vazia' }, { id: ID(14), type: 0, name: 'texto' },
    { id: ID(13), type: 2, name: 'Secreta', permission_overwrites: [{ id: ID(100), type: 0, allow: '0', deny: '1024' }, { id: ID(101), type: 0, allow: '1024', deny: '0' }] },
  ],
  members: [{ user: { id: ID(90), bot: true } }],
  voice_states: [[1, 10], [90, 10], [2, 11], [3, 11], [4, 13]].map(([u, c]) => ({ user_id: ID(u!), channel_id: ID(c!) })),
} as never as Parameters<typeof callsOcupadas>[0];
const membro = (n: number, roles: string[] = []) => ({ user: { id: ID(n) }, roles });

describe('calls', () => {
  it('põe a minha primeiro e ignora bots, vazias e escondidas', () => {
    const c = callsOcupadas(servidor, membro(1));
    expect(c.map((x) => x.nome)).toEqual(['Pequena', 'Grande']);
    expect(c[0]!.pessoas).toEqual([ID(1)]);
  });
  it('sem call, ordena pela mais cheia', () => expect(callsOcupadas(servidor, membro(7))[0]!.nome).toBe('Grande'));
  it('respeita cargo, administrador e dono', () => {
    const secreta = servidor.channels[4] as never;
    expect(pode(servidor, secreta, ID(7), [], VER)).toBe(false);
    expect(pode(servidor, secreta, ID(7), [ID(101)], VER)).toBe(true);
    expect(pode(servidor, secreta, ID(7), [ID(102)], VER)).toBe(true);
    expect(pode(servidor, secreta, ID(50), [], VER)).toBe(true);
  });
});

it('limita as leituras de um servidor sem afetar os outros', () => {
  for (let i = 0; i < 100; i++) contarUso('a', 1000);
  expect(() => contarUso('a', 2000)).toThrow(ErroDeUso);
  expect(() => contarUso('b', 2000)).not.toThrow();
  expect(() => contarUso('a', 1000 + 86_400_000)).not.toThrow();
});

describe('saúde', () => {
  afterEach(() => vi.unstubAllGlobals());
  const com = (endereco: string | null, restantes: number) => vi.stubGlobal('fetch', async (url: string) =>
    Response.json(url.endsWith('/gateway/bot') ? { session_start_limit: { remaining: restantes } } : { interactions_endpoint_url: endereco }));
  it('aprova só com endereço certo e conexões de sobra', async () => {
    com('https://sorteco.exemplo/api/interactions', 900); expect((await saude()).status).toBe(200);
    com(null, 900); expect(await (await saude()).json()).toMatchObject({ ok: false, endereco: false });
    com('https://sorteco.exemplo/api/interactions', 100); expect((await saude()).status).toBe(503);
    com('https://sorteco.exemplo/api/interactions', 900); vi.stubEnv('BLOB_STORE_ID', 'teste'); expect(await (await saude()).json()).toMatchObject({ ok: true, idioma: true });
    blob.quebrado = true; vi.spyOn(console, 'error').mockImplementation(() => {}); expect(await (await saude()).json()).toMatchObject({ ok: true, idioma: false });
    blob.quebrado = false; vi.unstubAllEnvs(); vi.restoreAllMocks();
  });
});

it('aceita só pedidos assinados', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
  const s = sign(null, Buffer.from('123{}'), privateKey).toString('hex');
  expect(assinaturaValida('{}', s, '123', pub)).toBe(true);
  expect(assinaturaValida('{ }', s, '123', pub)).toBe(false);
  expect(assinaturaValida('{}', null, '123', pub)).toBe(false);
});

describe('interações', () => {
  const chamadas: { metodo: string; url: string; corpo: any }[] = [];
  let avisos: any[] = [], falhar = false; // os "Sorteando…", à parte das outras chamadas
  let callDoVisitante: string | null = null;
  beforeEach(() => {
    chamadas.length = 0; avisos = []; falhar = false; callDoVisitante = null;
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      if (url.includes('/voice-states/')) return callDoVisitante ? Response.json({ channel_id: callDoVisitante }) : new Response('{}', { status: 404 });
      if (url.includes('/interactions/')) { expect(new Headers(o.headers).has('authorization')).toBe(false); await new Promise((ok) => setTimeout(ok, 5)); expect(chamadas).toEqual([]); avisos.push(JSON.parse(String(o.body))); return new Response(null, { status: 204 }); }
      if (falhar && String(o.body).includes('embeds')) return new Response('{}', { status: 500 });
      chamadas.push({ metodo: o.method!, url, corpo: o.body ? JSON.parse(String(o.body)) : undefined });
      return Response.json({});
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const agir = async (e: Estado, parte: Partial<Interacao>, quem = 1) => {
    const espera: Promise<unknown>[] = [];
    const r = responder({ type: 3, token: 't', application_id: ID(5), guild_id: ID(100), member: membro(quem), message: painel(e, opcoesDeCall([{ id: ID(10), nome: 'Geral', pessoas: [ID(1)] }])) as never, ...parte }, (p) => espera.push(p));
    await Promise.all(espera);
    return r;
  };
  const estadoFinal = () => recuperar(chamadas[0]!.corpo.embeds[0].url);

  it('ainda lê mensagens antigas, com o estado na linha do autor', async () => {
    const e: Estado = { ...base, livres: ['Ana', 'Bia'] };
    const { url, ...antigo } = resultado(e, [[{ nome: 'Ana' }], [{ nome: 'Bia' }]], ID(1)).embeds[0]!;
    await agir(e, { data: { custom_id: 'sortear' }, message: { embeds: [{ ...antigo, author: { url } }] } as never });
    expect(estadoFinal().livres).toEqual(['Ana', 'Bia']);
    expect(chamadas[0]!.corpo.embeds[0].author).toBeUndefined();
  });

  it('responde ao ping', () => expect(responder({ type: 1 } as Interacao, () => {})).toEqual({ type: 1 }));
  it.each([['pt-BR', '**/sortear**', 'ajuda'], ['en-US', '**/draw**', 'en/help'], ['es-ES', '**/sortear**', 'ajuda']])('/ajuda em %s responde só para a pessoa, sem ler as calls', async (locale, comando, pagina) => {
    expect(await agir(base, { type: 2, locale, message: undefined, data: { name: 'ajuda' } })).toEqual({ type: 5, data: { flags: 64 } });
    expect(chamadas.map((c) => c.metodo)).toEqual(['PATCH']);
    const { embeds, components } = chamadas[0]!.corpo, url = `https://sorteco.exemplo/${pagina}`;
    expect(embeds[0].description).toContain(comando);
    expect(components[0].components.map((b: any) => [b.style, b.url, b.custom_id])).toEqual([[5, url, undefined], [5, `${url}#problemas`, undefined]]);
  });
  it.each(['start', 'sortear'])('/%s abre o painel', (name) => {
    expect(responder({ type: 2, token: 't', application_id: ID(5), guild_id: ID(100), member: membro(1), data: { name } }, (p) => void p.catch(() => {}))).toEqual({ type: 5 });
  });
  it('o painel vira o resultado, sem notificar', async () => {
    expect(await agir({ ...base, livres: ['Ana', 'Bia', 'Caio'] }, { data: { custom_id: 'sortear' } })).toBeNull(); // o próprio bot avisa o Discord
    expect(avisos).toHaveLength(1); expect(avisos[0].type).toBe(7); expect(avisos[0].data.embeds).toBeUndefined();
    const pecas = avisos[0].data.components.flatMap((l: any) => l.components);
    expect(pecas.every((c: any) => c.disabled)).toBe(true); expect(pecas.find((c: any) => c.custom_id === 'sortear').label).toBe('Sorteando…');
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.metodo).toBe('PATCH');
    expect(chamadas[0]!.corpo.components).toHaveLength(1);
    expect(chamadas[0]!.corpo.allowed_mentions).toEqual({ parse: [] });
    expect(chamadas[0]!.corpo.embeds[0].fields.map((f: any) => f.inline)).toEqual([true, true]);
    expect(chamadas[0]!.corpo.embeds[0].fields.flatMap((f: any) => f.value.split('\n')).sort()).toEqual(['Ana', 'Bia', 'Caio']); // um nome por linha
  });
  it('cancelar apaga o painel, mas só para quem pode mexer', async () => {
    await agir(base, { data: { custom_id: 'cancelar' } });
    expect(chamadas).toMatchObject([{ metodo: 'DELETE', url: expect.stringContaining('/messages/@original') }]);
    chamadas.length = 0;
    await agir(base, { data: { custom_id: 'cancelar' } }, 2);
    expect(chamadas.map((c) => c.metodo)).toEqual(['POST']);
  });
  it('nenhuma linha passa de 5 botões', () => {
    const cheia = painel({ ...base, naCall: Array.from({ length: 30 }, (_, n) => ID(n)) }, []);
    expect(Math.max(...cheia.components.map((l) => l.components.length))).toBeLessThanOrEqual(5);
    expect(cheia.components.length).toBeLessThanOrEqual(5); // e nenhuma mensagem passa de 5 linhas
  });
  it('diz quem sorteou no rodapé, sem menção', async () => {
    const m = { user: { id: ID(1), username: 'ana', global_name: 'Ana' }, roles: [] };
    for (const [membro, nome] of [[{ ...m, nick: 'Aninha' }, 'Aninha'], [m, 'Ana']] as const) {
      chamadas.length = 0; await agir({ ...base, livres: ['X', 'Y'] }, { data: { custom_id: 'sortear' }, member: membro as never });
      expect(chamadas[0]!.corpo.embeds[0].footer.text).toBe(`Sorteado por ${nome}`);
    }
    expect(chamadas[0]!.corpo.embeds[0].description).not.toContain('Sorteado');
  });
  it('sortear de novo publica outro e não mexe no anterior', async () => {
    const e = { ...base, livres: ['Ana', 'Bia'] };
    await agir(e, { data: { custom_id: 'sortear' }, message: resultado(e, [[{ nome: 'Ana' }], [{ nome: 'Bia' }]], ID(1)) as never });
    expect(chamadas.map((c) => c.metodo)).toEqual(['POST', 'PATCH']);
    expect(chamadas[1]!.corpo).toEqual({ components: [] }); // o anterior fica só como registro
  });
  it.each([['por falta de gente', ['Ana'], false], ['porque o Discord falhou', ['Ana', 'Bia'], true]])('se não sorteou %s, os botões voltam', async (_, livres, quebra) => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); falhar = quebra;
    await agir({ ...base, livres }, { data: { custom_id: 'sortear' } });
    expect(chamadas.map((c) => c.metodo)).toEqual(['PATCH', 'POST']); expect(chamadas[1]!.corpo.flags).toBe(64);
    expect(chamadas[0]!.corpo).toEqual({ components: painel({ ...base, livres }, opcoesDeCall([{ id: ID(10), nome: 'Geral', pessoas: [ID(1)] }])).components });
    vi.restoreAllMocks();
  });
  it('muda times, membros, nomes livres e quem não joga', async () => {
    await agir(base, { data: { custom_id: 'times', values: ['5'] } }); expect(estadoFinal().times).toBe(5); chamadas.length = 0;
    await agir(base, { data: { custom_id: 'extras', values: [ID(3), ID(4)] } }); expect(estadoFinal().extras).toEqual([ID(3), ID(4)]); chamadas.length = 0;
    await agir(base, { type: 5, data: { custom_id: 'livres', components: [{ component: { value: 'Ana\nBia' } }] } }); expect(estadoFinal().livres).toEqual(['Ana', 'Bia']); chamadas.length = 0;
    await agir({ ...base, extras: [ID(3)] }, { type: 5, data: { custom_id: 'fora', components: [{ component: { values: [ID(3)] } }] } }); expect(estadoFinal()).toMatchObject({ extras: [], fora: [ID(3)] });
  });
  it('separar aceita só quem joga e pede pelo menos duas pessoas', async () => {
    const e = { ...base, extras: [ID(1), ID(2), ID(3)] }, escolher = (ids: string[]) => agir(e, { type: 5, data: { custom_id: 'separar', components: [{ component: { values: ids } }] } });
    expect(await agir(e, { data: { custom_id: 'separar' } })).toMatchObject({ type: 9, data: { custom_id: 'separar' } });
    await escolher([ID(1), ID(2), ID(9)]); expect(estadoFinal().separados).toEqual([ID(1), ID(2)]);
    expect(chamadas[0]!.corpo.embeds[0].description).toContain('Separados entre os times'); expect(chamadas[1]!.corpo.content).toContain('Só dá para separar'); chamadas.length = 0;
    await escolher([ID(1)]); expect(estadoFinal().separados).toEqual([]); expect(chamadas[1]!.corpo.content).toContain('pelo menos 2');
  });
  it('nenhum botão leva emoji sem ID, que faria o Discord recusar a mensagem', () => {
    const e = { ...base, call: ID(10), naCall: Array.from({ length: 30 }, (_, n) => ID(n)) }, g = [[{ id: ID(0) }], [{ id: ID(1) }]];
    const botoes = [painel(e, []), painel(base, []), resultado(e, g, 'Ana'), resultado(e, g, 'Ana', 'feita')].flatMap((m) => m.components.flatMap((l) => l.components as any[])).filter((c) => c.type === 2);
    for (const b of botoes) if ('emoji' in b) expect(b.emoji.id).toMatch(/^\d{17,20}$/);
    expect(botoes.find((b) => b.custom_id === 'sortear').emoji.name).toBe('dado');
  });
  it('avisa se há mais separados que times', () => {
    const texto = (times: number) => painel({ ...base, times, extras: [1, 2, 3].map(ID), separados: [1, 2, 3].map(ID) }, []).embeds[0]!.description;
    expect(texto(2)).toContain('algumas vão cair juntas'); expect(texto(3)).not.toContain('cair juntas');
  });
  it('traz a call marcada no menu, e desmarcar tira do sorteio', async () => {
    const e = { ...base, call: ID(10), naCall: [ID(1), ID(2), ID(3)], extras: [ID(4)] };
    const menu = (x: Estado) => (painel(x, []).components[1] as any).components[0].default_values.map((d: any) => d.id);
    expect(menu(e)).toEqual([ID(1), ID(2), ID(3), ID(4)]);
    await agir(e, { data: { custom_id: 'extras', values: [ID(1), ID(3), ID(5)] } });
    expect(estadoFinal()).toMatchObject({ extras: [ID(5)], fora: [ID(2)] });
    expect(menu(estadoFinal())).toEqual([ID(1), ID(3), ID(5)]);
  });
  it('em call com mais de 25, o menu só adiciona e aparece "Quem não joga"', async () => {
    const e = { ...base, call: ID(10), naCall: Array.from({ length: 30 }, (_, n) => ID(n + 1)) };
    expect(JSON.stringify(painel(e, []))).toContain('Quem não joga');
    await agir(e, { data: { custom_id: 'extras', values: [ID(50)] } });
    expect(estadoFinal()).toMatchObject({ extras: [ID(50)], fora: [] });
  });
  it('barra quem está fora da call e libera quem está nela', async () => {
    const e = { ...base, call: ID(10), naCall: [ID(1)] };
    await agir(e, { data: { custom_id: 'times', values: ['3'] } }, 2);
    expect(chamadas[0]!.corpo).toMatchObject({ flags: 64, content: expect.stringContaining('Só quem abriu') });
    chamadas.length = 0; callDoVisitante = ID(10);
    await agir(e, { data: { custom_id: 'times', values: ['3'] } }, 2);
    expect(estadoFinal().times).toBe(3);
  });
  it('o resultado de uma call cheia cabe no limite do Discord', () => {
    const ids = Array.from({ length: 99 }, (_, n) => ID(n));
    const g = dividir(ids.map((id) => ({ id })), 10);
    expect(resultado({ ...base, times: 10, nomes: Array.from({ length: 10 }, (_, n) => `${n}`.repeat(50)) }, g, ID(1)).embeds[0]!.description.length).toBeLessThanOrEqual(4096);
  });
  it('em colunas, cabe até no pior caso, e com muita gente vira texto corrido', () => {
    const pior = Array.from({ length: 30 }, (_, n) => ({ nome: `${n}`.padEnd(32, '*') })), e = { ...base, call: ID(10), naCall: [ID(1)], salas: [ID(10), ID(11)], nomes: ['*'.repeat(50)] };
    const cartao = resultado(e, [pior.slice(0, 15), pior.slice(15)], 'Ana', 'feita').embeds[0]!;
    for (const f of cartao.fields) { expect(f.value.length).toBeLessThanOrEqual(1024); expect(f.name.length).toBeLessThanOrEqual(256); }
    const cheio = resultado(base, dividir(Array.from({ length: 31 }, (_, n) => ({ id: ID(n) })), 2), 'Ana').embeds[0]!;
    expect(cheio.fields).toEqual([]); expect(cheio.description.match(/^## /gm)).toHaveLength(2);
  });
  it('abre a janela na hora', async () => expect(await agir(base, { data: { custom_id: 'nomes' } })).toMatchObject({ type: 9, data: { custom_id: 'nomes' } }));
  it('dá um dadinho a cada time e abre mão deles se o texto não couber', () => {
    const texto = (n: number) => { const e = { ...base, times: 10, nomes: Array.from({ length: 10 }, (_, k) => String(k).repeat(50)) }; return resultado(e, Array.from({ length: 10 }, () => Array.from({ length: n }, () => ({ id: ID(1) }))), 'Ana').embeds[0]!.description; };
    expect(texto(4)).toContain('<:time_10:');
    expect(texto(14)).not.toContain('<:'); expect(texto(14).length).toBeLessThanOrEqual(4096);
    expect(painel({ ...base, times: 10, nomes: Array.from({ length: 10 }, (_, k) => `${k}`.padEnd(50, '*')) }, []).embeds[0]!.fields[0]!.value.length).toBeLessThanOrEqual(1024);
  });
  it('neutraliza formatação nos nomes', () => expect(JSON.stringify(resultado({ ...base, livres: ['@everyone'] }, [[{ nome: '<@1>' }], [{ nome: '**x**' }]], ID(1)).embeds[0]!.fields)).toContain('\\\\<\\\\@1\\\\>'));
});

describe('um só sorteio aberto por pessoa no canal', () => {
  let canal: Map<string, any>, seq = 0, sala = 0, privadas: string[], quebrar = false;
  beforeEach(() => {
    canal = new Map(); privadas = []; sala++; quebrar = false;
    vi.stubGlobal('WebSocket', class {
      onmessage?: (m: { data: string }) => void;
      constructor() { queueMicrotask(() => this.onmessage?.({ data: '{"op":10}' })); }
      send() { queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ op: 0, t: 'GUILD_CREATE', d: { id: ID(100), owner_id: ID(50), roles: [{ id: ID(100), permissions: '1024' }], members: [], channels: [10, 11].map((n) => ({ id: ID(n), type: 2, name: `C${n}` })), voice_states: [[1, 10], [2, 10], [3, 11], [4, 11]].map(([p, c]) => ({ user_id: ID(p!), channel_id: ID(c!) })) } }) })); }
      close() {}
    });
    vi.stubGlobal('fetch', async (url: string, o: RequestInit = {}) => {
      if (url.endsWith('/gateway/bot')) return Response.json({ url: 'ws://x', session_start_limit: { remaining: 900 } });
      if (url.includes('/interactions/')) return new Response(null, { status: 204 });
      const corpo = o.body ? JSON.parse(String(o.body)) : undefined, direta = url.match(/channels\/\w+\/messages\/(\w+)$/)?.[1];
      expect(o.method).not.toBe('GET'); // nunca lê o canal
      if (direta && quebrar) return new Response('{}', { status: 403 });
      if (corpo?.flags === 64) { privadas.push(corpo.content); return Response.json({}); }
      const id = direta ?? (o.method === 'POST' ? `m${++seq}` : url.match(/webhooks\/\w+\/(\w+)/)![1]!);
      if (o.method === 'DELETE') { canal.delete(id); return new Response(null, { status: 204 }); }
      if (direta && !canal.has(id)) return new Response('{}', { status: 404 });
      canal.set(id, { ...canal.get(id), ...corpo, id }); return Response.json(canal.get(id));
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const enviar = async (parte: Partial<Interacao>, quem: number) => {
    const espera: Promise<unknown>[] = [];
    responder({ type: 3, token: parte.message?.id ?? `m${++seq}`, application_id: ID(5), guild_id: ID(100), channel_id: `c${sala}`, member: membro(quem), ...parte }, (p) => espera.push(p));
    await Promise.all(espera);
  };
  const comando = async (quem = 1, options?: any) => { await enviar({ type: 2, data: { name: 'sortear', options } }, quem); return [...canal.keys()].at(-1)!; };
  const clicar = (id: string, custom_id: string, quem = 1) => enviar({ message: canal.get(id), data: { custom_id } }, quem);
  const abertas = () => [...canal.values()].filter((m) => m.components.length).map((m) => m.id);
  const DOIS_TIMES = [{ name: 'times', value: 2 }];

  it('vários /sortear e Ajustar deixam uma janela só', async () => {
    const a = await comando(1, DOIS_TIMES), b = await comando(1, DOIS_TIMES); expect(abertas()).toEqual([b]);
    const c = await comando(1, DOIS_TIMES), times = canal.get(c).embeds;
    await clicar(c, 'ajustar'); expect(abertas()).toEqual([c]);
    const d = await comando(1, DOIS_TIMES); expect(abertas()).toEqual([d]);
    expect(canal.get(c).embeds).toEqual(times); // a janela de ajuste volta a ser o resultado
    expect([...canal.keys()]).toEqual([a, b, c, d]); // os resultados continuam no canal
  });
  it('resultados antigos, que o bot não anotou, também não abrem duas janelas', async () => {
    const e = { ...base, livres: ['Ana', 'Bia'], grupos: [[0], [1]] };
    for (const id of ['v1', 'v2', 'v3']) canal.set(id, { ...resultado(e, [[{ nome: 'Ana' }], [{ nome: 'Bia' }]], 'P1'), id });
    const janelas = () => [...canal.values()].filter((m) => JSON.stringify(m.components).includes('"cancelar"')).map((m) => m.id);
    for (const id of ['v1', 'v2', 'v3']) { await clicar(id, 'ajustar'); expect(janelas()).toEqual([id]); }
    expect(abertas()).toEqual(['v3']);
  });
  it('um painel esquecido some quando a pessoa abre outro', async () => {
    const a = await comando(), b = await comando(); expect([...canal.keys()]).toEqual([b]); expect(a).not.toBe(b);
  });
  it('não atrapalha outro grupo, mas o resultado novo da mesma call vale', async () => {
    const ana = await comando(1, DOIS_TIMES), outra = await comando(3, DOIS_TIMES); expect(abertas()).toEqual([ana, outra]);
    const bia = await comando(2); expect(abertas()).toEqual([ana, outra, bia]); // só abrir o painel não encerra o de outra pessoa
    await clicar(bia, 'sortear', 2); expect(abertas()).toEqual([outra, bia]);
  });
  it('se não der para encerrar o antigo, o sorteio sai do mesmo jeito', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await comando(1, DOIS_TIMES); quebrar = true; const b = await comando(1, DOIS_TIMES);
    expect(canal.get(b).embeds[0].fields).toHaveLength(2); expect(privadas).toEqual([]);
    vi.restoreAllMocks();
  });
});

describe('mover para as calls', () => {
  const VER_E_CONECTAR = String((1 << 10) + (1 << 20)), TUDO = String((1 << 10) + (1 << 20) + (1 << 24));
  const BOT = ID(70), GERAL = ID(10), DOIS = ID(11);
  let onde: Record<string, string>, canais: any[], cargoDoBot: string, mensagem: any, privados: string[], movidos: string[], falhas: Record<string, Response[]>, seq = 0;
  const retrato = () => ({
    id: ID(20_000 + seq), owner_id: ID(50), afk_channel_id: ID(19),
    roles: [{ id: ID(20_000 + seq), permissions: VER_E_CONECTAR }, { id: ID(101), permissions: cargoDoBot }, { id: ID(102), permissions: TUDO }],
    channels: canais, members: [{ user: { id: BOT, bot: true }, roles: [ID(101)] }],
    voice_states: Object.entries(onde).map(([user_id, channel_id]) => ({ user_id, channel_id })),
  }) as any;
  const canal = (n: number, name: string, mais = {}) => ({ id: ID(n), type: 2, name, position: n, ...mais });
  const naSala = (sala: string) => Object.keys(onde).filter((p) => onde[p] === sala);

  beforeEach(() => {
    seq++;
    cargoDoBot = TUDO; privados = []; movidos = []; falhas = {}; mensagem = undefined;
    onde = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [ID(n), GERAL]));
    canais = [canal(10, 'Geral'), canal(11, 'Sala 2'), canal(12, 'Sala 3'), canal(19, 'AFK')];
    vi.stubGlobal('WebSocket', class {
      onmessage?: (m: { data: string }) => void;
      constructor() { queueMicrotask(() => this.onmessage?.({ data: '{"op":10}' })); }
      send() { queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ op: 0, t: 'GUILD_CREATE', d: retrato() }) })); }
      close() {}
    });
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      const corpo = o.body ? JSON.parse(String(o.body)) : undefined, quem = url.match(/members\/(\d+)$/)?.[1], voz = url.match(/voice-states\/(\d+)$/)?.[1];
      if (url.endsWith('/gateway/bot')) return Response.json({ url: 'ws://x', session_start_limit: { remaining: 900 } });
      if (voz) return onde[voz] ? Response.json({ channel_id: onde[voz] }) : new Response('{}', { status: 404 });
      if (quem) {
        const falha = falhas[quem]?.shift(); if (falha) return falha;
        movidos.push(quem); onde[quem] = corpo.channel_id; return Response.json({});
      }
      if (url.includes('/interactions/')) { avisos.push(corpo); return new Response(null, { status: 204 }); }
      if (corpo && !corpo.embeds && corpo.components) { devolvidos.push(corpo.components); return Response.json({}); }
      if (corpo?.flags === 64) privados.push(corpo.content); else { mensagem = corpo; envios.push(o.method!); todas.push(corpo); }
      return Response.json({});
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const clicar = async (custom_id: string, quem = 1, roles: string[] = []) => {
    const espera: Promise<unknown>[] = [];
    responder({ type: 3, token: 't', application_id: BOT, guild_id: retrato().id, member: { ...membro(quem, roles), nick: `P${quem}` } as never, message: mensagem, data: { custom_id } }, (p) => espera.push(p));
    await Promise.all(espera);
  };
  const sorteado = async (mais: Partial<Estado> = {}) => { mensagem = painel({ ...base, call: GERAL, ...mais }, opcoesDeCall([{ id: GERAL, nome: 'Geral', pessoas: [ID(1)] }])); await clicar('sortear'); };
  const estado = () => recuperar(mensagem.embeds[0].url);
  let envios: string[] = [], todas: any[] = [], avisos: any[] = [], devolvidos: any[] = [];
  const ehPainel = () => JSON.stringify(mensagem.components).includes('"custom_id":"call"');
  const botoes = () => mensagem.components[0].components.map((b: any) => b.custom_id);

  it('separa, sorteia de novo com todo mundo e junta de volta', async () => {
    await sorteado();
    expect(botoes()).toEqual(['sortear', 'mover', 'ajustar']);
    await clicar('mover', 2);
    expect(naSala(GERAL).length + naSala(DOIS).length).toBe(5);
    expect(naSala(DOIS).length).toBeGreaterThan(1);
    expect(movidos).toHaveLength(naSala(DOIS).length); // o Time 1 fica onde está
    expect(botoes()).toEqual(['sortear', 'juntar', 'ajustar']);
    expect(mensagem.embeds[0].fields[1].value).toMatch(new RegExp(`^<#${DOIS}>\\n<@`));
    expect(mensagem.embeds[0].footer.text).toBe('Sorteado por P1'); // e não quem moveu

    const longe = Number(naSala(DOIS).map((p) => [1, 2, 3, 4, 5].find((n) => ID(n) === p))[0]);
    await clicar('sortear', longe); // quem foi para a outra call também pode
    expect(privados).toEqual([]);
    expect(participantes(estado())).toHaveLength(5);
    await clicar('mover');
    expect(estado().salas).toEqual([GERAL, DOIS]); // usa as mesmas calls
    await clicar('juntar');
    expect(naSala(GERAL)).toHaveLength(5);
    expect(botoes()).toEqual(['sortear', 'mover', 'ajustar']);
  });
  const comando = async (name: string, value: number, quem = 1) => {
    const espera: Promise<unknown>[] = [];
    responder({ type: 2, token: 't', application_id: BOT, guild_id: retrato().id, member: { ...membro(quem), nick: `P${quem}` } as never, data: { name, options: [{ name: 'times', value }] } }, (p) => espera.push(p));
    await Promise.all(espera);
  };
  it.each(['sortear', 'start'])('/%s times:3 sorteia direto e o resultado funciona inteiro', async (nome) => {
    await comando(nome, 3);
    expect(botoes()).toEqual(['sortear', 'mover', 'ajustar']);
    expect(estado()).toMatchObject({ times: 3, call: GERAL }); expect(estado().grupos.flat()).toHaveLength(5);
    await clicar('mover'); expect(botoes()).toContain('juntar'); expect(privados).toEqual([]);
  });
  it('/sortear times:N que não dá abre o painel preenchido e explica em particular', async () => {
    await comando('sortear', 6);
    expect(estado()).toMatchObject({ times: 6, naCall: expect.arrayContaining([ID(1)]) }); expect(JSON.stringify(mensagem.components)).toContain('cancelar');
    expect(privados).toEqual([expect.stringContaining('Falta 1 pessoa')]);
    privados = []; await comando('sortear', 2, 60);
    expect(estado().call).toBeNull(); expect(privados[0]).toContain('Entre em uma call');
  });
  it('separados nunca caem juntos, nem ao sortear de novo, e o rodapé avisa', async () => {
    await sorteado({ naCall: [1, 2, 3, 4, 5].map(ID), separados: [ID(1), ID(2)] });
    for (let n = 0; n < 15; n++) {
      const e = estado(), pos = [ID(1), ID(2)].map((id) => e.grupos.findIndex((g) => g.some((k) => (participantes(e)[k] as { id: string }).id === id)));
      expect(pos[0]).not.toBe(pos[1]);
      await clicar('sortear');
    }
    expect(mensagem.embeds[0].footer.text).toBe('Sorteado por P1\n2 pessoas foram separadas entre os times');
    await clicar('mover', 2); expect(mensagem.embeds[0].footer.text).toBe('Sorteado por P1\n2 pessoas foram separadas entre os times');
  });
  it('ajustar depois de mover abre o painel com todo mundo', async () => {
    await sorteado(); await clicar('mover'); await clicar('ajustar');
    expect(participantes(estado())).toHaveLength(5);
    expect(estado()).toMatchObject({ call: GERAL, grupos: [] });
  });
  it('ajustar usa a mesma mensagem, não empilha painéis e cancelar traz os times de volta', async () => {
    await sorteado({ separados: [ID(1), ID(2)] }); await clicar('mover'); const antes = mensagem; envios = [];
    await clicar('ajustar', 2); expect(ehPainel()).toBe(true); expect(envios).toEqual(['PATCH']);
    await clicar('ajustar', 3); expect(envios).toEqual(['PATCH']); // o segundo clique não faz nada
    await clicar('cancelar'); expect(envios).toEqual(['PATCH', 'PATCH']);
    expect(mensagem).toEqual(antes);
  });
  it('sortear depois de ajustar publica outro e devolve o anterior ao lugar', async () => {
    await sorteado(); const antes = mensagem; await clicar('ajustar'); envios = []; todas = [];
    await clicar('sortear');
    expect(envios).toEqual(['POST', 'PATCH']); expect(todas[1]).toEqual({ ...antes, components: [] }); // continua à vista, sem botões
    expect(recuperar(todas[0].embeds[0].url).antes).toBeUndefined();
    expect(todas[0].embeds[0].fields).not.toEqual(antes.embeds[0].fields);
  });
  it('resultado antigo, sem os times guardados, também vira painel e volta', async () => {
    const e = { ...base, call: GERAL, naCall: [1, 2, 3].map(ID), livres: ['Zé_1', 'Ana'], nomes: ['Lobos'] };
    const antigo = (texto: string) => ({ embeds: [{ url: guardar(e), description: texto, footer: { text: 'Sorteado por P9' } }], components: [{ components: [{ custom_id: 'sortear' }, { custom_id: 'ajustar' }] }] });
    for (const h of ['### ', '']) {
      mensagem = antigo(`# <:sorteco_feliz:1> Times sorteados!\n## <:time_1:1> Lobos (3)\n${h}<@${ID(2)}> • Zé\\_1 • <@${ID(1)}>\n## <:time_2:1> Time 2 (2)\n${h}Ana • <@${ID(3)}>`); envios = [];
      await clicar('ajustar'); await clicar('ajustar'); expect(ehPainel()).toBe(true); expect(envios).toEqual(['PATCH']);
      await clicar('cancelar'); expect(mensagem.embeds[0].footer.text).toBe('Sorteado por P9');
      expect(mensagem.embeds[0].fields.map((f: any) => f.value)).toEqual([`<@${ID(2)}>\nZé\\_1\n<@${ID(1)}>`, `Ana\n<@${ID(3)}>`]);
    }
    mensagem = antigo('texto que não dá para ler'); envios = [];
    await clicar('ajustar'); expect(envios).toEqual([]); expect(privados).toEqual([expect.stringContaining('Este resultado é antigo')]);
  });
  it('quem ajustou e tirou a call ainda consegue voltar', async () => {
    await sorteado(); await clicar('ajustar', 2);
    mensagem = painel({ ...estado(), call: null, naCall: [], dono: ID(1) }, opcoesDeCall([]));
    await clicar('cancelar', 2); expect(privados).toEqual([]); expect(botoes()).toContain('ajustar');
  });
  it('um sorteio de 60 ainda cabe com o anterior guardado', () => {
    const ids = Array.from({ length: 60 }, () => String(BigInt(Math.floor(Math.random() * 2 ** 52)) * 300n + 10n ** 17n));
    const e = { ...base, call: ids[0]!, naCall: ids, times: 10, grupos: dividir(ids.map((_, n) => n), 10), salas: ids.slice(0, 10) };
    const p = { ...e, grupos: [], antes: { estado: e, quem: 'x'.repeat(32), mudanca: 'feita' as const } };
    expect(guardar(p).length).toBeLessThanOrEqual(2048); expect(recuperar(guardar(p))).toEqual(p);
  });
  it('com um resultado, nunca há mais de uma mensagem com botões, por mais que se ajuste', async () => {
    await sorteado(); todas = [];
    for (let n = 0; n < 4; n++) { await clicar('ajustar'); const painelAberto = mensagem; todas = []; mensagem = painelAberto; await clicar('sortear'); expect(todas.map((c) => c.components.length > 0)).toEqual([true, false]); mensagem = todas[0]; }
  });
  it('sortear de novo com os times separados oferece juntar, e ajustar e cancelar não inventam calls', async () => {
    await sorteado(); await clicar('mover'); await clicar('sortear');
    expect(botoes()).toEqual(['sortear', 'mover', 'juntar', 'ajustar']); expect(JSON.stringify(mensagem.embeds)).not.toMatch(/<#\d/);
    const novo = mensagem; await clicar('ajustar'); await clicar('cancelar'); expect(mensagem).toEqual(novo);
    falhas = Object.fromEntries(naSala(DOIS).map((p) => [p, [new Response('{}', { status: 500 })]]));
    await clicar('juntar'); expect(JSON.stringify(mensagem.embeds)).not.toMatch(/<#\d/); expect(botoes()).toContain('juntar');
    await clicar('juntar'); expect(naSala(GERAL)).toHaveLength(5); expect(botoes()).toEqual(['sortear', 'mover', 'ajustar']);
  });
  it('mover e juntar também mostram que estão trabalhando, e devolvem os botões se falhar', async () => {
    await sorteado(); avisos = []; devolvidos = [];
    await clicar('mover'); await clicar('juntar');
    expect(avisos.map((a) => a.data.components[0].components.find((b: any) => b.label.endsWith('…')).label)).toEqual(['Movendo…', 'Juntando…']);
    expect(devolvidos).toEqual([]);
    cargoDoBot = '0'; seq++; const antes = mensagem.components; await clicar('mover');
    expect(privados).toHaveLength(1); expect(devolvidos).toEqual([antes]);
  });
  const pedir = async (opcoes: Record<string, unknown>, quem = 1) => {
    const espera: Promise<unknown>[] = [];
    responder({ type: 2, token: 't', application_id: BOT, guild_id: retrato().id, member: { ...membro(quem), nick: `P${quem}` } as never, data: { name: 'sortear', options: Object.entries(opcoes).map(([name, value]) => ({ name, value })) } }, (p) => espera.push(p));
    await Promise.all(espera);
  };
  const m = (n: number) => `<@${ID(n)}>`;
  it('todas as opções juntas sorteiam direto', async () => {
    await pedir({ nomes: 'Lobos, Corujas ,Onças', call: GERAL, adicionar: `${m(80)}${m(81)} Primo do Caio; @Zé`, fora: m(3), separar: `${m(1)} ${m(2)}` });
    expect(privados).toEqual([]);
    expect(estado()).toMatchObject({ times: 3, nomes: ['Lobos', 'Corujas', 'Onças'], call: GERAL, extras: [ID(80), ID(81)], livres: ['Primo do Caio', 'Zé'], fora: [ID(3)], separados: [ID(1), ID(2)] });
    expect(estado().grupos.flat()).toHaveLength(8);
    const e = estado(), t = [ID(1), ID(2)].map((id) => e.grupos.findIndex((g) => g.some((k) => (participantes(e)[k] as { id: string }).id === id)));
    expect(t[0]).not.toBe(t[1]);
  });
  it('sem times nem nomes, são 2; com mais nomes que times, avisa', async () => {
    await pedir({ fora: m(3) }); expect(estado()).toMatchObject({ times: 2, fora: [ID(3)] }); expect(estado().grupos).toHaveLength(2);
    await pedir({ times: 2, nomes: 'A, B, C' }); expect(estado().nomes).toEqual(['A', 'B']); expect(privados).toEqual([expect.stringContaining('2 primeiros')]);
  });
  it.each([
    [{ separar: 'Ana e Bia' }, 'marque cada pessoa com @'], [{ separar: m(1) }, 'pelo menos 2'], [{ separar: m(1) + m(90) }, 'quem está no sorteio'],
    [{ call: ID(999) }, 'Não vi ninguém'], [{ adicionar: `<@&${ID(5)}>` }, 'Cargos não funcionam'], [{ nomes: 'Lobos, lobos' }, 'mesmo nome'],
  ])('%j abre o painel e explica', async (opcoes, motivo) => {
    await pedir(opcoes); expect(ehPainel()).toBe(true); expect(privados).toEqual([expect.stringContaining(motivo)]);
  });
  it('mover logo depois de sortear aproveita a mesma leitura do Discord', async () => {
    let leituras = 0; const antes = globalThis.fetch;
    vi.stubGlobal('fetch', (url: string, o: RequestInit) => { if (url.endsWith('/gateway/bot')) leituras++; return antes(url, o); });
    await sorteado(); await clicar('mover');
    expect(leituras).toBe(1);
  });
  it('se o grupo voltou sozinho, quem entrou depois na call do time fica em paz', async () => {
    await sorteado(); await clicar('mover');
    for (let n = 1; n <= 5; n++) onde[ID(n)] = GERAL;
    onde[ID(40)] = DOIS; esquecer(retrato().id); movidos = [];
    await clicar('sortear');
    expect(participantes(estado())).toHaveLength(5);
    await clicar('mover');
    expect(estado().salas).toEqual([GERAL, ID(12)]);
    expect(movidos).not.toContain(ID(40));
    expect(naSala(DOIS)).toEqual([ID(40)]);
  });
  it('usa as calls com o nome dos times, mesmo longe', async () => {
    canais.push(canal(30, 'Corujas', { parent_id: ID(99) }), canal(31, 'lobos', { parent_id: ID(99) }));
    await sorteado({ nomes: ['Lobos', 'Corujas'] }); await clicar('mover');
    expect(estado().salas).toEqual([ID(31), ID(30)]);
    expect(naSala(GERAL)).toEqual([]);
    await clicar('sortear'); // a call do sorteio ficou vazia, mas ninguém sumiu
    expect(participantes(estado())).toHaveLength(5);
  });
  it('não usa call ocupada, fechada, pequena nem a de ausentes', async () => {
    onde[ID(40)] = DOIS;
    canais[2] = canal(12, 'Diretoria', { permission_overwrites: [{ id: retrato().id, type: 0, allow: '0', deny: String(1 << 20) }, { id: ID(101), type: 0, allow: String(1 << 20), deny: '0' }] });
    canais.push(canal(13, 'Dupla', { user_limit: 1 }));
    await sorteado(); await clicar('mover');
    expect(privados).toEqual([expect.stringContaining('Falta 1 call vazia')]);
    expect(movidos).toEqual([]);
  });
  it('sem permissão, sorteia normalmente e explica como liberar', async () => {
    cargoDoBot = '1024';
    await sorteado(); expect(botoes()).toContain('mover');
    await clicar('mover');
    expect(privados).toEqual([expect.stringContaining(`/adicionar?servidor=${retrato().id}`)]);
    expect(movidos).toEqual([]);
  });
  it('em uma call fechada para o bot, diz o que mudar nela em vez de mandar liberar o servidor', async () => {
    const nega = (bits: number, ...mais: any[]) => { canais[0] = canal(10, 'Geral', { permission_overwrites: [{ id: retrato().id, type: 0, allow: '0', deny: String(bits) }, ...mais] }); esquecer(retrato().id); };
    nega(1 << 10); await sorteado(); await clicar('mover');
    expect(privados[0]).toContain(`<#${GERAL}> é fechada para mim`); expect(privados[0]).toContain('liberar **Ver canal**, **Conectar** e **Mover membros**.'); expect(privados[0]).toContain('/ajuda#call-privada'); expect(privados[0]).not.toContain('/adicionar');
    nega((1 << 10) + (1 << 20)); await clicar('mover'); expect(privados).toHaveLength(2);
    expect(movidos).toEqual([]);
    nega(1 << 10, { id: ID(101), type: 0, allow: String(1 << 10), deny: '0' }); await clicar('mover'); // o cargo do bot entrou na call
    expect(privados).toHaveLength(2); expect(naSala(DOIS).length).toBeGreaterThan(1);
    nega(1 << 20); movidos = []; await clicar('juntar'); // fecharam a call com os times separados
    expect(privados[2]).toContain('liberar **Conectar**.'); expect(movidos).toEqual([]);
  });
  it('o nome que o Discord esconde do bot não aparece no menu', async () => {
    canais[0] = canal(10, '___hidden___', { flags: 1 << 17, permission_overwrites: [{ id: retrato().id, type: 0, allow: '0', deny: '1024' }] });
    await pedir({}); expect(JSON.stringify(mensagem.components)).toContain('Call privada'); expect(JSON.stringify(mensagem)).not.toContain('___hidden___');
  });
  it('se o Discord recusar mesmo com tudo liberado, não manda liberar de novo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await sorteado(); for (let n = 1; n <= 5; n++) falhas[ID(n)] = [new Response('{"code": 50013}', { status: 403 })];
    await clicar('mover'); expect(privados).toEqual([expect.stringContaining('O Discord não me deixou')]);
    vi.restoreAllMocks();
  });
  it('de fora da call, nem quem abriu o painel move; quem tem a permissão move', async () => {
    await sorteado(); onde[ID(1)] = ID(12); esquecer(retrato().id);
    await clicar('mover', 1); expect(privados).toHaveLength(1); expect(movidos).toEqual([]);
    await clicar('mover', 9, [ID(102)]); expect(movidos.length).toBeGreaterThan(0);
    expect(movidos).not.toContain(ID(1)); // está em outra call: o bot não mexe
    expect(privados[1]).toContain(`<@${ID(1)}>`);
  });
  it('espera quando o Discord pede calma e ignora quem saiu', async () => {
    falhas = { [ID(1)]: [new Response('{}', { status: 429, headers: { 'retry-after': '0.05' } })], [ID(2)]: [new Response('{"code": 40032}', { status: 400 })], [ID(3)]: [new Response('{"code": 50035}', { status: 400 })] };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await levar(ID(100), [1, 2, 3].map((n) => ({ id: ID(n), para: DOIS })))).toEqual({ foram: 1, ficaram: [ID(3)] });
    expect(onde[ID(1)]).toBe(DOIS);
    vi.restoreAllMocks();
  });
  it('se alguém ficou para trás, dá para tentar de novo ou juntar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await sorteado();
    for (let n = 1; n <= 5; n++) falhas[ID(n)] = [new Response('{}', { status: 500 })];
    await clicar('mover');
    expect(botoes()).toEqual(['sortear', 'mover', 'juntar', 'ajustar']);
    await clicar('mover');
    expect(botoes()).toEqual(['sortear', 'juntar', 'ajustar']);
    vi.restoreAllMocks();
  });
  describe('idioma', () => {
    const textos = (x: unknown, chave = ''): string[] => (typeof x === 'string' ? (/^(url|custom_id|value|id|name_emoji)$/.test(chave) ? [] : [x]) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (k === 'emoji' ? [] : textos(v, k))) : []);
    const PORTUGUES = /[ãõáéíóúâêôç]|\b(de|para|com|uma?|os|call|times?|sorte(?!co)\w*|quem|nome|ajust\w*|juntar|mover|separar|cancelar)\b/i;
    const sohIngles = (x: unknown) => expect(textos(x).map((l) => l.replace(/<[^>]+>/g, '').replace(/Sala \d|Geral/g, '')).filter((l) => PORTUGUES.test(l))).toEqual([]);
    const usar = async (parte: Partial<Interacao>, quem = 1) => {
      const espera: Promise<unknown>[] = [];
      const r = responder({ type: 3, token: 't', application_id: BOT, guild_id: retrato().id, member: { ...membro(quem), nick: `P${quem}` } as never, ...parte }, (p) => espera.push(p));
      await Promise.all(espera); return r;
    };
    const comando = (name: string, options: Record<string, unknown> = {}, locale = 'en-US') => usar({ type: 2, locale, data: { name, options: Object.entries(options).map(([name, value]) => ({ name, value })) } });
    const clique = (custom_id: string, locale = 'en-US', mais: Partial<Interacao> = {}, quem = 1) => usar({ locale, message: mensagem, ...mais, data: { custom_id, ...mais.data } }, quem);
    beforeEach(() => { blob.arquivos.clear(); blob.quebrado = false; blob.leituras = 0; vi.stubEnv('BLOB_STORE_ID', 'teste'); vi.spyOn(console, 'error').mockImplementation(() => {}); });
    afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

    it('com o Discord em inglês, tudo sai em inglês, do painel à volta das calls', async () => {
      await comando('sortear', {}, 'pt-BR'); expect(() => sohIngles(mensagem)).toThrow(); // a própria varredura funciona
      await comando('sortear'); sohIngles(mensagem); expect(JSON.stringify(mensagem)).toContain('Team 1');
      for (const j of ['livres', 'nomes', 'separar', 'fora']) sohIngles(await clique(j));
      const telas = [];
      for (const b of ['sortear', 'mover', 'sortear', 'juntar', 'ajustar']) { await clique(b); telas.push(structuredClone(mensagem)); }
      sohIngles(telas); sohIngles(avisos.slice(-5));
      expect(JSON.stringify(telas[0])).toContain('Drawn by P1');
      await comando('sortear', { times: 9, fora: 'zé', separar: `<@${ID(99)}>`, adicionar: '<@&123>' }); await comando('ajuda');
      expect(privados.length).toBeGreaterThan(0); sohIngles(privados.map((p) => p.replace('zé', ''))); sohIngles(mensagem);
    });
    it('a mensagem fica no idioma de quem abriu, e o aviso particular, no de quem clicou', async () => {
      await comando('sortear'); await clique('sortear', 'pt-BR', {}, 2); expect(JSON.stringify(mensagem)).toContain('Teams drawn!');
      expect(await clique('nomes', 'pt-BR')).toMatchObject({ data: { title: 'Nomes dos times' } });
      onde = {}; await clique('mover', 'pt-BR', {}, 7); expect(privados.at(-1)).toContain('Só quem está na call');
    });
    it('/idioma fixa para todo mundo e só o automático desfaz', async () => {
      await comando('idioma', { idioma: 'en' }, 'pt-BR'); expect(JSON.stringify([mensagem, privados])).toContain('From now on I speak **English**');
      expect([...blob.arquivos]).toEqual([[`idiomas/${retrato().id}`, 'en']]);
      await comando('sortear', {}, 'pt-BR'); sohIngles(mensagem); sohIngles(await clique('nomes', 'pt-BR'));
      await comando('idioma', { idioma: 'pt' }, 'en-US'); await comando('sortear', { times: 2 }); expect(JSON.stringify(mensagem)).toContain('Times sorteados!');
      await comando('idioma', { idioma: 'auto' }); expect(blob.arquivos.size).toBe(0);
      await comando('sortear', { times: 2 }); expect(JSON.stringify(mensagem)).toContain('Teams drawn!');
    });
    it('lê o idioma guardado uma vez só e, se o armazenamento cair, sorteia no automático', async () => {
      blob.arquivos.set(`idiomas/${retrato().id}`, 'en');
      await comando('sortear', {}, 'pt-BR'); await comando('sortear', {}, 'pt-BR'); expect(JSON.stringify(mensagem)).toContain('Ready to draw'); expect(blob.leituras).toBe(1);
      seq += 1000; blob.quebrado = true;
      await comando('sortear', {}, 'pt-BR'); expect(JSON.stringify(mensagem)).toContain('Bora sortear');
      await comando('idioma', { idioma: 'en' }, 'pt-BR'); expect(JSON.stringify([mensagem, privados])).toContain('Não consegui guardar o idioma');
    });
    it('a call chamada Time 1 serve a um sorteio em inglês', async () => {
      canais.push(canal(40, 'time 1'), canal(41, 'Team 2')); await comando('sortear', { times: 2 }); await clique('mover');
      expect(naSala(ID(40)).length + naSala(ID(41)).length).toBe(5);
    });
  });
  it('sem ninguém de call no sorteio, o botão não aparece', () => {
    const e = { ...base, livres: ['Ana', 'Bia'] };
    expect(JSON.stringify(resultado(e, [[{ nome: 'Ana' }], [{ nome: 'Bia' }]], 'Ana'))).not.toContain('mover');
  });
  it('time só de nomes livres não ocupa call', () => {
    const e: Estado = { ...base, call: GERAL, naCall: [ID(1), ID(2)], livres: ['Zé'], grupos: [[2], [0, 1]] };
    expect(escolherSalas(retrato(), e, BOT, ID(1), [])).toEqual(['', GERAL]);
    expect(reunir(retrato(), GERAL, [])).toEqual(retrato());
  });
});
