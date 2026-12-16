# DOrSU Lost & Found Management System

ITPFE 1 project. Current stage: **Activity 5 (Node.js and Express REST API)**, Git tag `activity-5`. Earlier stages are tags `activity-1` to `activity-4`.

## Run it
ES modules do not load from `file://`, so serve the folder:

    npm run dev        # uses npx serve, then open the printed URL
    npm run lint       # ESLint: unused variables, undefined globals, views must not import the model
    npm test           # unit tests for logic.js and model.js, plus MVC rule checks (Node 18+)

or use the VS Code "Live Server" extension on `index.html`.

## What is here
- `server/` Express app: `app.js` (middleware order), `routes/reports.js` (REST API), `store.js` (JSON file store), `middleware/` (logger, 404, error handler)
- `requests.http` every endpoint, including failures (VS Code REST Client)
- `public/` the four HTML pages (the only folder besides `src/` and `assets/` the server exposes)
- `public/index.html` browse + search/filter, hero image, captioned guide video
- `public/item.html?id=N` item details and claim form (found items only)
- `public/report.html` lost/found report form with inline validation
- `public/login.html` log in / create account with inline validation
- `src/css/style.css` responsive styles
- `src/js/logic.js` pure business rules (validation, match score, archive rule, Intl formatting). No DOM.
- `tests/` unit tests for logic.js and model.js, and `architecture.test.js` which checks the MVC rules
- `src/js/model.js` application state (no DOM). `src/js/controller.js` connects model and views.
- `src/js/views/` one class per screen, all extending `View.js`. Views never import the model.
- `src/js/` also: `config.js` (categories and locations, shared with the server), `utils.js`, `validate.js` (form prevalidation helper)
- `assets/` hero.webp, guide.mp4, guide.vtt (captions)

Reports and claims are saved on the server. There is no login protection yet; accounts, JWT, ownership rules and the database arrive in Activity 6.

## API
`GET /api/reports` (filters: q, item_type, category, location, from, to), `GET /api/reports/:id`, `GET /api/reports/:id/matches`, `POST /api/reports`, `PATCH /api/reports/:id`, `DELETE /api/reports/:id`, `POST /api/reports/:id/claims`. Errors are JSON: `{ "error": "message", "field": "item_name" }`.
