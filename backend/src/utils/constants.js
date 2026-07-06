// Central place for enums + lifecycle rules referenced throughout the backend.
// Keeping these here (rather than scattered across models) is what lets the
// "task progression follows defined rules" product decision actually be
// enforced in one auditable spot.

const TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'blocked'];

// Adjacency list of legal forward/backward moves. A transition not listed
// here is rejected by the controller with a 409, and every transition that
// IS applied gets written to the ActivityLog with old/new status + actor.
const TASK_TRANSITIONS = {
  backlog: ['todo'],
  todo: ['in_progress', 'blocked', 'backlog'],
  in_progress: ['in_review', 'blocked', 'todo'],
  in_review: ['in_progress', 'done'],
  blocked: ['todo', 'in_progress'],
  done: ['in_progress'], // reopening a task is allowed, but only back into active work
};

const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const RELATION_TYPES = ['blocks', 'blocked_by'];

const RCA_SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'];

const RCA_SECTION_TYPES = ['timeline', 'contributing_factors', 'corrective_actions', 'preventive_measures'];

// RCA lifecycle: draft -> submitted (reviewers assigned) -> under_review ->
// closed_approved | closed_rejected. It can only reach a closed_* state once
// EVERY assigned reviewer has produced a Review (see reviewController).
const RCA_STATUSES = ['draft', 'submitted', 'under_review', 'closed_approved', 'closed_rejected'];

const REVIEW_DECISIONS = ['approved', 'rejected'];

const NOTIFICATION_EVENTS = [
  'task_assigned',
  'task_status_changed',
  'rca_submitted',
  'review_decision',
  'mention',
];

module.exports = {
  TASK_STATUSES,
  TASK_TRANSITIONS,
  TASK_PRIORITIES,
  RELATION_TYPES,
  RCA_SEVERITIES,
  RCA_SECTION_TYPES,
  RCA_STATUSES,
  REVIEW_DECISIONS,
  NOTIFICATION_EVENTS,
};
