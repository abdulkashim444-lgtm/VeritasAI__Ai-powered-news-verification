import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { VerificationResult, View } from './types';
import { usePersistentState } from './hooks/usePersistentState';
import { Navbar } from './components/Navbar';
import { SignInModal } from './components/SignInModal';
import { Landing } from './pages/Landing';
import { Verify } from './pages/Verify';
import { HistoryPage } from './pages/HistoryPage';
import { Intelligence } from './pages/Intelligence';
import { About } from './pages/About';
import { SettingsPage } from './pages/SettingsPage';
import { Admin } from './pages/Admin';

export default function App() {
  const [view, setView] = useState<View>('landing');
  const [dark, setDark] = usePersistentState<boolean>('veritasai_theme_dark', true);
  const [fallbackMode, setFallbackMode] = usePersistentState<boolean>('veritasai_offline_fallback', false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [seedResult, setSeedResult] = useState<VerificationResult | null>(null);
  // Remount Verify when a live result is seeded from the landing hero.
  const [verifyKey, setVerifyKey] = useState(0);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const navigate = useCallback((next: View) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openLiveResult = useCallback(
    (result: VerificationResult) => {
      setSeedResult(result);
      setVerifyKey((k) => k + 1);
      navigate('verify');
    },
    [navigate],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-sky-600 focus:px-4 focus:py-2 focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <Navbar
        view={view}
        onNavigate={navigate}
        dark={dark}
        onToggleTheme={() => setDark(!dark)}
        fallbackMode={fallbackMode}
        onSignIn={() => setSignInOpen(true)}
      />

      <main id="main-content" className="flex-1">
        {view === 'landing' ? (
          <Landing
            onVerify={() => navigate('verify')}
            onLiveResult={openLiveResult}
            onIntelligence={() => navigate('intelligence')}
          />
        ) : null}
        {view === 'verify' ? (
          <Verify
            key={verifyKey}
            fallbackMode={fallbackMode}
            initialResult={seedResult}
            onResult={setSeedResult}
          />
        ) : null}
        {view === 'history' ? (
          <HistoryPage fallbackMode={fallbackMode} onVerify={() => navigate('verify')} />
        ) : null}
        {view === 'intelligence' ? <Intelligence fallbackMode={fallbackMode} /> : null}
        {view === 'about' ? <About onVerify={() => navigate('verify')} /> : null}
        {view === 'settings' ? (
          <SettingsPage
            dark={dark}
            onToggleTheme={setDark}
            fallbackMode={fallbackMode}
            onToggleFallback={setFallbackMode}
          />
        ) : null}
        {view === 'admin' ? <Admin fallbackMode={fallbackMode} /> : null}
      </main>

      <footer className="border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-10 text-center sm:px-6">
          <p className="flex items-center gap-2 font-extrabold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
              <ShieldCheck size={17} aria-hidden />
            </span>
            Veritas<span className="gradient-text">AI</span>
            <span className="muted font-medium">— Verify Before You Trust.</span>
          </p>
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-1">
            {(
              [
                ['verify', 'Verify'],
                ['history', 'History'],
                ['intelligence', 'Intelligence'],
                ['about', 'About'],
                ['settings', 'Settings'],
              ] as Array<[View, string]>
            ).map(([v, label]) => (
              <button key={v} type="button" onClick={() => navigate(v)} className="nav-link">
                {label}
              </button>
            ))}
          </nav>
          <p className="muted max-w-xl text-xs leading-relaxed">
            AI-generated assessments can be wrong. Verify important information with primary or
            authoritative sources. Offline fallback analyses use sample data and are always labeled as such.
          </p>
        </div>
      </footer>

      <SignInModal open={signInOpen} onClose={() => setSignInOpen(false)} />
    </div>
  );
}
