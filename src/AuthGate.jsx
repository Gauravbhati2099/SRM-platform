'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { PublicClientApplication } from '@azure/msal-browser';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import logo from './wnix-logo.png';
import { getTestUsersFromApi, getUserByEmailFromApi, getUserFromApi } from './requestStore';

const allowedDomain = '@tempsens.com';
const testSessionKey = 'tempsens-test-user-id';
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
  const [testUsers, setTestUsers] = useState([]);
  const [selectedTestId, setSelectedTestId] = useState('');
  const devBypass = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true';
  // Local test authentication is intentionally isolated from Microsoft auth.
  // This also prevents placeholder Azure values in .env from triggering MSAL.
  const configured = !devBypass && Boolean(
    process.env.NEXT_PUBLIC_AZURE_CLIENT_ID
    && process.env.NEXT_PUBLIC_AZURE_TENANT_ID,
  );

  useEffect(() => {
    if (!devBypass) return undefined;
    setSelectedTestId(window.localStorage.getItem(testSessionKey) || process.env.NEXT_PUBLIC_TEST_USER_ID || 'TEST-001');
    getTestUsersFromApi()
      .then(setTestUsers)
      .catch(() => setStatus('Test identities could not be loaded. Start the identity service and try again.'));
    return undefined;
  }, [devBypass]);

  useEffect(() => {
    if (!configured) return undefined;
    let active = true;
    const msal = new PublicClientApplication(getMsalConfig());

    async function completeSignIn() {
      await msal.initialize();
      await msal.handleRedirectPromise();
      let account = msal.getAllAccounts()[0];
      if (!account) {
        try { await msal.ssoSilent({ scopes: ['openid', 'profile', 'email'] }); account = msal.getAllAccounts()[0]; } catch { /* Redirect sign-in remains available. */ }
      }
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
      setIsSigningIn(true);
      setStatus('Checking test identity...');
      try {
        // A localStorage value is not authentication: re-check the selected
        // development identity before allowing the local test session.
        await getUserFromApi(selectedTestId);
        window.localStorage.setItem(testSessionKey, selectedTestId);
        window.location.replace('/');
      } catch {
        window.localStorage.removeItem(testSessionKey);
        setStatus('That test identity is no longer available. Choose another account.');
        setIsSigningIn(false);
      }
      return;
    }

    if (!configured) {
      setStatus('Microsoft sign-in is not configured for this deployment.');
      return;
    }

    setIsSigningIn(true);
    setStatus('Opening Microsoft sign-in...');
    try {
      const msal = new PublicClientApplication(getMsalConfig());
      await msal.initialize();
      try {
        const silentResult = await msal.ssoSilent({ scopes: ['openid', 'profile', 'email'] });
        if (isAllowedAccount(silentResult.account)) { window.location.replace('/'); return; }
      } catch { /* Redirect is the fallback when no Microsoft session is available. */ }
      await msal.loginRedirect({ scopes: ['openid', 'profile', 'email'], prompt: 'select_account' });
    } catch {
      setStatus('Microsoft sign-in could not be started. Check the Entra app registration and redirect URI, then try again.');
      setIsSigningIn(false);
    }
  }

  return <main className="login-shell">
    <section className="login-panel" aria-labelledby="login-title">
      <img className="login-logo" src={logo.src} alt="Tempsens" />
      <p className="eyebrow">IT SERVICE DESK <span /></p>
      <h1 id="login-title">Sign in to continue.</h1>
      <p className="login-copy">Use your Tempsens Microsoft account to access internal service forms and support resources.</p>
      {devBypass && <div className="test-user-picker" role="group" aria-labelledby="test-user-title">
        <span id="test-user-title">Choose an account</span>
        <p>Development identities only. No password is used or stored.</p>
        <div className="test-user-list">
          {testUsers.map((testUser) => <label className={`test-user-option${selectedTestId === testUser.testId ? ' is-selected' : ''}`} key={testUser.testId}>
            <input type="radio" name="test-user" value={testUser.testId} checked={selectedTestId === testUser.testId} onChange={(event) => setSelectedTestId(event.target.value)} />
            <span className="test-user-avatar" aria-hidden="true">{(testUser.displayName || testUser.testId).slice(0, 1).toUpperCase()}</span>
            <span><strong>{testUser.displayName}</strong><small>{testUser.email} · {testUser.testId}</small></span>
          </label>)}
        </div>
      </div>}
      <button className="microsoft-button" type="button" onClick={signIn} disabled={isSigningIn || (devBypass && !selectedTestId)}>
        <MicrosoftMark />
        <span>{isSigningIn ? 'Connecting...' : devBypass ? 'Continue' : 'Sign in with Microsoft'}</span>
        <ArrowRight size={17} />
      </button>
      <p className="login-domain"><LockKeyhole size={14} /> {devBypass ? 'Available only in local development.' : <>Only <strong>@tempsens.com</strong> accounts are permitted.</>}</p>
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
      const testId = window.localStorage.getItem(testSessionKey);
      if (!testId) {
        window.location.replace('/login');
        return () => { active = false; };
      }
      getUserFromApi(testId)
        .then((testUser) => { if (active) { setUser({ ...testUser, source: 'test' }); setState('authenticated'); } })
        .catch(() => {
          window.localStorage.removeItem(testSessionKey);
          window.location.replace('/login');
        });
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
      let account = msal.getAllAccounts()[0];
      if (!account) {
        try { const silentResult = await msal.ssoSilent({ scopes: ['openid', 'profile', 'email'] }); account = silentResult.account; } catch { /* Login page handles the interactive fallback. */ }
      }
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
    if (devBypass) { window.localStorage.removeItem(testSessionKey); window.location.replace('/login'); return; }
    const msal = new PublicClientApplication(getMsalConfig());
    await msal.initialize();
    await msal.logoutRedirect({ account: msal.getAllAccounts()[0], postLogoutRedirectUri: '/login' });
  }

  if (state === 'authenticated') return <UserContext.Provider value={user ? { ...user, signOut } : null}>{children}</UserContext.Provider>;
  return <main className="auth-loading" aria-live="polite">Checking your Tempsens account...</main>;
}
