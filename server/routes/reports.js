import express from 'express';
import {
  ValidationError, validateReport, validateClaim, filterReports, findMatches, requireDate
} from '../../src/js/logic.js';
import { categories, locations } from '../../src/js/config.js';
import { HttpError } from '../errors.js';

const EDITABLE = ['item_name', 'category', 'color', 'brand', 'location', 'date_lost_found', 'description', 'reward_amount'];

const today = () => new Date().toLocaleDateString('en-CA');
const text = (value) => (typeof value === 'string' ? value : ''); // ignore ?q=a&q=b style arrays
const newestFirst = (a, b) => b.date_lost_found.localeCompare(a.date_lost_found) || b.report_id - a.report_id;

const parseId = (value) => {
  if (!/^\d+$/.test(value)) throw new ValidationError('The id must be a positive whole number.', 'id');
  return Number(value);
};

export const reportsRouter = (store) => {
  const router = express.Router();

  const loadReport = async (req) => {
    const report = await store.findReport(parseId(req.params.id));
    if (!report) throw new HttpError(404, 'Report not found.');
    return report;
  };

  // GET /api/reports?q=&item_type=&category=&location=&from=&to=
  router.get('/', async (req, res) => {
    const filters = Object.fromEntries(['q', 'item_type', 'category', 'location', 'from', 'to'].map((key) => [key, text(req.query[key])]));
    if (filters.item_type && !['lost', 'found'].includes(filters.item_type)) {
      throw new ValidationError('item_type must be lost or found.', 'item_type');
    }
    if (filters.from) requireDate(filters.from, 'from');
    if (filters.to) requireDate(filters.to, 'to');
    if (filters.from && filters.to && filters.from > filters.to) {
      throw new ValidationError('The From date cannot be after the To date.', 'from');
    }
    const all = await store.allReports();
    res.json({ total: all.length, reports: filterReports(all, filters).sort(newestFirst) });
  });

  router.get('/:id', async (req, res) => {
    res.json(await loadReport(req));
  });

  // Likely matches for a lost report, best first. Found reports have none.
  router.get('/:id/matches', async (req, res) => {
    const report = await loadReport(req);
    const matches = report.item_type === 'lost' ? findMatches(report, await store.allReports()) : [];
    res.json({ matches });
  });

  router.post('/', async (req, res) => {
    const clean = validateReport(req.body ?? {}, today(), { categories, locations });
    const report = await store.insertReport({ ...clean, status: 'Reported', report_date: today(), user_id: null });
    res.status(201).location(`/api/reports/${report.report_id}`).json(report);
  });

  router.patch('/:id', async (req, res) => {
    const existing = await loadReport(req);
    const body = req.body ?? {};
    const readOnly = Object.keys(body).find((key) => !EDITABLE.includes(key));
    if (readOnly) throw new ValidationError(`${readOnly} cannot be changed.`, readOnly);
    if (Object.keys(body).length === 0) throw new ValidationError('Send at least one field to change.');

    const clean = validateReport({ ...existing, ...body }, today(), { categories, locations });
    const changes = Object.fromEntries(EDITABLE.map((key) => [key, clean[key]]));
    res.json(await store.updateReport(existing.report_id, changes));
  });

  router.delete('/:id', async (req, res) => {
    const report = await loadReport(req);
    await store.removeReport(report.report_id);
    res.status(204).end();
  });

  router.post('/:id/claims', async (req, res) => {
    const report = await loadReport(req);
    if (report.item_type !== 'found') throw new ValidationError('Only found items can be claimed.', 'id');
    const proof = validateClaim(req.body?.proof_description);
    if (await store.hasPendingClaim(report.report_id)) throw new HttpError(409, 'This item already has a pending claim.');

    const claim = await store.insertClaim({
      report_id: report.report_id,
      claimant_user_id: null,
      proof_description: proof,
      proof_attachment: text(req.body?.proof_attachment) || null,
      claim_status: 'Pending',
      decision_date: null
    });
    res.status(201).json(claim);
  });

  return router;
};
