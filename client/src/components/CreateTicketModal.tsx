import { useEffect, useState, type FormEvent } from 'react';
import { ClipboardPlus, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { EnvItem, MemberItem, TestStep, TicketPriority, TicketSeverity, TicketType } from '../types/workspace';
import { useFeedback } from '../context/FeedbackContext';

interface Props {
  projectId: number;
  environments: EnvItem[];
  members: MemberItem[];
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateTicketModal({
  projectId,
  environments,
  members,
  onClose,
  onCreated,
}: Props) {
  const { notify } = useFeedback();
  const assignees = members.filter((m) => m.isActive && (m.role === 'DEV' || m.role === 'QA'));

  const [type, setType] = useState<TicketType>('Bug');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [preconditions, setPreconditions] = useState('');
  const [testData, setTestData] = useState('');
  const [expectedResult, setExpectedResult] = useState('');
  const [actualResult, setActualResult] = useState('');
  const [environmentId, setEnvironmentId] = useState<number>(environments[0]?.id ?? 0);
  const [severity, setSeverity] = useState<TicketSeverity>('Medium');
  const [priority, setPriority] = useState<TicketPriority>('Medium (P2)');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [steps, setSteps] = useState<TestStep[]>([{ order: 1, action: '', expected: '' }]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, submitting]);

  const addStep = () => {
    setSteps((prev) => [...prev, { order: prev.length + 1, action: '', expected: '' }]);
  };

  const removeStep = (index: number) => {
    setSteps((prev) =>
      prev.filter((_, i) => i !== index).map((s, idx) => ({ ...s, order: idx + 1 }))
    );
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cleanedSteps = steps
        .filter((s) => s.action.trim().length > 0)
        .map((s, i) => ({ order: i + 1, action: s.action.trim(), expected: s.expected.trim() }));

      await api.post(`/api/projects/${projectId}/tickets`, {
        type,
        title: title.trim(),
        description,
        preconditions,
        testSteps: cleanedSteps,
        testData,
        expectedResult,
        actualResult,
        environmentId: environmentId || undefined,
        severity,
        priority,
        assigneeId: assigneeId ? Number(assigneeId) : null,
      });

      notify('success', 'Ticket created and added to the project board.');
      onCreated();
      onClose();
    } catch (err: unknown) {
      notify('error', (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Ticket could not be created.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="frame-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !submitting && onClose()}>
      <section className="frame-window" role="dialog" aria-modal="true" aria-labelledby="create-ticket-title" data-testid="create-ticket-dialog">
        <div className="frame-heading">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700"><ClipboardPlus size={19} /></span>
            <div>
              <span className="page-eyebrow">New work item</span>
              <h2 id="create-ticket-title">Create ticket or test case</h2>
              <p>Capture the details your team needs to investigate and verify.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close create ticket dialog" className="icon-button" disabled={submitting}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={submit} className="frame-content space-y-4">
          <div className="form-section">
            <h3 className="form-section-title">Type and ownership</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field-label">Work item type
            <select aria-label="Work item type" data-testid="ticket-type" value={type} onChange={(e) => setType(e.target.value as TicketType)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm">
              <option value="Bug">Bug</option>
              <option value="Test Case">Test Case</option>
            </select>
            </label>
            <label className="field-label">Workflow status
            <select aria-label="Workflow status" value={environmentId} onChange={(e) => setEnvironmentId(Number(e.target.value))} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm">
              {environments.map((env) => (
                <option key={env.id} value={env.id}>{env.name}</option>
              ))}
            </select>
            </label>
            <label className="field-label">Severity
            <select aria-label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value as TicketSeverity)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm">
              <option value="Critical">Critical</option>
              <option value="Major">Major</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            </label>
            <label className="field-label">Priority
            <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm">
              <option value="Urgent (P0)">Urgent (P0)</option>
              <option value="High (P1)">High (P1)</option>
              <option value="Medium (P2)">Medium (P2)</option>
              <option value="Low (P3)">Low (P3)</option>
            </select>
            </label>
            <label className="field-label sm:col-span-2">Assignee
            <select
              aria-label="Assignee"
              data-testid="ticket-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="">Unassigned</option>
              {assignees.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
              ))}
            </select>
            </label>
            </div>
          </div>

          <div className="form-section space-y-3">
            <h3 className="form-section-title">Description</h3>
            <label className="field-label">Title
              <input autoFocus required minLength={2} maxLength={240} placeholder="Short, descriptive summary" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="ticket-title" />
            </label>
            <label className="field-label">What happened or needs to be tested?
              <textarea rows={3} maxLength={5000} placeholder="Add context, steps, or impact…" value={description} onChange={(e) => setDescription(e.target.value)} data-testid="ticket-description" />
            </label>
          </div>

          <div className="form-section space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="form-section-title mb-1">Test plan</h3>
                <p className="text-xs text-slate-400">Add reproducible actions and expected results.</p>
              </div>
              <button type="button" onClick={addStep} className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:underline">
                <Plus className="w-3.5 h-3.5" /> Add Step
              </button>
            </div>
            {steps.map((step, idx) => (
              <div key={step.order} className="step-editor">
                <span className="step-index">{String(step.order).padStart(2, '0')}</span>
                <input
                  aria-label={`Step ${step.order} action`}
                  placeholder="Action to perform"
                  value={step.action}
                  onChange={(e) =>
                    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, action: e.target.value } : s)))
                  }
                  data-testid={`test-step-${step.order}-action`}
                />
                <input
                  aria-label={`Step ${step.order} expected result`}
                  placeholder="Expected result"
                  value={step.expected}
                  onChange={(e) =>
                    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, expected: e.target.value } : s)))
                  }
                  data-testid={`test-step-${step.order}-expected`}
                />
                {steps.length > 1 && (
                  <button type="button" onClick={() => removeStep(idx)} aria-label={`Remove step ${step.order}`} className="p-1.5 text-rose-400 hover:bg-slate-800 rounded">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="form-section grid sm:grid-cols-2 gap-3">
            <label className="field-label">Preconditions
              <textarea rows={2} maxLength={3000} placeholder="What must be true before testing?" value={preconditions} onChange={(e) => setPreconditions(e.target.value)} />
            </label>
            <label className="field-label">Test data
              <textarea rows={2} maxLength={3000} placeholder="Accounts, IDs, or data needed" value={testData} onChange={(e) => setTestData(e.target.value)} />
            </label>
            <label className="field-label">Expected result
              <textarea rows={2} maxLength={3000} placeholder="What should happen?" value={expectedResult} onChange={(e) => setExpectedResult(e.target.value)} />
            </label>
            <label className="field-label">Actual result
              <textarea rows={2} maxLength={3000} placeholder="What happened? (optional)" value={actualResult} onChange={(e) => setActualResult(e.target.value)} />
            </label>
          </div>

          <div className="frame-footer -mx-6 -mb-6">
            <button type="button" onClick={onClose} disabled={submitting} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50" data-testid="create-ticket-submit">
              {submitting ? <><span className="button-spinner" /> Creating ticket…</> : 'Create ticket'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}