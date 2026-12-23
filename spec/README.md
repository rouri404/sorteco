# Sorteco: bot de sorteio de times para Discord

Status: rascunho para revisão (22/12/2026). A primeira versão do código está em `api/` e `src/`.

Este documento marca a origem de cada regra:

- **[Pedido]**: requisito definido por você.
- **[Proposta]**: sugestão para preencher uma lacuna. Vale como padrão até você mudar.

## 1. Objetivo

Sortear times entre as pessoas de uma call do Discord, com poucos cliques e sem digitar a lista de nomes.

## 2. Funcionalidades

### 2.1 Escolher a call

- **[Pedido]** `/start` abre o sorteio. A primeira opção é a call em que o usuário está; depois vêm as outras calls com pessoas.
- **[Pedido]** `/start` tem atalho: `/sortear`, que aparece como `/draw` para quem usa o Discord em inglês.
- **[Proposta]** A call do usuário já vem selecionada, e as outras são ordenadas da mais cheia para a mais vazia.
- **[Proposta]** Só aparecem calls que quem usou `/start` tem permissão de ver. Como o painel é público, os nomes dessas calls ficam visíveis no canal.
- **[Proposta]** Bots, como os de música, não contam como pessoas. Para testes, `PERMITIR_BOTS=true` libera a entrada deles.
- **[Proposta]** O menu mostra no máximo 25 calls, que é o limite do Discord.
- **[Proposta]** Se o usuário não estiver em uma call, a lista mostra só as calls ocupadas. Se não houver nenhuma, o sorteio segue com pessoas adicionadas à parte.

### 2.2 Adicionar pessoas à parte

- **[Pedido]** É possível adicionar um membro do servidor ou um nome livre.
- **[Proposta]** Membros são escolhidos em um menu de usuários, e nomes livres são digitados em uma janela, um por linha.
- **[Proposta]** Um membro que já está na call não entra duas vezes. Nomes livres repetidos (sem diferenciar maiúsculas) entram uma vez só, com aviso.
- **[Proposta]** Também é possível remover alguém da lista, para quem está na call mas não vai jogar.

### 2.3 Quantidade de times

- **[Pedido]** O usuário escolhe quantos times sortear. O padrão é 2.
- **[Proposta]** O mínimo é 2 e o máximo é 10. É preciso ter pelo menos uma pessoa por time.

### 2.4 Nomes dos times

- **[Pedido]** O usuário pode escolher os nomes. O padrão é Time 1, Time 2, Time 3...
- **[Proposta]** Os nomes são digitados em um único campo, um por linha. Os que faltarem recebem o padrão: com 3 times e só "Lobos" digitado, o resultado é Lobos, Time 2 e Time 3. Uma janela do Discord aceita até 5 componentes, então um campo por time não atenderia 10 times.
- **[Proposta]** Cada nome tem até 50 caracteres e não pode se repetir.

### 2.5 Sorteio e resultado

- **[Proposta]** Todas as divisões têm a mesma chance. A lista é embaralhada com Fisher-Yates e `crypto.randomInt`, e as pessoas são distribuídas uma a uma entre os times.
- **[Proposta]** Se a divisão não for exata, os times diferem em no máximo 1 pessoa. Os times que ficam com uma pessoa a mais também são sorteados.
- **[Pedido]** Qualquer pessoa da call pode usar o painel, não só quem usou `/start`.
- **[Proposta]** Por isso, o painel e o resultado são públicos no canal. Podem mexer quem abriu o painel e quem está na call selecionada; os demais recebem um aviso privado.
- **[Proposta]** Se duas pessoas mexerem ao mesmo tempo, vale a última alteração. O resultado mostra quem clicou em Sortear.
- **[Proposta]** O resultado mostra os membros como menção, mas sem notificar ninguém.
- **[Pedido]** Depois do sorteio, o painel não fica no canal: a mesma mensagem vira o resultado.
- **[Proposta]** O botão "Ajustar" reabre o painel com tudo o que estava preenchido.
- **[Proposta]** O botão "Sortear de novo" publica um novo resultado e mantém o anterior visível, para ninguém repetir o sorteio em segredo.

## 3. Fluxo

```text
/start
  |
  v
Painel público (quem abriu e quem está na call controlam)
  Call:           [ Sala Geral (6)       v ]
  Adicionar:      [ Escolher membros     v ]
  Times:          [ 2                    v ]
  Participantes (7): Ana, Bia, Caio, Duda, Edu, Fê, Primo do Caio
  [ Sortear ]  [ Nome livre ]  [ Nomes dos times ]  [ Quem não joga ]
  |
  v
Resultado público
  Time 1 (4): Bia, Edu, Primo do Caio, Ana
  Time 2 (3): Caio, Fê, Duda
```

Com os padrões, o caminho mais curto é `/start` e depois **Sortear**.

### Situações especiais (propostas)

| Situação | Comportamento |
| --- | --- |
| Menos pessoas que times | Não sorteia e informa quantas pessoas faltam |
| Alguém entra ou sai da call com o painel aberto | A lista da call é relida ao clicar em Sortear |
| O usuário troca a call selecionada | Troca as pessoas da call e mantém as adicionadas à parte |
| Pessoa removida ainda está na call | Continua fora do sorteio |
| Painel antigo | Continua funcionando, porque o estado está na mensagem |
| `/start` em mensagem direta | Indisponível: o comando só existe em servidores |

## 4. Decisões técnicas (propostas)

| Tema | Proposta | Motivo |
| --- | --- | --- |
| Linguagem | TypeScript em Node.js 24 | Já instalado na sua máquina |
| Biblioteca | Nenhuma para o Discord, só os tipos oficiais | São poucas chamadas HTTP e uma conexão curta |
| Conexão | Cliques por HTTP e leitura rápida das calls pelo Gateway | Cabe no plano Hobby, sem processo sempre ligado |
| Intents | `Guilds` e `GuildVoiceStates` | Nenhum é privilegiado. O bot não lê mensagens nem lista todos os membros |
| Dados | O estado do painel viaja dentro da própria mensagem, sem banco | Grátis, sem serviço extra, e o painel não se perde |
| Token do bot | Variável de ambiente, em `.env` fora do Git | O token dá controle total do bot |
| Testes | Automatizados para divisão, nomes e duplicados | São regras puras, testáveis sem o Discord |

### Limites do Discord considerados

- Menus aceitam até 25 opções e até 25 seleções.
- Janelas (modais) aceitam de 1 a 5 componentes, e um campo de texto vai até 4.000 caracteres.
- O bot precisa responder em até 3 segundos, e cada interação permite atualizações por 15 minutos.

Fontes: [componentes](https://docs.discord.com/developers/components/reference), [interações](https://docs.discord.com/developers/interactions/receiving-and-responding) e [Gateway](https://docs.discord.com/developers/events/gateway).

### Hospedagem

**[Pedido]** Vercel, no plano Hobby (grátis), se possível.

**[Proposta]** Usar funções da Vercel em vez de um processo sempre ligado:

1. O Discord envia o `/start` e os cliques para uma função por HTTP.
2. A função responde em até 3 segundos e, quando precisa da lista de pessoas, abre uma conexão rápida com o Gateway.
3. Ela lê quem está nas calls, fecha a conexão e atualiza o painel.

Assim o bot só consome quando alguém o usa e fica disponível o mês todo. Cuidados:

- **Leitura rápida validada em 22/12/2026:** duas leituras no servidor real, a partir do computador, levaram 0,5 e 1,6 segundo. A segunda encontrou a única pessoa em call, com os dados de membro. Falta repetir com várias pessoas e a partir da Vercel. O teste está em `scripts/testar-leitura-calls.mjs`.
- **Limite de conexões:** o Discord permite 1.000 por dia. Ao passar disso, ele troca o token do bot e derruba tudo. Antes de cada leitura, o bot consulta quantas restam e para quando faltam 50. Leituras do mesmo servidor em até 4 segundos podem ser reaproveitadas.
- **Estado do painel:** fica em um link dentro da mensagem, com até 2.048 caracteres. Isso comporta uma call de 60 pessoas; acima do limite, o bot avisa.
- **Crescimento:** serve para um servidor ou poucos. Se o bot crescer, a conexão permanente volta a ser a melhor opção.

**Plano B:** Vercel Daemons (beta), com o processo sempre ligado. No Hobby, a cota de 420 GB-hora acaba em cerca de 17 dias com 1 GiB, então seria preciso ligá-lo só parte do dia (até 13 horas) ou usar o Pro.

Fontes: [limites das funções](https://vercel.com/docs/functions/limitations), [limites do Daemons](https://vercel.com/docs/daemons/limits) e [Gateway do Discord](https://docs.discord.com/developers/events/gateway), consultadas em 22/12/2026.

### Instalação

**[Pedido]** O bot começa no seu servidor e depois poderá ser instalado em outros.

**[Proposta]** Os sorteios já nascem separados por servidor. No começo, o bot fica como privado no portal do Discord, e só você pode instalá-lo.

## 5. Fora da primeira versão

Ideias que não foram pedidas e ficam para depois: mover cada time para sua call, equilibrar por nível, definir capitães, salvar grupos frequentes e guardar histórico.

## 6. Identidade

### Nome

**[Pedido]** O bot se chama **Sorteco**: sorteio com teco, som brincalhão. Não verifiquei se já existe um bot com esse nome.

### Imagem

**[Pedido]** O mascote é um robô meio dado, em 3D e com visual de desenho animado.

A cabeça é um dado arredondado, com uma tela no lugar do rosto e uma antena de mola. O corpo, as mãos e os pés se dividem nas cores de dois times. Ele aparece pulando, com os braços para cima e uma piscadinha, entre dados e confete.

![Avatar do Sorteco](assets/avatar.png)

- `assets/avatar.png`: 1024 x 1024, pronto para enviar ao Discord.
- `assets/banner.png`: 2040 x 720, para o perfil do bot. Uma máquina de garra escolhe o próximo dado entre o time coral e o amarelo. O canto inferior esquerdo fica livre para o avatar.
- `assets/banner.py`: script que gera o banner.
- `assets/mascote.png`: o personagem com fundo transparente.
- `assets/sorteco.blend`: modelo 3D editável no Blender 5.2.
- `assets/sorteco.py`: script que gera o modelo e as imagens, renderizando na placa de vídeo.

| Cor | Código |
| --- | --- |
| Azul (fundo) | `#6CC8F0` |
| Coral (time 1) | `#FF5A4C` |
| Amarelo (time 2) | `#FFC21A` |
| Verde-menta (rosto) | `#5CF7D0` |
| Branco (cabeça) | `#F7F3EA` |
| Azul-escuro (pontos) | `#2B2558` |

## 7. Próximo passo

Nenhuma decisão sua está pendente. A leitura das calls funcionou, então o projeto segue com funções da Vercel no Hobby. Próxima tarefa: criar o projeto e fazer o `/start` mostrar o painel com as calls.
