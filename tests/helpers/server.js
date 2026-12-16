// Starts the real Express app on a random port with a throwaway data file.
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server/app.js';
import { createStore } from '../../server/store.js';

export const startTestServer = async (file) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dorsu-'));
  const dataFile = file ?? path.join(dir, 'store.json');
  const server = createApp({ store: createStore(dataFile), log: false }).listen(0);
  await once(server, 'listening');
  return {
    base: `http://localhost:${server.address().port}`,
    dataFile,
    close: async () => {
      server.close();
      await rm(dir, { recursive: true, force: true });
    }
  };
};
