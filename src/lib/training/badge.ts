import { browser } from 'wxt/browser';
import { ExerciseStore } from '../storage/exercises';
import { database } from '../storage/db';
import { dailyQueue, type Exercise } from './exercises';

/**
 * O número no ícone da extensão: quantos exercícios tem o treino do dia
 * (revisões vencidas mais os erros novos do dia). Roda no service worker, de
 * meia em meia hora, e nas páginas, quando um exercício muda.
 */

/** Liga e desliga o número no ícone (chrome.storage, porque o service worker não lê o localStorage). */
const BADGE_KEY = 'badge';
/** As APIs do ícone não leem CSS: estes são --brand e --brand-ink de styles/tokens.css. */
const BADGE_COLOR = '#ffc83d';
const BADGE_TEXT_COLOR = '#1b1410';
const DEFAULT_TITLE = 'Abrir o IziChess';

export function badgeText(count: number): string {
  if (count <= 0) return '';
  return count > 99 ? '99+' : String(count);
}

export function badgeTitle(count: number): string {
  if (count <= 0) return DEFAULT_TITLE;
  return `IziChess · ${count} ${count === 1 ? 'exercício' : 'exercícios'} no treino do dia`;
}

export function dueToday(exercises: Exercise[], now = Date.now()): number {
  return dailyQueue(exercises, now).length;
}

/** As APIs da extensão existem aqui? (Nos testes e fora da extensão, não.) */
const extensionApi = () => (browser?.action && browser.storage ? browser : undefined);

export async function badgeEnabled(): Promise<boolean> {
  const api = extensionApi();
  if (!api) return false;
  const stored = await api.storage.local.get(BADGE_KEY);
  return stored[BADGE_KEY] !== false;
}

export async function setBadgeEnabled(enabled: boolean): Promise<void> {
  const api = extensionApi();
  if (!api) return;
  await api.storage.local.set({ [BADGE_KEY]: enabled });
  await refreshBadge();
}

/** Recalcula o número do ícone. Nunca lança: o lembrete não pode quebrar nada. */
export async function refreshBadge(now = Date.now()): Promise<void> {
  const api = extensionApi();
  if (!api) return;
  try {
    const count = (await badgeEnabled()) ? dueToday(await new ExerciseStore(database()).all(), now) : 0;
    await api.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
    await api.action.setBadgeTextColor({ color: BADGE_TEXT_COLOR });
    await api.action.setBadgeText({ text: badgeText(count) });
    await api.action.setTitle({ title: badgeTitle(count) });
  } catch (error) {
    console.warn('[IziChess] não deu para atualizar o ícone', error);
  }
}
