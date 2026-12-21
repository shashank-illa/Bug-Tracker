import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';

export default function LoginPage() {
  const { login } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard', { replace: true });
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'We could not sign you in. Check your details and try again.';
      notify('error', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-scene">
      <section className="login-aside" aria-label="Tracework product introduction">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true"><ShieldCheck size={21} /></span>
          <span className="brand-copy">
            <span className="brand-title" style={{ color: '#fff' }}>Tracework</span>
            <span className="brand-caption" style={{ color: 'rgba(230,238,250,.58)' }}>Quality workspace</span>
          </span>
        </div>
        <div>
          <span className="topbar-status" style={{ borderColor: 'rgba(255,255,255,.15)', background: 'rgba(255,255,255,.08)', color: '#dce8f8' }}>
            <span className="status-dot" /> TEST MANAGEMENT, MADE CLEAR
          </span>
          <h1>Ship with<br />confidence.</h1>
          <p className="login-aside-copy">
            Keep bugs, test cases, and release workflows connected in one calm, collaborative workspace.
          </p>
        </div>
        <div>
          <div className="flex flex-wrap gap-4 mb-5 text-xs" style={{ color: 'rgba(235,242,252,.8)' }}>
            <span className="inline-flex items-center gap-2"><CheckCircle2 size={15} /> Clear ownership</span>
            <span className="inline-flex items-center gap-2"><CheckCircle2 size={15} /> Visible progress</span>
          </div>
          <div className="login-aside-foot">A focused workspace for teams who care about quality.</div>
        </div>
      </section>

      <section className="login-panel-wrap">
        <div className="login-panel">
          <div className="page-eyebrow">Welcome back</div>
          <h2>Sign in to your workspace</h2>
          <p className="login-subtitle">Use your team account to continue to Tracework.</p>
          <form onSubmit={onSubmit} aria-label="Sign in">
            <label className="login-field">
              Email address
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                data-testid="login-email"
              />
            </label>
            <label className="login-field">
              Password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                data-testid="login-password"
              />
            </label>
            <button type="submit" disabled={submitting} className="login-submit inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 disabled:opacity-60" data-testid="login-submit">
              {submitting ? 'Signing in…' : 'Continue'}
              {!submitting && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </form>
          <p className="mt-7 text-center text-xs text-slate-400">
            Access is managed by your Tracework administrator.
          </p>
        </div>
      </section>
    </div>
  );
}
