# DOrSU Lost & Found Management System

ITPFE 1 project. Current stage: **Activity 4 (Consolidation and review)**, Git tag `activity-4`. Earlier stages are tags `activity-1`, `activity-2`, and `activity-3`.

## Run it
ES modules do not load from `file://`, so serve the folder:

    npm run dev        # uses npx serve, then open the printed URL
    npm run lint       # ESLint: unused variables, undefined globals, views must not import the model
    npm test           # unit tests for logic.js and model.js, plus MVC rule checks (Node 18+)

or use the VS Code "Live Server" extension on `index.html`.

## What is here
- `index.html` browse + search/filter, hero image, captioned guide video
- `item.html?id=N` item details and claim form (found items only)
- `report.html` lost/found report form with inline validation
- `login.html` log in / create account with inline validation
- `src/css/style.css` responsive styles
- `src/js/logic.js` pure business rules (validation, match score, archive rule, Intl formatting). No DOM.
- `tests/` unit tests for logic.js and model.js, and `architecture.test.js` which checks the MVC rules
- `src/js/model.js` application state (no DOM). `src/js/controller.js` connects model and views.
- `src/js/views/` one class per screen, all extending `View.js`. Views never import the model.
- `src/js/` also: `config.js` (categories and locations), `sample-data.js`, `utils.js`, `validate.js` (form prevalidation helper)
- `assets/` hero.webp, guide.mp4, guide.vtt (captions)

Data is sample data and nothing is saved yet. The server arrives in Activity 5 and the database in Activity 6.
