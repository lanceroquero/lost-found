// A small JSON-file store so data survives a restart. Activity 6 replaces it with SQLite.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { items } from './sample-data.js';

const seed = () => ({
  nextReportId: Math.max(...items.map((item) => item.report_id)) + 1,
  nextClaimId: 1,
  reports: items.map((item) => ({ ...item, status: 'Reported', report_date: item.date_lost_found, user_id: null })),
  claims: []
});

export const createStore = (file) => {
  let data;
  let loading;
  let queue = Promise.resolve();

  const save = async () => {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(data, null, 2));
  };

  const loadOnce = async () => {
    try {
      data = JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      data = seed();
      await save();
    }
  };
  const read = async () => {
    loading ??= loadOnce();
    await loading;
    return data;
  };

  // Changes run one at a time so two requests cannot overwrite each other.
  const mutate = (change) => {
    const run = queue.then(async () => {
      const current = await read();
      const result = change(current);
      await save();
      return result;
    });
    queue = run.catch(() => {});
    return run;
  };

  const copy = (value) => structuredClone(value);

  return {
    allReports: async () => copy((await read()).reports),
    findReport: async (id) => copy((await read()).reports.find((r) => r.report_id === id) ?? null),
    hasPendingClaim: async (id) => (await read()).claims.some((c) => c.report_id === id && c.claim_status === 'Pending'),

    insertReport: (fields) => mutate((d) => {
      const report = { report_id: d.nextReportId++, ...fields };
      d.reports.push(report);
      return copy(report);
    }),
    updateReport: (id, fields) => mutate((d) => {
      const report = d.reports.find((r) => r.report_id === id);
      if (!report) return null;
      Object.assign(report, fields);
      return copy(report);
    }),
    removeReport: (id) => mutate((d) => {
      const index = d.reports.findIndex((r) => r.report_id === id);
      if (index < 0) return false;
      d.reports.splice(index, 1);
      d.claims = d.claims.filter((c) => c.report_id !== id);
      return true;
    }),
    insertClaim: (fields) => mutate((d) => {
      const claim = { claim_id: d.nextClaimId++, ...fields };
      d.claims.push(claim);
      const report = d.reports.find((r) => r.report_id === fields.report_id);
      if (report) report.status = 'Claim Pending';
      return copy(claim);
    })
  };
};
