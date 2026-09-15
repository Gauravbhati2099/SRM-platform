'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PublicClientApplication } from '@azure/msal-browser';
import { BarChart3, ClipboardList, Home, LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useCurrentUser } from './AuthGate';
import { getServiceHealth, getUserFromApi } from './requestStore';
import lightLogo from './wnix-logo.png';
import darkLogo from './Red emblem with bold TEMPSENS logo.png';

export default function PortalNav({ dark = false, onToggle }) {
  const [localDark, setLocalDark] = useState(false);
  const [fallbackUser, setFallbackUser] = useState(null);
  const [servicesHealthy, setServicesHealthy] = useState(null);
  const [userOpen, setUserOpen] = useState(false);
  const contextUser = useCurrentUser();
  const user = contextUser || fallbackUser;
  const isDark = onToggle ? dark : localDark;

  useEffect(() => { if (onToggle) return; const saved = window.localStorage.getItem('tempsens-theme-preference'); setLocalDark(saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)); }, [onToggle]);
  useEffect(() => { if (!onToggle) document.documentElement.dataset.theme = localDark ? 'dark' : 'light'; }, [localDark, onToggle]);
  useEffect(() => { let active = true; getServiceHealth().then((services) => { if (active) setServicesHealthy(services.every((service) => service.healthy)); }); return () => { active = false; }; }, []);
  useEffect(() => {
    if (contextUser) return undefined;
    let active = true;
    const testBypass = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';
    if (testBypass) { const testId = process.env.NEXT_PUBLIC_TEST_USER_ID || 'TEST-001'; setFallbackUser({ testId, displayName: 'Test user', email: 'requester.test@tempsens.com', roles: ['requester'], permissions: ['request:create', 'request:read_own'], source: 'test' }); getUserFromApi(testId).then((testUser) => { if (active) setFallbackUser({ ...testUser, source: 'test' }); }).catch(() => {}); return () => { active = false; }; }
    if (!process.env.NEXT_PUBLIC_AZURE_CLIENT_ID || !process.env.NEXT_PUBLIC_AZURE_TENANT_ID) return () => { active = false; };
    const msal = new PublicClientApplication({ auth: { clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID, authority: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID}` } });
    msal.initialize().then(() => { const account = msal.getAllAccounts()[0]; if (active && account) setFallbackUser({ id: account.localAccountId, displayName: account.name || account.username, email: account.username, roles: [], permissions: [], source: 'microsoft' }); }).catch(() => {});
    return () => { active = false; };
  }, [contextUser]);

  function toggleTheme() { if (onToggle) { onToggle(); return; } const next = !localDark; setLocalDark(next); window.localStorage.setItem('tempsens-theme-preference', next ? 'dark' : 'light'); }
  async function signOutFallback() { if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true') { window.location.replace('/login'); return; } const msal = new PublicClientApplication({ auth: { clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID || '', authority: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID || 'common'}` } }); await msal.initialize(); await msal.logoutRedirect({ account: msal.getAllAccounts()[0], postLogoutRedirectUri: '/login' }); }

  return <header className="topbar"><Link className="portal-brand" href="/"><img src={(isDark ? darkLogo : lightLogo).src} alt="Tempsens" /></Link><nav className="topnav" aria-label="Primary navigation"><Link className="topnav__link" href="/"><Home size={18} />Home</Link><Link className="topnav__link" href="/dashboard"><BarChart3 size={18} />Dashboard</Link><Link className="topnav__link" href="/requests"><ClipboardList size={18} />Request tracker</Link></nav>{user && <div className="user-identity-wrap"><button className="user-identity" type="button" onClick={() => setUserOpen((open) => !open)} aria-expanded={userOpen} title="Open user details"><ShieldCheck size={18} /><span><strong>{user.displayName}</strong><small>{user.testId || user.id || user.email}</small></span></button>{userOpen && <div className="user-details" role="dialog" aria-label="User details"><strong>{user.email}</strong><small>{user.source === 'test' ? 'Test environment' : 'Microsoft account'}</small><span>Roles: {user.roles?.join(', ') || 'Not loaded'}</span><span>Permissions: {user.permissions?.join(', ') || 'Not loaded'}</span><button className="user-signout" type="button" onClick={() => user.signOut ? user.signOut() : signOutFallback()}><LogOut size={15} /> Sign out</button></div>}</div>}<span className={`service-health ${servicesHealthy === false ? 'is-down' : ''}`} title={servicesHealthy === null ? 'Checking services' : servicesHealthy ? 'All services healthy' : 'A service is unavailable'} aria-label={servicesHealthy === null ? 'Checking services' : servicesHealthy ? 'All services healthy' : 'A service is unavailable'} /><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={isDark ? 'Use light mode' : 'Use dark mode'}><span className="theme-toggle__icon">{isDark ? <Sun size={19} /> : <Moon size={19} />}</span><span>{isDark ? 'Light mode' : 'Dark mode'}</span></button></header>;
}
