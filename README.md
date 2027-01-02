<div align="center">

<img src="spec/assets/cabeca.png" alt="Cabeça do Sorteco, um robô em forma de dado, piscando" width="160">

# Sorteco

Bot de Discord que sorteia times entre as pessoas de uma call.<br>
Ele lê quem está na call, divide todos ao acaso e publica o resultado no canal.

**[Adicionar ao Discord](https://sorteco.cotoo.dev/adicionar)** · [Site](https://sorteco.cotoo.dev) · [Ajuda](https://sorteco.cotoo.dev/ajuda) · [English](https://sorteco.cotoo.dev/en) · [Quick Start](#quick-start) · [Documentação](#documentação)

</div>

## Como usar

1. Entre em uma call e use `/sortear`.
2. Ajuste os participantes e os times, se precisar.
3. Clique em **Sortear**.

Para ver um resumo no próprio Discord, use `/ajuda`.

O bot fala português e inglês, conforme o Discord de quem usa. Para fixar um idioma no servidor, use `/idioma`.

Com pressa? Preencha qualquer opção e o sorteio sai direto, sem abrir o painel:

| Opção | O que faz | Exemplo |
| --- | --- | --- |
| `times` | Quantos times, de 2 a 10 | `3` |
| `nomes` | Nomes dos times | `Lobos, Corujas` |
| `call` | Sorteia outra call, e não a sua | `Sala 2` |
| `adicionar` | Quem mais joga | `@Ana, Primo do Caio` |
| `fora` | Quem está na call mas não joga | `@Bia` |
| `separar` | Quem não pode cair no mesmo time | `@Caio @Duda` |

## Quick Start

Requer Node.js 24, uma conta na Vercel e um aplicativo no [portal do Discord](https://discord.com/developers/applications), já adicionado ao seu servidor.

```bash
git clone https://github.com/rouri404/sorteco.git
cd sorteco
npm install
cp .env.example .env
```

Preencha o `.env`, que explica onde encontrar cada valor. Cadastre `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY` e `SITE_URL` também na Vercel, em produção. Depois, publique e conecte o bot:

```bash
npx vercel@latest blob create-store sorteco --access private   # guarda o idioma fixo de cada servidor
npx vercel@latest deploy --prod
npm run registrar   # cria os comandos e a descrição no Discord
npm run ligar       # conecta o Discord ao bot
```

Para verificar o código, use `npm test` e `npm run typecheck`.

## Documentação

- [Funcionalidades](spec/funcionalidades.md)
- [Fluxo](spec/fluxo.md)
- [Arquitetura](spec/arquitetura.md)
- [Hospedagem](spec/hospedagem.md)
- [Identidade](spec/identidade.md)
- [Ideias futuras](spec/futuro.md)

## Licença

O código está sob a [licença MIT](LICENSE). O nome, a logo, o mascote e as demais imagens do Sorteco não fazem parte dela: © 2026 Gabriel Couto, todos os direitos reservados. A marca do GitHub pertence ao GitHub.

As fontes Gabarito e Signika têm licença própria, a [SIL Open Font License](public/fonte/OFL.txt).
