import express from 'express';

// Everything here belongs to the logged-in user, so there is no id in the URL to tamper with.
export const meRouter = ({ repo, auth }) => {
  const router = express.Router();
  router.use(auth.requireAuth);

  router.get('/reports', (req, res) => res.json({ reports: repo.reportsByUser(req.user.user_id) }));
  router.get('/claims', (req, res) => res.json({ claims: repo.claimsByUser(req.user.user_id) }));
  router.get('/notifications', (req, res) => res.json({ notifications: repo.matchesForUser(req.user.user_id) }));

  return router;
};
