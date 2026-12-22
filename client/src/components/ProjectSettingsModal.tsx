import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { queryKeys } from '../lib/queryKeys';

interface EnvItem {
  id: number;
  name: string;
  slug: string;
  color: string;
  position: number;
  isReopenStatus: boolean;
  isClosedStatus: boolean;
}

interface MemberItem {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'DEV' | 'QA';
  isActive: boolean;
}

interface UserOption {
  id: number;
  name: string;
  email: string;
  role: 'ADMIN' | 'DEV' | 'QA';
  isActive: boolean;
  projects: Array<{ id: number }>;
}

interface Props {
  projectId: number;
  projectName: string;
  projectDescription: string;
  members: MemberItem[];
  onClose: () => void;
  onUpdated: () => void;
}

export default function ProjectSettingsModal({
  projectId,
  projectName,
  projectDescription,
  members,
  onClose,
  onUpdated,
}: Props) {
  const { user } = useAuth();
  const { notify } = useFeedback();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'general' | 'environments' | 'members'>('environments');
  const [name, setName] = useState(projectName);
  const [description, setDescription] = useState(projectDescription);

  const environmentsKey = queryKeys.environments(user?.id ?? 0, projectId);
  const environmentsQuery = useQuery({
    queryKey: environmentsKey,
    queryFn: async () =>
      (await api.get<{ environments: EnvItem[] }>(`/api/projects/${projectId}/environments`)).data.environments,
    enabled: Boolean(user?.id),
  });
  const usersQuery = useQuery({
    queryKey: queryKeys.users(user?.id ?? 0),
    queryFn: async () => (await api.get<{ users: UserOption[] }>('/api/users')).data.users,
    enabled: Boolean(user?.id),
  });
  const envs = environmentsQuery.data ?? [];
  const allUsers = usersQuery.data ?? [];
  const [newEnvName, setNewEnvName] = useState('');
  const [newEnvColor, setNewEnvColor] = useState('#64748b');
  const [reassignTargetByEnv, setReassignTargetByEnv] = useState<Record<number, number>>({});
  const [environmentToDelete, setEnvironmentToDelete] = useState<EnvItem | null>(null);
  const [deletingEnvironment, setDeletingEnvironment] = useState(false);

  const loadEnvs = async () => {
    await queryClient.invalidateQueries({ queryKey: environmentsKey });
  };

  const loadUsers = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.users(user?.id ?? 0) });
  };

  useEffect(() => {
    if (environmentsQuery.isError || usersQuery.isError) {
      notify('error', 'Project settings could not be loaded.');
    }
  }, [environmentsQuery.isError, notify, usersQuery.isError]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (environmentToDelete) setEnvironmentToDelete(null);
      else onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [environmentToDelete, onClose]);

  const saveGeneral = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.patch(`/api/projects/${projectId}`, { name, description });
      notify('success', 'Project details updated.');
      onUpdated();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Project details could not be updated.');
    }
  };

  const addEnv = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEnvName.trim()) return;
    try {
      await api.post(`/api/projects/${projectId}/environments`, {
        name: newEnvName.trim(),
        color: newEnvColor,
      });
      setNewEnvName('');
      notify('success', 'Workflow environment added.');
      await loadEnvs();
      onUpdated();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Environment could not be added.');
    }
  };

  const renameOrColor = async (env: EnvItem, patch: Partial<Pick<EnvItem, 'name' | 'color'>>) => {
    try {
      await api.patch(`/api/projects/${projectId}/environments/${env.id}`, patch);
      notify('success', 'Workflow environment updated.');
      await loadEnvs();
      onUpdated();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Environment could not be updated.');
    }
  };

  const moveEnv = async (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= envs.length) return;
    const copy = [...envs];
    const [picked] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, picked);
    try {
      const res = await api.patch<{ environments: EnvItem[] }>(
        `/api/projects/${projectId}/environments/reorder`,
        { orderedIds: copy.map((c) => c.id) }
      );
      queryClient.setQueryData(environmentsKey, res.data.environments);
      onUpdated();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Environment order could not be updated.');
    }
  };

  const deleteEnv = async (env: EnvItem) => {
    const reassignToEnvironmentId = reassignTargetByEnv[env.id];
    setDeletingEnvironment(true);
    try {
      await api.delete(`/api/projects/${projectId}/environments/${env.id}`, {
        data: reassignToEnvironmentId ? { reassignToEnvironmentId } : undefined,
      });
      notify('success', 'Workflow environment deleted.');
      setEnvironmentToDelete(null);
      await loadEnvs();
      onUpdated();
    } catch (err: unknown) {
      notify(
        'error',
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Environment could not be deleted.'
      );
    } finally {
      setDeletingEnvironment(false);
    }
  };

  const toggleMember = async (u: UserOption) => {
    const ids = new Set(u.projects.map((p) => p.id));
    if (ids.has(projectId)) ids.delete(projectId);
    else ids.add(projectId);
    try {
      await api.put(`/api/users/${u.id}/projects`, { projectIds: Array.from(ids) });
      notify('success', 'Project membership updated.');
      await loadUsers();
      onUpdated();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Project membership could not be updated.');
    }
  };

  return (
    <div className="frame-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="frame-window frame-wide" role="dialog" aria-modal="true" aria-labelledby="project-settings-title" data-testid="project-settings-dialog">
        <div className="frame-heading">
          <div><span className="page-eyebrow">Workspace controls</span><h2 id="project-settings-title">Project settings</h2><p>Configure details, workflow stages, and project access.</p></div>
          <button type="button" onClick={onClose} aria-label="Close project settings" className="icon-button">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-800 px-6 pb-3 pt-4" role="tablist" aria-label="Project settings">
          {(['general', 'environments', 'members'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              role="tab"
              aria-selected={tab === t}
              className={`rounded-lg px-3 py-1.5 text-sm capitalize ${
                tab === t ? 'bg-emerald-500/15 text-emerald-300 font-medium' : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="frame-content">
        {tab === 'general' && (
          <form onSubmit={saveGeneral} className="space-y-3">
            <label className="field-label">Project name<input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
            /></label>
            <label className="field-label">Description<textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            /></label>
            <button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950">
              Save Changes
            </button>
          </form>
        )}

        {tab === 'environments' && (
          <div className="space-y-4">
            <form onSubmit={addEnv} className="flex gap-2">
              <input
                required
                placeholder="New environment name"
                value={newEnvName}
                onChange={(e) => setNewEnvName(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="color"
                value={newEnvColor}
                onChange={(e) => setNewEnvColor(e.target.value)}
                className="h-10 w-12 rounded border border-slate-700 bg-slate-950"
              />
              <button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950">
                Add
              </button>
            </form>

            <div className="space-y-2">
              {envs.map((env, idx) => (
                <div
                  key={env.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={env.color}
                      onChange={(e) => renameOrColor(env, { color: e.target.value })}
                      className="h-7 w-8 rounded border border-slate-700 bg-transparent"
                    />
                    <input
                      defaultValue={env.name}
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val && val !== env.name) renameOrColor(env, { name: val });
                      }}
                      className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-sm"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button onClick={() => moveEnv(idx, -1)} disabled={idx === 0} className="p-1 rounded hover:bg-slate-800 disabled:opacity-30">
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button onClick={() => moveEnv(idx, 1)} disabled={idx === envs.length - 1} className="p-1 rounded hover:bg-slate-800 disabled:opacity-30">
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <select
                      value={reassignTargetByEnv[env.id] ?? ''}
                      onChange={(e) =>
                        setReassignTargetByEnv((prev) => ({
                          ...prev,
                          [env.id]: Number(e.target.value),
                        }))
                      }
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
                    >
                      <option value="">Reassign to...</option>
                      {envs
                        .filter((other) => other.id !== env.id)
                        .map((other) => (
                          <option key={other.id} value={other.id}>
                            {other.name}
                          </option>
                        ))}
                    </select>
                    <button type="button" onClick={() => setEnvironmentToDelete(env)} aria-label={`Delete ${env.name} environment`} className="p-1 rounded text-rose-400 hover:bg-slate-800" data-testid={`delete-environment-${env.id}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'members' && (
          <div className="space-y-2">
            {allUsers.map((u) => {
              const isMember =
                u.projects.some((p) => p.id === projectId) || members.some((m) => m.id === u.id);
              return (
                <div key={u.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm">
                  <div>
                    <div className="font-medium">{u.name} <span className="text-xs text-slate-400">({u.role})</span></div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </div>
                  <button
                    onClick={() => toggleMember(u)}
                    className={`rounded px-3 py-1 text-xs border ${
                      isMember
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 text-slate-300'
                    }`}
                  >
                    {isMember ? 'Assigned' : 'Assign'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </section>
      {environmentToDelete && (
        <div className="nested-frame-backdrop">
          <section className="nested-frame" role="dialog" aria-modal="true" aria-labelledby="delete-environment-title" data-testid="delete-environment-dialog">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600"><Trash2 size={18} /></span>
            <h2 id="delete-environment-title" className="mt-4 text-lg font-semibold">Delete {environmentToDelete.name}?</h2>
            <p className="mt-2 text-sm text-slate-400">If tickets use this workflow stage, choose where they should move before continuing.</p>
            <label className="field-label mt-4">Move existing tickets to
              <select
                aria-label="Reassign tickets to environment"
                value={reassignTargetByEnv[environmentToDelete.id] ?? ''}
                onChange={(event) => setReassignTargetByEnv((previous) => ({
                  ...previous,
                  [environmentToDelete.id]: Number(event.target.value),
                }))}
                data-testid="environment-reassignment"
              >
                <option value="">Choose a destination</option>
                {envs.filter((environment) => environment.id !== environmentToDelete.id).map((environment) => (
                  <option key={environment.id} value={environment.id}>{environment.name}</option>
                ))}
              </select>
            </label>
            <div className="frame-footer -mx-5 -mb-5 mt-6">
              <button type="button" onClick={() => setEnvironmentToDelete(null)} disabled={deletingEnvironment} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Keep environment</button>
              <button type="button" onClick={() => void deleteEnv(environmentToDelete)} disabled={deletingEnvironment} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" data-testid="confirm-delete-environment">{deletingEnvironment ? 'Deleting…' : 'Delete environment'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}