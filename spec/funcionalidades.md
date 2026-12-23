# Funcionalidades

O objetivo é sortear times entre as pessoas de uma call do Discord, com poucos cliques e sem digitar a lista de nomes.

## Comandos

- `/sortear` abre o painel de sorteio. Para quem usa o Discord em inglês, aparece como `/draw`.
- `/start` é um atalho que faz o mesmo.

## Escolha da call

- A call de quem usou o comando vem primeiro e já selecionada. Depois vêm as outras calls com pessoas, da mais cheia para a mais vazia.
- Só aparecem calls que quem abriu o painel pode ver. Como o painel é público, os nomes delas ficam visíveis no canal.
- O menu mostra até 24 calls, mais a opção de não usar nenhuma.
- Bots que estão na call não são marcados sozinhos, mas podem ser escolhidos no menu de membros.

## Pessoas à parte

- O menu de membros já traz marcado todo mundo que está na call. Desmarcar alguém tira a pessoa do sorteio, e dá para marcar quem não está na call.
- O Discord limita esse menu a 25 pessoas. Em calls maiores, ele serve só para adicionar, e o botão **Quem não joga** serve para tirar.
- **Adicionar por nome** inclui quem não está no servidor: até 25 nomes livres, um por linha.
- Quem já está na call não entra duas vezes. Nomes livres repetidos, sem diferenciar maiúsculas, entram uma vez só.

## Times

- São de 2 a 10 times, com 2 como padrão. É preciso ter pelo menos uma pessoa por time.
- O nome padrão é Time 1, Time 2, Time 3...
- Os nomes são digitados um por linha, e os que faltarem recebem o padrão. Com 3 times e só "Lobos" digitado, o resultado é Lobos, Time 2 e Time 3.
- Cada nome tem até 50 caracteres e não pode se repetir.

## Sorteio

- Todas as divisões têm a mesma chance.
- Se a conta não fechar, os times diferem em no máximo 1 pessoa. Quem fica com uma pessoa a mais também é sorteado.
- O resultado mostra os membros como menção, sem notificar ninguém, e diz quem sorteou.

## Quem pode mexer

Quem abriu o painel e qualquer pessoa que esteja na call selecionada. Os demais recebem um aviso que só eles veem.

## Sorteio no site

- A página inicial tem um sorteio próprio: até 25 nomes, um por linha, com a mesma regra de divisão do bot. Nada do que é digitado sai do navegador.
- O resultado é decidido no clique. A animação dura uns 2,6 segundos, seja qual for a quantidade de pessoas, e outro clique mostra o resultado na hora.
- **Copiar times** copia um texto simples para colar na conversa.
- Quem pede menos movimento no sistema vê o resultado direto, sem animação nem confete.
