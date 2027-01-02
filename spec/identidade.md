# Identidade

## Nome

O bot se chama **Sorteco**: sorteio com teco, som brincalhão. Não verifiquei se já existe um bot com esse nome.

## Mascote

O mascote é um robô com cabeça de dado, em 3D, com cara de produto bem-acabado: simpático, mas calmo.

A cabeça é um dado de verdade, com três pontos na lateral e seis no topo. No lugar do rosto há uma tela escura e rente, onde acendem só três sinais: dois olhos redondos, como pontos do dado, e um sorriso de linha. A piscadinha é a marca dele. A antena é uma haste torta com uma bolinha coral.

O tronco é um bloco partido ao meio, coral de um lado e amarelo do outro, uma cor por time. Ombros, antebraços e botas seguem a cor do lado. Juntas, bacia, mãos e solas são em grafite. O material é acetinado, sem brilho de brinquedo.

Ele aparece de pé, em três quartos, com um dado na palma da mão. Não use bochechas, olhos com brilho, confete em volta nem poses de pulo.

![Avatar do Sorteco](assets/avatar.png)

### Os dados

Cada pessoa do sorteio é um dado com rosto. O branco ainda não tem time e está surpreso. Os coloridos comemoram, piscam, sorriem ou fazem cara de decidido. Olhos e boca são sinais lisos, na cor dos pontos: escuros nas cores claras, marfim no roxo, no azul-escuro e no marrom. Mãos e pés são em grafite claro. Eles também não têm bochechas nem brilho nos olhos.

## Arquivos

- `assets/logo.svg`: a cabeça do Sorteco ao lado do nome. Em fundo escuro, use `assets/logo-fundo-escuro.svg`.
- `assets/logo-simbolo.svg`: só a cabeça, usada como ícone da aba do site.
- `assets/avatar.png`: 1024 x 1024, pronto para enviar ao Discord.
- `assets/banner.png`: 2040 x 720, para o perfil do bot. Um dado coral e um amarelo batem as mãos sobre o mesmo roxo do site, sem mais nada em volta. O canto inferior esquerdo fica livre para o avatar.
- `assets/banner-perfil.py`: script que gera o banner.
- `assets/banner.py`: materiais, formas e dados com rosto usados pelos outros scripts, e o banner antigo, com a máquina de garra.
- `../public/resultado.png`: 1200 x 300, sem fundo, para o cartão de resultado. Um dado coral e um amarelo em um cabo de guerra. É gerada por `assets/resultado.py`.
- `../public/previa.jpg`: 1200 x 630, a imagem que aparece quando alguém compartilha o link do site. É gerada a partir de `assets/previa.html`.
- `assets/mascote.png`: o personagem com fundo transparente.
- `assets/cabeca.png`: só a cabeça, sem fundo, usada no README.
- `../public/sorteco.png`: 256 x 256, só a cabeça, sem fundo. Aparece em tamanhos pequenos, como o ícone das mensagens do bot.
- `../public/vivo/`: as peças do Sorteco que reage na abertura do site e as teclas 3D de som, tema e GitHub. São geradas por `assets/vivo.py` e `assets/teclas.py` e juntadas por `assets/folhas.sh`.
- `assets/sorteco.blend`: modelo 3D editável no Blender 5.2.
- `assets/sorteco.py`: script que gera o modelo e as imagens, renderizando na placa de vídeo. O vídeo usa o mesmo modelo.

## Descrição do bot

O "Sobre mim" do perfil é um texto só para todo mundo, de até 400 caracteres, então vai em português e em inglês. Ele fica em `scripts/registrar-comando.mjs`, e `npm run registrar` o atualiza: não edite pelo portal.

## Cores

| Cor | Código |
| --- | --- |
| Roxo (fundo do site) | `#37237C` e `#2A1A62` |
| Lilás (seções do site) | `#E4DCFF` |
| Roxo claro (centro do fundo do avatar) | `#5B45AE` |
| Coral (time 1) | `#F0503F` |
| Amarelo (time 2) | `#F5B21A` |
| Verde-menta (rosto na logo) | `#5CF7D0` |
| Verde-menta (tela do mascote 3D) | `#25F2BE` |
| Marfim (cabeça) | `#EFEAE0` |
| Azul-escuro (pontos) | `#1A1436` |

No modelo 3D, os materiais são um pouco mais fundos que as cores da interface, porque a luz da cena os clareia: coral `#E8473A` e amarelo `#EFA915`.

## O site

- **O Sorteco reage:** a cabeça segue o cursor, ele pisca e cochila se ninguém mexer. Um clique no dado da mão sorteia um número, que vira um atalho para a quantidade de times.
- **Abertura:** nomes em cortes secos, só na primeira visita. Um clique pula.
- **Discord de exemplo:** o painel do bot, clicável, com sete pessoas inventadas. Dá para tirar gente, mudar os times, sortear, mover para as calls, juntar e ajustar. Os textos repetem `src/telas.ts`: se um mudar, mude o outro. Cores e medidas são as do simulador. Só o botão Sortear acena, uma vez.
- **Ajuda:** a página `/ajuda` explica as opções, os botões e os problemas comuns. Tocar em uma opção monta um comando de exemplo e diz o que ele faz. O bot leva direto a `#call-privada`, então não mude esse endereço. Ao mudar um botão ou uma opção, atualize a página.
- **Idiomas:** cada página tem uma gêmea em `public/en/`, com os mesmos `id` e a mesma ordem. Ao mudar uma, mude a outra: `tests/site.test.ts` avisa se as partes não baterem. Os textos dos scripts ficam lado a lado, em `T('português', 'inglês')`. Trocar de idioma abre outro documento, porque as duas versões usam os mesmos `id`.
- **Entre as páginas:** quem navega pelo site não sai do documento: `public/paginas.js` busca a outra página e troca só o conteúdo. Numa página nova, o navegador mostraria a seta do sistema até o mouse se mexer. As páginas visitadas ficam escondidas, então os `id` não podem se repetir entre elas. a marca e as teclas ficam no lugar, e o resto se dissolve em 0,28 s. As teclas só caem na chegada ao site. Navegadores sem essa transição trocam a página direto.
- **Regras:** os seis dados são 3D e rolam até o próprio número quando aparecem.
- **Botões:** pílulas que sobem com o mouse e afundam até a base. O de adicionar traz a cabeça do Sorteco, e o de sortear, um dado que rola.
- **Ponteiro:** com mouse, uma seta coral. Ela é o cursor do navegador, feita no CSS: desenhada pela página, ela se duplicava ao trocar de página. Sobre o que é clicável, uma telinha com mola diz o que vai acontecer. Campos de texto, toque e movimento reduzido usam o cursor do sistema.
- **Cena em laço:** 6 s, muda, no roxo da página, um arquivo por tema e botão de pausa (`video/ciclo.sh`; se `--noite-2` mudar, gere de novo). Nenhum trecho pode piscar mais de 3 vezes por segundo; meça com `video/flashes.py`.
- **Som do sorteio:** estalos que vão se espaçando enquanto os dados giram, uma batida quando cada um chega ao time e o acorde no fim. Nada de trecho mudo no meio.
- **Teclas:** o som começa desligado. O tema escuro escurece a página inteira. A de idioma mostra o idioma da página e dá a cambalhota antes de trocar. As três escolhas ficam guardadas no navegador. No celular, a do GitHub some, porque quatro não cabem; o link continua no rodapé.
- **Movimento reduzido:** quem pede menos movimento no sistema vê tudo parado, e o dado mostra o número direto.

O código fica em `public/vida.js` e `public/vida.css`, e o do Discord de exemplo, em `public/demo.js` e `public/demo.css`. Se as peças não carregarem, o site mostra a foto do mascote.

## Emojis do bot

São do aplicativo no Discord, então funcionam em qualquer servidor.

- **`time_1` a `time_10`:** um dadinho por time, na mesma ordem de cores do site, no painel e no resultado.
- **Ícones dos botões:** `mover` e `juntar` (setas coral e amarela que se abrem ou se fecham), `separar` (um dado partido ao meio), `adicionar`, `nomes`, `ajustar` e `cancelar`. Formas cheias, porque aparecem com 20 px.
- **`sorteco_dorme`:** no botão **Quem não joga**.
- **`dado`:** nos botões **Sortear** e **Sortear de novo**.
- **`sorteco_feliz`:** no título do resultado. `sorteco` e `sorteco_pisca` ainda não são usados.

As imagens ficam em `assets/emojis/` e vêm de `assets/emojis.py`. `npm run emojis` envia as que faltarem ao Discord e grava os IDs em `src/emojis.ts`.
