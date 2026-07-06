import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Layout from '../components/Layout';

export default function ProjectListPage() {
  const [projects, setProjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const navigate = useNavigate();

  function load() {
    api.get('/projects').then((d) => setProjects(d.projects));
  }
  useEffect(load, []);

  async function createProject(e) {
    e.preventDefault();
    await api.post('/projects', { name, key });
    setName('');
    setKey('');
    setShowForm(false);
    load();
  }

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Your projects</h2>
        <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>+ New project</button>
      </div>

      {showForm && (
        <form onSubmit={createProject} className="card" style={{ padding: 16, marginBottom: 16, display: 'flex', gap: 10, alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: 12 }}>Name</label><br />
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label style={{ fontSize: 12 }}>Key (e.g. TFL)</label><br />
            <input value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} maxLength={6} required />
          </div>
          <button className="btn btn-primary" type="submit">Create</button>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {projects.map((p) => (
          <div
            key={p._id}
            className="card"
            style={{ padding: 16, cursor: 'pointer' }}
            onClick={() => navigate(`/projects/${p._id}/board`)}
          >
            <span className="badge">{p.key}</span>
            <h3 style={{ margin: '8px 0 4px' }}>{p.name}</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>{p.description || 'No description'}</p>
          </div>
        ))}
        {projects.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No projects yet - create one to get started.</p>}
      </div>
    </Layout>
  );
}
