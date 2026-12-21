import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, UserPlus, UsersRound, X } from 'lucide-react';
import { api } from '../lib/api';
import { useFeedback } from '../context/FeedbackContext';

interface UserRow {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'DEV' | 'QA';
  isActive: boolean;
  projects: Array<{ id: number; name: string; projectKey: string }>;
}

interface ProjectOption {
  id: number;
  name: string;
  projectKey: string;
}

export default function UsersAccessPage() {
  const { notify } = useFeedback();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'DEV' | 'QA' | 'ADMIN'>('DEV');
  const [creating, setCreating] = useState(false);
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const load = async () => {
    try {
      const [usersResponse, projectsResponse] = await Promise.all([
        api.get<{ users: UserRow[] }>('/api/users'),
        api.get<{ projects: ProjectOption[] }>('/api/projects'),
      ]);
      setUsers(usersResponse.data.users);
      setProjects(projectsResponse.data.projects);
      setLoadError(null);
    } catch {
      setLoadError('People and project access could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<{ users: UserRow[] }>('/api/users'),
      api.get<{ projects: ProjectOption[] }>('/api/projects'),
    ])
      .then(([usersResponse, projectsResponse]) => {
        if (!active) return;
        setUsers(usersResponse.data.users);
        setProjects(projectsResponse.data.projects);
        setLoadError(null);
      })
      .catch(() => {
        if (active) setLoadError('People and project access could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!resetTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setResetTarget(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetTarget]);

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    try {
      await api.post('/api/users', { name, email, password, role });
      notify('success', `Account for ${name} has been created.`);
      setName('');
      setEmail('');
      setPassword('');
      await load();
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Account could not be created.');
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (target: UserRow) => {
    try {
      await api.patch(`/api/users/${target.id}`, { isActive: !target.isActive });
      notify('success', `${target.name} is now ${target.isActive ? 'inactive' : 'active'}.`);
      await load();
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Account status could not be updated.');
    }
  };

  const resetPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    try {
      await api.post(`/api/users/${resetTarget.id}/reset-password`, { newPassword });
      notify('success', `Password reset for ${resetTarget.email}. Their existing sessions have been revoked.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Password could not be reset.');
    } finally {
      setResetting(false);
    }
  };

  const toggleProjectMembership = async (target: UserRow, projectId: number) => {
    const current = new Set(target.projects.map((project) => project.id));
    if (current.has(projectId)) current.delete(projectId);
    else current.add(projectId);
    try {
      await api.put(`/api/users/${target.id}/projects`, { projectIds: Array.from(current) });
      notify('success', `Project access updated for ${target.name}.`);
      await load();
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Project access could not be updated.');
    }
  };

  return (
    <div className="page-stack" data-testid="users-access-page">
      <header className="page-header">
        <div><div className="page-eyebrow">Workspace administration</div><h1 className="page-title">People & access</h1><p className="page-description">Manage accounts, assign roles, and control access to project workspaces.</p></div>
        <div className="my-ticket-total"><UsersRound size={16} /><strong>{loading ? '…' : users.length}</strong><span>people</span></div>
      </header>

      <section className="panel">
        <div className="panel-heading">
          <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-700"><UserPlus size={17} /></span><div><h2 className="panel-title">Invite a teammate</h2><p className="mt-1 text-xs text-slate-400">Create a user account and set their workspace role.</p></div></div>
        </div>
        <form onSubmit={createUser} className="user-create-form">
          <label className="field-label">Full name<input required minLength={2} maxLength={120} placeholder="e.g. Alex Morgan" value={name} onChange={(event) => setName(event.target.value)} data-testid="new-user-name" /></label>
          <label className="field-label">Email address<input required type="email" placeholder="alex@company.com" value={email} onChange={(event) => setEmail(event.target.value)} data-testid="new-user-email" /></label>
          <label className="field-label">Temporary password<input required type="password" minLength={8} maxLength={128} placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} data-testid="new-user-password" /></label>
          <label className="field-label">Role<select value={role} onChange={(event) => setRole(event.target.value as 'DEV' | 'QA' | 'ADMIN')} data-testid="new-user-role"><option value="DEV">Developer</option><option value="QA">Quality analyst</option><option value="ADMIN">Administrator</option></select></label>
          <button type="submit" disabled={creating} className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-60" data-testid="create-user-submit">{creating ? 'Creating…' : 'Create account'}</button>
        </form>
      </section>

      <section className="panel p-0">
        <div className="panel-heading px-5 pt-5">
          <div><h2 className="panel-title">Workspace members</h2><p className="mt-1 text-xs text-slate-400">Select project chips to grant or remove access.</p></div>
          <span className="activity-count">{projects.length} projects</span>
        </div>
        {loadError && <div className="mx-5 mb-4 inline-notice" data-kind="error" role="alert"><div className="notice-copy">{loadError}</div><button type="button" className="text-xs font-semibold" onClick={() => void load()}>Try again</button></div>}
        {loading ? (
          <div className="grid gap-3 px-5 pb-5" aria-label="Loading team members" aria-busy="true">{[1, 2, 3].map((item) => <div key={item} className="skeleton h-16" />)}</div>
        ) : users.length === 0 ? (
          <div className="empty-table-state">No accounts are available yet. Create the first teammate above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr><th className="px-5 py-3">Member</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Project access</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
              <tbody>
                {users.map((target) => (
                  <tr key={target.id} data-testid={`user-row-${target.id}`}>
                    <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="user-avatar">{target.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><strong className="block text-xs text-slate-200">{target.name}</strong><span className="mt-1 block text-[11px] text-slate-400">{target.email}</span></div></div></td>
                    <td className="px-4 py-4"><span className={`role-pill role-${target.role.toLowerCase()}`}>{target.role}</span></td>
                    <td className="px-4 py-4"><div className="flex min-w-[170px] flex-wrap gap-1.5">
                      {projects.length === 0 ? <span className="text-[11px] text-slate-400">Create a project first</span> : projects.map((project) => {
                        const assigned = target.projects.some((item) => item.id === project.id);
                        return <button type="button" key={project.id} onClick={() => void toggleProjectMembership(target, project.id)} aria-pressed={assigned} aria-label={`${assigned ? 'Remove' : 'Assign'} ${target.name} ${assigned ? 'from' : 'to'} ${project.projectKey}`} className={`project-access-chip${assigned ? ' is-assigned' : ''}`} data-testid={`membership-${target.id}-${project.id}`}>{project.projectKey}</button>;
                      })}
                    </div></td>
                    <td className="px-4 py-4"><span className={`account-status${target.isActive ? ' is-active' : ''}`}><i />{target.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td className="px-5 py-4"><div className="flex justify-end gap-2">
                      <button type="button" onClick={() => toggleActive(target)} className="table-action" data-testid={`toggle-active-${target.id}`}>{target.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button type="button" onClick={() => { setResetTarget(target); setNewPassword(''); }} className="table-action" data-testid={`reset-password-${target.id}`}>Reset password</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {resetTarget && (
        <div className="nested-frame-backdrop">
          <section className="nested-frame" role="dialog" aria-modal="true" aria-labelledby="reset-password-title" data-testid="reset-password-dialog">
            <div className="frame-heading !border-0 !p-0">
              <div><span className="page-eyebrow">Account security</span><h2 id="reset-password-title">Reset password</h2><p>Set a new temporary password for {resetTarget.name}.</p></div>
              <button type="button" className="icon-button" aria-label="Close password reset" onClick={() => setResetTarget(null)}><X size={17} /></button>
            </div>
            <form onSubmit={resetPassword} className="mt-5 grid gap-4">
              <label className="field-label">New password<input autoFocus required type="password" minLength={8} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" data-testid="reset-password-input" /></label>
              <div className="security-hint"><ShieldCheck size={15} /> Their active sessions will be revoked after reset.</div>
              <div className="frame-footer -mx-5 -mb-5">
                <button type="button" onClick={() => setResetTarget(null)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Cancel</button>
                <button type="submit" disabled={resetting} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60" data-testid="confirm-reset-password"><KeyRound size={14} />{resetting ? 'Updating…' : 'Reset password'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
