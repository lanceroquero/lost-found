import express from 'express';
import { ValidationError, REPORT_STATUSES, CLAIM_STATUSES, reportStatusAfterDecision } from '../../src/js/logic.js';
import { HttpError } from '../errors.js';

const parseId = (value) => {
  if (!/^\d+$/.test(value)) throw new ValidationError('The id must be a positive whole number.', 'id');
  return Number(value);
};

// Every route here needs a valid token AND the admin role.
export const adminRouter = ({ repo, auth }) => {
  const router = express.Router();
  router.use(auth.requireAuth, auth.requireAdmin);

  router.get('/claims', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    if (status && !CLAIM_STATUSES.includes(status)) throw new ValidationError(`status must be one of: ${CLAIM_STATUSES.join(', ')}.`, 'status');
    res.json({ claims: repo.listClaims(status) });
  });

  router.patch('/claims/:id', (req, res) => {
    const claim = repo.findClaim(parseId(req.params.id));
    if (!claim) throw new HttpError(404, 'Claim not found.');
    const decision = req.body?.claim_status;
    const reportStatus = reportStatusAfterDecision(decision); // throws ValidationError for anything else
    if (!['Pending', 'Pending Info'].includes(claim.claim_status)) throw new HttpError(409, 'This claim has already been decided.');

    const updated = repo.decideClaim(claim.claim_id, decision, reportStatus);
    repo.log(req.user.user_id, claim.report_id, `${decision.toLowerCase()} claim #${claim.claim_id}`);
    res.json(updated);
  });

  router.patch('/reports/:id/status', (req, res) => {
    const report = repo.findReport(parseId(req.params.id));
    if (!report) throw new HttpError(404, 'Report not found.');
    const status = req.body?.status;
    if (!REPORT_STATUSES.includes(status)) throw new ValidationError(`status must be one of: ${REPORT_STATUSES.join(', ')}.`, 'status');
    repo.log(req.user.user_id, report.report_id, `changed status from ${report.status} to ${status}`);
    res.json(repo.updateReport(report.report_id, { status }));
  });

  router.get('/matches', (req, res) => res.json({ matches: repo.allMatches() }));
  router.get('/users', (req, res) => res.json({ users: repo.listUsers() }));

  router.patch('/users/:id', (req, res) => {
    const user = repo.findUserById(parseId(req.params.id));
    if (!user) throw new HttpError(404, 'User not found.');
    const status = req.body?.account_status;
    if (!['active', 'suspended'].includes(status)) throw new ValidationError('account_status must be active or suspended.', 'account_status');
    if (user.user_id === req.user.user_id) throw new ValidationError('You cannot change your own account status.', 'account_status');
    repo.setAccountStatus(user.user_id, status);
    repo.log(req.user.user_id, null, `set ${user.email} to ${status}`);
    res.json(repo.listUsers().find((u) => u.user_id === user.user_id));
  });

  router.get('/logs', (req, res) => res.json({ logs: repo.recentLogs(100) }));
  router.get('/summary', (req, res) => res.json(repo.summary(7)));

  return router;
};

