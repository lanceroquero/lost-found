# DOrSU Lost & Found Management System

ITPFE 1 project. Current stage: **Activity 1 (Web essentials and modern JavaScript)**, Git tag `activity-1`.

## Run it
ES modules do not load from `file://`, so serve the folder:

    npm run dev        # uses npx serve, then open the printed URL

or use the VS Code "Live Server" extension on `index.html`.

## What is here
- `index.html` browse + search/filter, hero image, captioned guide video
- `item.html?id=N` item details and claim form (found items only)
- `report.html` lost/found report form with inline validation
- `login.html` log in / create account with inline validation
- `src/css/style.css` responsive styles
- `src/js/` ES modules: `data.js` (sample data), `utils.js`, `validate.js` (form prevalidation), one script per page
- `assets/` hero.webp, guide.mp4, guide.vtt (captions)

Test

Data is sample data and nothing is saved yet. The server arrives in Activity 5 and the database in Activity 6.
