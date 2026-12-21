# Tracework client

Tracework is a React and TypeScript workspace for managing projects, bugs, test cases, and QA workflows.

## Run locally

```sh
npm install
npm run dev
```

The client uses `http://localhost:4000` for the API by default. Set `VITE_API_URL` to use another API base URL.

On Windows, run `start-app.bat` from the repository root to build and start the API and client in separate terminal windows. Keep both windows open while using the app.

## Checks

```sh
npm run lint
npm run build
```

Dialogs and common controls expose accessible names and stable `data-testid` selectors for browser automation. Prefer role/name locators where possible; use the test IDs for repeated rows, workflow actions, and state-specific assertions.

## Project workflows

Open a project and select **Sprints** to create, edit, start, complete, or delete sprints and assign unassigned project tickets. Tickets belong to at most one sprint; deleting a sprint leaves its tickets in the project as unassigned. Sprint actions use project-scoped API routes and require the same project access as ticket workflows.

Ticket filter controls are drafts until **Apply** is selected. The theme toggle in the workspace header persists the light/dark choice in browser storage.

From the repository root, apply the server schema update before using sprint workflows:

```sh
npm --prefix server run db:migrate
```

Sprint controls expose stable selectors such as `create-sprint`, `sprint-card-<id>`, `sprint-start-<id>`, `sprint-complete-<id>`, and `sprint-tasks-<id>`.
