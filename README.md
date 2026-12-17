# DOrSU Lost & Found Management System

ITPFE 1 project. Current stage: **Activity 6 (Database and basic auth)**, Git tag `activity-6`. Earlier stages are tags `activity-1` to `activity-5`.

Students, faculty and staff report lost and found items, get notified about likely matches, and claim items. An administrator checks proof of ownership before anything is released.

## Run it
Needs Node 22.13 or newer, up to Node 24 (check with `node -v`). The database is SQLite built into Node, so there is nothing to compile.

    npm install
    cp .env.example .env     # then edit .env: set JWT_SECRET to a long random value
    npm run seed             # creates data/lostfound.db with sample accounts and reports
    npm run dev              # open http://localhost:3000

Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
The server refuses to start if `JWT_SECRET` is missing, short, or still `change-me`.

Other commands: `npm test` (unit and API tests), `npm run lint` (ESLint), `npm run seed` (**deletes** all data and reloads the samples).

## Deploy (one website serves both the pages and the API)
The Express server serves the front end and the REST API from one address, so one deployment covers both. These steps are for Render; check Render's current screens, because dashboards change.

1. Push the repo to GitHub.
2. In Render choose **New > Web Service** and connect the repo. (Or **New > Blueprint**, which reads `render.yaml` and fills in the rest.)
3. Settings: build command `npm install`, start command `npm start`, instance type **Free**, health check path `/healthz`.
4. Environment variables (Environment tab):

| Variable | Value |
|---|---|
| `NODE_VERSION` | `24` (the database needs Node 22.13 or newer) |
| `NODE_ENV` | `production` |
| `AUTO_SEED` | `true` (fills an empty database with sample reports and accounts) |
| `JWT_SECRET` | a long random value (Render can generate one) |
| `ADMIN_PASSWORD` | your own password for `admin@dorsu.test`, 10+ characters |
| `STUDENT_PASSWORD` | your own password for the two student accounts, 10+ characters |

5. Deploy, then open the URL. Use the passwords you chose, **not** the sample ones above. With `NODE_ENV=production` and `AUTO_SEED=true` the server refuses to start if you leave the sample passwords.

**Free hosting limits (as documented by Render):** the filesystem is temporary, so the SQLite file, new accounts and new reports are lost whenever the service restarts, redeploys or sleeps. It sleeps after 15 minutes without traffic and takes about a minute to wake up. Sample data returns automatically because of `AUTO_SEED`. To keep data, use a paid instance with a persistent disk, or move the data to a hosted database.

## Sample accounts (from the seed, for local testing only)
| Role | Email | Password |
|---|---|---|
| Administrator | admin@dorsu.test | @Admin1234 |
| User | student1@dorsu.test | @Student1234 |
| User | student2@dorsu.test | @Student1234 |

Never use these passwords outside your own computer.

## What is here
- `public/` the HTML pages: browse, item details, report form, login/register, my reports, notifications, admin
- `src/js/model.js` state and `fetch` calls (no DOM). `controller.js` connects model and views. `views/` one class per screen, all extending `View.js`. Views never import the model.
- `src/js/logic.js` pure business rules shared by browser and server (validation, match score, filters, statuses). `config.js` shared category and location lists.
- `server/` Express app: `app.js` (middleware order), `db.js` (SQLite schema, `node:sqlite`), `repository.js` (all SQL), `routes/` (`auth`, `reports`, `me`, `admin`), `middleware/` (auth, logger, 404, errors), `seed.js`
- `tests/` logic, model, API, auth, access (403) and architecture tests
- `requests.http` every endpoint, including failures (VS Code REST Client)

The server only exposes `public/`, `src/` and `assets/`. Server code, `.env` and the database file are never served.

## Security notes
- Passwords are hashed with bcrypt (the `bcryptjs` package) and never returned by the API.
- Login returns a JWT that lasts 15 minutes since your last request; each response carries a renewed token. The browser also logs you out after 15 minutes without clicks or key presses.
- A user can only edit or cancel their own reports (403 otherwise). Administrator routes check the role on the server, using the database, not the token.
- A suspended account stops working immediately, even with a valid token.
- All SQL uses bound parameters. All text shown on a page is HTML-escaped.
- Not done: rate limiting on login, HTTPS (use a reverse proxy when deploying), photo uploads, email notifications.

## API
Public: `GET /api/reports` (filters: q, item_type, category, location, from, to), `GET /api/reports/:id`, `GET /api/reports/:id/matches`.
Login needed: `POST /api/reports`, `PATCH` and `DELETE /api/reports/:id` (owner only), `POST /api/reports/:id/claims`, `GET /api/me/reports`, `/api/me/claims`, `/api/me/notifications`, `GET /api/auth/me`.
Auth: `POST /api/auth/register`, `POST /api/auth/login`.
Administrator only: `GET /api/admin/claims`, `PATCH /api/admin/claims/:id`, `PATCH /api/admin/reports/:id/status`, `GET /api/admin/matches`, `GET` and `PATCH /api/admin/users`, `GET /api/admin/logs`, `GET /api/admin/summary`.
Errors are JSON: `{ "error": "message", "field": "item_name" }`.
