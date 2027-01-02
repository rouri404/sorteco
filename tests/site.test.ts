import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (arquivo: string) => readFileSync(new URL(`../public/${arquivo}`, import.meta.url), 'utf8');
const PARES = [['index', '/', 'en/index', '/en'], ['ajuda', '/ajuda', 'en/help', '/en/help'], ['privacidade', '/privacidade', 'en/privacy', '/en/privacy'], ['termos', '/termos', 'en/terms', '/en/terms']] as const;
const todos = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]!);

describe.each(PARES)('página %s nos dois idiomas', (pt, urlPt, en, urlEn) => {
  const a = ler(`${pt}.html`), b = ler(`${en}.html`);
  it('tem as mesmas partes', () => {
    for (const re of [/\sid="([^"]+)"/g, /<(h[123]|li|section|button|textarea)\b/g, /data-op="([^"]+)"/g]) expect(todos(b, re)).toEqual(todos(a, re));
  });
  it('usa os mesmos scripts e estilos, na mesma versão', () => {
    const arquivos = (html: string) => todos(html, /(?:src|href)="\/?([\w/]+\.(?:js|css)\?v=\d+)"/g);
    expect(arquivos(a).length).toBeGreaterThan(2); expect(arquivos(b)).toEqual(arquivos(a));
  });
  it('uma aponta para a outra, e a em inglês não leva de volta ao português por engano', () => {
    expect(a).toContain(`<a class="tecla" href="${urlEn}" hreflang="en"`); expect(b).toContain(`<a class="tecla" href="${urlPt}" hreflang="pt-BR"`);
    for (const html of [a, b]) for (const [lingua, url] of [['pt-BR', urlPt], ['en', urlEn]]) expect(html).toContain(`<link rel="alternate" hreflang="${lingua}" href="https://sorteco.cotoo.dev${url}">`);
    const elos = todos(b.replace(/<(?:a|link)[^>]*hreflang[^>]*>/g, ''), /<a [^>]*href="(\/[^"]*)"/g);
    expect(elos.filter((u) => !/^\/(en\b|adicionar$)/.test(u))).toEqual([]);
  });
});

it('cada arquivo é pedido sempre na mesma versão: duas versões rodariam o mesmo script duas vezes', () => {
  const versoes = new Map<string, Set<string>>(), nomes = readdirSync(new URL('../public', import.meta.url), { recursive: true }).map(String).filter((f) => /\.(html|js|css)$/.test(f));
  for (const f of nomes) for (const m of ler(f).matchAll(/([\w-]+\.(?:js|css|webp))\?v=(\d+)/g)) versoes.set(m[1]!, (versoes.get(m[1]!) ?? new Set()).add(m[2]!));
  expect([...versoes].filter(([, v]) => v.size > 1)).toEqual([]);
});
