import { useSyncExternalStore } from 'react';
import type { DeckKey } from '@/types';

export type DeckTitleMap = Record<DeckKey, string | null>;

const EMPTY: DeckTitleMap = { A: null, B: null, C: null, D: null };
let current: DeckTitleMap = EMPTY;
const listeners = new Set<() => void>();

function sameMap(a: DeckTitleMap, b: DeckTitleMap): boolean {
  return a.A === b.A && a.B === b.B && a.C === b.C && a.D === b.D;
}

/** Pubblica i titoli dei deck correnti verso il TopBar touch (3 elementi). */
export function setDeckTitles(next: DeckTitleMap): void {
  if (sameMap(current, next)) return;
  current = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): DeckTitleMap {
  return current;
}

export function useDeckTitles(): DeckTitleMap {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
