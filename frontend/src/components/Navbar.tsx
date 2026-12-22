import { useState } from 'react';
import {
  BarChart3,
  History,
  Info,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { View } from '../types';

interface Props {
  view: View;
  onNavigate: (view: View) => void;
  dark: boolean;
  onToggleTheme: () => void;
  fallbackMode: boolean;
  onSignIn: () => void;
}

const LINKS: Array<{ view: View; label: string; icon: typeof Search }> = [
  { view: 'verify', label: 'Verify', icon: Search },
  { view: 'history', label: 'History', icon: History },
  { view: 'intelligence', label: 'Intelligence', icon: BarChart3 },
  { view: 'about', label: 'About', icon: Info },
  { view: 'settings', label: 'Settings', icon: Settings },
];

export function Navbar({ view, onNavigate, dark, onToggleTheme, fallbackMode, onSignIn }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const go = (next: View) => {
    onNavigate(next);
    setMobileOpen(false);
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b backdrop-blur-xl" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6" aria-label="Primary">
        <button
          type="button"
          onClick={() => go('landing')}
          className="flex items-center gap-2.5 text-left"
          aria-label="VeritasAI home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-glow">
            <ShieldCheck size={20} aria-hidden />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight">
              Veritas<span className="gradient-text">AI</span>
            </span>
            <span className="muted hidden text-[10px] font-medium uppercase tracking-widest sm:block">
              Verify Before You Trust
            </span>
          </span>
        </button>

        {fallbackMode ? (
          <span className="ml-1 hidden rounded-full border border-violet-400/50 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-violet-400 md:inline-flex">
            Offline fallback
          </span>
        ) : null}

        <div className="ml-auto hidden items-center gap-1 lg:flex">
          {LINKS.map(({ view: v, label, icon: Icon }) => (
            <button
              key={v}
              type="button"
              onClick={() => go(v)}
              aria-current={view === v ? 'page' : undefined}
              className={`nav-link inline-flex items-center gap-1.5 ${view === v ? 'nav-link-active' : ''}`}
            >
              <Icon size={16} aria-hidden />
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2 lg:ml-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className="btn-ghost !rounded-xl !px-2.5 !py-2.5"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="User profile menu"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 font-bold text-white shadow-glow transition hover:brightness-110"
            >
              <User size={18} aria-hidden />
            </button>
            {menuOpen ? (
              <div
                role="menu"
                className="glass absolute right-0 top-12 w-56 animate-fade-in rounded-2xl p-2"
                style={{ background: 'var(--surface-solid)' }}
              >
                <div className="px-3 py-2">
                  <p className="text-sm font-bold">Guest</p>
                  <p className="muted text-xs">Sign in to sync your history</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignIn();
                  }}
                  className="nav-link w-full text-left"
                >
                  Sign in
                </button>
                <button type="button" role="menuitem" onClick={() => go('settings')} className="nav-link w-full text-left">
                  Settings
                </button>
                <button type="button" role="menuitem" onClick={() => go('admin')} className="nav-link w-full text-left">
                  Admin
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className="btn-ghost !rounded-xl !px-2.5 !py-2.5 lg:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
          </button>
        </div>
      </nav>

      {mobileOpen ? (
        <div className="border-t px-4 py-3 lg:hidden" style={{ borderColor: 'var(--border)' }}>
          <div className="grid gap-1">
            {LINKS.map(({ view: v, label, icon: Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => go(v)}
                aria-current={view === v ? 'page' : undefined}
                className={`nav-link inline-flex items-center gap-2 text-left ${view === v ? 'nav-link-active' : ''}`}
              >
                <Icon size={16} aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
