import type { GameReview } from '../analysis/types';
import { userColors } from '../chesscom/settings';
import { exerciseStore } from '../storage/exercises';
import { refreshBadge } from './badge';
import { exercisesFromReview } from './exercises';

/**
 * Guarda os exercícios de uma partida analisada (só os erros de quem treina,
 * quando o usuário do chess.com é conhecido). Devolve quantos são.
 */
export async function syncExercises(review: GameReview, gameKey: string): Promise<number> {
  const exercises = exercisesFromReview(review, gameKey, userColors(review.headers));
  await exerciseStore().syncGame(gameKey, exercises);
  void refreshBadge();
  return exercises.length;
}
