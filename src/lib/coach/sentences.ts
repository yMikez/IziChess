/**
 * O card do coach mostra no máximo três frases; o resto fica atrás de "Ver
 * explicação completa". Cuidado com os lances: "24... Rb6" e "30. Dc4?" não
 * terminam frase.
 */

/** Divide um parágrafo em frases. */
export function splitSentences(paragraph: string): string[] {
  const sentences: string[] = [];
  const boundary = /[.!?…]+["”)]?\s+/g;
  let start = 0;
  for (let match = boundary.exec(paragraph); match; match = boundary.exec(paragraph)) {
    const end = match.index + match[0].length;
    const before = paragraph.slice(start, match.index + match[0].trimEnd().length);
    const next = paragraph[end] ?? '';
    // Número de lance ("24." ou "24...") e continuação em minúscula não fecham a frase.
    if (/\d+\.{1,3}$/.test(before) || !/[A-ZÀ-Ú0-9"“(]/.test(next)) continue;
    sentences.push(paragraph.slice(start, end).trim());
    start = end;
  }
  const rest = paragraph.slice(start).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

/** Os parágrafos cortados em `max` frases no total, e se sobrou alguma. */
export function limitSentences(paragraphs: string[], max: number): { shown: string[]; more: boolean } {
  const shown: string[] = [];
  let left = max;
  let more = false;
  for (const paragraph of paragraphs) {
    const sentences = splitSentences(paragraph);
    if (left <= 0) {
      more ||= sentences.length > 0;
      continue;
    }
    shown.push(sentences.slice(0, left).join(' '));
    if (sentences.length > left) more = true;
    left -= sentences.length;
  }
  return { shown, more };
}
