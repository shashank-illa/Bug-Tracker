# Tracework client

Tracework is a React and TypeScript workspace for managing projects, bugs, test cases, and QA workflows.

## Run locally

```sh
npm install
npm run dev
```

The client uses `http://localhost:4000` for the API by default. Set `VITE_API_URL` to use another API base URL.

## Checks

```sh
npm run lint
npm run build
```

Dialogs and common controls expose accessible names and stable `data-testid` selectors for browser automation. Prefer role/name locators where possible; use the test IDs for repeated rows, workflow actions, and state-specific assertions.
