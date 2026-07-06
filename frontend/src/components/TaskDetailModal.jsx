import { useEffect, useState } from 'react';
import { api } from '../api/client';

const STATUS_LABEL = { backlog: 'Backlog', todo: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done', blocked: 'Blocked' };

export default function TaskDetailModal({ task, members, onClose, onChanged }) {
  const [full, setFull] = useState(task);
  const [comments, setComments] = useState([]);
  const [commentBody, setCommentBody] = useState('');
  const [relations, setRelations] = useState({ blocks: [], blockedBy: [], warnings: [] });
  const [warnings, setWarnings] = useState([]);
  const [allowedNext, setAllowedNext] = useState([]);

  function loadAll() {
    api.get(`/tasks/${task._id}`).then((d) => setFull(d.task));
    api.get(`/tasks/${task._id}/comments`).then((d) => setComments(d.comments));
    api.get(`/tasks/${task._id}/relations`).then(setRelations);
  }
  useEffect(loadAll, [task._id]);

  async function postComment(e) {
    e.preventDefault();
    if (!commentBody.trim()) return;
    await api.post(`/tasks/${task._id}/comments`, { body: commentBody });
    setCommentBody('');
    loadAll();
  }

  async function transition(status) {
    try {
      const res = await api.patch(`/tasks/${task._id}/status`, { status });
      setWarnings(res.warnings || []);
      setFull(res.task);
      onChanged();
    } catch (err) {
      if (err.body?.allowedNextStatuses) setAllowedNext(err.body.allowedNextStatuses);
      alert(err.message);
    }
  }

  async function reassign(e) {
    const res = await api.patch(`/tasks/${task._id}`, { assignee: e.target.value || null });
    setWarnings(res.warnings || []);
    setFull(res.task);
    onChanged();
  }

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div className="card" style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <h3 style={{ marginTop: 0 }}>{full.title}</h3>
          <button className="btn btn-sm" onClick={onClose}>✕</button>
        </div>

        <p style={{ color: 'var(--text-muted)' }}>{full.description || 'No description'}</p>

        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 12, display: 'block' }}>Status</label>
            <select value={full.status} onChange={(e) => transition(e.target.value)}>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, display: 'block' }}>Assignee</label>
            <select value={full.assignee?._id || full.assignee || ''} onChange={reassign}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user._id || m.user} value={m.user._id || m.user}>{m.name || m.user}</option>
              ))}
            </select>
          </div>
        </div>

        {warnings.length > 0 && (
          <div className="card" style={{ padding: 10, background: 'rgba(217,138,43,0.1)', borderColor: 'var(--warning)', marginBottom: 12 }}>
            {warnings.map((w, i) => (
              <p key={i} style={{ margin: '2px 0', fontSize: 13, color: 'var(--warning)' }}>⚠ {w.message}</p>
            ))}
          </div>
        )}

        <div style={{ marginBottom: 12 }}>
          <strong style={{ fontSize: 13 }}>Dependencies</strong>
          <p style={{ fontSize: 13, margin: '4px 0' }}>
            Blocked by: {relations.blockedBy?.length ? relations.blockedBy.map((t) => t.title).join(', ') : 'none'}
          </p>
          <p style={{ fontSize: 13, margin: '4px 0' }}>
            Blocks: {relations.blocks?.length ? relations.blocks.map((t) => t.title).join(', ') : 'none'}
          </p>
        </div>

        <div>
          <strong style={{ fontSize: 13 }}>Comments</strong>
          <div style={{ maxHeight: 160, overflowY: 'auto', margin: '8px 0' }}>
            {comments.map((c) => (
              <div key={c._id} style={{ fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <strong>{c.author?.name}</strong>: {c.body}
              </div>
            ))}
            {comments.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No comments yet.</p>}
          </div>
          <form onSubmit={postComment} style={{ display: 'flex', gap: 6 }}>
            <input
              style={{ flex: 1 }}
              placeholder="Add a comment... use @name to mention"
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
            />
            <button className="btn btn-primary btn-sm" type="submit">Post</button>
          </form>
        </div>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed', inset: 0, background: 'rgba(10,12,24,0.5)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100,
};
const modalStyle = { width: 520, maxHeight: '85vh', overflowY: 'auto', padding: 24 };
