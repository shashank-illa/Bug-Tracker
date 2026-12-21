import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/api/auth/change-password', { currentPassword, newPassword });
      notify('success', 'Password changed. Sign in again with your new password.');
      await logout();
      navigate('/login', { replace: true });
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Password could not be changed.');
    } finally {
      setSubmitting(false);
    }
  };

  const initials = user?.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="page-stack" data-testid="profile-page">
      <header className="page-header">
        <div><div className="page-eyebrow">Personal preferences</div><h1 className="page-title">Account settings</h1><p className="page-description">Manage your profile and account security.</p></div>
      </header>

      <div className="profile-layout">
        <section className="panel profile-card">
          <div className="profile-identity">
            <span className="profile-avatar">{initials || <UserRound size={23} />}</span>
            <div><h2>{user?.name}</h2><p>{user?.email}</p></div>
          </div>
          <div className="profile-details">
            <div><span>Account role</span><strong>{user?.role === 'ADMIN' ? 'Administrator' : user?.role === 'QA' ? 'Quality analyst' : 'Developer'}</strong></div>
            <div><span>Account status</span><strong className="profile-active"><i /> Active</strong></div>
            <div><span>Access</span><strong>{user?.role === 'ADMIN' ? 'Workspace-wide' : 'Assigned projects'}</strong></div>
          </div>
        </section>

        <section className="panel password-panel">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><KeyRound size={18} /></span>
            <div><h2 className="panel-title">Change password</h2><p className="mt-1 text-xs leading-relaxed text-slate-400">Choose a unique password with at least 8 characters. You’ll be asked to sign in again.</p></div>
          </div>
          <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
            <label className="field-label">Current password
              <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} data-testid="current-password" />
            </label>
            <label className="field-label">New password
              <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} data-testid="new-password" />
            </label>
            <div className="security-hint"><ShieldCheck size={15} /> Existing sessions will be signed out after the password changes.</div>
            <button type="submit" disabled={submitting} className="w-fit rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" data-testid="change-password-submit">{submitting ? 'Updating password…' : 'Update password'}</button>
          </form>
        </section>
      </div>
    </div>
  );
}
