export const queryKeys = {
  authMe: ['auth', 'me'] as const,
  dashboard: (userId: number) => ['dashboard', userId] as const,
  projects: (userId: number) => ['projects', userId] as const,
  project: (userId: number, projectId: number) => ['project', userId, projectId] as const,
  environments: (userId: number, projectId: number) =>
    ['project', userId, projectId, 'environments'] as const,
  ticketsPrefix: (userId: number, projectId: number) =>
    ['project', userId, projectId, 'tickets'] as const,
  tickets: (userId: number, projectId: number, params: Record<string, string | number | boolean>) =>
    ['project', userId, projectId, 'tickets', params] as const,
  assignedTickets: (userId: number) => ['assigned-tickets', userId] as const,
  users: (userId: number) => ['users', userId] as const,
  sprints: (userId: number, projectId: number) =>
    ['project', userId, projectId, 'sprints'] as const,
  sprintTasks: (userId: number, projectId: number, sprintId: number) =>
    ['project', userId, projectId, 'sprints', sprintId, 'tasks'] as const,
  unassignedSprintTasks: (userId: number, projectId: number) =>
    ['project', userId, projectId, 'sprints', 'unassigned-tasks'] as const,
  ticketComments: (userId: number, projectId: number, ticketId: number) =>
    ['project', userId, projectId, 'ticket', ticketId, 'comments'] as const,
  ticketActivity: (userId: number, projectId: number, ticketId: number) =>
    ['project', userId, projectId, 'ticket', ticketId, 'activity'] as const,
};
