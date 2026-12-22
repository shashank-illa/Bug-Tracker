import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { queryKeys } from '../lib/queryKeys';
import type { EnvItem, MemberItem, TestStep, TicketPriority, TicketRow, TicketSeverity } from '../types/workspace';

interface CommentItem {
  id: number;
  body: string;
  createdAt: string;
  author: { id: number; name: string; role: string; isActive: boolean };
}

interface ActivityItem {
  id: number;
  action: string;
  fieldName: string | null;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
  actor: { id: number; name: string; role: string; isActive: boolean };
}

interface Props {
  projectId: number;
  ticket: TicketRow;
  environments: EnvItem[];
  members: MemberItem[];
  onClose: () => void;
  onChanged: () => void;
}

export default function TicketDetailModal({
  projectId,
  ticket,
  environments,
  members,
  onClose,
  onChanged,
}: Props) {
  const { user } = useAuth();
  const { notify } = useFeedback();
  const queryClient = useQueryClient();
  const userId = user?.id ?? 0;
  const assignees = members.filter((m) => m.isActive && (m.role === 'DEV' || m.role === 'QA'));
  const commentsQuery = useQuery({
    queryKey: queryKeys.ticketComments(userId, projectId, ticket.id),
    queryFn: async () =>
      (await api.get<{ comments: CommentItem[] }>(
        `/api/projects/${projectId}/tickets/${ticket.id}/comments`
      )).data.comments,
    enabled: Boolean(user?.id),
  });
  const activityQuery = useQuery({
    queryKey: queryKeys.ticketActivity(userId, projectId, ticket.id),
    queryFn: async () =>
      (await api.get<{ activity: ActivityItem[] }>(
        `/api/projects/${projectId}/tickets/${ticket.id}/activity`
      )).data.activity,
    enabled: Boolean(user?.id),
  });
  const comments = commentsQuery.data ?? [];
  const activity = activityQuery.data ?? [];
  const loadingMeta = commentsQuery.isPending || activityQuery.isPending;

  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);
  const [preconditions, setPreconditions] = useState(ticket.preconditions);
  const [testSteps, setTestSteps] = useState<TestStep[]>(ticket.testSteps ?? []);
  const [testData, setTestData] = useState(ticket.testData);
  const [expectedResult, setExpectedResult] = useState(ticket.expectedResult);
  const [actualResult, setActualResult] = useState(ticket.actualResult);
  const [environmentId, setEnvironmentId] = useState(ticket.environmentId);
  const [severity, setSeverity] = useState<TicketSeverity>(ticket.severity);
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [assigneeId, setAssigneeId] = useState<string>(ticket.assigneeId ? String(ticket.assigneeId) : '');
  const [reopenCount, setReopenCount] = useState(ticket.reopenCount);

  const [commentBody, setCommentBody] = useState('');
  const [showActivity, setShowActivity] = useState(true);
  const [failureFrameOpen, setFailureFrameOpen] = useState(false);
  const [failureNote, setFailureNote] = useState('');
  const [deleteFrameOpen, setDeleteFrameOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [postingComment, setPostingComment] = useState(false);
  const [deletingTicket, setDeletingTicket] = useState(false);

  const loadMeta = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.ticketComments(userId, projectId, ticket.id),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.ticketActivity(userId, projectId, ticket.id),
      }),
    ]);
  }, [projectId, queryClient, ticket.id, userId]);

  useEffect(() => {
    if (commentsQuery.isError || activityQuery.isError) {
      notify('error', 'Ticket comments and activity could not be loaded.');
    }
  }, [activityQuery.isError, commentsQuery.isError, notify]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (deleteFrameOpen) setDeleteFrameOpen(false);
      else if (failureFrameOpen) setFailureFrameOpen(false);
      else onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteFrameOpen, failureFrameOpen, onClose]);

  const findEnvBySlug = (slug: string) => environments.find((e) => e.slug === slug);

  const saveFields = async () => {
    setSaving(true);
    try {
      const res = await api.patch<{ ticket: TicketRow }>(`/api/projects/${projectId}/tickets/${ticket.id}`, {
        title,
        description,
        preconditions,
        testSteps: testSteps.map((s, i) => ({ ...s, order: i + 1 })),
        testData,
        expectedResult,
        actualResult,
        environmentId,
        severity,
        priority,
        assigneeId: assigneeId ? Number(assigneeId) : null,
      });
      setReopenCount(res.data.ticket.reopenCount);
      notify('success', 'Ticket details saved.');
      await loadMeta();
      onChanged();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Ticket details could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const triggerWorkflowMove = async (slug: string, comment?: string): Promise<boolean> => {
    const target = findEnvBySlug(slug);
    if (!target) {
      notify('error', `Environment "${slug}" is not configured in this project.`);
      return false;
    }
    try {
      const res = await api.patch<{ ticket: TicketRow }>(
        `/api/projects/${projectId}/tickets/${ticket.id}/move`,
        { environmentId: target.id, comment }
      );
      setEnvironmentId(res.data.ticket.environmentId);
      setReopenCount(res.data.ticket.reopenCount);
      notify('success', `Ticket moved to ${target.name}.`);
      await loadMeta();
      onChanged();
      return true;
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Workflow move failed.');
      return false;
    }
  };

  const addComment = async () => {
    if (!commentBody.trim()) return;
    setPostingComment(true);
    try {
      await api.post(`/api/projects/${projectId}/tickets/${ticket.id}/comments`, { body: commentBody.trim() });
      setCommentBody('');
      notify('success', 'Comment added to the ticket.');
      await loadMeta();
      onChanged();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Comment could not be posted.');
    } finally {
      setPostingComment(false);
    }
  };

  const deleteTicket = async () => {
    setDeletingTicket(true);
    try {
      await api.delete(`/api/projects/${projectId}/tickets/${ticket.id}`);
      notify('success', `${ticket.testCaseKey} was deleted.`);
      queryClient.removeQueries({
        queryKey: queryKeys.ticketComments(userId, projectId, ticket.id),
      });
      queryClient.removeQueries({
        queryKey: queryKeys.ticketActivity(userId, projectId, ticket.id),
      });
      onChanged();
      onClose();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Ticket could not be deleted.');
    } finally {
      setDeletingTicket(false);
    }
  };

  const canDelete = user?.role === 'ADMIN' || user?.id === ticket.reporterId;

  return (
    <div className="frame-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="frame-window frame-wide" role="dialog" aria-modal="true" aria-labelledby="ticket-detail-title" data-testid="ticket-detail-dialog">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1 flex-1">
            <h2 id="ticket-detail-title" className="sr-only">Ticket {ticket.testCaseKey} details</h2>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <span>{ticket.testCaseKey}</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">{ticket.type}</span>
            </div>
            <label className="sr-only" htmlFor="ticket-title-edit">Ticket title</label>
            <input
              id="ticket-title-edit"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Ticket title"
              data-testid="ticket-title-edit"
              className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-lg font-semibold"
            />
          </div>
          <button type="button" onClick={onClose} aria-label="Close ticket details" className="icon-button">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="frame-content grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <label className="field-label">Description
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} data-testid="ticket-description-edit" />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
            <label className="field-label">Preconditions
              <textarea rows={2} value={preconditions} onChange={(e) => setPreconditions(e.target.value)} />
            </label>
            <label className="field-label">Test data
              <textarea rows={2} value={testData} onChange={(e) => setTestData(e.target.value)} />
            </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-400">Test Steps</label>
                <button
                  type="button"
                  onClick={() => setTestSteps((prev) => [...prev, { order: prev.length + 1, action: '', expected: '' }])}
                  className="inline-flex items-center gap-1 text-xs text-emerald-300"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Step
                </button>
              </div>
              {testSteps.map((s, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={s.action}
                    placeholder="Action"
                    aria-label={`Step ${s.order} action`}
                    onChange={(e) => setTestSteps((prev) => prev.map((item, i) => (i === idx ? { ...item, action: e.target.value } : item)))}
                    className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm"
                  />
                  <input
                    value={s.expected}
                    placeholder="Expected"
                    aria-label={`Step ${s.order} expected result`}
                    onChange={(e) => setTestSteps((prev) => prev.map((item, i) => (i === idx ? { ...item, expected: e.target.value } : item)))}
                    className="flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setTestSteps((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-400 hover:bg-slate-800 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="field-label">Expected result
                <textarea rows={2} value={expectedResult} onChange={(e) => setExpectedResult(e.target.value)} />
              </label>
              <label className="field-label">Actual result
                <textarea rows={2} value={actualResult} onChange={(e) => setActualResult(e.target.value)} />
              </label>
            </div>

            <button type="button" onClick={saveFields} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-60" data-testid="save-ticket">
              {saving ? <><span className="button-spinner" /> Saving changes…</> : 'Save ticket details'}
            </button>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <h3 className="text-sm font-medium">Comments ({comments.length})</h3>
              <div className="space-y-2" aria-busy={loadingMeta}>
                {loadingMeta && <p className="text-xs text-slate-400" role="status">Loading conversation and history…</p>}
                {comments.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                      <span className="font-medium text-slate-200">{c.author.name}</span>
                      <span>{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p>{c.body}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a comment..."
                  aria-label="Write a comment"
                  data-testid="ticket-comment-input"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                />
                <button type="button" onClick={addComment} disabled={postingComment || !commentBody.trim()} className="rounded-lg bg-slate-800 px-3 py-2 text-sm hover:bg-slate-700 disabled:opacity-50" data-testid="post-ticket-comment">{postingComment ? 'Posting…' : 'Post'}</button>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowActivity((v) => !v)}
                className="flex items-center gap-1 text-sm font-medium text-slate-300"
              >
                {showActivity ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                Activity History ({activity.length})
              </button>
              {showActivity && (
                <div className="space-y-1.5 text-xs text-slate-400">
                  {activity.map((a) => (
                    <div key={a.id} className="rounded border border-slate-800/80 bg-slate-950/60 px-3 py-2 flex justify-between gap-2">
                      <span>
                        <strong className="text-slate-200">{a.actor.name}</strong> {a.action}{' '}
                        {a.fieldName ? `${a.fieldName}: ${a.oldValue ?? '—'} → ${a.newValue ?? '—'}` : ''}
                      </span>
                      <span className="shrink-0">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <aside className="workflow-panel space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4 h-fit">
            <div className="text-xs font-medium text-slate-400 uppercase tracking-wider">Workflow Actions</div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => triggerWorkflowMove('in-development')} className="rounded bg-blue-500/20 text-blue-200 border border-blue-500/40 px-2.5 py-1.5 text-xs">
                Start Dev
              </button>
              <button type="button" onClick={() => triggerWorkflowMove('qa')} className="rounded bg-violet-500/20 text-violet-200 border border-violet-500/40 px-2.5 py-1.5 text-xs">
                Push to QA
              </button>
              <button type="button" onClick={() => triggerWorkflowMove('staging')} className="rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 px-2.5 py-1.5 text-xs">
                Pass → Staging
              </button>
              <button type="button" onClick={() => { setFailureNote(''); setFailureFrameOpen(true); }} className="rounded bg-rose-500/20 text-rose-200 border border-rose-500/40 px-2.5 py-1.5 text-xs" data-testid="workflow-fail">
                Fail → Reopen
              </button>
            </div>

            <div className="space-y-2 pt-2 text-xs">
              <label className="field-label">Environment
              <select aria-label="Ticket environment" data-testid="ticket-environment" value={environmentId} onChange={(e) => setEnvironmentId(Number(e.target.value))} className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm">
                {environments.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              </label>

              <label className="field-label">Severity
              <select aria-label="Ticket severity" value={severity} onChange={(e) => setSeverity(e.target.value as TicketSeverity)} className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm">
                <option value="Critical">Critical</option>
                <option value="Major">Major</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              </label>

              <label className="field-label">Priority
              <select aria-label="Ticket priority" value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm">
                <option value="Urgent (P0)">Urgent (P0)</option>
                <option value="High (P1)">High (P1)</option>
                <option value="Medium (P2)">Medium (P2)</option>
                <option value="Low (P3)">Low (P3)</option>
              </select>
              </label>

              <label className="field-label">Assignee
              <select aria-label="Ticket assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm">
                <option value="">Unassigned</option>
                {assignees.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.role})</option>)}
              </select>
              </label>

              <div className="pt-2 border-t border-slate-800 space-y-1 text-slate-400">
                <div>Reopen Count: <strong className="text-slate-200">{reopenCount}</strong></div>
                <div>Created: {new Date(ticket.createdAt).toLocaleString()}</div>
                <div>Updated: {new Date(ticket.updatedAt).toLocaleString()}</div>
              </div>

              {canDelete && (
                <button type="button" onClick={() => setDeleteFrameOpen(true)} className="mt-3 w-full rounded-lg border border-rose-500/40 bg-rose-950/40 py-2 text-xs text-rose-300 hover:bg-rose-950" data-testid="delete-ticket">
                  Delete Ticket
                </button>
              )}
            </div>
            </aside>
        </div>
      </section>
      {failureFrameOpen && (
        <div className="nested-frame-backdrop">
            <section className="nested-frame" role="dialog" aria-modal="true" aria-labelledby="failure-frame-title" data-testid="workflow-failure-dialog">
              <div className="frame-heading !border-0 !p-0">
                <div>
                  <span className="page-eyebrow">Workflow update</span>
                  <h2 id="failure-frame-title">Reopen this ticket?</h2>
                  <p>Add a note to help the team understand what failed.</p>
                </div>
                <button type="button" className="icon-button" aria-label="Close failure note" onClick={() => setFailureFrameOpen(false)}><X size={17} /></button>
              </div>
              <label className="field-label mt-5">Failure note <span className="text-slate-400">(optional)</span>
                <textarea autoFocus rows={4} maxLength={3000} placeholder="What did not work as expected?" value={failureNote} onChange={(event) => setFailureNote(event.target.value)} data-testid="workflow-failure-note" />
              </label>
              <div className="frame-footer -mx-5 -mb-5 mt-5">
                <button type="button" className="rounded-lg border border-slate-700 px-4 py-2 text-sm" onClick={() => setFailureFrameOpen(false)}>Cancel</button>
                <button type="button" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950" onClick={async () => { const moved = await triggerWorkflowMove('reopen', failureNote.trim() || undefined); if (moved) setFailureFrameOpen(false); }} data-testid="confirm-workflow-failure">Reopen ticket</button>
              </div>
            </section>
        </div>
      )}
      {deleteFrameOpen && (
        <div className="nested-frame-backdrop">
            <section className="nested-frame" role="dialog" aria-modal="true" aria-labelledby="delete-frame-title" data-testid="delete-ticket-dialog">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-600"><Trash2 size={18} /></span>
              <h2 id="delete-frame-title" className="mt-4 text-lg font-semibold">Delete {ticket.testCaseKey}?</h2>
              <p className="mt-2 text-sm text-slate-400">This permanently removes the ticket, comments, and activity history.</p>
              <div className="frame-footer -mx-5 -mb-5 mt-6">
                <button type="button" className="rounded-lg border border-slate-700 px-4 py-2 text-sm" onClick={() => setDeleteFrameOpen(false)}>Keep ticket</button>
                <button type="button" className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={deleteTicket} disabled={deletingTicket} data-testid="confirm-delete-ticket">{deletingTicket ? 'Deleting…' : 'Delete ticket'}</button>
              </div>
            </section>
        </div>
      )}
    </div>
  );
}