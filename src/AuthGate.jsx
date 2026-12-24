'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import {
  clearAccessToken,
  getAccessToken,
  getCurrentUser,
  loginWithPassword,
  saveAccessToken,
} from './requestStore';

const UserContext = createContext(null);

export function useCurrentUser() {
  return useContext(UserContext);
}

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!getAccessToken()) return undefined;
    let active = true;
    getCurrentUser()
      .then(() => { if (active) window.location.replace('/'); })
      .catch(() => clearAccessToken());
    return () => { active = false; };
  }, []);

  async function signIn(event) {
    event.preventDefault();
    setIsSigningIn(true);
    setStatus('Checking your account...');
    try {
      const session = await loginWithPassword(username.trim(), password);
      saveAccessToken(session.accessToken);
      setPassword('');
      window.location.replace('/');
    } catch (error) {
      setStatus(error.message || 'Sign-in failed. Check your username and password.');
      setIsSigningIn(false);
    }
  }

  return <main className="login-shell">
    <section className="login-panel" aria-labelledby="login-title">
      <div className="login-logo" aria-label="OrbitDesk">Orbit<span>Desk</span></div>
      <p className="eyebrow">IT SERVICE DESK <span /></p>
      <h1 id="login-title">Sign in to continue.</h1>
      <p className="login-copy">Use the username and password assigned to your test identity.</p>
      <form className="password-login-form" onSubmit={signIn}>
        <label htmlFor="login-username">Username or test ID</label>
        <input
          id="login-username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <label htmlFor="login-password">Password</label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button className="login-submit" type="submit" disabled={isSigningIn}>
          <span className="login-button-lock"><LockKeyhole size={17} /></span>
          <span>{isSigningIn ? 'Signing in...' : 'Sign in'}</span>
          <ArrowRight size={17} />
        </button>
      </form>
      <p className="login-domain"><LockKeyhole size={14} /> Passwords are verified by the service and never saved to browser storage.</p>
      {status && <p className="login-status" role="alert">{status}</p>}
    </section>
  </main>;
}

export default function AuthGate({ children }) {
  const [state, setState] = useState('loading');
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (!token) {
      window.location.replace('/login');
      return () => { active = false; };
    }

    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser({ ...currentUser, source: 'password' });
          setState('authenticated');
        }
      })
      .catch(() => {
        clearAccessToken();
        window.location.replace('/login');
      });

    return () => { active = false; };
  }, []);

  function signOut() {
    clearAccessToken();
    window.location.replace('/login');
  }

  if (state === 'authenticated') {
    return <UserContext.Provider value={user ? { ...user, signOut } : null}>{children}</UserContext.Provider>;
  }
  return <main className="auth-loading" aria-live="polite">Checking your account...</main>;
}
