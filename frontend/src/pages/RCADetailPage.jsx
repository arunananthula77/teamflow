import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Layout from '../components/Layout';

const SECTION_LABEL = {
  timeline: 'Timeline',
  contributing_factors: 'Contributing Factors',
  corrective_actions: 'Corrective Actions',
  preventive_measures: 'Preventive Measures',
};

export default function RCADetailPage() {
  const { projectId, rcaId } = useParams();
  const { user } = useAuth();
  const [rca, setRca] = useState(null);
  const [sections, setSections] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [project, setProject] = useState(null);
  const [reviewerIds, setReviewerIds] = useState([]);
  const [decision, setDecision] = useState('approved');
  const [comment, setComment] = useState('');

  function load() {
    api.get(`/rcas/${rcaId}`).then((d) => { setRca(d.rca); setSections(d.sections); });
    api.get(`/rcas/${rcaId}/reviews`).then((d) => setReviews(d.reviews));
    api.get(`/projects/${projectId}`).then((d) => setProject(d.project));
  }
  useEffect(load, [rcaId]);

  async function saveSection(type, content) {
    await api.patch(`/rcas/${rcaId}/sections/${type}`, { content });
    load();
  }

  async function submitForReview(e) {
    e.preventDefault();
    await api.post(`/rcas/${rcaId}/submit`, { reviewerIds });
    load();
  }

  async function submitDecision(e) {
    e.preventDefault();
    try {
      await api.post(`/rcas/${rcaId}/reviews`, { decision, comment });
      setComment('');
      load();
    } catch (err) {
      alert(err.message);
    }
  }

  if (!rca) return <Layout><p>Loading...</p></Layout>;

  const isAssignedReviewer = rca.assignedReviewers?.some((r) => (r._id || r) === user.id);
  const myReview = reviews.find((r) => (r.reviewer._id || r.reviewer) === user.id);

  return (
    <Layout>
      <h2 style={{ marginBottom: 4 }}>{rca.title}</h2>
      <p style={{ color: 'var(--text-muted)', marginTop: 0 }}>
        {rca.severity.toUpperCase()} · <span className="badge">{rca.status}</span>
      </p>

      {sections.map((s) => (
        <div key={s._id} className="card" style={{ padding: 14, marginBottom: 10 }}>
          <strong style={{ fontSize: 13 }}>{SECTION_LABEL[s.type]}</strong>
          <textarea
            style={{ width: '100%', minHeight: 70, marginTop: 6 }}
            defaultValue={s.content}
            disabled={rca.status !== 'draft'}
            onBlur={(e) => saveSection(s.type, e.target.value)}
          />
        </div>
      ))}

      {rca.status === 'draft' && (
        <form onSubmit={submitForReview} className="card" style={{ padding: 14, marginBottom: 16 }}>
          <strong style={{ fontSize: 13 }}>Submit for review</strong>
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            The RCA cannot close until every assigned reviewer records a decision.
          </p>
          <select multiple style={{ width: '100%', minHeight: 80 }} value={reviewerIds} onChange={(e) => setReviewerIds([...e.target.selectedOptions].map((o) => o.value))}>
            {project?.members?.map((m) => (
              <option key={m.user._id} value={m.user._id}>{m.user.name || m.user._id}</option>
            ))}
          </select>
          <button className="btn btn-primary" type="submit" style={{ marginTop: 8 }}>Submit for review</button>
        </form>
      )}

      {['submitted', 'under_review'].includes(rca.status) && (
        <div className="card" style={{ padding: 14, marginBottom: 16 }}>
          <strong style={{ fontSize: 13 }}>Reviewer sign-off</strong>
          <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {reviews.length} of {rca.assignedReviewers?.length} reviewers have decided.
          </p>
          {reviews.map((r) => (
            <div key={r._id} style={{ fontSize: 13, padding: '4px 0' }}>
              <strong>{r.reviewer.name}</strong>: {r.decision} — {r.comment}
            </div>
          ))}
          {isAssignedReviewer && !myReview && (
            <form onSubmit={submitDecision} style={{ marginTop: 10 }}>
              <select value={decision} onChange={(e) => setDecision(e.target.value)}>
                <option value="approved">Approve</option>
                <option value="rejected">Reject</option>
              </select>
              <textarea
                required
                placeholder="Mandatory comment explaining your decision"
                style={{ width: '100%', minHeight: 50, marginTop: 6 }}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <button className="btn btn-primary btn-sm" type="submit" style={{ marginTop: 6 }}>Submit decision</button>
            </form>
          )}
        </div>
      )}

      {rca.status.startsWith('closed') && (
        <div className="card" style={{ padding: 14 }}>
          <strong>Final outcome: {rca.status === 'closed_approved' ? 'Approved' : 'Rejected'}</strong>
        </div>
      )}
    </Layout>
  );
}
