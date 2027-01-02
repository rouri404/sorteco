// Troca de página sem sair do documento. Numa página nova, o navegador só descobre onde o mouse está quando ele se mexe,
// e até lá mostra a seta do sistema. Aqui só o conteúdo muda. Se algo falhar, o link abre do jeito normal.
const raiz = document.documentElement;
/** Cada página e a mesma em inglês. Trocar de idioma abre outro documento, porque as duas versões usam os mesmos `id`. */
const PARES = [['/', '/en'], ['/ajuda', '/en/help'], ['/privacidade', '/en/privacy'], ['/termos', '/en/terms']];
const lado = raiz.lang === 'en' ? 1 : 0, PAGINAS = new Set(PARES.map((p) => p[lado]));
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const caminho = (u) => u.pathname.replace(/\.html$/, '').replace(/(\/index)?\/?$/, '') || '/';
const partes = (d) => ({ nos: [...d.body.children].filter((e) => e.matches('.pular, .topo, main, footer')), classe: d.body.className, titulo: d.title });
const chave = () => window.navigation?.currentEntry?.key ?? location.href, alturas = new Map();
let atual = caminho(location), vez = 0, trocando = false;
const vistas = new Map([[atual, partes(document)]]), pedidos = new Map();

/** Busca a página e deixa prontos os estilos e os scripts que só ela usa. */
function pega(alvo) {
  if (vistas.has(alvo)) return Promise.resolve(vistas.get(alvo));
  if (!pedidos.has(alvo)) pedidos.set(alvo, (async () => {
    const r = await fetch(alvo); if (!r.ok) throw new Error(`${r.status} em ${alvo}`);
    const d = new DOMParser().parseFromString(await r.text(), 'text/html'), v = partes(d);
    if (!v.nos.some((e) => e.matches('main'))) throw new Error('página sem conteúdo');
    const tem = new Set([...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href));
    v.scripts = [...d.querySelectorAll('script[type=module][src]')].map((s) => new URL(s.getAttribute('src'), location.origin).href);
    for (const href of v.scripts) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
    await Promise.all([...d.querySelectorAll('link[rel=stylesheet]')].map((l) => new URL(l.getAttribute('href'), location.origin).href).filter((h) => !tem.has(h)).map((href) => new Promise((ok, falha) => {
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: ok, onerror: falha }));
    })));
    vistas.set(alvo, v); return v;
  })().finally(() => pedidos.delete(alvo)));
  return pedidos.get(alvo);
}

/** As outras páginas ficam escondidas, não apagadas: ao voltar, está tudo como a pessoa deixou. */
async function mostra(alvo, v) {
  const teclas = document.querySelector('.teclas'), nova = !v.nos[0].isConnected || v.nos[0].ownerDocument !== document;
  for (const e of vistas.get(atual).nos) e.hidden = true;
  if (nova) { v.nos = v.nos.map((e) => document.adoptNode(e)); document.body.prepend(...v.nos); }
  for (const e of v.nos) e.hidden = false;
  const nav = v.nos.find((e) => e.matches('.topo')).querySelector('nav');
  if (teclas && nav) { raiz.classList.remove('chegou'); nav.querySelector('.teclas')?.remove(); nav.append(teclas); } // as mesmas teclas, com o estado delas
  document.body.className = v.classe; document.title = v.titulo; atual = alvo;
  teclas?.querySelector('[data-tecla=idioma]')?.setAttribute('href', PARES.find((p) => p[lado] === alvo)[1 - lado]);
  if (nova) await Promise.all((v.scripts ?? []).map((s) => import(s)));
  dispatchEvent(new Event('sorteco:pagina'));
}

async function vai(url, { volta = false, altura = 0 } = {}) {
  const alvo = caminho(url), n = ++vez; let v;
  try { v = await pega(alvo); } catch { if (n === vez) location.assign(url); return; }
  if (n !== vez) return;
  trocando = true;
  const troca = async () => {
    if (!volta) history.pushState(null, '', url.pathname + url.search);
    await mostra(alvo, v);
    raiz.classList.remove('macio'); scrollTo(0, altura);
    // o endereço com # entra depois do conteúdo, para o navegador rolar até lá e marcar o trecho
    if (url.hash && !volta) location.replace(url.hash); else { const m = v.nos.find((e) => e.matches('main')); m.tabIndex = -1; m.focus({ preventScroll: true }); }
  };
  const fim = () => { if (n !== vez) return; if (volta) scrollTo(0, altura); trocando = false; alturas.set(chave(), scrollY); raiz.classList.add('macio'); dispatchEvent(new Event('sorteco:tela')); };
  let t = null;
  if (document.startViewTransition && !calmo.matches) try { t = document.startViewTransition({ update: troca, types: ['pagina'] }); } catch { /* sem tipos de transição, troca direto */ }
  if (t) { t.ready.catch(() => {}); await t.finished.catch(() => {}); } else await troca();
  fim();
}

const link = (e) => { const a = e.target.closest?.('a[href]'); if (!a || a.target || a.hasAttribute('download')) return null; const u = new URL(a.href); return u.origin === location.origin && PAGINAS.has(caminho(u)) ? u : null; };
addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const u = link(e); if (!u) return;
  if (caminho(u) !== atual) { e.preventDefault(); vai(u); } else if (!u.hash) { e.preventDefault(); scrollTo(0, 0); } // já está nela: só volta ao topo
});
addEventListener('pointerover', (e) => { const u = link(e); if (u && caminho(u) !== atual) pega(caminho(u)).catch(() => {}); }, { passive: true });
addEventListener('scroll', () => { if (!trocando) alturas.set(chave(), scrollY); }, { passive: true });
addEventListener('popstate', () => { if (caminho(location) !== atual) vai(new URL(location.href), { volta: true, altura: alturas.get(chave()) ?? 0 }); });
