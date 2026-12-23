import { waitUntil } from '@vercel/functions';
import { responder } from '../src/bot.js';
import { assinaturaValida } from '../src/discord.js';

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.text();
  if (!assinaturaValida(corpo, request.headers.get('x-signature-ed25519'), request.headers.get('x-signature-timestamp'))) {
    return new Response('Assinatura inválida', { status: 401 });
  }
  return Response.json(responder(JSON.parse(corpo), waitUntil));
}
