'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, Boxes, Building2, ClipboardCheck, Cpu, Database, KeyRound, LifeBuoy, Mail, MonitorCog, Moon, Network, Plus, ShieldAlert, Store, Sun, UserRoundMinus, UserRoundPlus } from 'lucide-react';
import lightLogo from './wnix-logo.png';
import darkLogo from './Red emblem with bold TEMPSENS logo.png';
import instagramIcon from './assets/social/instagram.svg';
import linkedinIcon from './assets/social/linkedin.svg';
import xIcon from './assets/social/x.svg';
import facebookIcon from './assets/social/facebook.svg';
import youtubeIcon from './assets/social/youtube.svg';
import PortalNav from './PortalNav';

const modules = [
  { number: 'F-01', type: 'SAP', title: 'SAP User Creation Request Form', description: 'Create a new SAP user account', slug: 'sap-user', icon: UserRoundPlus, explanation: 'Create a new SAP User ID and document the access, approvals, and employee details required by IT.' },
  { number: 'F-03', type: 'SAP', title: 'SAP Customer Add Request Form', description: 'Create a new SAP customer record', slug: 'sap-customer', icon: Building2, explanation: 'Capture customer identity, commercial, tax, and address information for a new SAP customer record.' },
  { number: 'F-10', type: 'SAP', title: 'SAP Vendor Add Request Form', description: 'Create a new SAP vendor record', slug: 'sap-vendor', icon: Store, explanation: 'Submit vendor details and supporting data for review and SAP setup.' },
  { number: 'F-09', type: 'SAP', title: 'SAP Material Add Request Form', description: 'Create a new SAP material record', slug: 'sap-material', icon: Boxes, explanation: 'Request a material master record with the details required by SAP.' },
  { number: 'F-02', type: 'SAP', title: 'SAP User Master Data Change Request Form', description: 'Change an existing SAP user record', slug: 'sap-user-change', icon: UserRoundPlus, explanation: 'Request an approved change to an existing SAP user master record.' },
  { number: 'F-04', type: 'SAP', title: 'SAP Authorization Issue / Access Error Request Form', description: 'Report SAP access and authorization issues', slug: 'sap-authorization', icon: ShieldAlert, explanation: 'Report an SAP authorization issue or access error for investigation by IT and the SAP team.' },
  { number: 'F-05', type: 'SAP', title: 'SAP Employee Exit / User Deactivation & Replacement Form', description: 'Deactivate or replace an SAP user', slug: 'sap-exit', icon: UserRoundMinus, explanation: 'Request SAP user deactivation or replacement when an employee exits or changes role.' },
  { number: 'F-06', type: 'SAP', title: 'SAP User Account Support Request Form', description: 'Get help with an SAP user account', slug: 'sap-account-support', icon: LifeBuoy, explanation: 'Ask IT Operations for help with an SAP account or login-related support request.' },
  { number: 'F-07', type: 'SAP', title: 'SAP Temporary / Emergency Access Request Form', description: 'Request time-bound SAP access', slug: 'sap-emergency-access', icon: KeyRound, explanation: 'Request temporary or emergency SAP access with an approver and defined time window.' },
  { number: 'F-08', type: 'SAP', title: 'SAP Periodic User Access Review / Revalidation Form', description: 'Review and revalidate SAP access', slug: 'sap-access-review', icon: ClipboardCheck, explanation: 'Review existing SAP access and record the decision to retain, change, or remove it.' },
];
const filterOptions = ['All', 'SAP', 'Hardware', 'Software', 'Network'];
const supportAreas = [{ title: 'Hardware', description: 'Devices, peripherals, and workplace equipment', icon: Cpu }, { title: 'Software', description: 'Applications, access, and technical issues', icon: MonitorCog }, { title: 'Network', description: 'Connectivity, infrastructure, and availability', icon: Network }, { title: 'SAP', description: 'Master data, access, and SAP operations', icon: Database }];
const faqs = [
  { question: 'What is the SRM Desk?', answer: 'It is the single place to find approved IT, SAP, hardware, software, and network request forms.' },
  { question: 'How do I raise a request?', answer: 'Choose the relevant form, select the request card, and follow the linked form instructions.' },
  { question: 'What information should I provide?', answer: 'Provide only the details needed to understand and complete your request.' },
  { question: 'Can I use a form for an emergency?', answer: 'No. For emergencies or critical outages, use the approved urgent IT contact method.' },
  { question: 'Who should I contact for help?', answer: 'Contact IT Operations at it-ops@tempsens.com for questions or complaints.' },
];

function Logo({ dark }) { return <div className={`logo-placeholder ${dark ? 'logo-placeholder--dark' : ''}`}><img src={(dark ? darkLogo : lightLogo).src} alt="Tempsens" /></div>; }
function ThemeToggle({ dark, onToggle }) { return <button className="theme-toggle" type="button" onClick={onToggle} aria-label={dark ? 'Use light mode' : 'Use dark mode'}><span className="theme-toggle__icon">{dark ? <Sun size={17} /> : <Moon size={17} />}</span><span>{dark ? 'Light mode' : 'Dark mode'}</span></button>; }
function ModuleCard({ item, onSelect, isLoading }) { const Icon = item.icon; return <button className={`module-card ${isLoading ? 'is-loading' : ''}`} type="button" onClick={() => onSelect(item)} disabled={isLoading} aria-busy={isLoading}><span className="module-card__index">{item.number}</span><span className="module-card__visual"><Icon size={28} strokeWidth={1.7} /></span><span className="module-card__title">{item.title}</span><span className="module-card__description">{item.description}</span><span className="module-card__arrow">{isLoading ? 'Opening…' : <ArrowUpRight size={17} />}</span></button>; }

const socialLinks = [
  { label: 'Instagram', href: 'https://www.instagram.com/tempsens/', icon: instagramIcon },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/tempsens-instruments-i-pvt.-ltd.', icon: linkedinIcon },
  { label: 'X', href: 'https://x.com/Tempsens', icon: xIcon },
  { label: 'Facebook', href: 'https://www.facebook.com/tempsens/?checkpoint_src=any', icon: facebookIcon },
  { label: 'YouTube', href: 'https://www.youtube.com/@TempsensInstruments', icon: youtubeIcon },
];

function SocialLinks() { return <div className="social-links" aria-label="Tempsens social media">{socialLinks.map((social) => <a key={social.label} href={social.href} aria-label={social.label} title={social.label}><img src={social.icon.src} alt="" /></a>)}</div>; }

function FooterColumn({ title, links }) { return <div className="footer-column"><h3>{title}</h3>{links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}</div>; }

export default function App() {
  const [dark, setDark] = useState(false);
  const [themePreference, setThemePreference] = useState('system');
  const [themeReady, setThemeReady] = useState(false);
  const [formState, setFormState] = useState({ module: '', status: 'idle' });
  const [filter, setFilter] = useState('All');
  const [formsHighlighted, setFormsHighlighted] = useState(false);
  const filteredModules = filter === 'All' ? modules : modules.filter((item) => item.type === filter);

  function raiseTicket() {
    const formsSection = document.getElementById('forms-section');
    formsSection?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFormsHighlighted(true);
    window.setTimeout(() => setFormsHighlighted(false), 1600);
  }

  function openFaq() {
    document.getElementById('faq-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  useEffect(() => { const saved = window.localStorage.getItem('tempsens-theme-preference'); const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches; if (saved === 'dark' || saved === 'light') { setThemePreference(saved); setDark(saved === 'dark'); } else setDark(prefersDark); setThemeReady(true); }, []);
  useEffect(() => { if (themeReady) document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark, themeReady]);
  useEffect(() => { if (!themeReady || themePreference !== 'system') return undefined; const media = window.matchMedia('(prefers-color-scheme: dark)'); const update = (event) => setDark(event.matches); media.addEventListener('change', update); return () => media.removeEventListener('change', update); }, [themePreference, themeReady]);
  useEffect(() => { const prevent = (event) => event.preventDefault(); const keydown = (event) => { if ((event.ctrlKey || event.metaKey) && ['c', 'x', 'insert'].includes(event.key.toLowerCase())) event.preventDefault(); }; document.addEventListener('copy', prevent); document.addEventListener('cut', prevent); document.addEventListener('contextmenu', prevent); document.addEventListener('dragstart', prevent); document.addEventListener('keydown', keydown); return () => { document.removeEventListener('copy', prevent); document.removeEventListener('cut', prevent); document.removeEventListener('contextmenu', prevent); document.removeEventListener('dragstart', prevent); document.removeEventListener('keydown', keydown); }; }, []);

  function toggleTheme() { const next = !dark; setDark(next); setThemePreference(next ? 'dark' : 'light'); window.localStorage.setItem('tempsens-theme-preference', next ? 'dark' : 'light'); }
  function handleModuleSelect(item) { setFormState({ module: item.title, status: 'loading' }); window.location.assign(`/forms/${item.slug}`); }

  return <div className="app-shell">
    <PortalNav dark={dark} onToggle={toggleTheme} />
    <main className="main-content"><section className="intro"><p className="eyebrow">IT SERVICE DESK <span /> 01</p><h1>Welcome back</h1><p className="intro__copy">Your single starting point for IT, SAP, hardware, software, and network support forms.</p><button className="raise-ticket" type="button" onClick={raiseTicket}><Plus size={17} /> Raise a ticket</button></section>
      <section className="notice-grid" aria-label="Security and FAQ notices"><article className="notice-card" id="security-notice"><p className="eyebrow">SECURITY NOTICE <span /></p><p>Never provide passwords, MFA codes, SAP credentials, API keys, or authentication tokens in a service request.</p></article><article className="notice-card notice-card--faq"><p className="eyebrow">HAVE A QUESTION? <span /></p><p>Find quick answers about using the service forms and contacting IT Operations.</p><button className="faq-button" type="button" onClick={openFaq}>Open FAQ <ArrowDown size={15} /></button></article></section>
      <section className={`modules ${formsHighlighted ? 'forms-highlighted' : ''}`} id="forms-section" aria-labelledby="modules-title"><div className="section-heading"><h2 id="modules-title">Find the right form</h2><span className="section-heading__line" /><span className="module-count">{filteredModules.length} available</span></div><div className="filter-row"><span className="filter-label">Filter by type</span><div className="filter-options">{filterOptions.map((option) => <button className={`filter-button ${filter === option ? 'is-active' : ''}`} key={option} type="button" onClick={() => setFilter(option)}>{option}</button>)}</div></div>{filteredModules.length ? <div className="module-grid">{filteredModules.map((item) => <ModuleCard key={item.number} item={item} onSelect={handleModuleSelect} isLoading={formState.module === item.title && formState.status === 'loading'} />)}</div> : <div className="empty-filter"><p>No {filter.toLowerCase()} forms are available yet.</p><span>Contact IT Operations to request a new service form.</span></div>}<p className={`status-message status-message--${formState.status}`} role="status" aria-live="polite">{formState.status === 'success' && `${formState.module} opened in a new tab.`}{formState.status === 'unconfigured' && `${formState.module} is not configured yet. Contact IT Operations for access.`}</p></section>
      <section className="support-areas"><div className="section-heading"><h2>IT support coverage</h2><span className="section-heading__line" /><span className="module-count">04 areas</span></div><div className="support-area-grid">{supportAreas.map((area) => { const Icon = area.icon; return <article className="support-area" key={area.title}><Icon size={22} /><div><h3>{area.title}</h3><p>{area.description}</p></div></article>; })}</div></section>
      <section className="explanations" id="more-info"><div className="section-heading"><h2>What each form does</h2><span className="section-heading__line" /></div><div className="explanation-grid">{modules.map((item) => <article className="explanation" key={item.number}><span className="explanation__number">{item.number}</span><h3>{item.title}</h3><p>{item.explanation}</p></article>)}</div></section>
      <section className="faq-section" id="faq-section" aria-labelledby="faq-title"><div className="section-heading"><h2 id="faq-title">Frequently asked questions</h2><span className="section-heading__line" /><span className="module-count">05 answers</span></div><div className="faq-list">{faqs.map((faq, index) => <details className="faq-item" key={faq.question}><summary><span>{String(index + 1).padStart(2, '0')}</span>{faq.question}<ArrowDown size={16} /></summary><p>{faq.answer}</p></details>)}</div></section>
      <section className="privacy-note" id="privacy-notice"><p className="eyebrow">PRIVACY NOTICE <span /></p><h2>A navigation layer for company services.</h2><p>This portal directs you to approved service forms. Linked forms and company systems may process request information under applicable company privacy, security, access, and retention policies.</p></section></main>
    <footer className="footer">
      <div className="footer__main">
        <div className="footer__contact">
          <p className="eyebrow">NEED HELP <span /></p>
          <h2>Connect with IT operations.</h2>
          <p>For queries or complaints, contact <a href="mailto:it-ops@tempsens.com">it-ops@tempsens.com</a>.</p>
          <p className="footer__owner">Application owner: <strong>Gaurav Singh Bhati</strong></p>
          <a className="footer__mail-link" href="mailto:it-ops@tempsens.com"><Mail size={15} /> Email IT Operations</a>
          <SocialLinks />
        </div>
        <div className="footer__company">
          <h2>Tempsens Instruments</h2>
          <p>We are a thermal engineering and specialized cable manufacturer established in 1990. Our products include contact and infrared temperature sensors, specialized cables and conductors, electrical heaters, furnaces, and calibrators.</p>
          <p>Together with our joint ventures and subsidiaries, we operate 15 manufacturing units around the world.</p>
          <p><strong>Exported to more than 80 countries between April 2023 and March 2026.</strong></p>
        </div>
      </div>
      <div className="footer__links">
        <FooterColumn title="Categories" links={[{ label: 'Temperature Sensing Solutions', href: 'https://tempsens.com/ct/temperature-sensing-solutions/' }, { label: 'Electrical Heating Solutions', href: 'https://tempsens.com/ct/industrial-heaters/' }, { label: 'Specialised Cables', href: 'https://tempsens.com/ct/cables/' }]} />
        <FooterColumn title="Industries" links={[{ label: 'Steel', href: 'https://tempsens.com/industry/steel-industry/' }, { label: 'Power', href: 'https://tempsens.com/industry/power-industry/' }, { label: 'Pharmaceutical', href: 'https://tempsens.com/industry/pharmaceutical-industry/' }]} />
        <FooterColumn title="Company" links={[{ label: 'About', href: 'https://tempsens.com/about-us/' }, { label: 'Contact Us', href: 'https://tempsens.com/contact-us/' }, { label: 'Privacy Notice', href: '#privacy-notice' }, { label: 'Security Notice', href: '#security-notice' }, { label: 'enquiry@tempsens.com', href: 'mailto:enquiry@tempsens.com' }]} />
      </div>
      <div className="footer__bottom"><span>© 2026 Tempsens Instruments</span><span>Static operations hub <ArrowUpRight size={13} /></span></div>
    </footer>
    <button className="scroll-more" type="button" onClick={() => document.getElementById('more-info')?.scrollIntoView({ behavior: 'smooth' })} aria-label="Scroll down for more information"><span>More info</span><ArrowDown size={17} /></button>
  </div>;
}
