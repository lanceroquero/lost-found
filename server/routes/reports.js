import express from 'express';
import {
  ValidationError, validateReport, validateClaim, filterReports, findMatches, requireDate
} from '../../src/js/logic.js';
import { categories, locations } from '../../src/js/config.js';
import { HttpError } from '../errors.js';
import { runMatching } from '../matching.js';

const EDITABLE = ['item_name', 'category', 'color', 'brand', 'location', 'date_lost_found', 'description', 'reward_amount'];

const today = () => new Date().toLocaleDateString('en-CA');
const text = (value) => (typeof value === 'string' ? value : ''); // ignore ?q=a&q=b style arrays
const newestFirst = (a, b) => b.date_lost_found.localeCompare(a.date_lost_found) || b.report_id - a.report_id;

const parseId = (value) => {
  if (!/^\d+$/.test(value)) throw new ValidationError('The id must be a positive whole number.', 'id');
  return Number(value);
};

export const reportsRouter = ({ repo, auth }) => {
  const router = express.Router();

  const loadReport = (req) => {
    const report = repo.findReport(parseId(req.params.id));
    if (!report) throw new HttpError(404, 'Report not found.');
    return report;
  };

  // Ownership rule: only the person who made the report may change or cancel it.
  const loadOwnReport = (req) => {
    const report = loadReport(req);
    if (report.user_id !== req.user.user_id) throw new HttpError(403, 'You can only change your own reports.');
    if (report.status !== 'Reported') throw new HttpError(409, `A report that is "${report.status}" can no longer be changed.`);
    return report;
  };

  // ----- public: browse and search -----
  router.get('/', (req, res) => {
    const filters = Object.fromEntries(['q', 'item_type', 'category', 'location', 'from', 'to'].map((key) => [key, text(req.query[key])]));
    if (filters.item_type && !['lost', 'found'].includes(filters.item_type)) {
      throw new ValidationError('item_type must be lost or found.', 'item_type');
    }
    if (filters.from) requireDate(filters.from, 'from');
    if (filters.to) requireDate(filters.to, 'to');
    if (filters.from && filters.to && filters.from > filters.to) {
      throw new ValidationError('The From date cannot be after the To date.', 'from');
    }
    const everything = repo.allReports();
    res.json({ total: everything.length, reports: filterReports(everything, filters).sort(newestFirst) });
  });

  router.get('/:id', (req, res) => {
    res.json(loadReport(req));
  });

  router.get('/:id/matches', (req, res) => {
    const report = loadReport(req);
    res.json({ matches: report.item_type === 'lost' ? findMatches(report, repo.allReports()) : [] });
  });

  // ----- protected: need a valid token -----
  router.post('/', auth.requireAuth, (req, res) => {
    const clean = validateReport(req.body ?? {}, today(), { categories, locations });
    const report = repo.insertReport({ ...clean, user_id: req.user.user_id, report_date: today(), status: 'Reported' });
    const matches = runMatching(repo, report);
    repo.log(req.user.user_id, report.report_id, `created ${report.item_type} report (${matches} possible matches)`);
    res.status(201).location(`/api/reports/${report.report_id}`).json(report);
  });

  router.patch('/:id', auth.requireAuth, (req, res) => {
    const existing = loadOwnReport(req);
    const body = req.body ?? {};
    const readOnly = Object.keys(body).find((key) => !EDITABLE.includes(key));
    if (readOnly) throw new ValidationError(`${readOnly} cannot be changed.`, readOnly);
    if (Object.keys(body).length === 0) throw new ValidationError('Send at least one field to change.');

    const clean = validateReport({ ...existing, ...body }, today(), { categories, locations });
    const report = repo.updateReport(existing.report_id, Object.fromEntries(EDITABLE.map((key) => [key, clean[key]])));
    runMatching(repo, report);
    repo.log(req.user.user_id, report.report_id, 'updated report');
    res.json(report);
  });

  router.delete('/:id', auth.requireAuth, (req, res) => {
    const report = loadOwnReport(req);
    repo.log(req.user.user_id, report.report_id, `cancelled report "${report.item_name}"`);
    repo.removeReport(report.report_id);
    res.status(204).end();
  });

  router.post('/:id/claims', auth.requireAuth, (req, res) => {
    const report = loadReport(req);
    if (report.item_type !== 'found') throw new ValidationError('Only found items can be claimed.', 'id');
    if (report.user_id === req.user.user_id) throw new HttpError(403, 'You cannot claim an item you reported yourself.');
    if (report.status === 'Claimed' || report.status === 'Archived') throw new HttpError(409, `This item is already ${report.status.toLowerCase()}.`);
    const proof = validateClaim(req.body?.proof_description);
    if (repo.hasOpenClaim(report.report_id)) throw new HttpError(409, 'This item already has an open claim.');

    const claim = repo.insertClaim({
      report_id: report.report_id,
      claimant_user_id: req.user.user_id,
      proof_description: proof,
      proof_attachment: text(req.body?.proof_attachment) || null
    });
    repo.updateReport(report.report_id, { status: 'Claim Pending' });
    repo.log(req.user.user_id, report.report_id, 'submitted a claim');
    res.status(201).json(claim);
  });

  return router;
};
