import { waitUntil } from '@vercel/functions';
import { responder } from '../src/bot.js';
import { assinaturaValida } from '../src/discord.js';

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.text();
  if (!assinaturaValida(corpo, request.headers.get('x-signature-ed25519'), request.headers.get('x-signature-timestamp'))) {
    return new Response('Assinatura inválida', { status: 401 });
  }
  const resposta = responder(JSON.parse(corpo), waitUntil);
  return resposta ? Response.json(resposta) : new Response(null, { status: 202 }); // 202: o bot mesmo avisa o Discord
}
