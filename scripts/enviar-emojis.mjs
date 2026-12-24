// Envia spec/assets/emojis para o aplicativo do Discord e grava os IDs em src/emojis.ts.
// Só envia os que faltam. Para trocar a imagem de um, apague-o antes no portal, em Emojis.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const { DISCORD_BOT_TOKEN: token, DISCORD_APPLICATION_ID: app } = process.env;
const pasta = new URL('../spec/assets/emojis/', import.meta.url);

async function chamar(metodo, corpo) {
  const r = await fetch(`https://discord.com/api/v10/applications/${app}/emojis`, {
    method: metodo,
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    ...(corpo && { body: JSON.stringify(corpo) }),
  });
  if (!r.ok) throw new Error(`${metodo} emojis: ${r.status} ${await r.text()}`);
  return r.json();
}

const ids = new Map((await chamar('GET')).items.map((e) => [e.name, e.id]));
const nomes = readdirSync(pasta).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4))
  .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
for (const name of nomes.filter((n) => !ids.has(n))) {
  const image = `data:image/png;base64,${readFileSync(new URL(`${name}.png`, pasta)).toString('base64')}`;
  ids.set(name, (await chamar('POST', { name, image })).id);
  console.log('Enviado:', name);
}
writeFileSync(new URL('../src/emojis.ts', import.meta.url), `// Gerado por npm run emojis. São do aplicativo, então funcionam em qualquer servidor.
export const EMOJIS = {
${nomes.map((n) => `  ${n}: '${ids.get(n)}',`).join('\n')}
} as const;
`);
console.log(`${nomes.length} emojis em src/emojis.ts`);
