import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, FolderKanban, Layers3, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { queryKeys } from '../lib/queryKeys';

interface Project {
  id: number;
  name: string;
  projectKey: string;
  description: string;
}

export default function ProjectsPage() {
  const { user } = useAuth();
  const userId = user?.id ?? 0;
  const { notify } = useFeedback();
  const queryClient = useQueryClient();
  const projectsQuery = useQuery({
    queryKey: queryKeys.projects(userId),
    queryFn: async () => (await api.get<{ projects: Project[] }>('/api/projects')).data.projects,
    enabled: Boolean(user?.id),
  });
  const projects = projectsQuery.data ?? [];
  const loading = projectsQuery.isPending;
  const loadError = projectsQuery.isError
    ? 'Projects could not be loaded. Please try again.'
    : null;
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [projectKey, setProjectKey] = useState('');
  const [description, setDescription] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    await projectsQuery.refetch();
  };

  useEffect(() => {
    if (!showCreate && !deleteTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setShowCreate(false);
      setDeleteTarget(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreate, deleteTarget]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    try {
      await api.post('/api/projects', { name, projectKey: projectKey.toUpperCase(), description });
      notify('success', 'Project created with its default workflow environments.');
      setName('');
      setProjectKey('');
      setDescription('');
      setShowCreate(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects(userId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(userId) }),
      ]);
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Project could not be created.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/projects/${deleteTarget.id}`);
      notify('success', `${deleteTarget.name} was deleted.`);
      setDeleteTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects(userId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(userId) }),
      ]);
      queryClient.removeQueries({ queryKey: queryKeys.project(userId, deleteTarget.id) });
    } catch (error: unknown) {
      notify('error', (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Project could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-stack" data-testid="projects-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">Organize your work</div>
          <h1 className="page-title">Projects</h1>
          <p className="page-description">Each project brings its tickets, test cases, and workflow into one focused space.</p>
        </div>
        {user?.role === 'ADMIN' && (
          <button type="button" onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950" data-testid="create-project">
            <Plus size={16} /> Create project
          </button>
        )}
      </header>

      <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-2 text-slate-400"><FolderKanban size={15} /> Projects you can access</span>
        <strong className="text-slate-200" data-testid="project-count">{loading ? '…' : projects.length}</strong>
      </div>

      {loadError && (
        <div className="inline-notice" data-kind="error" role="alert">
          <div className="notice-copy"><strong>Project list unavailable</strong>{loadError}</div>
          <button type="button" onClick={() => void load()} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs">Try again</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading projects" aria-busy="true">
          {[1, 2, 3].map((item) => <div key={item} className="skeleton h-56" />)}
        </div>
      ) : projects.length === 0 ? (
        <section className="empty-panel" data-testid="projects-empty">
          <span className="empty-icon"><Layers3 size={23} /></span>
          <h2>{user?.role === 'ADMIN' ? 'Start with your first project' : 'No projects assigned yet'}</h2>
          <p>{user?.role === 'ADMIN' ? 'Create a project to bring bugs and test cases into a shared workflow.' : 'Ask a workspace administrator to give you access to a project.'}</p>
          {user?.role === 'ADMIN' && <button type="button" onClick={() => setShowCreate(true)} className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950">Create your first project</button>}
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project, index) => (
            <article className="project-card" key={project.id} data-testid={`project-card-${project.id}`}>
              <div className="project-card-top">
                <span className={`project-avatar tone-${index % 4}`}><FolderKanban size={18} /></span>
                <span className="project-key">{project.projectKey}</span>
              </div>
              <div className="project-card-copy">
                <h2>{project.name}</h2>
                <p>{project.description || 'A shared space for bugs, test cases, and release readiness.'}</p>
              </div>
              <div className="project-card-footer">
                <Link to={`/projects/${project.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400" data-testid={`open-project-${project.id}`}>
                  Open workspace <ArrowUpRight size={15} />
                </Link>
                {user?.role === 'ADMIN' && (
                  <button type="button" onClick={() => setDeleteTarget(project)} className="icon-button text-rose-400" aria-label={`Delete ${project.name}`} data-testid={`delete-project-${project.id}`}>
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="frame-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !creating && setShowCreate(false)}>
          <section className="frame-window frame-compact" role="dialog" aria-modal="true" aria-labelledby="create-project-title" data-testid="create-project-dialog">
            <div className="frame-heading">
              <div><span className="page-eyebrow">Workspace setup</span><h2 id="create-project-title">Create a project</h2><p>We’ll add a ready-to-use ticket workflow.</p></div>
              <button type="button" className="icon-button" aria-label="Close create project dialog" onClick={() => setShowCreate(false)}><X size={17} /></button>
            </div>
            <form onSubmit={handleCreate} className="frame-content grid gap-4">
              <label className="field-label">Project name
                <input autoFocus required minLength={2} maxLength={120} placeholder="e.g. Mobile checkout" value={name} onChange={(event) => setName(event.target.value)} data-testid="project-name" />
              </label>
              <label className="field-label">Project key
                <input required minLength={2} maxLength={8} pattern="[A-Za-z0-9]{2,8}" placeholder="e.g. MCH" value={projectKey} onChange={(event) => setProjectKey(event.target.value.toUpperCase())} className="uppercase" data-testid="project-key" />
                <span className="font-normal text-slate-400">2–8 letters or numbers. Used in ticket IDs.</span>
              </label>
              <label className="field-label">Description <span className="font-normal text-slate-400">Optional</span>
                <textarea rows={3} maxLength={1000} placeholder="What is this project about?" value={description} onChange={(event) => setDescription(event.target.value)} />
              </label>
              <div className="frame-footer -mx-6 -mb-6">
                <button type="button" className="rounded-lg border border-slate-700 px-4 py-2 text-sm" onClick={() => setShowCreate(false)} disabled={creating}>Cancel</button>
                <button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60" disabled={creating} data-testid="save-project">{creating ? 'Creating project…' : 'Create project'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="nested-frame-backdrop">
          <section className="nested-frame" role="dialog" aria-modal="true" aria-labelledby="delete-project-title" data-testid="delete-project-dialog">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600"><Trash2 size={18} /></span>
            <h2 id="delete-project-title" className="mt-4 text-lg font-semibold">Delete {deleteTarget.name}?</h2>
            <p className="mt-2 text-sm text-slate-400">This permanently deletes the project, workflow environments, and all its tickets.</p>
            <div className="frame-footer -mx-5 -mb-5 mt-6">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Keep project</button>
              <button type="button" onClick={handleDelete} disabled={deleting} className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" data-testid="confirm-delete-project">{deleting ? 'Deleting…' : 'Delete project'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
