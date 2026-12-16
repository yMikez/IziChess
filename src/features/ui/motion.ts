import type { CSSProperties } from 'react';

/** Depois do 12º, os cards entram juntos: a lista não pode demorar para aparecer. */
const MAX_STAGGER = 12;

/**
 * A posição do card numa lista que entra escalonada (classe anim-rise):
 * cada um começa 40 ms (--stagger) depois do anterior.
 */
export const stagger = (index: number): CSSProperties => ({ '--i': Math.min(index, MAX_STAGGER) }) as CSSProperties;
