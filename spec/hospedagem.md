# Hospedagem

O bot roda em funções da Vercel, no plano Hobby (grátis), no endereço definido em `SITE_URL`. Ele só consome quando alguém o usa, então fica disponível o mês todo.

O desenho serve para um servidor ou poucos, por causa do [limite diário de conexões](arquitetura.md#limites-do-discord). Se o bot crescer, um processo sempre ligado passa a ser a melhor opção.

## Plano B

O Vercel Daemons (beta) mantém um processo sempre ligado. No Hobby, a cota de 420 GB-hora acaba em cerca de 17 dias com 1 GiB. Seria preciso ligá-lo até 13 horas por dia ou usar o plano Pro.

Fontes, consultadas em 22/12/2026: [limites das funções](https://vercel.com/docs/functions/limitations) e [limites do Daemons](https://vercel.com/docs/daemons/limits).

## Instalação em servidores

O bot começa em um único servidor, onde os comandos são registrados. Os sorteios já são separados por servidor, para abrir a outros depois.
