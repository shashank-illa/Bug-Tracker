# Bug Tracker deployment on Vercel

Deploy this repository as two separate Vercel projects. The Express API and
Vite frontend each use their own project and root directory; no custom domain
is required.

## 1. Deploy the API first

1. Import the repository into Vercel and set the project's **Root Directory**
   to `server`.
2. Select Vercel's **Express** framework preset. The existing Express entry
   point is `server/src/index.ts`; Vercel supports this entry point and the
   existing `app.listen` call. Do not replace it with a different framework or
   refactor the routes.
3. Configure the environment variables for the Production environment:
   - `NODE_ENV=production`
   - `CLIENT_URL` = the frontend project's exact production origin, for example
     `https://bug-tracker-web.vercel.app`. Include the scheme, but no path or
     trailing slash. This is the Vercel production URL assigned to the frontend
     project; it is not the API URL.
   - `DATABASE_URL` = the production Postgres connection string.
   - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` = two different,
     independently generated random secrets (at least 16 characters each).
     For example, run
     `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
     twice and use each result for a different variable.
4. Deploy the API and note its canonical Production domain, such as
   `https://bug-tracker-api.vercel.app`. Use the stable project production
   domain, not a one-off deployment URL.

## 2. Configure and deploy the frontend

1. Create a second Vercel project from the same repository and set its **Root
   Directory** to `client`.
2. Use the Vite build command `npm run build` and output directory `dist`.
3. Before deploying the frontend, edit `client/vercel.json`: replace
   `https://your-api-project.vercel.app` in the `/api/(.*)` rewrite destination
   with the API project's actual canonical `*.vercel.app` Production URL from
   step 1. Keep the `/api/$1` path suffix. The API must be deployed first so
   this rewrite points at its stable domain.
4. Deploy the frontend. The Vercel rewrite proxies `/api/*` to the API while
   keeping browser requests on the frontend's origin. The frontend defaults to
   relative API paths in production; do not set `VITE_API_URL` for this
   same-origin setup. During local development it continues to use
   `http://localhost:4000`.

The rewrite keeps API calls and authentication cookies first-party from the
browser's perspective. No custom domain or third-party cookies are needed.
Vercel preview URLs are different origins from the production frontend URL.
For preview authentication, add each preview frontend's exact HTTPS origin to
the API's `CLIENT_URL` value (comma-separated, with no wildcard), then redeploy
the API. Otherwise, production remains restricted to the exact origin in
`CLIENT_URL`; the API's credentialed CORS configuration does not allow arbitrary
origins.

## Database setup and secrets

Apply the schema to the intended production database by running
`npm run db:migrate` from `server` with `DATABASE_URL` configured for that
database, before using the deployed app. This runs Drizzle Kit's schema push.
Do not run `npm run db:seed` in production: it creates demo users and sample
data.

Keep database credentials and JWT secrets in Vercel's environment settings,
never in source control. `server/.env.example` contains safe placeholders for
local development; copy it to `server/.env` and replace the placeholders only
in your local, untracked environment file.
