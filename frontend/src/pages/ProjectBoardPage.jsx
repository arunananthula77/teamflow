import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import Layout from '../components/Layout';
import TaskDetailModal from '../components/TaskDetailModal';

const STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done'];
const STATUS_LABEL = { backlog: 'Backlog', todo: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done', blocked: 'Blocked' };

export default function ProjectBoardPage() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [membership, setMembership] = useState(null);
  const [view, setView] = useState('kanban');
  const [tasks, setTasks] = useState([]);
  const [filters, setFilters] = useState({ status: '', assignee: '', priority: '', search: '' });
  const [selectedTask, setSelectedTask] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', priority: 'medium', assignee: '', dueDate: '' });

  function loadProject() {
    api.get(`/projects/${projectId}`).then((d) => {
      setProject(d.project);
      setMembership(d.membership);
      setView(d.membership.viewPreference);
    });
  }

  function loadTasks() {
    const qs = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([, v]) => v))).toString();
    api.get(`/tasks/project/${projectId}${qs ? `?${qs}` : ''}`).then((d) => setTasks(d.tasks));
  }

  useEffect(loadProject, [projectId]);
  useEffect(loadTasks, [projectId, filters]);

  async function changeView(v) {
    setView(v);
    await api.patch(`/projects/${projectId}/view-preference`, { viewPreference: v });
  }

  async function createTask(e) {
    e.preventDefault();
    await api.post(`/tasks/project/${projectId}`, {
      ...newTask,
      assignee: newTask.assignee || null,
      dueDate: newTask.dueDate || null,
    });
    setNewTask({ title: '', priority: 'medium', assignee: '', dueDate: '' });
    setShowForm(false);
    loadTasks();
  }

  async function exportCSV() {
    const qs = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([, v]) => v))).toString();
    const blob = await api.get(`/export/tasks/${projectId}${qs ? `?${qs}` : ''}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasks-${project?.key || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const membersForSelect = project?.members?.map((m) => ({ user: m.user, name: m.user.name || m.user })) || [];

  if (!project) return <Layout><p>Loading...</p></Layout>;

  return (
    <Layout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>{project.name} <span className="badge">{project.key}</span></h2>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={exportCSV}>Export CSV</button>
          <button className="btn btn-primary" onClick={() => setShowForm((s) => !s)}>+ New task</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        {['kanban', 'calendar', 'list'].map((v) => (
          <button key={v} className="btn btn-sm" style={{ background: view === v ? 'var(--accent)' : undefined, color: view === v ? '#fff' : undefined }} onClick={() => changeView(v)}>
            {v[0].toUpperCase() + v.slice(1)}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <input placeholder="Search title..." value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} />
        <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}>
          <option value="">All priorities</option>
          {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {showForm && (
        <form onSubmit={createTask} className="card" style={{ padding: 16, marginBottom: 16, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
          <div>
            <label style={{ fontSize: 12 }}>Title</label><br />
            <input value={newTask.title} onChange={(e) => setNewTask((t) => ({ ...t, title: e.target.value }))} required />
          </div>
          <div>
            <label style={{ fontSize: 12 }}>Priority</label><br />
            <select value={newTask.priority} onChange={(e) => setNewTask((t) => ({ ...t, priority: e.target.value }))}>
              {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12 }}>Assignee</label><br />
            <select value={newTask.assignee} onChange={(e) => setNewTask((t) => ({ ...t, assignee: e.target.value }))}>
              <option value="">Unassigned</option>
              {membersForSelect.map((m) => <option key={m.user._id || m.user} value={m.user._id || m.user}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12 }}>Due date</label><br />
            <input type="date" value={newTask.dueDate} onChange={(e) => setNewTask((t) => ({ ...t, dueDate: e.target.value }))} />
          </div>
          <button className="btn btn-primary" type="submit">Create</button>
        </form>
      )}

      {view === 'kanban' && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STATUSES.length}, 1fr)`, gap: 10 }}>
          {STATUSES.map((s) => (
            <div key={s}>
              <h4 style={{ fontSize: 13, color: 'var(--text-muted)' }}>{STATUS_LABEL[s]} ({tasks.filter((t) => t.status === s).length})</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 40 }}>
                {tasks.filter((t) => t.status === s).map((t) => (
                  <TaskCard key={t._id} task={t} onClick={() => setSelectedTask(t)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'list' && (
        <table className="card" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', fontSize: 12, color: 'var(--text-muted)' }}>
              <th style={th}>Title</th><th style={th}>Status</th><th style={th}>Priority</th><th style={th}>Assignee</th><th style={th}>Due</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t._id} style={{ borderTop: '1px solid var(--border)', cursor: 'pointer' }} onClick={() => setSelectedTask(t)}>
                <td style={td}>{t.title}</td>
                <td style={td}><span className="badge">{STATUS_LABEL[t.status]}</span></td>
                <td style={td}><span className={`badge badge-${t.priority}`}>{t.priority}</span></td>
                <td style={td}>{t.assignee?.name || '—'}</td>
                <td style={td}>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === 'calendar' && <CalendarView tasks={tasks} onSelect={setSelectedTask} />}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          members={membersForSelect}
          onClose={() => setSelectedTask(null)}
          onChanged={loadTasks}
        />
      )}
    </Layout>
  );
}

function TaskCard({ task, onClick }) {
  return (
    <div className="card" style={{ padding: 10, cursor: 'pointer' }} onClick={onClick}>
      <div style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
        <span className={`badge badge-${task.priority}`}>{task.priority}</span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{task.assignee?.name || 'Unassigned'}</span>
      </div>
      {task.dueDate && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          Due {new Date(task.dueDate).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}

// Grouped-by-date agenda list rather than a full month grid: still reads
// directly off the same task data as Kanban/List (multi-view consistency),
// while keeping scope reasonable for the assignment timeline. A true
// drag-adjustable calendar grid is listed as a Future Improvement.
function CalendarView({ tasks, onSelect }) {
  const withDates = tasks.filter((t) => t.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const noDates = tasks.filter((t) => !t.dueDate);
  const byDate = {};
  withDates.forEach((t) => {
    const key = new Date(t.dueDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    byDate[key] = byDate[key] || [];
    byDate[key].push(t);
  });

  return (
    <div>
      {Object.entries(byDate).map(([date, items]) => (
        <div key={date} style={{ marginBottom: 14 }}>
          <h4 style={{ fontSize: 13, color: 'var(--text-muted)' }}>{date}</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {items.map((t) => <TaskCard key={t._id} task={t} onClick={() => onSelect(t)} />)}
          </div>
        </div>
      ))}
      {noDates.length > 0 && (
        <div>
          <h4 style={{ fontSize: 13, color: 'var(--text-muted)' }}>No due date</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {noDates.map((t) => <TaskCard key={t._id} task={t} onClick={() => onSelect(t)} />)}
          </div>
        </div>
      )}
    </div>
  );
}

const th = { padding: '8px 10px' };
const td = { padding: '8px 10px', fontSize: 13 };
