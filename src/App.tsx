import { lazy, Suspense, useEffect } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { initNative } from './lib/native';
import { useTheme } from './lib/store';
import Home from './pages/Home';

const PartPage = lazy(() => import('./pages/PartPage'));
const ChapterPage = lazy(() => import('./pages/ChapterPage'));
const LibraryPage = lazy(() => import('./pages/LibraryPage'));
const GlossaryPage = lazy(() => import('./pages/GlossaryPage'));
const ProgressPage = lazy(() => import('./pages/ProgressPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));

const NAV = [
  { to: '/', label: 'Home', icon: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z' },
  { to: '/learn', label: 'Learn', icon: 'M4 5h7a3 3 0 013 3v12a2 2 0 00-2-2H4zM20 5h-5a3 3 0 00-1 .2V20a2 2 0 012-2h4z' },
  { to: '/library', label: 'Library', icon: 'M5 4h4v16H5zM10 4h4v16h-4zM15.5 4.5l3.8-1 3.7 15.5-3.8 1z' },
  { to: '/glossary', label: 'Glossary', icon: 'M4 6h16M4 12h10M4 18h7M17 15l3 3-3 3' },
  { to: '/progress', label: 'Progress', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export default function App() {
  const [theme, toggle] = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    void initNative(() => nav(-1), () => ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0);
  }, [nav]);

  const link = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-violet-600 text-white' : 'text-neutral-600 hover:bg-neutral-200 dark:text-neutral-300 dark:hover:bg-neutral-800'}`;

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-violet-600 focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-stone-50/90 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <NavLink to="/" className="flex items-center gap-2 no-underline" aria-label="Embedded Mastery Hub home">
            <img src="./icon.svg" alt="" className="h-9 w-9" />
            <span className="hidden font-bold tracking-tight sm:inline">Embedded <span className="brand-text">Mastery</span> Hub</span>
          </NavLink>
          <nav className="ml-4 hidden gap-1 md:flex" aria-label="Main">
            {NAV.slice(1).map((n) => (
              <NavLink key={n.to} to={n.to} className={link}>{n.label}</NavLink>
            ))}
          </nav>
          <form
            className="ml-auto"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get('q');
              nav(`/search?q=${encodeURIComponent(String(q ?? ''))}`);
            }}
          >
            <label htmlFor="q" className="sr-only">Search</label>
            <input id="q" name="q" type="search" placeholder="Search…" className="w-32 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 sm:w-56 dark:border-neutral-700 dark:bg-neutral-900" />
          </form>
          <button type="button" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="min-h-[40px] min-w-[40px] rounded-lg border border-neutral-300 dark:border-neutral-700">
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:pb-12">
        <Suspense fallback={<p className="text-neutral-500">Loading…</p>}>
          <AnimatePresence mode="wait" initial={false}>
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
          <Routes location={loc}>
            <Route path="/" element={<Home />} />
            <Route path="/learn" element={<PartPage />} />
            <Route path="/part/:id" element={<PartPage />} />
            <Route path="/chapter/:id" element={<ChapterPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/glossary" element={<GlossaryPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Routes>
          </motion.div>
          </AnimatePresence>
        </Suspense>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-neutral-200 bg-stone-50/95 backdrop-blur md:hidden dark:border-neutral-800 dark:bg-neutral-950/95" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Main mobile">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] no-underline ${isActive ? 'text-violet-700 dark:text-violet-300' : 'text-neutral-600 dark:text-neutral-400'}`}>
            {({ isActive }: { isActive: boolean }) => (
              <>
                <span className="relative flex h-8 w-14 items-center justify-center">
                  {isActive && <motion.span layoutId="navpill" className="absolute inset-0 rounded-full bg-violet-100 dark:bg-violet-900/60" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <span className="relative"><Icon d={n.icon} /></span>
                </span>
                {n.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
    </MotionConfig>
  );
}
