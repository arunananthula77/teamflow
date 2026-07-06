import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import Layout from '../components/Layout';

const STATUS_LABEL = {
  draft: 'Draft', submitted: 'Submitted', under_review: 'Under review',
  closed_approved: 'Closed - approved', closed_rejected: 'Closed - rejected',
};

export default function RCAListPage() {
  const { projectId } = useParams();
  const [rcas, setRcas] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState('sev3');
  const navigate = useNavigate();

  function load() {
    api.get(`/rcas/project/${projectId}`).then((d) => setRcas(d.rcas));
  }
  useEffect(load, [projectId]);

  async function createRCA(e) {
    e.preventDefault();
    const { rca } = await api.post(`/rcas/project/${projectId}`, { title, severity });
    navigate(`/projects/${projectId}/rcas/${rca._id}`);
  }

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Root Cause Analyses</h2>
        <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>+ New RCA</button>
      </div>

      {showForm && (
        <form onSubmit={createRCA} className="card" style={{ padding: 16, marginBottom: 16, display: 'flex', gap: 10, alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: 12 }}>Title</label><br />
            <input value={title} onChange={(e) => setTitle(e.target.value)} required style={{ width: 280 }} />
          </div>
          <div>
            <label style={{ fontSize: 12 }}>Severity</label><br />
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              {['sev1', 'sev2', 'sev3', 'sev4'].map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" type="submit">Create draft</button>
        </form>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rcas.map((r) => (
          <div key={r._id} className="card" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }} onClick={() => navigate(`/projects/${projectId}/rcas/${r._id}`)}>
            <div>
              <strong>{r.title}</strong>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.severity.toUpperCase()}</div>
            </div>
            <span className="badge">{STATUS_LABEL[r.status]}</span>
          </div>
        ))}
        {rcas.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No RCAs yet.</p>}
      </div>
    </Layout>
  );
}
