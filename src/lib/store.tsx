import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { loadProgress, ProgressState, saveProgress } from './progress';
import { setStatusBar } from './native';

interface Ctx { p: ProgressState; update: (f: (s: ProgressState) => ProgressState) => void }
const C = createContext<Ctx | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<ProgressState>(() => loadProgress());
  useEffect(() => {
    saveProgress(p);
  }, [p]);
  const update = useCallback((f: (s: ProgressState) => ProgressState) => setP((s) => f(s)), []);
  return <C.Provider value={{ p, update }}>{children}</C.Provider>;
}

export function useProgress() {
  const c = useContext(C);
  if (!c) throw new Error('useProgress outside provider');
  return c;
}

export type Theme = 'dark' | 'light';
export function useTheme(): [Theme, () => void] {
  const [t, setT] = useState<Theme>(() => (localStorage.getItem('emh.theme') as Theme) || (matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', t === 'dark');
    localStorage.setItem('emh.theme', t);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0a0a0a' : '#fafaf9');
    void setStatusBar(t === 'dark');
  }, [t]);
  return [t, () => setT((x) => (x === 'dark' ? 'light' : 'dark'))];
}
