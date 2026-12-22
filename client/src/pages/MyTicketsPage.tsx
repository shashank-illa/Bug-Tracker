import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckSquare2, CircleAlert } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { queryKeys } from '../lib/queryKeys';

interface AssignedTicket {
  id: number;
  projectId: number;
  projectName: string;
  projectKey: string;
  testCaseKey: string;
  type: string;
  title: string;
  severity: string;
  priority: string;
  reopenCount: number;
  environmentName: string;
  environmentColor: string;
  updatedAt: string;
}

export default function MyTicketsPage() {
  const { user } = useAuth();
  const ticketsQuery = useQuery({
    queryKey: queryKeys.assignedTickets(user?.id ?? 0),
    queryFn: async () => (await api.get<{ tickets: AssignedTicket[] }>('/api/tickets/assigned-to-me')).data.tickets,
    enabled: Boolean(user?.id),
  });
  const tickets = ticketsQuery.data ?? [];
  const loading = ticketsQuery.isPending;
  const error = ticketsQuery.isError
    ? 'Your assigned tickets could not be loaded. Please try again.'
    : null;

  return (
    <div className="page-stack" data-testid="my-tickets-page">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">Personal queue</div>
          <h1 className="page-title">My tickets</h1>
          <p className="page-description">A focused list of work currently assigned to you across projects.</p>
        </div>
        <div className="my-ticket-total"><CheckSquare2 size={16} /><strong>{loading ? '…' : tickets.length}</strong><span>assigned</span></div>
      </header>

      {error && <div className="inline-notice" data-kind="error" role="alert"><div className="notice-copy"><strong>Couldn’t load your queue</strong>{error}</div><button type="button" onClick={() => void ticketsQuery.refetch()} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs">Try again</button></div>}

      {loading ? (
        <div className="panel grid gap-3" aria-label="Loading assigned tickets" aria-busy="true">
          {[1, 2, 3, 4].map((item) => <div key={item} className="skeleton h-14" />)}
        </div>
      ) : tickets.length === 0 ? (
        <section className="empty-panel" data-testid="my-tickets-empty">
          <span className="empty-icon"><CheckSquare2 size={23} /></span>
          <h2>You’re all caught up</h2>
          <p>Tickets assigned to you will show up here when your team needs your help.</p>
          <Link to="/projects" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-400">Browse projects <ArrowUpRight size={15} /></Link>
        </section>
      ) : (
        <section className="ticket-queue" aria-label="Assigned tickets">
          {tickets.map((ticket) => (
            <Link to={`/projects/${ticket.projectId}`} className="queue-row" key={ticket.id} data-testid={`assigned-ticket-${ticket.id}`}>
              <span className={`queue-type ${ticket.type === 'Bug' ? 'is-bug' : 'is-test'}`}><CircleAlert size={16} /></span>
              <div className="queue-main">
                <div className="queue-keyline"><span className="queue-project">{ticket.projectKey}</span><span className="queue-key">{ticket.testCaseKey}</span></div>
                <strong>{ticket.title}</strong>
                <span className="queue-project-name">{ticket.projectName}</span>
              </div>
              <span className="queue-status"><i style={{ backgroundColor: ticket.environmentColor }} />{ticket.environmentName}</span>
              <span className={`severity-pill severity-${ticket.severity.toLowerCase()}`}>{ticket.severity}</span>
              <span className="queue-priority">{ticket.priority}</span>
              <span className="queue-date">Updated {new Date(ticket.updatedAt).toLocaleDateString()}</span>
              <ArrowUpRight size={16} className="queue-arrow" aria-hidden="true" />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
