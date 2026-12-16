import type { Classification } from '../analysis/types';
import type { CoachId } from './coaches';

/**
 * Os momentos em que um coach aparece, e a arte de cada um. Um arquivo só:
 * para trocar uma pose, mude aqui. As artes moram em src/assets/personagens
 * e saem no build como /personagens/<arquivo>@160.webp e @360.webp.
 */
export type Pose =
  | 'neutro'
  | 'ola'
  | 'brilhante'
  | 'melhor'
  | 'livro'
  | 'lance-unico'
  | 'imprecisao'
  | 'erro'
  | 'chance-perdida'
  | 'erro-grave'
  | 'analisando'
  | 'vitoria'
  | 'derrota'
  | 'empate'
  | 'dica'
  | 'acertou'
  | 'errou'
  | 'vazio'
  | 'dormindo';

/** O Pocotó tem uma arte para cada momento. */
const POCOTO: Record<Pose, string> = {
  neutro: 'pocoto/pocoto-neutro',
  ola: 'pocoto/pocoto-ola',
  brilhante: 'pocoto/pocoto-brilhante',
  melhor: 'pocoto/pocoto-melhor',
  livro: 'pocoto/pocoto-livro',
  'lance-unico': 'pocoto/pocoto-lance-unico',
  imprecisao: 'pocoto/pocoto-imprecisao',
  erro: 'pocoto/pocoto-erro',
  'chance-perdida': 'pocoto/pocoto-chance-perdida',
  'erro-grave': 'pocoto/pocoto-erro-grave',
  analisando: 'pocoto/pocoto-analisando',
  vitoria: 'pocoto/pocoto-vitoria',
  derrota: 'pocoto/pocoto-derrota',
  empate: 'pocoto/pocoto-empate',
  dica: 'pocoto/pocoto-dica',
  acertou: 'pocoto/pocoto-acerto',
  // "Tente de novo": o Pocotó pensando, sem drama.
  errou: 'pocoto/pocoto-imprecisao',
  vazio: 'pocoto/pocoto-vazio',
  dormindo: 'pocoto/pocoto-dormindo',
};

/** Os outros coaches vêm do elenco, com menos poses: comemorar, cumprimentar, coçar a cabeça. */
const ELENCO = (happy: string, neutral: string, puzzled: string): Record<Pose, string> => ({
  neutro: neutral,
  ola: neutral,
  brilhante: happy,
  melhor: neutral,
  livro: neutral,
  'lance-unico': happy,
  imprecisao: puzzled,
  erro: puzzled,
  'chance-perdida': puzzled,
  'erro-grave': puzzled,
  analisando: neutral,
  vitoria: happy,
  derrota: puzzled,
  empate: neutral,
  dica: neutral,
  acertou: happy,
  errou: puzzled,
  vazio: neutral,
  dormindo: neutral,
});

export const POSE_FILES: Record<CoachId, Record<Pose, string>> = {
  pocoto: POCOTO,
  // A torre do elenco só tem a pose de olá.
  'vovo-torre': ELENCO('elenco/torre-ola', 'elenco/torre-ola', 'elenco/torre-ola'),
  'mestre-bispo': ELENCO('elenco/bispo-pulando', 'elenco/bispo-ola', 'elenco/bispo-confuso'),
};

/** O texto alternativo do Pocotó: a emoção, não a roupa. "Pocotó comemorando". */
export const POSE_ALT: Record<Pose, string> = {
  neutro: 'atento',
  ola: 'acenando',
  brilhante: 'comemorando de braços para cima',
  melhor: 'fazendo joinha',
  livro: 'lendo um livro de aberturas',
  'lance-unico': 'apontando o lance certo',
  imprecisao: 'pensativo',
  erro: 'com a mão na testa',
  'chance-perdida': 'dando de ombros',
  'erro-grave': 'assustado',
  analisando: 'olhando com uma lupa',
  vitoria: 'erguendo um troféu',
  derrota: 'cabisbaixo',
  empate: 'fazendo joinha',
  dica: 'com uma ideia',
  acertou: 'vibrando',
  errou: 'pensativo',
  vazio: 'segurando uma placa em branco',
  dormindo: 'dormindo',
};

/** As artes do elenco têm menos poses, então o texto segue a arte. */
const ELENCO_ALT: Record<string, string> = {
  'elenco/torre-ola': 'acenando',
  'elenco/bispo-ola': 'acenando',
  'elenco/bispo-pulando': 'pulando de alegria',
  'elenco/bispo-confuso': 'coçando a cabeça',
};

/** "Pocotó assustado", "Mestre Bispo pulando de alegria". */
export function poseAlt(coach: CoachId, coachName: string, pose: Pose): string {
  const file = POSE_FILES[coach][pose];
  return `${coachName} ${ELENCO_ALT[file] ?? POSE_ALT[pose]}`;
}

/** O endereço da arte no pacote. As duas larguras saem do build (scripts/personagens.ts). */
export const artUrl = (file: string, size: 160 | 360): string => `/personagens/${file}@${size}.webp`;

const BY_CLASSIFICATION: Record<Classification, Pose> = {
  brilliant: 'brilhante',
  // Aqui "great" é o lance único: o Pocotó aponta.
  great: 'lance-unico',
  best: 'melhor',
  excellent: 'melhor',
  good: 'neutro',
  book: 'livro',
  forced: 'neutro',
  inaccuracy: 'imprecisao',
  mistake: 'erro',
  miss: 'chance-perdida',
  blunder: 'erro-grave',
};

export const poseForClassification = (classification: Classification): Pose => BY_CLASSIFICATION[classification];

/** O resultado da partida para quem treina: vitória, derrota ou empate. */
export function poseForResult(result: 'win' | 'loss' | 'draw'): Pose {
  return result === 'win' ? 'vitoria' : result === 'loss' ? 'derrota' : 'empate';
}
