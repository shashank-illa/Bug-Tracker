# TanStack Query Cache Changes

These changes are on the `test-cache` branch.

## What changed

- Added `@tanstack/react-query` and wrapped the React app in a `QueryClientProvider`.
- Configured queries to stay fresh for 30 seconds, remain cached for 5 minutes after use, avoid automatic retries, and not refetch on window focus.
- Migrated API reads to TanStack Query for authentication, dashboard, projects, users, project details and environments, filtered tickets, assigned tickets, sprints and sprint tasks, ticket comments, and activity.
- Added query keys scoped by signed-in user and, where applicable, project, ticket, and ticket filters.
- Updated existing write flows to invalidate affected cached queries after successful changes.
- Clear user-scoped cached data when logging out or changing accounts. Cache data is in memory only and is not persisted across browser restarts.
- Kept CSV export as a direct request because it downloads a file rather than displaying reusable query data.

## Validation

- `npm --prefix client run build` passed.
- ESLint passed for the changed TanStack-related files.
- The production build still reports Vite's bundle-size warning for a chunk just over 500 kB; the build succeeds.
