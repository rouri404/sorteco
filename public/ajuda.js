// Monta o comando de exemplo da página de ajuda e diz, em uma frase, o que ele faz.
const barra = document.querySelector('#barra'), faz = document.querySelector('#faz'), botoes = [...document.querySelectorAll('[data-op]')];
const en = document.documentElement.lang === 'en', T = (pt, ingles) => (en ? ingles : pt);
const EXEMPLOS = { times: ['3'], nomes: [T('Lobos, Corujas', 'Wolves, Owls')], call: [T('#Sala 2', '#Room 2')], adicionar: ['@Ana', T(', Primo do Caio', ', Caio’s cousin')], fora: ['@Bia'], separar: ['@Caio', ' ', '@Duda'] };

function frase(tem) {
  if (en) return emIngles(tem);
  if (!tem.size) return 'Abre o painel com quem está na sua call.';
  const times = tem.has('times') ? 3 : 2, nomes = tem.has('nomes') ? (times === 3 ? ', Lobos, Corujas e Time 3,' : ', Lobos e Corujas,') : '';
  return `Sorteia ${times} times${nomes} com quem está na ${tem.has('call') ? 'Sala 2' : 'sua call'}${tem.has('adicionar') ? ', mais Ana e Primo do Caio' : ''}${tem.has('fora') ? ', menos Bia' : ''}.${tem.has('separar') ? ' Caio e Duda caem em times diferentes.' : ''}`;
}
function emIngles(tem) {
  if (!tem.size) return 'Opens the panel with everyone in your voice channel.';
  const times = tem.has('times') ? 3 : 2, nomes = tem.has('nomes') ? (times === 3 ? ', Wolves, Owls and Team 3,' : ', Wolves and Owls,') : '';
  return `Draws ${times} teams${nomes} from ${tem.has('call') ? 'Room 2' : 'your voice channel'}${tem.has('adicionar') ? ', plus Ana and Caio’s cousin' : ''}${tem.has('fora') ? ', minus Bia' : ''}.${tem.has('separar') ? ' Caio and Duda end up on different teams.' : ''}`;
}
function monta(nova) {
  const tem = new Set(botoes.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.op));
  const comando = document.createElement('b'); comando.textContent = T('/sortear', '/draw');
  barra.replaceChildren(comando, ...[...tem].flatMap((op) => {
    const par = document.createElement('span'), nome = document.createElement('i'), valor = document.createElement('span');
    par.className = op === nova ? 'par nova' : 'par'; nome.textContent = botoes.find((b) => b.dataset.op === op).textContent;
    valor.append(...EXEMPLOS[op].map((t) => { if (!/^[@#]/.test(t)) return t; const m = document.createElement('mark'); m.textContent = t.replace('#', ''); if (t[0] === '#') m.className = 'sala'; return m; }));
    par.append(nome, valor); return [' ', par];
  }));
  faz.textContent = frase(tem);
  // no celular a barra é uma linha só: mostra o que acabou de entrar
  const entrou = barra.querySelector('.nova'); barra.scrollLeft = entrou ? entrou.offsetLeft + entrou.offsetWidth - barra.clientWidth + 16 : 0;
}
for (const b of botoes) b.addEventListener('click', () => {
  const liga = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', liga); b.dataset.diz = liga ? T('tira do comando', 'takes it out') : T('põe no comando', 'adds it in');
  monta(liga ? b.dataset.op : '');
});
