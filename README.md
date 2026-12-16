# DOrSU Lost & Found Management System

ITPFE 1 project. Current stage: **Activity 2 (Client-side application logic)**, Git tag `activity-2`. Activity 1 is tag `activity-1`.

## Run it
ES modules do not load from `file://`, so serve the folder:

    npm run dev        # uses npx serve, then open the printed URL
    npm test           # runs the unit tests for src/js/logic.js (Node 18+)

or use the VS Code "Live Server" extension on `index.html`.

## What is here
- `index.html` browse + search/filter, hero image, captioned guide video
- `item.html?id=N` item details and claim form (found items only)
- `report.html` lost/found report form with inline validation
- `login.html` log in / create account with inline validation
- `src/css/style.css` responsive styles
- `src/js/logic.js` pure business rules (validation, match score, archive rule, Intl formatting). No DOM.
- `tests/logic.test.js` unit tests for logic.js
- `src/js/` ES modules: `data.js` (sample data), `utils.js`, `validate.js` (form prevalidation), one script per page
- `assets/` hero.webp, guide.mp4, guide.vtt (captions)

Data is sample data and nothing is saved yet. The server arrives in Activity 5 and the database in Activity 6.
