# Funcionalidades

O objetivo é sortear times entre as pessoas de uma call do Discord, com poucos cliques e sem digitar a lista de nomes.

## Comandos

- `/sortear` abre o painel de sorteio. Para quem usa o Discord em inglês, aparece como `/draw`.
- Com qualquer opção preenchida, o sorteio sai direto, sem abrir o painel. Se algo não der, o painel abre com o que foi entendido, e o motivo aparece só para a pessoa.
- `/start` é um atalho que faz o mesmo, com as mesmas opções.
- `/ajuda` mostra um resumo só para a pessoa, com links para a página de ajuda. Em inglês, aparece como `/help`.
- `/idioma` fixa o idioma do bot no servidor: Português, English ou Automático. Em inglês, aparece como `/language`. Só quem pode gerenciar o servidor vê o comando.

| Opção | Em inglês | Regra |
| --- | --- | --- |
| `times` | `teams` | De 2 a 10. Sem ela, vale a quantidade de `nomes`; sem as duas, 2 |
| `nomes` | `names` | Separados por vírgula. Os que faltarem recebem o nome padrão |
| `call` | `voice` | Precisa ter gente e ser visível para quem pediu. Sem ela, vale a call da pessoa |
| `adicionar` | `add` | Menções e nomes livres, juntos. Cargos não valem |
| `fora` | `out` | Só menções |
| `separar` | `split` | Só menções, pelo menos 2, de quem está no sorteio |

## Idioma do bot

- No automático, o painel e o resultado saem no idioma do Discord de quem abriu o sorteio e continuam assim até o fim, porque o canal todo vê a mesma mensagem. Avisos particulares e janelas saem no idioma de quem clicou.
- Quem usa o Discord em outro idioma vê português.
- Com um idioma fixado por `/idioma`, tudo sai nele. Os sorteios que já estavam no canal não mudam.
- O nome dos comandos e das opções segue sempre o aplicativo de cada pessoa. Quem decide isso é o Discord.
- O idioma do servidor no Discord não é usado: ele costuma vir em inglês por padrão, mesmo em servidores brasileiros.
- Uma call chamada "Time 1" ou "Team 1" serve ao primeiro time nos dois idiomas.
- Se a leitura do idioma falhar, o sorteio sai no automático.

## Escolha da call

- A call de quem usou o comando vem primeiro e já selecionada. Depois vêm as outras calls com pessoas, da mais cheia para a mais vazia.
- Só aparecem calls que quem abriu o painel pode ver. Como o painel é público, os nomes delas ficam visíveis no canal.
- O menu mostra até 24 calls, mais a opção de não usar nenhuma.
- Bots que estão na call não são marcados sozinhos, mas podem ser escolhidos no menu de membros.

## Pessoas à parte

- O menu de membros já traz marcado todo mundo que está na call. Desmarcar alguém tira a pessoa do sorteio, e dá para marcar quem não está na call.
- O Discord limita esse menu a 25 pessoas. Em calls maiores, ele serve só para adicionar, e o botão **Quem não joga** serve para tirar.
- **Adicionar nome** inclui quem não está no servidor: até 25 nomes livres, um por linha.
- Quem já está na call não entra duas vezes. Nomes livres repetidos, sem diferenciar maiúsculas, entram uma vez só.

## Times

- São de 2 a 10 times, com 2 como padrão. É preciso ter pelo menos uma pessoa por time.
- O nome padrão é Time 1, Time 2, Time 3...
- Os nomes são digitados um por linha, e os que faltarem recebem o padrão. Com 3 times e só "Lobos" digitado, o resultado é Lobos, Time 2 e Time 3.
- Cada nome tem até 50 caracteres e não pode se repetir.

## Sorteio

- Todas as divisões têm a mesma chance, entre as que respeitam **Separar**. **Sortear de novo** só descarta a que está no resultado clicado, para não sair igual. Com uma pessoa por time, só existe uma divisão.
- Se a conta não fechar, os times diferem em no máximo 1 pessoa. Quem fica com uma pessoa a mais também é sorteado.
- O resultado mostra os membros como menção, sem notificar ninguém, e diz quem sorteou.
- Os times aparecem lado a lado, com um nome por linha, para cada um se achar de relance. No celular, ficam um embaixo do outro. Com mais de 30 pessoas, os nomes vão em texto corrido, para caber no limite do Discord.

## Separar

- Serve para equilibrar: quem é marcado não cai no mesmo time. Se houver mais pessoas marcadas que times, elas se dividem por igual, como 2 e 2.
- Só vale para membros do servidor que estão no sorteio. Nomes livres não podem ser marcados.
- O resto continua ao acaso, e a ordem dos nomes no time não mostra quem foi separado.
- O painel lista quem foi marcado, e o rodapé do resultado diz quantas pessoas foram separadas, para ninguém achar que foi tudo sorte.

## Mover para as calls

- O bot escolhe as calls sozinho, nesta ordem: a que tem o nome do time, a que o time já usava, a call do sorteio e as vazias mais próximas dela, de preferência na mesma categoria. Em geral, o Time 1 nem sai do lugar.
- Quem quer calls fixas só precisa dar a elas os nomes dos times, como "Time 1" e "Time 2".
- Não são usadas a call de ausentes, as que têm gente de fora, as pequenas demais e as que alguém do grupo não pode abrir.
- Só é movido quem está nas calls do sorteio. O bot não puxa ninguém de outra call. A call de um time deixa de contar quando ninguém do sorteio está nela.
- Pode mover quem está em uma das calls do sorteio ou quem já tem a permissão de mover membros. Ter aberto o painel não basta.

## Ajustar

- O próprio resultado vira o painel, na mesma mensagem. Clicar várias vezes não enche o canal.
- **Cancelar** traz os times de volta, como estavam.
- **Sortear** publica o resultado novo e devolve o anterior ao lugar dele, para ninguém refazer um sorteio em segredo.
- Só o resultado mais recente tem botões. Quando sai outro, por **Ajustar** ou **Sortear de novo**, o anterior fica só como registro. Assim há no máximo um painel aberto por sorteio.
- Cada pessoa tem um só sorteio aberto por canal. Usar `/sortear` de novo, ou clicar em **Ajustar** em um resultado antigo, tira os botões do que estava aberto. Se era um painel sem sorteio, ele some.
- Um resultado novo também encerra os sorteios da mesma call abertos por outra pessoa. Grupos em calls diferentes não se atrapalham.
- Se os times já estavam separados, o resultado novo traz também **Juntar todos**.
- Em resultados antigos, que não guardavam os times, o bot lê os times no texto da mensagem. Se não conseguir, só avisa em particular. **Ajustar** nunca publica mensagem.

## Quem pode mexer

Quem abriu o painel e qualquer pessoa que esteja na call selecionada ou em uma das calls dos times. Os demais recebem um aviso que só eles veem.

## Idioma do site

- O site existe em português e em inglês: `/en`, `/en/help`, `/en/privacy` e `/en/terms`. A tecla **PT/EN** do topo e o link do rodapé trocam de um para o outro.
- A troca leva junto a lista digitada, o resultado e o ponto da página.
- Quem escolhe inglês cai direto na versão em inglês nas próximas visitas, inclusive pelos links do bot. O site não adivinha o idioma pelo navegador.
- O Discord de exemplo e a página de ajuda mostram o bot no idioma da página.

## Sorteio no site

- A página inicial tem um sorteio próprio: até 25 nomes, um por linha, com a mesma regra de divisão do bot. Nada do que é digitado sai do navegador.
- O resultado é decidido no clique. A animação dura uns 2,6 segundos, seja qual for a quantidade de pessoas, e outro clique mostra o resultado na hora.
- **Copiar times** copia um texto simples para colar na conversa.
- Mais abaixo, um Discord de exemplo mostra o caminho completo do bot, até cada time ir para a sua call. As pessoas são inventadas.
- Quem pede menos movimento no sistema vê o resultado direto, sem animação nem confete.
