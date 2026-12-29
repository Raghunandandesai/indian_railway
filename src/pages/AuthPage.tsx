import { useState, type FormEvent } from 'react';
import { ShieldAlert, UserCheck, UserPlus, LogIn } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PassengerPublic } from '../shared/types';

export function AuthPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const { navigate, loginSuccess, switchDemoPassenger } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  // Login fields
  const [identifier, setIdentifier] = useState('RS-PASS-1001');
  const [loginPassword, setLoginPassword] = useState('RailSaathi@2026');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!identifier.trim() || !loginPassword) {
      setError('Please enter your RailSaathi Passenger ID or Email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password: loginPassword }),
      });
      const data = (await res.json()) as { passenger?: PassengerPublic; token?: string; error?: string };
      if (!res.ok || !data.passenger || !data.token) {
        setError(data.error ?? 'Login failed.');
        return;
      }
      loginSuccess(data.passenger, data.token);
      navigate('dashboard');
    } catch {
      setError('Network error during login.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (phone.trim().length < 8) {
      setError('Please enter a valid mobile number.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/passengers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password: regPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as {
        passenger?: PassengerPublic;
        token?: string;
        error?: string;
        notice?: string;
      };
      if (!res.ok || !data.passenger || !data.token) {
        setError(data.error ?? 'Registration failed.');
        return;
      }
      loginSuccess(data.passenger, data.token);
      setSuccessMsg(`Generated unique Passenger ID: ${data.passenger.passengerId}`);
      navigate('dashboard');
    } catch {
      setError('Network error during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (pid: string) => {
    setError('');
    setSubmitting(true);
    try {
      await switchDemoPassenger(pid);
      navigate('dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto w-full px-4 lg:px-8 py-10">
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Main Auth Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 lg:p-8 shadow-sm">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 ${
                mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-4 h-4" /> Passenger Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 ${
                mode === 'register' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-4 h-4" /> Register Account
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              {successMsg}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to Rail Saathi</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Enter your RailSaathi Passenger ID (e.g., <span className="font-mono-tabular">RS-PASS-1001</span>) or registered email.
                </p>
              </div>

              <div>
                <label htmlFor="login-identifier" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Passenger ID or Email Address
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="RS-PASS-1001 or aarav.sharma@railsaathi.demo"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">Create Passenger Account</h1>
                <p className="text-sm text-slate-600 mt-1">
                  A unique RailSaathi Passenger ID (<span className="font-mono-tabular">RS-PASS-XXXX</span>) is generated automatically upon registration.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Riya Verma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-id-preview" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Passenger ID (Auto-Generated)
                  </label>
                  <input
                    id="reg-id-preview"
                    type="text"
                    readOnly
                    value="Auto-assigned (RS-PASS-1011+)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="riya@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91-9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-pass" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Register & Generate Passenger ID'}
              </button>
            </form>
          )}

          <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 leading-relaxed">
              <strong>Identity Distinction Notice:</strong> A RailSaathi Passenger ID (<span className="font-mono-tabular">RS-PASS-XXXX</span>) is an application-generated identifier for demonstration workflows. It does <strong>not</strong> prove official government identity or replace official railway verification documents.
            </p>
          </div>
        </div>

        {/* Demo Accounts Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-blue-700">
            <UserCheck className="w-5 h-5" />
            <h2 className="font-display text-lg font-bold text-slate-900">Academic Demo Accounts</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Use these clearly labelled fictional demonstration accounts to test passenger verification, mutual seat swapping, and admin oversight end-to-end.
          </p>

          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-sky-50/60">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-display font-bold text-slate-900 text-sm">Aarav Sharma (Passenger A)</p>
                  <p className="text-xs text-slate-600 font-mono-tabular mt-0.5">
                    RS-PASS-1001 · Train 12627 · S3 / Berth 42 (Middle)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => quickLogin('RS-PASS-1001')}
                  className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
                >
                  Use Aarav Account
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-emerald-50/60">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-display font-bold text-slate-900 text-sm">Mohammed Suhaan (Passenger B)</p>
                  <p className="text-xs text-slate-600 font-mono-tabular mt-0.5">
                    RS-PASS-1002 · Train 12627 · S3 / Berth 38 (Lower)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => quickLogin('RS-PASS-1002')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap"
                >
                  Use Suhaan Account
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-violet-50/60">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-display font-bold text-slate-900 text-sm">Priya Nair (Admin Role)</p>
                  <p className="text-xs text-slate-600 font-mono-tabular mt-0.5">
                    RS-PASS-1010 · Platform Oversight
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => quickLogin('RS-PASS-1010')}
                  className="px-3 py-1.5 rounded-lg bg-violet-700 text-white text-xs font-semibold hover:bg-violet-800 whitespace-nowrap"
                >
                  Use Admin
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
