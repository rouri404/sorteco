// Monta o comando de exemplo da página de ajuda e diz, em uma frase, o que ele faz.
const barra = document.querySelector('#barra'), faz = document.querySelector('#faz'), botoes = [...document.querySelectorAll('[data-op]')];
const EXEMPLOS = { times: ['3'], nomes: ['Lobos, Corujas'], call: ['#Sala 2'], adicionar: ['@Ana', ', Primo do Caio'], fora: ['@Bia'], separar: ['@Caio', ' ', '@Duda'] };

function frase(tem) {
  if (!tem.size) return 'Abre o painel com quem está na sua call.';
  const times = tem.has('times') ? 3 : 2, nomes = tem.has('nomes') ? (times === 3 ? ', Lobos, Corujas e Time 3,' : ', Lobos e Corujas,') : '';
  return `Sorteia ${times} times${nomes} com quem está na ${tem.has('call') ? 'Sala 2' : 'sua call'}${tem.has('adicionar') ? ', mais Ana e Primo do Caio' : ''}${tem.has('fora') ? ', menos Bia' : ''}.${tem.has('separar') ? ' Caio e Duda caem em times diferentes.' : ''}`;
}
function monta(nova) {
  const tem = new Set(botoes.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.op));
  const comando = document.createElement('b'); comando.textContent = '/sortear';
  barra.replaceChildren(comando, ...[...tem].flatMap((op) => {
    const par = document.createElement('span'), nome = document.createElement('i'), valor = document.createElement('span');
    par.className = op === nova ? 'par nova' : 'par'; nome.textContent = op;
    valor.append(...EXEMPLOS[op].map((t) => { if (!/^[@#]/.test(t)) return t; const m = document.createElement('mark'); m.textContent = t.replace('#', ''); if (t[0] === '#') m.className = 'sala'; return m; }));
    par.append(nome, valor); return [' ', par];
  }));
  faz.textContent = frase(tem);
  // no celular a barra é uma linha só: mostra o que acabou de entrar
  const entrou = barra.querySelector('.nova'); barra.scrollLeft = entrou ? entrou.offsetLeft + entrou.offsetWidth - barra.clientWidth + 16 : 0;
}
for (const b of botoes) b.addEventListener('click', () => {
  const liga = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', liga); b.dataset.diz = liga ? 'tira do comando' : 'põe no comando';
  monta(liga ? b.dataset.op : '');
});
