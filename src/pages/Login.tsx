import { useState, useEffect } from 'react';
import { Droplet, Loader2, Mail, Lock, User, AtSign, KeyRound, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

type View = 'auth' | 'forgot' | 'reset' | 'reset-done';

export default function Login() {
  const { signIn, signUp, resetPassword, updatePassword, clearPasswordRecovery, passwordRecovery } = useAuth();

  const finishRecovery = async () => {
    clearPasswordRecovery();
    await supabase.auth.signOut();
  };
  const [view, setView] = useState<View>('auth');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (passwordRecovery) setView('reset');
  }, [passwordRecovery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = mode === 'signin'
      ? await signIn(email, password)
      : await signUp(email, password, fullName, username);
    if (result.error) setError(result.error);
    setLoading(false);
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await resetPassword(email);
    if (result.error) setError(result.error);
    else setResetSent(true);
    setLoading(false);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError('');
    const result = await updatePassword(password);
    if (result.error) setError(result.error);
    else setView('reset-done');
    setLoading(false);
  };

  const cardHeader = (icon: React.ReactNode, title: string, subtitle: string) => (
    <div className="text-center mb-6">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 shadow-gold mb-3">
        {icon}
      </div>
      <h2 className="text-xl font-serif font-semibold text-gold-300 embossed-text">{title}</h2>
      <p className="text-sm text-ink-300 mt-1">{subtitle}</p>
    </div>
  );

  if (view === 'forgot') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="card p-6">
            {resetSent ? (
              <>
                {cardHeader(
                  <CheckCircle2 className="w-6 h-6 text-ink-900" />,
                  'Check your email',
                  `We sent a password reset link to ${email}`
                )}
                <div className="space-y-3">
                  <p className="text-sm text-ink-300 text-center leading-relaxed">
                    Open the link in the email to choose a new password. The link expires shortly, so use it soon.
                  </p>
                  <button
                    onClick={() => { setView('auth'); setResetSent(false); }}
                    className="btn-gold w-full flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Sign In
                  </button>
                  <button
                    onClick={() => setResetSent(false)}
                    className="w-full text-xs text-ink-400 hover:text-gold-300 transition-colors"
                  >
                    Didn't get it? Try again
                  </button>
                </div>
              </>
            ) : (
              <>
                {cardHeader(
                  <KeyRound className="w-6 h-6 text-ink-900" />,
                  'Reset password',
                  'Enter your email and we\u2019ll send you a reset link'
                )}
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div>
                    <label className="label">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                      <input
                        type="email"
                        className="input-field pl-10"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>
                  {error && <p className="text-sm text-red-400">{error}</p>}
                  <button type="submit" disabled={loading} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    Send Reset Link
                  </button>
                  <button
                    type="button"
                    onClick={() => { setView('auth'); setError(''); }}
                    className="w-full text-xs text-ink-400 hover:text-gold-300 transition-colors flex items-center justify-center gap-1"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Back to Sign In
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'reset' || view === 'reset-done') {
    if (view === 'reset-done') {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="w-full max-w-md">
            <div className="card p-6">
              {cardHeader(
                <CheckCircle2 className="w-6 h-6 text-ink-900" />,
                'Password updated',
                'Your new password is ready to use'
              )}
              <button
                onClick={async () => {
                  await finishRecovery();
                  setView('auth');
                  setPassword('');
                  setConfirmPassword('');
                }}
                className="btn-gold w-full"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="card p-6">
            {cardHeader(
              <Lock className="w-6 h-6 text-ink-900" />,
              'Create a new password',
              'Choose a password of at least 6 characters'
            )}
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label className="label">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                  <input
                    type="password"
                    className="input-field pl-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div>
                <label className="label">Confirm New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                  <input
                    type="password"
                    className="input-field pl-10"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    placeholder="••••••••"
                  />
                </div>
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <button type="submit" disabled={loading} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Save New Password
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 shadow-gold-lg mb-4">
            <Droplet className="w-8 h-8 text-ink-900" fill="currentColor" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-gold-300 embossed-text">BLOODLINE</h1>
          <p className="text-sm text-ink-300 mt-1">{mode === 'signin' ? 'Welcome back' : 'Join the community'}</p>
        </div>

        <div className="card p-6">
          <div className="flex gap-2 mb-6 p-1 bg-ink-700/60 rounded-xl">
            <button
              onClick={() => setMode('signin')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${mode === 'signin' ? 'bg-gold-500 text-ink-900' : 'text-ink-300'}`}
            >
              Sign In
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${mode === 'signup' ? 'bg-gold-500 text-ink-900' : 'text-ink-300'}`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="label">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                    <input className="input-field pl-10" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Jane Doe" />
                  </div>
                </div>
                <div>
                  <label className="label">Username</label>
                  <div className="relative">
                    <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                    <input className="input-field pl-10" value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="janedoe" />
                  </div>
                </div>
              </>
            )}
            <div>
              <label className="label">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                <input type="email" className="input-field pl-10" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label">Password</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => { setView('forgot'); setError(''); setEmail(''); }}
                    className="text-xs text-ink-400 hover:text-gold-300 transition-colors mb-1"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-500" />
                <input type="password" className="input-field pl-10" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} placeholder="••••••••" />
              </div>
            </div>

            {error && <p className="text-sm text-red-400">{error}</p>}

            <button type="submit" disabled={loading} className="btn-gold w-full flex items-center justify-center gap-2 disabled:opacity-50">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
