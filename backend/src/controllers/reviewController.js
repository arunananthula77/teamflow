const Review = require('../models/Review');
const RCA = require('../models/RCA');
const { logActivity } = require('../services/activityService');
const { notify } = require('../services/notificationService');

// The core RCA sign-off gate. Handles: a reviewer being unavailable (their
// slot simply stays undecided and the RCA stays 'under_review'
// indefinitely -- see design-decisions.md for why we don't auto-expire
// this), and a review process that can't complete as expected (mixed
// decisions): the RCA only closes once EVERY assigned reviewer has
// decided, and it closes REJECTED if any single reviewer rejected --
// closing approved requires unanimous approval.
async function submitDecision(req, res) {
  const { rcaId } = req.params;
  const { decision, comment } = req.body;
  if (!decision || !comment) return res.status(400).json({ error: 'decision and comment are required' });

  const rca = await RCA.findById(rcaId);
  if (!rca) return res.status(404).json({ error: 'RCA not found' });
  if (!['submitted', 'under_review'].includes(rca.status)) {
    return res.status(409).json({ error: `RCA is ${rca.status} and no longer accepting reviews` });
  }
  if (!rca.assignedReviewers.map((r) => r.toString()).includes(req.user._id.toString())) {
    return res.status(403).json({ error: 'You are not an assigned reviewer for this RCA' });
  }

  const review = await Review.findOneAndUpdate(
    { rca: rcaId, reviewer: req.user._id },
    { decision, comment },
    { new: true, upsert: true }
  );

  await logActivity({
    project: rca.project,
    actor: req.user._id,
    entityType: 'review',
    entityId: review._id,
    action: 'decision_recorded',
    context: { rca: rcaId, decision },
  });

  await notify({
    recipientId: rca.createdBy,
    event: 'review_decision',
    entityType: 'review',
    entityId: review._id,
    message: `${req.user.name} ${decision} RCA "${rca.title}"`,
  });

  // Gate: only proceed to close once every assigned reviewer has a Review row.
  const allReviews = await Review.find({ rca: rcaId });
  const decidedReviewerIds = new Set(allReviews.map((r) => r.reviewer.toString()));
  const allDecided = rca.assignedReviewers.every((r) => decidedReviewerIds.has(r.toString()));

  let closed = false;
  if (allDecided) {
    const anyRejected = allReviews.some((r) => r.decision === 'rejected');
    rca.status = anyRejected ? 'closed_rejected' : 'closed_approved';
    rca.closedAt = new Date();
    await rca.save();
    closed = true;

    await logActivity({
      project: rca.project,
      actor: req.user._id,
      entityType: 'rca',
      entityId: rca._id,
      action: 'closed',
      context: { outcome: rca.status },
    });
  }

  res.json({ review, rcaStatus: rca.status, closed, decidedCount: decidedReviewerIds.size, totalReviewers: rca.assignedReviewers.length });
}

async function listReviewsForRCA(req, res) {
  const reviews = await Review.find({ rca: req.params.rcaId }).populate('reviewer', 'name email');
  res.json({ reviews });
}

module.exports = { submitDecision, listReviewsForRCA };
