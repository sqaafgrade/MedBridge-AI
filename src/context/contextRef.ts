// ============================================================
// src/context/contextRef.ts
// Isolated React context reference preventing fast-refresh warnings
// ============================================================

import { createContext, useContext } from 'react';
import type { AppContextValue } from './types';

export const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppContextProvider.');
  }
  return ctx;
}
