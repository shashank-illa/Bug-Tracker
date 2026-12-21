import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, Check, CircleDot, Clock3, ListTodo, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useFeedback } from '../context/FeedbackContext';

type SprintState = 'PLANNED' | 'ACTIVE' | 'COMPLETED';

interface Sprint {
  id: number;
  projectId: number;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  state: SprintState;
  ticketCount: number;
}

interface SprintTask {
  id: number;
  testCaseKey: string;
  title: string;
  type: 'Bug' | 'Test Case';
  priority: string;
  environmentName: string;
}

interface Props {
  projectId: number;
}

function localDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultDates() {
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 13);
  return { startDate: localDateValue(start), endDate: localDateValue(end) };
}

function displayDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function responseError(error: unknown, fallback: string) {
  return (
    (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
    fallback
  );
}

export default function ProjectSprintsPanel({ projectId }: Props) {
  const { notify } = useFeedback();
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editorSprint, setEditorSprint] = useState<Sprint | null>(null);
  const [managingSprint, setManagingSprint] = useState<Sprint | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Sprint | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadSprints = async () => {
    setLoading(true);
    try {
      const response = await api.get<{ sprints: Sprint[] }>(`/api/projects/${projectId}/sprints`);
      setSprints(response.data.sprints);
      setLoadError(null);
    } catch (error) {
      setLoadError(responseError(error, 'Sprints could not be loaded.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api.get<{ sprints: Sprint[] }>(`/api/projects/${projectId}/sprints`)
      .then((response) => {
        if (!active) return;
        setSprints(response.data.sprints);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(responseError(error, 'Sprints could not be loaded.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [projectId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (deleteTarget) setDeleteTarget(null);
      else if (managingSprint) setManagingSprint(null);
      else if (editorSprint) setEditorSprint(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteTarget, editorSprint, managingSprint]);

  const openNewSprint = () => {
    const dates = getDefaultDates();
    setEditorSprint({
      id: 0,
      projectId,
      name: '',
      goal: '',
      ...dates,
      state: 'PLANNED',
      ticketCount: 0,
    });
  };

  const saveSprint = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editorSprint) return;
    setSaving(true);
    try {
      const payload = {
        name: editorSprint.name.trim(),
        goal: editorSprint.goal.trim(),
        startDate: editorSprint.startDate,
        endDate: editorSprint.endDate,
      };
      if (editorSprint.id) {
        await api.patch(`/api/projects/${projectId}/sprints/${editorSprint.id}`, payload);
        notify('success', 'Sprint details updated.');
      } else {
        await api.post(`/api/projects/${projectId}/sprints`, payload);
        notify('success', 'Sprint created.');
      }
      setEditorSprint(null);
      await loadSprints();
    } catch (error) {
      notify('error', responseError(error, 'Sprint could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  const changeState = async (sprint: Sprint, state: SprintState) => {
    try {
      await api.patch(`/api/projects/${projectId}/sprints/${sprint.id}`, { state });
      notify('success', state === 'ACTIVE' ? 'Sprint started.' : 'Sprint completed.');
      await loadSprints();
    } catch (error) {
      notify('error', responseError(error, 'Sprint state could not be updated.'));
    }
  };

  const deleteSprint = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/projects/${projectId}/sprints/${deleteTarget.id}`);
      notify('success', 'Sprint deleted. Its tickets are now unassigned.');
      setDeleteTarget(null);
      await loadSprints();
    } catch (error) {
      notify('error', responseError(error, 'Sprint could not be deleted.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="page-stack" aria-label="Project sprints" data-testid="project-sprints">
      <div className="sprint-panel-heading">
        <div>
          <div className="page-eyebrow">Plan and deliver</div>
          <h2 className="panel-title">Project sprints</h2>
          <p className="page-description">Set sprint goals, manage dates, and organize project tickets.</p>
        </div>
        <button type="button" className="primary-button" onClick={openNewSprint} data-testid="create-sprint">
          <Plus size={16} aria-hidden="true" /> Create sprint
        </button>
      </div>

      {loadError && (
        <div className="inline-notice" data-kind="error" role="alert">
          <div className="notice-copy"><strong>Sprints unavailable</strong>{loadError}</div>
          <button type="button" className="secondary-button" onClick={() => void loadSprints()}>Try again</button>
        </div>
      )}

      {loading && sprints.length === 0 ? (
        <div className="sprint-card-grid" aria-busy="true" aria-label="Loading sprints">
          {[1, 2, 3].map((item) => <div key={item} className="sprint-card skeleton" />)}
        </div>
      ) : loadError && sprints.length === 0 ? null : sprints.length === 0 ? (
        <div className="empty-panel sprint-empty">
          <span className="empty-icon"><CalendarDays size={23} aria-hidden="true" /></span>
          <h2>No sprints yet</h2>
          <p>Create a sprint to set a delivery goal, define its dates, and start assigning project tickets.</p>
          <button type="button" className="primary-button" onClick={openNewSprint}>
            <Plus size={16} aria-hidden="true" /> Create first sprint
          </button>
        </div>
      ) : (
        <div className="sprint-card-grid">
          {sprints.map((sprint) => (
            <article key={sprint.id} className="sprint-card" data-testid={`sprint-card-${sprint.id}`}>
              <div className="sprint-card-top">
                <span className={`sprint-state sprint-state-${sprint.state.toLowerCase()}`}>
                  <CircleDot size={13} aria-hidden="true" />
                  {sprint.state === 'PLANNED' ? 'Planned' : sprint.state === 'ACTIVE' ? 'Active' : 'Completed'}
                </span>
                <div className="sprint-card-actions">
                  <button type="button" className="icon-button" aria-label={`Edit ${sprint.name}`} onClick={() => setEditorSprint(sprint)}>
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-button sprint-delete-button" aria-label={`Delete ${sprint.name}`} onClick={() => setDeleteTarget(sprint)}>
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <h3 className="sprint-card-title">{sprint.name}</h3>
              <p className="sprint-card-goal">{sprint.goal || 'No sprint goal added.'}</p>
              <div className="sprint-card-meta">
                <span><CalendarDays size={14} aria-hidden="true" />{displayDate(sprint.startDate)} – {displayDate(sprint.endDate)}</span>
                <span><ListTodo size={14} aria-hidden="true" />{sprint.ticketCount} {sprint.ticketCount === 1 ? 'ticket' : 'tickets'}</span>
              </div>
              <div className="sprint-card-footer">
                <button type="button" className="secondary-button" onClick={() => setManagingSprint(sprint)} data-testid={`sprint-tasks-${sprint.id}`}>
                  <ListTodo size={15} aria-hidden="true" /> Manage tasks
                </button>
                {sprint.state === 'PLANNED' && (
                  <button type="button" className="sprint-action-button" onClick={() => void changeState(sprint, 'ACTIVE')} data-testid={`sprint-start-${sprint.id}`}>
                    <Play size={14} aria-hidden="true" /> Start
                  </button>
                )}
                {sprint.state === 'ACTIVE' && (
                  <button type="button" className="sprint-action-button" onClick={() => void changeState(sprint, 'COMPLETED')} data-testid={`sprint-complete-${sprint.id}`}>
                    <Check size={15} aria-hidden="true" /> Complete
                  </button>
                )}
                {sprint.state === 'COMPLETED' && (
                  <span className="sprint-completed-label"><Check size={14} aria-hidden="true" /> Done</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {editorSprint && (
        <SprintEditor
          sprint={editorSprint}
          saving={saving}
          onChange={setEditorSprint}
          onClose={() => setEditorSprint(null)}
          onSubmit={saveSprint}
        />
      )}

      {managingSprint && (
        <SprintTasksModal
          projectId={projectId}
          sprint={managingSprint}
          onClose={() => setManagingSprint(null)}
          onChanged={loadSprints}
        />
      )}

      {deleteTarget && (
        <div className="nested-frame-backdrop">
          <section className="nested-frame sprint-confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-sprint-title">
            <div className="confirm-icon danger"><Trash2 size={20} aria-hidden="true" /></div>
            <h2 id="delete-sprint-title">Delete {deleteTarget.name}?</h2>
            <p>Tickets assigned to this sprint will remain in the project but become unassigned.</p>
            <div className="confirm-actions">
              <button type="button" className="secondary-button" onClick={() => setDeleteTarget(null)} disabled={deleting}>Keep sprint</button>
              <button type="button" className="danger-button" onClick={() => void deleteSprint()} disabled={deleting} data-testid="confirm-delete-sprint">
                {deleting ? 'Deleting…' : 'Delete sprint'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function SprintEditor({
  sprint,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  sprint: Sprint;
  saving: boolean;
  onChange: (sprint: Sprint) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const isNew = sprint.id === 0;
  return (
    <div className="frame-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
      <section className="frame-window frame-compact" role="dialog" aria-modal="true" aria-labelledby="sprint-editor-title" data-testid="sprint-editor-dialog">
        <div className="frame-heading">
          <div>
            <span className="page-eyebrow">Sprint planning</span>
            <h2 id="sprint-editor-title">{isNew ? 'Create sprint' : 'Edit sprint'}</h2>
            <p>Define the sprint goal and delivery window.</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close sprint editor" onClick={onClose} disabled={saving}><X size={18} /></button>
        </div>
        <form onSubmit={onSubmit}>
          <div className="frame-content sprint-form">
            <label className="field-label" htmlFor="sprint-name">Sprint name</label>
            <input id="sprint-name" className="form-input" required minLength={2} maxLength={120} value={sprint.name} onChange={(event) => onChange({ ...sprint, name: event.target.value })} data-testid="sprint-name" />
            <label className="field-label" htmlFor="sprint-goal">Goal</label>
            <textarea id="sprint-goal" className="form-input sprint-goal-input" maxLength={1000} value={sprint.goal} onChange={(event) => onChange({ ...sprint, goal: event.target.value })} placeholder="What outcome should this sprint deliver?" data-testid="sprint-goal" />
            <div className="sprint-date-fields">
              <div>
                <label className="field-label" htmlFor="sprint-start-date">Start date</label>
                <input id="sprint-start-date" className="form-input" type="date" required value={sprint.startDate} onChange={(event) => onChange({ ...sprint, startDate: event.target.value })} data-testid="sprint-start-date" />
              </div>
              <div>
                <label className="field-label" htmlFor="sprint-end-date">End date</label>
                <input id="sprint-end-date" className="form-input" type="date" required min={sprint.startDate} value={sprint.endDate} onChange={(event) => onChange({ ...sprint, endDate: event.target.value })} data-testid="sprint-end-date" />
              </div>
            </div>
          </div>
          <div className="frame-footer">
            <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="primary-button" disabled={saving} data-testid="save-sprint">
              {saving ? 'Saving…' : isNew ? 'Create sprint' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SprintTasksModal({
  projectId,
  sprint,
  onClose,
  onChanged,
}: {
  projectId: number;
  sprint: Sprint;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { notify } = useFeedback();
  const [assigned, setAssigned] = useState<SprintTask[]>([]);
  const [unassigned, setUnassigned] = useState<SprintTask[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadTasks = async () => {
    try {
      const [assignedResponse, unassignedResponse] = await Promise.all([
        api.get<{ tickets: SprintTask[] }>(`/api/projects/${projectId}/sprints/${sprint.id}/tasks`),
        api.get<{ tickets: SprintTask[] }>(`/api/projects/${projectId}/sprints/unassigned-tasks`),
      ]);
      setAssigned(assignedResponse.data.tickets);
      setUnassigned(unassignedResponse.data.tickets);
      setLoadError(null);
    } catch (error) {
      setLoadError(responseError(error, 'Sprint tasks could not be loaded.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<{ tickets: SprintTask[] }>(`/api/projects/${projectId}/sprints/${sprint.id}/tasks`),
      api.get<{ tickets: SprintTask[] }>(`/api/projects/${projectId}/sprints/unassigned-tasks`),
    ])
      .then(([assignedResponse, unassignedResponse]) => {
        if (!active) return;
        setAssigned(assignedResponse.data.tickets);
        setUnassigned(unassignedResponse.data.tickets);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(responseError(error, 'Sprint tasks could not be loaded.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [projectId, sprint.id]);

  const assignTask = async () => {
    const taskId = Number(selectedTaskId);
    if (!taskId) return;
    setUpdatingTaskId(taskId);
    try {
      await api.put(`/api/projects/${projectId}/sprints/${sprint.id}/tasks/${taskId}`);
      setSelectedTaskId('');
      await loadTasks();
      await onChanged();
      notify('success', 'Ticket added to sprint.');
    } catch (error) {
      notify('error', responseError(error, 'Ticket could not be added to the sprint.'));
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const removeTask = async (task: SprintTask) => {
    setUpdatingTaskId(task.id);
    try {
      await api.delete(`/api/projects/${projectId}/sprints/${sprint.id}/tasks/${task.id}`);
      await loadTasks();
      await onChanged();
      notify('success', 'Ticket removed from sprint.');
    } catch (error) {
      notify('error', responseError(error, 'Ticket could not be removed from the sprint.'));
    } finally {
      setUpdatingTaskId(null);
    }
  };

  return (
    <div className="frame-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="frame-window frame-wide" role="dialog" aria-modal="true" aria-labelledby="sprint-tasks-title" data-testid="sprint-tasks-dialog">
        <div className="frame-heading">
          <div>
            <span className="page-eyebrow">{sprint.state === 'COMPLETED' ? 'Completed sprint' : 'Sprint planning'}</span>
            <h2 id="sprint-tasks-title">{sprint.name} · Tasks</h2>
            <p>{sprint.goal || 'Assign and review the tickets planned for this sprint.'}</p>
          </div>
          <button type="button" className="icon-button" aria-label="Close sprint tasks" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="frame-content sprint-task-manager">
          {sprint.state !== 'COMPLETED' && (
            <div className="sprint-task-add">
              <div className="sprint-task-select">
                <label className="field-label" htmlFor="sprint-add-task">Add an unassigned ticket</label>
                <select id="sprint-add-task" className="form-input" value={selectedTaskId} onChange={(event) => setSelectedTaskId(event.target.value)} disabled={loading || unassigned.length === 0}>
                  <option value="">{unassigned.length ? 'Choose a ticket…' : 'No unassigned tickets available'}</option>
                  {unassigned.map((task) => (
                    <option key={task.id} value={task.id}>{task.testCaseKey} · {task.title}</option>
                  ))}
                </select>
              </div>
              <button type="button" className="primary-button sprint-add-button" onClick={() => void assignTask()} disabled={!selectedTaskId || updatingTaskId !== null} data-testid="assign-sprint-task">
                <Plus size={15} aria-hidden="true" /> Add ticket
              </button>
            </div>
          )}
          {loadError && <div className="inline-notice" data-kind="error" role="alert"><div className="notice-copy"><strong>Task list unavailable</strong>{loadError}</div><button type="button" className="secondary-button" onClick={() => void loadTasks()}>Try again</button></div>}
          <div className="sprint-assigned-heading">
            <h3>Assigned tickets</h3>
            <span>{assigned.length} {assigned.length === 1 ? 'ticket' : 'tickets'}</span>
          </div>
          {loading ? (
            <div className="sprint-task-list" aria-busy="true" aria-label="Loading sprint tasks">
              {[1, 2].map((item) => <div key={item} className="sprint-task-row skeleton" />)}
            </div>
          ) : loadError && assigned.length === 0 ? null : assigned.length === 0 ? (
            <div className="sprint-task-empty"><Clock3 size={18} aria-hidden="true" />No tickets are assigned to this sprint yet.</div>
          ) : (
            <div className="sprint-task-list">
              {assigned.map((task) => (
                <div key={task.id} className="sprint-task-row" data-testid={`sprint-task-${task.id}`}>
                  <div className="sprint-task-key">{task.testCaseKey}</div>
                  <div className="sprint-task-copy"><strong>{task.title}</strong><span>{task.type} · {task.environmentName}</span></div>
                  <span className="sprint-task-priority">{task.priority}</span>
                  {sprint.state !== 'COMPLETED' && (
                    <button type="button" className="icon-button sprint-remove-task" aria-label={`Remove ${task.testCaseKey} from sprint`} onClick={() => void removeTask(task)} disabled={updatingTaskId === task.id}>
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="frame-footer">
          <button type="button" className="secondary-button" onClick={onClose}>Close</button>
        </div>
      </section>
    </div>
  );
}
