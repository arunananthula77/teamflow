const RCA = require('../models/RCA');
const RCASection = require('../models/RCASection');
const { RCA_SECTION_TYPES } = require('../utils/constants');
const { logActivity } = require('../services/activityService');
const { notify } = require('../services/notificationService');

async function createRCA(req, res) {
  const { title, severity, relatedTask } = req.body;
  if (!title || !severity) return res.status(400).json({ error: 'title and severity are required' });

  const rca = await RCA.create({
    project: req.project._id,
    title,
    severity,
    relatedTask: relatedTask || null,
    createdBy: req.user._id,
    status: 'draft',
  });

  // Pre-create the four structured sections empty, so the UI always has a
  // fixed set of sections to fill in rather than ad-hoc free text.
  await Promise.all(
    RCA_SECTION_TYPES.map((type) => RCASection.create({ rca: rca._id, type, content: '', updatedBy: req.user._id }))
  );

  await logActivity({
    project: req.project._id,
    actor: req.user._id,
    entityType: 'rca',
    entityId: rca._id,
    action: 'created',
    context: { title, severity },
  });

  res.status(201).json({ rca });
}

async function updateSection(req, res) {
  const { rcaId, type } = req.params;
  const { content } = req.body;
  if (!RCA_SECTION_TYPES.includes(type)) return res.status(400).json({ error: 'Invalid section type' });

  const section = await RCASection.findOneAndUpdate(
    { rca: rcaId, type },
    { content, updatedBy: req.user._id },
    { new: true, upsert: true }
  );
  res.json({ section });
}

// Moves an RCA out of draft and assigns the reviewer sign-off list. This is
// the point at which "An investigation cannot close until all assigned
// reviewers have decided" starts applying: no reviewers here means nothing
// blocks closure downstream, so the controller requires at least one.
async function submitRCA(req, res) {
  const { reviewerIds } = req.body;
  if (!Array.isArray(reviewerIds) || reviewerIds.length === 0) {
    return res.status(400).json({ error: 'At least one reviewer must be assigned to submit an RCA' });
  }

  const rca = await RCA.findById(req.params.id);
  if (!rca) return res.status(404).json({ error: 'RCA not found' });
  if (rca.status !== 'draft') return res.status(409).json({ error: `RCA is already ${rca.status}` });

  rca.assignedReviewers = reviewerIds;
  rca.status = 'submitted';
  rca.submittedAt = new Date();
  await rca.save();

  await logActivity({
    project: rca.project,
    actor: req.user._id,
    entityType: 'rca',
    entityId: rca._id,
    action: 'submitted',
    context: { reviewerIds },
  });

  await Promise.all(
    reviewerIds.map((reviewerId) =>
      notify({
        recipientId: reviewerId,
        event: 'rca_submitted',
        entityType: 'rca',
        entityId: rca._id,
        message: `RCA "${rca.title}" was submitted for your review`,
      })
    )
  );

  rca.status = 'under_review';
  await rca.save();

  res.json({ rca });
}

async function getRCA(req, res) {
  const rca = await RCA.findById(req.params.id).populate('assignedReviewers', 'name email');
  if (!rca) return res.status(404).json({ error: 'RCA not found' });
  const sections = await RCASection.find({ rca: rca._id });
  res.json({ rca, sections });
}

async function listRCAs(req, res) {
  const { status, severity } = req.query;
  const filter = { project: req.project._id };
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  const rcas = await RCA.find(filter).sort({ createdAt: -1 });
  res.json({ rcas });
}

module.exports = { createRCA, updateSection, submitRCA, getRCA, listRCAs };
