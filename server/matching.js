import { findMatches, computeMatchScore, isMatch } from '../src/js/logic.js';

const OPEN = ['Reported', 'Claim Pending']; // claimed or archived items no longer take part in matching

// Recompute the stored matches for one report. Returns how many matches it has now.
export const runMatching = (repo, report) => {
  repo.clearMatches(report.report_id);
  if (!OPEN.includes(report.status)) return 0;
  const others = repo.allReports().filter((r) => OPEN.includes(r.status) && r.report_id !== report.report_id);
  const pairs = report.item_type === 'lost'
    ? findMatches(report, others).map(({ report: found, score }) => [report.report_id, found.report_id, score])
    : others.filter((r) => r.item_type === 'lost')
      .map((lost) => [lost.report_id, report.report_id, computeMatchScore(lost, report)])
      .filter(([, , score]) => isMatch(score));
  pairs.forEach(([lostId, foundId, score]) => repo.insertMatch(lostId, foundId, score));
  return pairs.length;
};
