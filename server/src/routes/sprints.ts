import { Router } from 'express';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { environments, sprints, tickets } from '../db/schema.js';
import { requireAuth, requireProjectAccess } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

export const sprintsRouter = Router({ mergeParams: true });

sprintsRouter.use(requireAuth, requireProjectAccess);

const stateSchema = z.enum(['PLANNED', 'ACTIVE', 'COMPLETED']);
const sprintFields = {
  name: z.string().trim().min(2).max(120),
  goal: z.string().trim().max(1000).default(''),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
};

const createSprintSchema = z.object(sprintFields).refine(
  (sprint) => sprint.endDate >= sprint.startDate,
  { message: 'End date must be on or after the start date', path: ['endDate'] }
);
const updateSprintSchema = z.object({
  name: sprintFields.name.optional(),
  goal: sprintFields.goal.optional(),
  startDate: sprintFields.startDate.optional(),
  endDate: sprintFields.endDate.optional(),
  state: stateSchema.optional(),
});

function parseId(
  params: Record<string, string | string[] | undefined>,
  field: string
): number {
  const raw = params[field];
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError(`Invalid ${field}`, 400);
  }
  return value;
}

sprintsRouter.get('/', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const rows = await db
      .select()
      .from(sprints)
      .where(eq(sprints.projectId, projectId))
      .orderBy(asc(sprints.startDate), asc(sprints.id));
    const counts = await db
      .select({ sprintId: tickets.sprintId, count: sql<number>`count(*)::int` })
      .from(tickets)
      .where(eq(tickets.projectId, projectId))
      .groupBy(tickets.sprintId);
    const countBySprintId = new Map(counts.map((row) => [row.sprintId, row.count]));
    res.json({
      sprints: rows.map((sprint) => ({
        ...sprint,
        ticketCount: countBySprintId.get(sprint.id) ?? 0,
      })),
    });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.get('/unassigned-tasks', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const rows = await db
      .select({
        id: tickets.id,
        testCaseKey: tickets.testCaseKey,
        title: tickets.title,
        type: tickets.type,
        priority: tickets.priority,
        environmentName: environments.name,
      })
      .from(tickets)
      .innerJoin(environments, eq(tickets.environmentId, environments.id))
      .where(and(eq(tickets.projectId, projectId), isNull(tickets.sprintId)))
      .orderBy(asc(tickets.testCaseKey));
    res.json({ tickets: rows });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.get('/:sprintId', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const sprintId = parseId(req.params, 'sprintId');
    const [sprint] = await db
      .select()
      .from(sprints)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .limit(1);
    if (!sprint) throw new AppError('Sprint not found', 404);
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(tickets)
      .where(eq(tickets.sprintId, sprintId));
    res.json({ sprint: { ...sprint, ticketCount: count } });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.post('/', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const parsed = createSprintSchema.parse(req.body);
    const [sprint] = await db
      .insert(sprints)
      .values({ projectId, ...parsed })
      .returning();
    res.status(201).json({ sprint: { ...sprint, ticketCount: 0 } });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.patch('/:sprintId', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const sprintId = parseId(req.params, 'sprintId');
    const parsed = updateSprintSchema.parse(req.body);
    const [existing] = await db
      .select()
      .from(sprints)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .limit(1);
    if (!existing) throw new AppError('Sprint not found', 404);

    if (existing.state === 'COMPLETED' && parsed.state && parsed.state !== 'COMPLETED') {
      throw new AppError('A completed sprint cannot be restarted', 409);
    }
    if (parsed.state === 'PLANNED' && existing.state !== 'PLANNED') {
      throw new AppError('Started sprints cannot return to planned state', 409);
    }
    if (parsed.state === 'ACTIVE' && existing.state !== 'PLANNED') {
      throw new AppError('Only planned sprints can be started', 409);
    }
    if (parsed.state === 'COMPLETED' && existing.state !== 'ACTIVE') {
      throw new AppError('Only active sprints can be completed', 409);
    }

    const startDate = parsed.startDate ?? existing.startDate;
    const endDate = parsed.endDate ?? existing.endDate;
    if (endDate < startDate) {
      throw new AppError('End date must be on or after the start date', 400);
    }

    const [sprint] = await db
      .update(sprints)
      .set({ ...parsed, updatedAt: new Date() })
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .returning();
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(tickets)
      .where(eq(tickets.sprintId, sprintId));
    res.json({ sprint: { ...sprint, ticketCount: count } });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.delete('/:sprintId', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const sprintId = parseId(req.params, 'sprintId');
    const [deleted] = await db
      .delete(sprints)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .returning({ id: sprints.id });
    if (!deleted) throw new AppError('Sprint not found', 404);
    res.json({ message: 'Sprint deleted' });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.get('/:sprintId/tasks', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const sprintId = parseId(req.params, 'sprintId');
    const [sprint] = await db
      .select({ id: sprints.id })
      .from(sprints)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .limit(1);
    if (!sprint) throw new AppError('Sprint not found', 404);

    const rows = await db
      .select({
        id: tickets.id,
        testCaseKey: tickets.testCaseKey,
        title: tickets.title,
        type: tickets.type,
        priority: tickets.priority,
        environmentName: environments.name,
      })
      .from(tickets)
      .innerJoin(environments, eq(tickets.environmentId, environments.id))
      .where(and(eq(tickets.projectId, projectId), eq(tickets.sprintId, sprintId)))
      .orderBy(asc(tickets.testCaseKey));
    res.json({ tickets: rows });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.put('/:sprintId/tasks/:ticketId', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const sprintId = parseId(req.params, 'sprintId');
    const ticketId = parseId(req.params, 'ticketId');
    const [sprint] = await db
      .select({ id: sprints.id, state: sprints.state })
      .from(sprints)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .limit(1);
    if (!sprint) throw new AppError('Sprint not found', 404);
    if (sprint.state === 'COMPLETED') throw new AppError('Completed sprints cannot accept tasks', 409);

    const [ticket] = await db
      .update(tickets)
      .set({ sprintId, updatedAt: new Date() })
      .where(and(eq(tickets.id, ticketId), eq(tickets.projectId, projectId)))
      .returning({ id: tickets.id });
    if (!ticket) throw new AppError('Ticket not found', 404);
    res.json({ message: 'Ticket assigned to sprint' });
  } catch (err) {
    next(err);
  }
});

sprintsRouter.delete('/:sprintId/tasks/:ticketId', async (req, res, next) => {
  try {
    const projectId = parseId(req.params, 'projectId');
    const sprintId = parseId(req.params, 'sprintId');
    const ticketId = parseId(req.params, 'ticketId');
    const [sprint] = await db
      .select({ id: sprints.id, state: sprints.state })
      .from(sprints)
      .where(and(eq(sprints.id, sprintId), eq(sprints.projectId, projectId)))
      .limit(1);
    if (!sprint) throw new AppError('Sprint not found', 404);
    if (sprint.state === 'COMPLETED') throw new AppError('Completed sprints cannot change tasks', 409);

    const [ticket] = await db
      .update(tickets)
      .set({ sprintId: null, updatedAt: new Date() })
      .where(
        and(
          eq(tickets.id, ticketId),
          eq(tickets.projectId, projectId),
          eq(tickets.sprintId, sprintId)
        )
      )
      .returning({ id: tickets.id });
    if (!ticket) throw new AppError('Ticket is not assigned to this sprint', 404);
    res.json({ message: 'Ticket removed from sprint' });
  } catch (err) {
    next(err);
  }
});
