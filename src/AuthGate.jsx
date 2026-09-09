'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { PublicClientApplication } from '@azure/msal-browser';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import logo from './wnix-logo.png';
import { getUserByEmailFromApi, getUserFromApi } from './requestStore';

const allowedDomain = '@tempsens.com';
const UserContext = createContext(null);

export function useCurrentUser() { return useContext(UserContext); }

function getMsalConfig() {
  return {
    auth: {
      clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID || '',
      authority: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID || 'common'}`,
      redirectUri: typeof window === 'undefined' ? '/' : `${window.location.origin}/login`,
    },
    cache: { cacheLocation: 'sessionStorage', storeAuthStateInCookie: false },
  };
}

function isAllowedAccount(account) {
  return account?.username?.toLowerCase().endsWith(allowedDomain);
}

function MicrosoftMark() {
  return <span className="microsoft-mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

export function LoginPage({ message = '' }) {
  const [status, setStatus] = useState(message);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const configured = Boolean(process.env.NEXT_PUBLIC_AZURE_CLIENT_ID && process.env.NEXT_PUBLIC_AZURE_TENANT_ID);
  const devBypass = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';

  useEffect(() => {
    if (!configured) return undefined;
    let active = true;
    const msal = new PublicClientApplication(getMsalConfig());

    async function completeSignIn() {
      await msal.initialize();
      await msal.handleRedirectPromise();
      const account = msal.getAllAccounts()[0];
      if (isAllowedAccount(account)) {
        window.location.replace('/');
      } else if (account) {
        await msal.logoutRedirect({ account, postLogoutRedirectUri: '/login' });
      } else if (active) {
        setStatus('Sign-in was not completed. Please use your @tempsens.com account.');
      }
    }

    completeSignIn().catch(() => { if (active) setStatus('Microsoft sign-in could not be completed. Please try again.'); });
    return () => { active = false; };
  }, [configured]);

  async function signIn() {
    if (devBypass) {
      window.location.replace('/');
      return;
    }

    if (!configured) {
      setStatus('Microsoft sign-in is not configured for this deployment.');
      return;
    }

    setIsSigningIn(true);
    setStatus('Opening Microsoft sign-in...');
    const msal = new PublicClientApplication(getMsalConfig());
    await msal.initialize();
    await msal.loginRedirect({ scopes: ['openid', 'profile', 'email'], prompt: 'select_account' });
  }

  return <main className="login-shell">
    <section className="login-panel" aria-labelledby="login-title">
      <img className="login-logo" src={logo.src} alt="Tempsens" />
      <p className="eyebrow">IT SERVICE DESK <span /></p>
      <h1 id="login-title">Sign in to continue.</h1>
      <p className="login-copy">Use your Tempsens Microsoft account to access internal service forms and support resources.</p>
      <button className="microsoft-button" type="button" onClick={signIn} disabled={isSigningIn}>
        <MicrosoftMark />
        <span>{isSigningIn ? 'Connecting...' : devBypass ? 'Enter test portal' : 'Sign in with Microsoft'}</span>
        <ArrowRight size={17} />
      </button>
      <p className="login-domain"><LockKeyhole size={14} /> Only <strong>@tempsens.com</strong> accounts are permitted.</p>
      {status && <p className="login-status" role="alert">{status}</p>}
    </section>
  </main>;
}

export default function AuthGate({ children }) {
  const [state, setState] = useState('loading');
  const [user, setUser] = useState(null);
  const devBypass = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';

  useEffect(() => {
    let active = true;
    if (devBypass) {
      const testId = process.env.NEXT_PUBLIC_TEST_USER_ID || 'TEST-004';
      getUserFromApi(testId).then((testUser) => { if (active) { setUser({ ...testUser, source: 'test' }); setState('authenticated'); } }).catch(() => { if (active) { setUser({ testId, displayName: 'Test user', email: 'test@tempsens.com', roles: [], permissions: [], source: 'test' }); setState('authenticated'); } });
      return () => { active = false; };
    }
    const msal = new PublicClientApplication(getMsalConfig());

    async function checkSession() {
      if (!process.env.NEXT_PUBLIC_AZURE_CLIENT_ID || !process.env.NEXT_PUBLIC_AZURE_TENANT_ID) {
        window.location.replace('/login');
        return;
      }

      await msal.initialize();
      await msal.handleRedirectPromise();
      const account = msal.getAllAccounts()[0];
      if (isAllowedAccount(account)) {
        const accountUser = { id: account.localAccountId, displayName: account.name || account.username, email: account.username, roles: [], permissions: [], source: 'microsoft' };
        if (active) setUser(accountUser);
        getUserByEmailFromApi(account.username).then((profile) => { if (active) setUser({ ...accountUser, ...profile, source: 'microsoft' }); }).catch(() => {});
        if (active) setState('authenticated');
        return;
      }

      if (account) await msal.logoutRedirect({ account, postLogoutRedirectUri: '/login' });
      else window.location.replace('/login');
    }

    checkSession().catch(() => window.location.replace('/login'));
    return () => { active = false; };
  }, [devBypass]);

  async function signOut() {
    if (devBypass) { window.location.replace('/login'); return; }
    const msal = new PublicClientApplication(getMsalConfig());
    await msal.initialize();
    await msal.logoutRedirect({ account: msal.getAllAccounts()[0], postLogoutRedirectUri: '/login' });
  }

  if (state === 'authenticated') return <UserContext.Provider value={user ? { ...user, signOut } : null}>{children}</UserContext.Provider>;
  return <main className="auth-loading" aria-live="polite">Checking your Tempsens account...</main>;
}