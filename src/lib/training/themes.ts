import type { MistakeKind } from '../coach/coaches';

export type PuzzleTheme =
  | 'hanging'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'discovered'
  | 'double-check'
  | 'trapped'
  | 'defense'
  | 'promotion'
  | 'mate'
  | 'back-rank'
  | 'crushing'
  | 'quiet';

export interface PuzzleThemeInfo {
  label: string;
  description: string;
  /** Temas do Lichess que entram (qualquer um). */
  lichess: string[];
  /** Se houver: o puzzle também precisa de um destes. */
  require?: string[];
}

/** Os temas dos problemas, na ordem da página de temas. */
export const PUZZLE_THEMES: Record<PuzzleTheme, PuzzleThemeInfo> = {
  hanging: { label: 'Peças soltas', description: 'Ache a peça sem defesa e ganhe material.', lichess: ['hangingPiece'] },
  fork: { label: 'Garfos e ataques duplos', description: 'Uma peça ataca duas de uma vez.', lichess: ['fork'] },
  pin: { label: 'Cravadas', description: 'A peça da frente não pode sair sem expor uma mais valiosa.', lichess: ['pin'] },
  skewer: { label: 'Espetos', description: 'Ataque a peça valiosa e ganhe a que está atrás dela.', lichess: ['skewer'] },
  discovered: { label: 'Ataques descobertos', description: 'Uma peça sai do caminho e revela o ataque de outra.', lichess: ['discoveredAttack'] },
  'double-check': { label: 'Xeques duplos', description: 'Dois xeques de uma vez: só o rei pode fugir.', lichess: ['doubleCheck'] },
  trapped: { label: 'Peças presas', description: 'Cerque a peça que ficou sem casas para fugir.', lichess: ['trappedPiece'] },
  defense: { label: 'Defesa', description: 'Veja a ameaça do adversário e ache o lance que segura.', lichess: ['defensiveMove'] },
  promotion: { label: 'Promoção', description: 'Empurre o peão até virar dama (ou impeça o adversário).', lichess: ['promotion'] },
  mate: { label: 'Mate em 1 e 2', description: 'Ache o xeque-mate.', lichess: ['mateIn1', 'mateIn2'] },
  'back-rank': { label: 'Mate do corredor', description: 'O rei preso atrás dos próprios peões.', lichess: ['backRankMate'] },
  crushing: { label: 'Golpe decisivo', description: 'O adversário errou: ache o lance que pune.', lichess: ['crushing'], require: ['short', 'oneMove'] },
  quiet: { label: 'Lances calmos', description: 'Sem xeque nem captura, mas o mais forte.', lichess: ['quietMove'] },
};

export const PUZZLE_THEME_ORDER = Object.keys(PUZZLE_THEMES) as PuzzleTheme[];

/** O tema de problemas que treina cada tipo de erro. */
export const THEME_FOR_MISTAKE: Record<MistakeKind, PuzzleTheme> = {
  'hanging-piece': 'hanging',
  fork: 'fork',
  'double-attack': 'fork',
  pin: 'pin',
  skewer: 'skewer',
  'discovered-attack': 'discovered',
  'double-check': 'double-check',
  'trapped-piece': 'trapped',
  'mate-threat': 'defense',
  promotion: 'promotion',
  mate: 'mate',
  'back-rank': 'back-rank',
  miss: 'crushing',
  positional: 'quiet',
};

export const isPuzzleTheme = (value: string | undefined): value is PuzzleTheme =>
  value !== undefined && Object.hasOwn(PUZZLE_THEMES, value);

/** Os temas a treinar, dos erros mais comuns para os menos (sem repetir tema). */
export function weakThemes(mistakes: Array<{ kind: MistakeKind; count: number }>, max = 3): PuzzleTheme[] {
  const themes: PuzzleTheme[] = [];
  for (const { kind } of mistakes) {
    const theme = THEME_FOR_MISTAKE[kind];
    if (!themes.includes(theme)) themes.push(theme);
    if (themes.length >= max) break;
  }
  return themes;
}
