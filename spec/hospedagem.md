# Hospedagem

O bot roda em funções da Vercel, no plano Hobby (grátis), no endereço definido em `SITE_URL`. Ele só consome quando alguém o usa, então fica disponível o mês todo.

O desenho serve para um servidor ou poucos, por causa do [limite diário de conexões](arquitetura.md#limites-do-discord). Se o bot crescer, um processo sempre ligado passa a ser a melhor opção.

## Publicação

Todo envio para a `main` no GitHub é publicado na Vercel automaticamente. Antes, a Vercel verifica os tipos e executa os testes; se algo falhar, a versão anterior continua no ar.

## Armazenamento

O `/idioma` precisa de um Vercel Blob privado ligado ao projeto, que preenche `BLOB_READ_WRITE_TOKEN` (ou `BLOB_STORE_ID`, nas ligações por OIDC):

```bash
npx vercel@latest blob create-store sorteco --access private --region iad1   # a mesma região das funções
```

Sem ele, o bot funciona no idioma automático, e o `/idioma` avisa que não conseguiu guardar. O campo `idioma` de `/saude` diz se o bot publicado consegue lê-lo.

## Monitoramento

De hora em hora, o GitHub Actions consulta `/saude`, que confere o acesso ao Discord, o endereço do bot e as conexões restantes no dia. Se algo estiver errado, a execução falha e o GitHub avisa por e-mail.

Se o Discord mostrar "O aplicativo não respondeu" em todos os comandos, confira no portal, em **General Information**, se o campo **Interactions Endpoint URL** está vazio. Para preenchê-lo de novo, execute `npm run ligar`.

## Plano B

O Vercel Daemons (beta) mantém um processo sempre ligado. No Hobby, a cota de 420 GB-hora acaba em cerca de 17 dias com 1 GiB. Seria preciso ligá-lo até 13 horas por dia ou usar o plano Pro.

Fontes, consultadas em 22/12/2026: [limites das funções](https://vercel.com/docs/functions/limitations) e [limites do Daemons](https://vercel.com/docs/daemons/limits).

## Instalação em servidores

Qualquer pessoa que gerencie um servidor pode adicionar o bot por `/adicionar`, no site. As permissões pedidas são ver canais, conectar e mover membros. Sem as duas últimas, o bot sorteia normalmente, mas não move ninguém. Servidores antigos liberam pelo link que o bot mostra ao clicar em mover. Os sorteios são separados por servidor, mas o limite diário de conexões é um só para todos.
