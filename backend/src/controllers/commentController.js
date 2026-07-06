const Comment = require('../models/Comment');
const User = require('../models/User');
const { notify } = require('../services/notificationService');

// Mentions are written as @name (e.g. "@Arun please check this"). We match
// against known users' names case-insensitively; this is a pragmatic v1
// approach documented as a limitation (ambiguous with duplicate names /
// names containing spaces) rather than a full mention-picker protocol.
async function extractMentions(body, projectMemberIds) {
  const handleMatches = [...body.matchAll(/@([A-Za-z0-9_]+)/g)].map((m) => m[1].toLowerCase());
  if (!handleMatches.length) return [];

  const candidates = await User.find({ _id: { $in: projectMemberIds } });
  return candidates.filter((u) => handleMatches.includes(u.name.split(' ')[0].toLowerCase())).map((u) => u._id);
}

async function createComment(req, res) {
  const { parentType, parentId, body } = req.body;
  if (!parentType || !parentId || !body) {
    return res.status(400).json({ error: 'parentType, parentId, body are required' });
  }

  const memberIds = req.project.members.map((m) => m.user);
  const mentions = await extractMentions(body, memberIds);

  const comment = await Comment.create({ parentType, parentId, author: req.user._id, body, mentions });

  await Promise.all(
    mentions
      .filter((id) => id.toString() !== req.user._id.toString())
      .map((id) =>
        notify({
          recipientId: id,
          event: 'mention',
          entityType: 'comment',
          entityId: comment._id,
          message: `${req.user.name} mentioned you in a comment`,
        })
      )
  );

  res.status(201).json({ comment });
}

async function listComments(req, res) {
  const { parentType, parentId } = req.params;
  const comments = await Comment.find({ parentType, parentId }).populate('author', 'name email').sort({ createdAt: 1 });
  res.json({ comments });
}

module.exports = { createComment, listComments };
