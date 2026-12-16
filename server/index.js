import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createStore } from './store.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 3000;
const file = process.env.DATA_FILE || path.join(root, 'data', 'store.json');

createApp({ store: createStore(file) }).listen(port, () => {
  console.log(`DOrSU Lost & Found running at http://localhost:${port}`);
});
