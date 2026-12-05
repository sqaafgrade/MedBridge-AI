// ============================================================
// src/services/storageService.ts
// Offline-first localStorage persistence with defensive safeParse
// ============================================================

import type { InventoryRecord } from '@/types';
import { ScenarioId } from '@/types';

const STORAGE_PREFIX = 'medbridge_ai_v1';

export function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadSavedInventory(scenario: ScenarioId, fallback: InventoryRecord[]): InventoryRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}_inv_${scenario}`);
  const parsed = safeParse<InventoryRecord[] | null>(raw, null);
  return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
}

export function saveInventoryState(scenario: ScenarioId, inventory: InventoryRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}_inv_${scenario}`, JSON.stringify(inventory));
  } catch {
    // Ignore storage quota errors in constrained environments
  }
}

export function clearSavedInventory(scenario: ScenarioId): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.removeItem(`${STORAGE_PREFIX}_inv_${scenario}`);
}
