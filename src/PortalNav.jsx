'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BarChart3, ClipboardList, Home, Moon, Sun } from 'lucide-react';
import lightLogo from './wnix-logo.png';
import darkLogo from './Red emblem with bold TEMPSENS logo.png';

export default function PortalNav({ dark = false, onToggle }) {
  const [localDark, setLocalDark] = useState(false);
  const isDark = onToggle ? dark : localDark;
  useEffect(() => { if (onToggle) return; const saved = window.localStorage.getItem('tempsens-theme-preference'); setLocalDark(saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)); }, [onToggle]);
  useEffect(() => { if (!onToggle) document.documentElement.dataset.theme = localDark ? 'dark' : 'light'; }, [localDark, onToggle]);
  function toggleTheme() { if (onToggle) { onToggle(); return; } const next = !localDark; setLocalDark(next); window.localStorage.setItem('tempsens-theme-preference', next ? 'dark' : 'light'); }
  return <header className="topbar"><Link className="portal-brand" href="/"><img src={(isDark ? darkLogo : lightLogo).src} alt="Tempsens" /></Link><nav className="topnav" aria-label="Primary navigation"><Link className="topnav__link" href="/"><Home size={15} />Home</Link><Link className="topnav__link" href="/dashboard"><BarChart3 size={15} />Dashboard</Link><Link className="topnav__link" href="/requests"><ClipboardList size={15} />Request tracker</Link></nav><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={isDark ? 'Use light mode' : 'Use dark mode'}><span className="theme-toggle__icon">{isDark ? <Sun size={17} /> : <Moon size={17} />}</span><span>{isDark ? 'Light mode' : 'Dark mode'}</span></button></header>;
}
