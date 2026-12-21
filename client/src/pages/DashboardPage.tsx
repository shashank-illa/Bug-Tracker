import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CircleAlert, FolderKanban, ListChecks, RotateCcw, UsersRound } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface Summary {
  role: 'ADMIN' | 'DEV' | 'QA';
  projectCount: number;
  userCount: number;
  totalTickets: number;
  openTickets: number;
  criticalTickets: number;
  assignedToMe: number;
  reopenRate: number;
  byStatus: Array<{ name: string; count: number }>;
  byPriority: Array<{ name: string; count: number }>;
  recentActivity: Array<{
    id: number;
    action: string;
    fieldName: string | null;
    oldValue: string | null;
    newValue: string | null;
    createdAt: string;
    testCaseKey: string;
    projectId: number;
    actorName: string;
  }>;
}

const activityLabel = (action: string) =>
  action.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.get<Summary>('/api/dashboard/summary')
      .then((response) => {
        if (active) setSummary(response.data);
      })
      .catch(() => {
        if (active) setError('We could not load workspace metrics. Refresh to try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="page-stack" aria-label="Loading dashboard" aria-busy="true" data-testid="dashboard-loading">
        <div className="skeleton h-20 w-2/5" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((item) => <div key={item} className="skeleton h-32" />)}
        </div>
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="skeleton h-64" /><div className="skeleton h-64" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return <div className="inline-notice" data-kind="error" role="alert" data-testid="dashboard-error">{error || 'Dashboard data is unavailable.'}</div>;
  }

  const metrics = [
    { label: 'Projects', value: summary.projectCount, note: 'In your workspace', icon: FolderKanban, wash: '#eef4ff', color: '#3478e5' },
    { label: 'Open tickets', value: summary.openTickets, note: `${summary.totalTickets} tracked in total`, icon: ListChecks, wash: '#eaf8f3', color: '#23835e' },
    { label: 'Critical issues', value: summary.criticalTickets, note: 'Needs attention', icon: CircleAlert, wash: '#fff0ef', color: '#d45b5b' },
    { label: user?.role === 'ADMIN' ? 'Team members' : 'Assigned to me', value: user?.role === 'ADMIN' ? summary.userCount : summary.assignedToMe, note: user?.role === 'ADMIN' ? 'Across the workspace' : 'Across your projects', icon: UsersRound, wash: '#f3efff', color: '#7959c8' },
    { label: 'Reopen rate', value: `${summary.reopenRate}%`, note: 'Tickets reopened', icon: RotateCcw, wash: '#fff7e8', color: '#b67b17' },
  ];

  const maxStatus = Math.max(1, ...summary.byStatus.map((row) => row.count));
  const priorities = [
    { label: 'Urgent (P0)', color: '#d85a62' },
    { label: 'High (P1)', color: '#df8c4f' },
    { label: 'Medium (P2)', color: '#4e86d9' },
    { label: 'Low (P3)', color: '#43a481' },
  ];

  return (
    <div className="page-stack" data-testid="dashboard">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">Workspace overview</div>
          <h1 className="page-title">{user?.role === 'ADMIN' ? 'Good to see you.' : 'Your quality snapshot.'}</h1>
          <p className="page-description">A clear view of your projects, issue health, and what needs attention today.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.role === 'ADMIN' && (
            <>
              <Link to="/admin/users" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium">
                Manage team
              </Link>
              <Link to="/projects" className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950">
                Open projects <ArrowUpRight size={15} />
              </Link>
            </>
          )}
        </div>
      </header>

      {user?.role !== 'ADMIN' && summary.projectCount === 0 && (
        <div className="inline-notice" data-kind="info" role="status">
          <CircleAlert size={18} />
          <div className="notice-copy"><strong>Nothing assigned yet</strong>Ask an administrator to add you to a project to see your work here.</div>
        </div>
      )}

      <section className="metrics-grid" aria-label="Workspace metrics">
        {metrics.map(({ label, value, note, icon: Icon, wash, color }) => (
          <article className="stat-card" key={label} style={{ '--stat-wash': wash } as React.CSSProperties} data-testid={`metric-${label.toLowerCase().replaceAll(' ', '-')}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="stat-label">{label}</span>
              <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ backgroundColor: wash, color }}><Icon size={16} /></span>
            </div>
            <strong className="stat-value">{value}</strong>
            <span className="stat-note">{note}</span>
          </article>
        ))}
      </section>

      <section className="grid xl:grid-cols-[1.05fr_.95fr] gap-5">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="panel-title">Tickets by workflow</h2>
              <p className="mt-1 text-xs text-slate-400">Current distribution across environments</p>
            </div>
            <Link to="/projects" className="text-xs font-semibold text-emerald-400 hover:underline">View projects</Link>
          </div>
          {summary.byStatus.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 px-5 py-10 text-center text-sm text-slate-400" data-testid="workflow-empty">
              No ticket activity yet. Create a ticket to start tracking workflow health.
            </div>
          ) : (
            <div className="grid gap-4">
              {summary.byStatus.map((status, index) => (
                <div key={status.name} className="status-row">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-medium text-slate-300">{status.name}</span>
                    <span className="font-mono text-xs font-semibold text-slate-400">{status.count}</span>
                  </div>
                  <div className="status-track" aria-label={`${status.name}: ${status.count} tickets`}>
                    <span style={{ width: `${Math.max(4, (status.count / maxStatus) * 100)}%`, background: ['#3478e5', '#775bc8', '#d9953d', '#2e9b73'][index % 4] }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {summary.byPriority.length > 0 && (
            <div className="priority-strip" aria-label="Priority distribution">
              {priorities.map((priority) => {
                const count = summary.byPriority.find((item) => item.name === priority.label)?.count ?? 0;
                return <div className="priority-item" key={priority.label}><span className="priority-dot" style={{ background: priority.color }} /><span>{priority.label}</span><strong>{count}</strong></div>;
              })}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="panel-title">Recent activity</h2>
              <p className="mt-1 text-xs text-slate-400">Latest updates across accessible projects</p>
            </div>
            <span className="activity-count">{summary.recentActivity.length} updates</span>
          </div>
          {summary.recentActivity.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 px-5 py-10 text-center text-sm text-slate-400" data-testid="activity-empty">
              New ticket updates will appear here.
            </div>
          ) : (
            <ol className="activity-list">
              {summary.recentActivity.map((item) => (
                <li className="activity-entry" key={item.id}>
                  <span className="activity-marker" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs leading-relaxed text-slate-400">
                      <strong className="text-slate-200">{item.actorName}</strong> {activityLabel(item.action).toLowerCase()} on{' '}
                      <Link to={`/projects/${item.projectId}`} className="font-mono font-semibold text-emerald-400 hover:underline">{item.testCaseKey}</Link>
                    </div>
                    {item.fieldName && <p className="mt-1 truncate text-[11px] text-slate-400">{item.fieldName}: {item.oldValue || '—'} → {item.newValue || '—'}</p>}
                  </div>
                  <time className="shrink-0 text-[10px] text-slate-400" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString()}</time>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
