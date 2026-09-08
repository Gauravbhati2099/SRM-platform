'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Boxes, Building2, Info, LockKeyhole, Mail, Moon, ShieldAlert, Store, Sun, UserRoundPlus, X } from 'lucide-react';
import lightLogo from './wnix-logo.png';
import darkLogo from './Red emblem with bold TEMPSENS logo.png';
import { formLinks } from './config/forms';

const modules = [
  { title: 'SAP User', description: 'Add or manage SAP user access.', formUrl: formLinks.sapUser, icon: UserRoundPlus },
  { title: 'SAP Customer', description: 'Request a customer master record.', formUrl: formLinks.sapCustomer, icon: Building2 },
  { title: 'SAP Vendor', description: 'Request a vendor master record.', formUrl: formLinks.sapVendor, icon: Store },
  { title: 'SAP Material', description: 'Request a material master record.', formUrl: formLinks.sapMaterial, icon: Boxes },
];

function Logo({ dark }) {
  return <img className="logo" src={(dark ? darkLogo : lightLogo).src} alt="Tempsens" />;
}

function ThemeToggle({ dark, onToggle }) {
  return <button className="icon-button" type="button" onClick={onToggle} aria-label={dark ? 'Use light mode' : 'Use dark mode'} title={dark ? 'Use light mode' : 'Use dark mode'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>;
}

function TicketOption({ item, onSelect, isLoading }) {
  const Icon = item.icon;
  return <button className="ticket-option" type="button" onClick={() => onSelect(item)} disabled={isLoading} aria-busy={isLoading}><span className="ticket-option__icon"><Icon size={21} /></span><span className="ticket-option__copy"><strong>{item.title}</strong><small>{item.description}</small></span><span className="ticket-option__action">{isLoading ? 'Opening…' : <ArrowUpRight size={18} />}</span></button>;
}

function Dialog({ title, children, onClose }) {
  return <div className="dialog-backdrop" role="presentation" onMouseDown={onClose}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onMouseDown={(event) => event.stopPropagation()}><header className="dialog__header"><h2 id="dialog-title">{title}</h2><button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></header>{children}</section></div>;
}

export default function App() {
  const [dark, setDark] = useState(false);
  const [themePreference, setThemePreference] = useState('system');
  const [themeReady, setThemeReady] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [formState, setFormState] = useState({ module: '', status: 'idle' });

  useEffect(() => {
    const savedPreference = window.localStorage.getItem('tempsens-theme-preference');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (savedPreference === 'dark' || savedPreference === 'light') { setThemePreference(savedPreference); setDark(savedPreference === 'dark'); } else { setDark(prefersDark); }
    setThemeReady(true);
  }, []);

  useEffect(() => { if (themeReady) document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark, themeReady]);

  useEffect(() => {
    if (!themeReady || themePreference !== 'system') return undefined;
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = (event) => setDark(event.matches);
    colorScheme.addEventListener('change', updateTheme);
    return () => colorScheme.removeEventListener('change', updateTheme);
  }, [themePreference, themeReady]);

  useEffect(() => {
    const blockCopy = (event) => event.preventDefault();
    const blockCopyShortcut = (event) => { if ((event.ctrlKey || event.metaKey) && ['c', 'x', 'insert'].includes(event.key.toLowerCase())) event.preventDefault(); };
    document.addEventListener('copy', blockCopy); document.addEventListener('cut', blockCopy); document.addEventListener('contextmenu', blockCopy); document.addEventListener('dragstart', blockCopy); document.addEventListener('keydown', blockCopyShortcut);
    return () => { document.removeEventListener('copy', blockCopy); document.removeEventListener('cut', blockCopy); document.removeEventListener('contextmenu', blockCopy); document.removeEventListener('dragstart', blockCopy); document.removeEventListener('keydown', blockCopyShortcut); };
  }, []);

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') { setTicketOpen(false); setInfoOpen(false); } };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);

  function toggleTheme() { const nextDark = !dark; setDark(nextDark); setThemePreference(nextDark ? 'dark' : 'light'); window.localStorage.setItem('tempsens-theme-preference', nextDark ? 'dark' : 'light'); }
  function openTickets() { setFormState({ module: '', status: 'idle' }); setTicketOpen(true); }
  function handleModuleSelect(item) {
    const formUrl = item.formUrl?.trim();
    setFormState({ module: item.title, status: 'loading' });
    if (!formUrl) { window.setTimeout(() => setFormState({ module: item.title, status: 'unconfigured' }), 250); return; }
    window.open(formUrl, '_blank', 'noopener,noreferrer');
    setFormState({ module: item.title, status: 'success' });
  }

  return <div className="app-shell">
    <header className="topbar"><Logo dark={dark} /><nav className="topbar__actions" aria-label="Portal controls"><button className="text-button" type="button" onClick={() => setInfoOpen(true)}><Info size={16} /> Security &amp; help</button><ThemeToggle dark={dark} onToggle={toggleTheme} /></nav></header>
    <main className="hero"><div className="hero__content"><p className="eyebrow">TEMPSENS SERVICE DESK</p><h1>How can we help?</h1><p className="hero__copy">Raise an approved SAP service request in a few simple steps.</p><button className="primary-button" type="button" onClick={openTickets}>Raise a ticket <ArrowUpRight size={19} /></button><p className="hero__hint">You’ll be directed to the right Microsoft Form.</p></div><aside className="hero__notice" aria-label="Security reminder"><LockKeyhole size={21} /><p>Never share passwords, MFA codes, SAP credentials, API keys, or tokens in a request.</p></aside></main>
    <footer className="footer"><span>Need help or need a form added?</span><a href="mailto:it-ops@tempsens.com"><Mail size={15} /> Contact IT Operations</a><button type="button" className="footer__info" onClick={() => setInfoOpen(true)}>Privacy &amp; security information</button></footer>
    {ticketOpen && <Dialog title="Raise a ticket" onClose={() => setTicketOpen(false)}><p className="dialog__intro">Choose the request that best matches what you need.</p><div className="ticket-list">{modules.map((item) => <TicketOption key={item.title} item={item} onSelect={handleModuleSelect} isLoading={formState.module === item.title && formState.status === 'loading'} />)}</div><p className={`dialog__status dialog__status--${formState.status}`} role="status" aria-live="polite">{formState.status === 'success' && `${formState.module} opened in a new tab.`}{formState.status === 'unconfigured' && `${formState.module} is not configured yet. Contact IT Operations for access.`}</p><p className="dialog__note"><ShieldAlert size={16} /> Use the official desk whenever possible. Do not use a normal form for critical incidents or emergencies.</p></Dialog>}
    {infoOpen && <Dialog title="Security & help" onClose={() => setInfoOpen(false)}><div className="info-list"><article><ShieldAlert size={20} /><div><h3>Use official links</h3><p>Access service-request forms through this desk wherever possible. Do not enter passwords, MFA codes, SAP credentials, API keys, or tokens.</p></div></article><article><LockKeyhole size={20} /><div><h3>Privacy</h3><p>This desk only directs you to approved forms. Request information is processed by company Microsoft 365 systems under applicable company policies.</p></div></article><article><Mail size={20} /><div><h3>Urgent support</h3><p>Do not use a normal request form for emergencies, critical security incidents, or business-critical outages. Use the approved urgent IT contact method.</p></div></article></div></Dialog>}
  </div>;
}
