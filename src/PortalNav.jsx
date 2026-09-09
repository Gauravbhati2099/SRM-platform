'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BarChart3, ClipboardList, Home, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useCurrentUser } from './AuthGate';
import { getServiceHealth } from './requestStore';
import lightLogo from './wnix-logo.png';
import darkLogo from './Red emblem with bold TEMPSENS logo.png';

export default function PortalNav({ dark = false, onToggle }) {
  const [localDark, setLocalDark] = useState(false);
  const isDark = onToggle ? dark : localDark;
  const user = useCurrentUser();
    const [servicesHealthy, setServicesHealthy] = useState(null);
    useEffect(() => { let active = true; getServiceHealth().then((services) => { if (active) setServicesHealthy(services.every((service) => service.healthy)); }); return () => { active = false; }; }, []);
  useEffect(() => { if (onToggle) return; const saved = window.localStorage.getItem('tempsens-theme-preference'); setLocalDark(saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)); }, [onToggle]);
  useEffect(() => { if (!onToggle) document.documentElement.dataset.theme = localDark ? 'dark' : 'light'; }, [localDark, onToggle]);
  function toggleTheme() { if (onToggle) { onToggle(); return; } const next = !localDark; setLocalDark(next); window.localStorage.setItem('tempsens-theme-preference', next ? 'dark' : 'light'); }
  return <header className="topbar"><Link className="portal-brand" href="/"><img src={(isDark ? darkLogo : lightLogo).src} alt="Tempsens" /></Link><nav className="topnav" aria-label="Primary navigation"><Link className="topnav__link" href="/"><Home size={18} />Home</Link><Link className="topnav__link" href="/dashboard"><BarChart3 size={18} />Dashboard</Link><Link className="topnav__link" href="/requests"><ClipboardList size={18} />Request tracker</Link></nav>{user && <div className="user-identity" title={user.email}><ShieldCheck size={18} /><span><strong>{user.displayName}</strong><small>{user.testId || user.id || user.email}</small></span></div>}<button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={isDark ? 'Use light mode' : 'Use dark mode'}><span className="theme-toggle__icon">{isDark ? <Sun size={19} /> : <Moon size={19} />}</span><span>{isDark ? 'Light mode' : 'Dark mode'}</span></button></header>;
  return <header className="topbar"><Link className="portal-brand" href="/"><img src={(isDark ? darkLogo : lightLogo).src} alt="Tempsens" /></Link><nav className="topnav" aria-label="Primary navigation"><Link className="topnav__link" href="/"><Home size={18} />Home</Link><Link className="topnav__link" href="/dashboard"><BarChart3 size={18} />Dashboard</Link><Link className="topnav__link" href="/requests"><ClipboardList size={18} />Request tracker</Link></nav>{user && <div className="user-identity" title={user.email}><ShieldCheck size={18} /><span><strong>{user.displayName}</strong><small>{user.testId || user.id || user.email}</small></span></div>}<span className={`service-health ${servicesHealthy === false ? 'is-down' : ''}`} title={servicesHealthy === null ? 'Checking services' : servicesHealthy ? 'All services healthy' : 'A service is unavailable'} aria-label={servicesHealthy === null ? 'Checking services' : servicesHealthy ? 'All services healthy' : 'A service is unavailable'} /><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={isDark ? 'Use light mode' : 'Use dark mode'}><span className="theme-toggle__icon">{isDark ? <Sun size={19} /> : <Moon size={19} />}</span><span>{isDark ? 'Light mode' : 'Dark mode'}</span></button></header>;
}
