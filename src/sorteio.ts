import { randomInt } from 'node:crypto';

export const MIN_TIMES = 2;
export const MAX_TIMES = 10;
export const MAX_NOME_TIME = 50;
export const MAX_NOME_LIVRE = 32;
export const MAX_NOMES_LIVRES = 25;

/** Erro cuja mensagem pode ser mostrada ao usuário. */
export class ErroDeUso extends Error {}

export const chave = (s: string) => s.normalize('NFC').toLocaleLowerCase('pt-BR');

/** Um nome por linha, sem espaços extras nem linhas vazias. */
export const linhas = (texto: string) =>
  texto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

export function lerNomesLivres(texto: string): { nomes: string[]; repetidos: string[] } {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  const repetidos: string[] = [];
  for (const nome of linhas(texto)) {
    if ([...nome].length > MAX_NOME_LIVRE) throw new ErroDeUso(`Cada nome pode ter até ${MAX_NOME_LIVRE} caracteres.`);
    if (vistos.has(chave(nome))) repetidos.push(nome);
    else { vistos.add(chave(nome)); nomes.push(nome); }
  }
  if (nomes.length > MAX_NOMES_LIVRES) throw new ErroDeUso(`Dá para adicionar até ${MAX_NOMES_LIVRES} nomes livres.`);
  return { nomes, repetidos };
}

/** Completa com "Time N" os nomes que faltarem e recusa repetidos. */
export function nomesDosTimes(escolhidos: string[], times: number): string[] {
  const nomes = Array.from({ length: times }, (_, i) => escolhidos[i] ?? `Time ${i + 1}`);
  if (nomes.some((n) => [...n].length > MAX_NOME_TIME)) throw new ErroDeUso(`Cada nome de time pode ter até ${MAX_NOME_TIME} caracteres.`);
  if (new Set(nomes.map(chave)).size !== times) throw new ErroDeUso('Dois times estão com o mesmo nome. Mude um deles em **Nomes dos times**.');
  return nomes;
}

export function embaralhar<T>(itens: readonly T[], sortear: (max: number) => number = randomInt): T[] {
  const r = [...itens];
  for (let i = r.length - 1; i > 0; i--) {
    const j = sortear(i + 1);
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

export function dividir<T>(pessoas: readonly T[], times: number, sortear?: (max: number) => number): T[][] {
  const faltam = times - pessoas.length;
  if (faltam > 0) throw new ErroDeUso(`${faltam === 1 ? 'Falta 1 pessoa' : `Faltam ${faltam} pessoas`} para sortear ${times} times.`);
  const grupos: T[][] = Array.from({ length: times }, () => []);
  embaralhar(pessoas, sortear).forEach((p, i) => grupos[i % times]!.push(p));
  return embaralhar(grupos, sortear); // também sorteia quem fica com uma pessoa a mais
}
