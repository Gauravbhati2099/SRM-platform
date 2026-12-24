import { LoginPage } from '../../src/AuthGate';

export const metadata = {
  title: 'Sign in',
  description: 'Sign in to OrbitDesk with your organization’s Microsoft account.',
};

export default function Login() {
  return <LoginPage />;
}