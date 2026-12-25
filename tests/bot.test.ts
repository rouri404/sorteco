import { generateKeyPairSync, sign } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callsOcupadas, contarUso, podeVer } from '../src/calls.js';
import { assinaturaValida } from '../src/discord.js';
import { guardar, participantes, recuperar, type Estado } from '../src/estado.js';
import { dividir, ErroDeUso, lerNomesLivres, nomesDosTimes } from '../src/sorteio.js';
import { opcoesDeCall, painel, resultado } from '../src/telas.js';
import { GET as saude } from '../api/saude.js';
import { responder, type Interacao } from '../src/bot.js';

process.env.SITE_URL = 'https://sorteco.exemplo';
const ID = (n: number) => String(1_100_000_000_000_000_000n + BigInt(n) * 7_919_123_457n);
const base: Estado = { dono: ID(1), call: null, naCall: [], extras: [], livres: [], fora: [], times: 2, nomes: [] };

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
  it('completa os nomes e recusa repetidos', () => {
    expect(nomesDosTimes(['Lobos'], 3)).toEqual(['Lobos', 'Time 2', 'Time 3']);
    expect(() => nomesDosTimes(['time 2'], 2)).toThrow(ErroDeUso);
  });
  it('limpa os nomes livres', () => expect(lerNomesLivres(' Ana \n\nana\nZé  Bob')).toEqual({ nomes: ['Ana', 'Zé Bob'], repetidos: ['ana'] }));
});

describe('estado', () => {
  it('vai e volta sem perder nada', () => {
    const e = { ...base, call: ID(9), naCall: [ID(1), ID(2)], extras: [ID(3)], livres: ['Zé 🎲', 'a#b'], fora: [ID(2)], times: 4, nomes: ['Lobos'] };
    expect(recuperar(guardar(e))).toEqual(e);
    expect(recuperar(guardar(base))).toEqual(base);
  });
  it('não repete quem está na call e foi adicionado', () =>
    expect(participantes({ ...base, naCall: [ID(1), ID(2)], extras: [ID(2)], fora: [ID(1)], livres: ['Ana'] })).toEqual([{ id: ID(2) }, { nome: 'Ana' }]));
  it('comporta uma call de 60 e recusa exagero com aviso', () => {
    const ids = (n: number) => Array.from({ length: n }, () => String(BigInt(Math.floor(Math.random() * 2 ** 52)) * 300n + 10n ** 17n));
    expect(guardar({ ...base, naCall: ids(60) }).length).toBeLessThanOrEqual(2048);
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
    expect(podeVer(servidor, secreta, ID(7), [])).toBe(false);
    expect(podeVer(servidor, secreta, ID(7), [ID(101)])).toBe(true);
    expect(podeVer(servidor, secreta, ID(7), [ID(102)])).toBe(true);
    expect(podeVer(servidor, secreta, ID(50), [])).toBe(true);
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
  let callDoVisitante: string | null = null;
  beforeEach(() => {
    chamadas.length = 0; callDoVisitante = null;
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      if (url.includes('/voice-states/')) return callDoVisitante ? Response.json({ channel_id: callDoVisitante }) : new Response('{}', { status: 404 });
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
    const e: Estado = { dono: ID(1), call: null, naCall: [], extras: [], livres: ['Ana', 'Bia'], fora: [], times: 2, nomes: [] };
    const { url, ...antigo } = resultado(e, [[{ nome: 'Ana' }], [{ nome: 'Bia' }]], ID(1)).embeds[0]!;
    await agir(e, { data: { custom_id: 'sortear' }, message: { embeds: [{ ...antigo, author: { url } }] } as never });
    expect(estadoFinal().livres).toEqual(['Ana', 'Bia']);
    expect(chamadas[0]!.corpo.embeds[0].author).toBeUndefined();
  });

  it('responde ao ping', () => expect(responder({ type: 1 } as Interacao, () => {})).toEqual({ type: 1 }));
  it.each(['start', 'sortear'])('/%s abre o painel', (name) => {
    expect(responder({ type: 2, token: 't', application_id: ID(5), guild_id: ID(100), member: membro(1), data: { name } }, (p) => void p.catch(() => {}))).toEqual({ type: 5 });
  });
  it('o painel vira o resultado, sem notificar', async () => {
    expect(await agir({ ...base, livres: ['Ana', 'Bia', 'Caio'] }, { data: { custom_id: 'sortear' } })).toEqual({ type: 6 });
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.metodo).toBe('PATCH');
    expect(chamadas[0]!.corpo.components).toHaveLength(1);
    expect(chamadas[0]!.corpo.allowed_mentions).toEqual({ parse: [] });
    expect(chamadas[0]!.corpo.embeds[0].description.match(/^## /gm)).toHaveLength(2);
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
  });
  it('diz quem sorteou no rodapé, sem menção', async () => {
    const m = { user: { id: ID(1), username: 'ana', global_name: 'Ana' }, roles: [] };
    await agir({ ...base, livres: ['X', 'Y'] }, { data: { custom_id: 'sortear' }, member: { ...m, nick: 'Aninha' } });
    await agir({ ...base, livres: ['X', 'Y'] }, { data: { custom_id: 'sortear' }, member: m });
    expect(chamadas.map((c) => c.corpo.embeds[0].footer.text)).toEqual(['Sorteado por Aninha', 'Sorteado por Ana']);
    expect(chamadas[0]!.corpo.embeds[0].description).not.toContain('Sorteado');
  });
  it('sortear de novo publica outro e não mexe no anterior', async () => {
    const e = { ...base, livres: ['Ana', 'Bia'] };
    await agir(e, { data: { custom_id: 'sortear' }, message: resultado(e, [[{ nome: 'Ana' }], [{ nome: 'Bia' }]], ID(1)) as never });
    expect(chamadas.map((c) => c.metodo)).toEqual(['POST']);
  });
  it('muda times, membros, nomes livres e quem não joga', async () => {
    await agir(base, { data: { custom_id: 'times', values: ['5'] } }); expect(estadoFinal().times).toBe(5); chamadas.length = 0;
    await agir(base, { data: { custom_id: 'extras', values: [ID(3), ID(4)] } }); expect(estadoFinal().extras).toEqual([ID(3), ID(4)]); chamadas.length = 0;
    await agir(base, { type: 5, data: { custom_id: 'livres', components: [{ component: { value: 'Ana\nBia' } }] } }); expect(estadoFinal().livres).toEqual(['Ana', 'Bia']); chamadas.length = 0;
    await agir({ ...base, extras: [ID(3)] }, { type: 5, data: { custom_id: 'fora', components: [{ component: { values: [ID(3)] } }] } }); expect(estadoFinal()).toMatchObject({ extras: [], fora: [ID(3)] });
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
  it('abre a janela na hora', async () => expect(await agir(base, { data: { custom_id: 'nomes' } })).toMatchObject({ type: 9, data: { custom_id: 'nomes' } }));
  it('dá um dadinho a cada time e abre mão deles se o texto não couber', () => {
    const texto = (n: number) => { const e = { ...base, times: 10, nomes: Array.from({ length: 10 }, (_, k) => String(k).repeat(50)) }; return resultado(e, Array.from({ length: 10 }, () => Array.from({ length: n }, () => ({ id: ID(1) }))), 'Ana').embeds[0]!.description; };
    expect(texto(2)).toContain('<:time_10:');
    expect(texto(14)).not.toContain('<:'); expect(texto(14).length).toBeLessThanOrEqual(4096);
    expect(painel({ ...base, times: 10, nomes: Array.from({ length: 10 }, (_, k) => `${k}`.padEnd(50, '*')) }, []).embeds[0]!.fields[0]!.value.length).toBeLessThanOrEqual(1024);
  });
  it('neutraliza formatação nos nomes', () => expect(JSON.stringify(resultado({ ...base, livres: ['@everyone'] }, [[{ nome: '<@1>' }], [{ nome: '**x**' }]], ID(1)).embeds[0]!.description)).toContain('\\\\<\\\\@1\\\\>'));
});
