import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import Layout from '../components/Layout';

export default function DashboardPage() {
  const { projectId } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/dashboard/${projectId}`).then(setData);
  }, [projectId]);

  if (!data) return <Layout><p>Loading...</p></Layout>;

  const maxWorkload = Math.max(1, ...data.workloadByAssignee.map((w) => w.count));

  return (
    <Layout>
      <h2>Project dashboard</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: -8 }}>
        Figures reflect live data at the time of the request.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 20 }}>
        <Stat label="Completion rate" value={`${data.completionRate}%`} />
        <Stat label="Total tasks" value={data.totalTasks} />
        <Stat label="Overdue tasks" value={data.overdueTaskCount} tone={data.overdueTaskCount > 0 ? 'danger' : undefined} />
        <Stat label="Open RCAs" value={data.rcaBreakdown.filter((r) => !r._id.startsWith('closed')).reduce((a, b) => a + b.count, 0)} />
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <h4 style={{ marginTop: 0 }}>Status breakdown</h4>
        {data.statusBreakdown.map((s) => (
          <BarRow key={s._id} label={s._id} value={s.count} max={data.totalTasks || 1} />
        ))}
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <h4 style={{ marginTop: 0 }}>Workload by assignee</h4>
        {data.workloadByAssignee.map((w) => (
          <BarRow key={w.userId} label={w.name} value={w.count} max={maxWorkload} />
        ))}
        {data.workloadByAssignee.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No assigned tasks yet.</p>}
      </div>

      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <h4 style={{ marginTop: 0 }}>RCA volume by status</h4>
        {data.rcaBreakdown.map((r) => (
          <BarRow key={r._id} label={r._id} value={r.count} max={Math.max(1, ...data.rcaBreakdown.map((x) => x.count))} />
        ))}
        {data.rcaBreakdown.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No RCAs yet.</p>}
      </div>

      <div className="card" style={{ padding: 16 }}>
        <h4 style={{ marginTop: 0 }}>Velocity (tasks completed / ISO week, last 8 weeks)</h4>
        <div style={{ display: 'flex', gap: 8, alignItems: 'end', height: 100 }}>
          {data.velocityByWeek.map((v, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{ background: 'var(--accent)', width: 24, height: Math.max(4, v.completed * 14), borderRadius: 4 }} />
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>W{v._id.week}</div>
            </div>
          ))}
          {data.velocityByWeek.length === 0 && <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No completions in the last 8 weeks.</p>}
        </div>
      </div>
    </Layout>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: tone === 'danger' ? 'var(--danger)' : 'var(--text)' }}>{value}</div>
    </div>
  );
}

function BarRow({ label, value, max }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <div style={{ width: 130, fontSize: 12, textTransform: 'capitalize' }}>{String(label).replace(/_/g, ' ')}</div>
      <div style={{ flex: 1, background: 'var(--bg-subtle)', borderRadius: 4 }}>
        <div style={{ width: `${(value / max) * 100}%`, background: 'var(--teal)', height: 10, borderRadius: 4 }} />
      </div>
      <div style={{ width: 24, fontSize: 12, textAlign: 'right' }}>{value}</div>
    </div>
  );
}
