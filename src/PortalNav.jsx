'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BarChart3, ClipboardList, Home, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useCurrentUser } from './AuthGate';
import { getServiceHealth } from './requestStore';

export default function PortalNav({ dark = false, onToggle }) {
  const [localDark, setLocalDark] = useState(false);
  const [servicesHealthy, setServicesHealthy] = useState(null);
  const [userOpen, setUserOpen] = useState(false);
  const contextUser = useCurrentUser();
  const user = contextUser;
  const isDark = onToggle ? dark : localDark;

  useEffect(() => { if (onToggle) return; const saved = window.localStorage.getItem('orbitdesk-theme-preference'); setLocalDark(saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)); }, [onToggle]);
  useEffect(() => { if (!onToggle) document.documentElement.dataset.theme = localDark ? 'dark' : 'light'; }, [localDark, onToggle]);
  useEffect(() => { let active = true; getServiceHealth().then((services) => { if (active) setServicesHealthy(services.every((service) => service.healthy)); }); return () => { active = false; }; }, []);

  function toggleTheme() { if (onToggle) { onToggle(); return; } const next = !localDark; setLocalDark(next); window.localStorage.setItem('orbitdesk-theme-preference', next ? 'dark' : 'light'); }

  return <header className="topbar"><Link className="portal-brand" href="/" aria-label="OrbitDesk home"><span>Orbit<span>Desk</span></span></Link><nav className="topnav" aria-label="Primary navigation"><Link className="topnav__link" href="/"><Home size={18} />Home</Link><Link className="topnav__link" href="/dashboard"><BarChart3 size={18} />Dashboard</Link><Link className="topnav__link" href="/requests"><ClipboardList size={18} />Request tracker</Link></nav>{user && <div className="user-identity-wrap"><button className="user-identity" type="button" onClick={() => setUserOpen((open) => !open)} aria-expanded={userOpen} title="Open user details"><ShieldCheck size={18} /><span><strong>{user.displayName}</strong><small>{user.testId || user.id || 'Organization account'}</small></span></button>{userOpen && <div className="user-details" role="dialog" aria-label="User details"><strong>{user.displayName || 'Signed-in user'}</strong><small>Password account</small><span>Roles: {user.roles?.join(', ') || 'Not loaded'}</span><span>Permissions: {user.permissions?.join(', ') || 'Not loaded'}</span><button className="user-signout" type="button" onClick={() => user.signOut?.()}><LogOut size={15} /> Sign out</button></div>}</div>}<span className={`service-health ${servicesHealthy === false ? 'is-down' : ''}`} title={servicesHealthy === null ? 'Checking services' : servicesHealthy ? 'All services healthy' : 'A service is unavailable'} aria-label={servicesHealthy === null ? 'Checking services' : servicesHealthy ? 'All services healthy' : 'A service is unavailable'} /><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={isDark ? 'Use light mode' : 'Use dark mode'}><span className="theme-toggle__icon">{isDark ? <Sun size={19} /> : <Moon size={19} />}</span><span>{isDark ? 'Light mode' : 'Dark mode'}</span></button></header>;
}
