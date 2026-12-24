<div align="center">

<img src="spec/assets/mascote.png" alt="Sorteco, um robô com cabeça de dado, piscando, com um dado na palma da mão" width="280">

# Sorteco

Bot de Discord que sorteia times entre as pessoas de uma call.<br>
Ele lê quem está na call, divide todos ao acaso e publica o resultado no canal.

**[Adicionar ao Discord](https://sorteco.cotoo.dev/adicionar)** · [Site](https://sorteco.cotoo.dev) · [Quick Start](#quick-start) · [Documentação](#documentação)

</div>

## Como usar

1. Entre em uma call e use `/sortear`.
2. Ajuste os participantes e os times, se precisar.
3. Clique em **Sortear**.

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
npx vercel@latest deploy --prod
npm run registrar   # cria os comandos no Discord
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
