import { createPublicKey, verify } from 'node:crypto';

const BASE = 'https://discord.com/api/v10';

export class ErroDaApi extends Error {
  constructor(readonly status: number, mensagem: string, /** segundos */ readonly espera = 0, readonly codigo = 0) { super(mensagem); }
}

export async function api<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  // chamadas de /webhooks e /interactions usam o token da interação, que já está no caminho
  const auth: Record<string, string> = /^\/(webhooks|interactions)\//.test(caminho) ? {} : { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` };
  const r = await fetch(BASE + caminho, {
    method: metodo,
    headers: { ...auth, 'Content-Type': 'application/json' },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) {
    const texto = await r.text();
    throw new ErroDaApi(r.status, `Discord respondeu ${r.status} em ${metodo} ${caminho.split('/')[1]}: ${texto.slice(0, 500)}`, Number(r.headers.get('retry-after')) || 0, Number(texto.match(/"code":\s*(\d+)/)?.[1]) || 0);
  }
  return (r.status === 204 ? undefined : await r.json()) as T;
}

/** Confere se o pedido foi assinado pelo Discord. */
export function assinaturaValida(corpo: string, assinatura: string | null, instante: string | null, chavePublica = process.env.DISCORD_PUBLIC_KEY ?? ''): boolean {
  if (!assinatura || !instante || !/^[0-9a-f]{128}$/i.test(assinatura) || !/^[0-9a-f]{64}$/i.test(chavePublica)) return false;
  const chave = createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(chavePublica, 'hex')]), format: 'der', type: 'spki' });
  return verify(null, Buffer.from(instante + corpo), chave, Buffer.from(assinatura, 'hex'));
}
