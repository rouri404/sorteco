import { randomInt } from 'node:crypto';
import { em, type Idioma, type Texto } from './idioma.js';

export const MIN_TIMES = 2;
export const MAX_TIMES = 10;
export const MAX_NOME_TIME = 50;
export const MAX_NOME_LIVRE = 32;
export const MAX_NOMES_LIVRES = 25;

/** Erro cuja mensagem pode ser mostrada ao usuário, no idioma dele. */
export class ErroDeUso extends Error {
  constructor(pt: string, readonly ingles: string) { super(pt); }
  get texto(): Texto { return { pt: this.message, en: this.ingles }; }
}

export const chave = (s: string) => s.normalize('NFC').toLocaleLowerCase('pt-BR');

/** Um nome por linha, sem espaços extras nem linhas vazias. */
export const linhas = (texto: string) =>
  texto.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

export function lerNomesLivres(texto: string): { nomes: string[]; repetidos: string[] } {
  const vistos = new Set<string>();
  const nomes: string[] = [];
  const repetidos: string[] = [];
  for (const nome of linhas(texto)) {
    if ([...nome].length > MAX_NOME_LIVRE) throw new ErroDeUso(`Cada nome pode ter até ${MAX_NOME_LIVRE} caracteres.`, `Names can have up to ${MAX_NOME_LIVRE} characters.`);
    if (vistos.has(chave(nome))) repetidos.push(nome);
    else { vistos.add(chave(nome)); nomes.push(nome); }
  }
  if (nomes.length > MAX_NOMES_LIVRES) throw new ErroDeUso(`Dá para adicionar até ${MAX_NOMES_LIVRES} nomes livres.`, `You can add up to ${MAX_NOMES_LIVRES} names.`);
  return { nomes, repetidos };
}

/** O nome de um time que ninguém batizou. */
export const nomePadrao = (i: number, idioma?: Idioma) => `${em(idioma)('Time', 'Team')} ${i + 1}`;

/** Completa com "Time N" os nomes que faltarem e recusa repetidos. */
export function nomesDosTimes(escolhidos: string[], times: number, idioma?: Idioma): string[] {
  const nomes = Array.from({ length: times }, (_, i) => escolhidos[i] ?? nomePadrao(i, idioma));
  if (nomes.some((n) => [...n].length > MAX_NOME_TIME)) throw new ErroDeUso(`Cada nome de time pode ter até ${MAX_NOME_TIME} caracteres.`, `Team names can have up to ${MAX_NOME_TIME} characters.`);
  if (new Set(nomes.map(chave)).size !== times) throw new ErroDeUso('Dois times estão com o mesmo nome. Mude um deles em **Nomes dos times**.', 'Two teams have the same name. Change one of them in **Team names**.');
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

/** `separar` marca quem deve se espalhar: essas pessoas são divididas por igual entre os times, e o resto completa. */
export function dividir<T>(pessoas: readonly T[], times: number, separar: (p: T) => boolean = () => false, sortear?: (max: number) => number): T[][] {
  const faltam = times - pessoas.length;
  if (faltam > 0) throw new ErroDeUso(`${faltam === 1 ? 'Falta 1 pessoa' : `Faltam ${faltam} pessoas`} para sortear ${times} times.`, `You need ${faltam} more ${faltam === 1 ? 'person' : 'people'} to draw ${times} teams.`);
  const grupos: T[][] = Array.from({ length: times }, () => []);
  embaralhar(pessoas.filter(separar), sortear).forEach((p, i) => grupos[i % times]!.push(p));
  const resto = embaralhar(pessoas.filter((p) => !separar(p)), sortear), minimo = Math.floor(pessoas.length / times);
  // também sorteia quem fica com uma pessoa a mais; só passa na frente o time que já passou do mínimo
  const maiores = new Set(embaralhar(grupos, sortear).sort((a, b) => Number(b.length > minimo) - Number(a.length > minimo)).slice(0, pessoas.length % times));
  for (const g of grupos) g.push(...resto.splice(0, minimo + Number(maiores.has(g)) - g.length));
  return embaralhar(grupos, sortear).map((g) => embaralhar(g, sortear)); // a ordem no time não entrega quem foi separado
}

/** A mesma divisão, ainda que os times tenham trocado de nome entre si. */
export function mesmaDivisao<T>(a: readonly T[][], b: readonly T[][]): boolean {
  const resumo = (grupos: readonly T[][]) => JSON.stringify(grupos.map((g) => g.map((p) => JSON.stringify(p)).sort()).map(String).sort());
  return resumo(a) === resumo(b);
}

/** Sorteia até sair uma divisão diferente da anterior. Com uma pessoa por time só existe uma, daí o limite. */
export function dividirDeNovo<T>(pessoas: readonly T[], times: number, anterior: readonly T[][], separar?: (p: T) => boolean): T[][] {
  let grupos = dividir(pessoas, times, separar);
  for (let i = 0; i < 40 && mesmaDivisao(grupos, anterior); i++) grupos = dividir(pessoas, times, separar);
  return grupos;
}
