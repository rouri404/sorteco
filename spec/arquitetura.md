# Arquitetura

| Tema | Decisão | Motivo |
| --- | --- | --- |
| Linguagem | TypeScript em Node.js 24 | Tem WebSocket e criptografia nativos |
| Biblioteca | Nenhuma para o Discord, só os tipos | São poucas chamadas HTTP e uma conexão curta |
| Conexão | Cliques por HTTP e leitura rápida das calls pelo Gateway | Dispensa um processo sempre ligado |
| Intents | `Guilds` e `GuildVoiceStates` | Nenhum é privilegiado, e o bot não lê mensagens |
| Dados | O estado do painel viaja na própria mensagem | Dispensa banco de dados |
| Idioma fixo | Um Vercel Blob privado guarda `idiomas/<servidor>` com `pt` ou `en`, e o cache evita ler toda vez | É o único dado que precisa durar. Um banco seria demais para duas letras por servidor |
| Sorteio aberto | O cache da Vercel anota, por até um dia, os IDs da mensagem, da call e de quem abriu | Permite tirar os botões dos sorteios antigos sem ler o canal. Se a anotação se perder, os botões antigos só continuam lá |
| Sorteio | Fisher-Yates com `crypto.randomInt` | Dá a mesma chance a todas as divisões |

## Como um clique é atendido

1. O Discord envia o comando ou o clique para `api/interactions.ts`, que confere a assinatura.
2. O bot responde em até 3 segundos, que é o prazo do Discord, e continua o trabalho em seguida. Em **Sortear**, **Mover**, **Juntar** e **Ajustar**, ele antes desabilita os botões e mostra "Sorteando…", e só trabalha depois que o Discord confirma esse aviso. Se algo falhar, os botões voltam.
3. Quando precisa saber quem está nas calls, ele se conecta ao Gateway, recebe os dados do servidor e desconecta.
4. O painel é atualizado.

## Código

| Arquivo | Papel |
| --- | --- |
| `src/bot.ts` | Trata comandos, botões e janelas |
| `src/ativos.ts` | Mantém um só sorteio aberto por pessoa no canal |
| `src/calls.ts` | Lê as calls e verifica quem pode vê-las |
| `src/sorteio.ts` | Divide as pessoas e valida os nomes |
| `src/mudanca.ts` | Escolhe a call de cada time e move as pessoas |
| `src/idioma.ts` | Escolhe o idioma e guarda o que o servidor fixou |
| `src/estado.ts` | Guarda e recupera o estado do painel |
| `src/telas.ts` | Monta o painel, o resultado e as janelas |
| `src/discord.ts` | Chama a API e confere assinaturas |

## Textos em dois idiomas

Cada texto fica em um lugar só, com as duas versões lado a lado: `L('português', 'inglês')` nas telas, `t(...)` nos recados e os dois no `ErroDeUso`. O idioma só é escolhido na hora de enviar. `tests/bot.test.ts` percorre o bot em inglês e acusa português que escapar.

## Limites do Discord

- **Conexões:** são 1.000 por dia. Ao passar disso, o Discord troca o token e derruba o bot. Antes de cada leitura, o bot consulta quantas restam e para quando faltam 50. Cada servidor pode fazer cerca de 100 leituras por dia, em uma contagem aproximada, para não gastar as conexões dos outros.
- **Mover pessoas:** é uma chamada por pessoa. O bot faz até 5 ao mesmo tempo, espera quando o Discord pede e para depois de 45 segundos, contando a leitura. Mover e juntar gastam até uma leitura cada.
- **Estado do painel:** cabe em um link de até 2.048 caracteres, o suficiente para uma call de 60 pessoas. Acima do limite, o bot avisa.
- **Menus:** até 25 opções e 25 seleções.
- **Janelas:** de 1 a 5 componentes. Por isso, os nomes dos times ficam em um campo só.

Fontes: [componentes](https://docs.discord.com/developers/components/reference), [interações](https://docs.discord.com/developers/interactions/receiving-and-responding) e [Gateway](https://docs.discord.com/developers/events/gateway).
