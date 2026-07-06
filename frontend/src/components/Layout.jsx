import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

export default function Layout({ children }) {
  const { user, logout, updatePreferences } = useAuth();
  const { projectId } = useParams();
  const navigate = useNavigate();

  function toggleTheme() {
    // Applies instantly (App.jsx watches user.theme and flips the
    // data-theme attribute), and is persisted server-side per user.
    updatePreferences({ theme: user.theme === 'dark' ? 'light' : 'dark' });
  }

  return (
    <div>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 20px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-elevated)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <Link to="/projects" style={{ fontWeight: 700, fontSize: 18, textDecoration: 'none', color: 'var(--text)' }}>
            TeamFlow
          </Link>
          {projectId && (
            <nav style={{ display: 'flex', gap: 14, fontSize: 14 }}>
              <Link to={`/projects/${projectId}/board`}>Board</Link>
              <Link to={`/projects/${projectId}/rcas`}>RCAs</Link>
              <Link to={`/projects/${projectId}/dashboard`}>Dashboard</Link>
            </nav>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {user && (
            <>
              <button className="btn btn-sm" onClick={toggleTheme} title="Toggle theme">
                {user.theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
              </button>
              <NotificationBell />
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{user.name}</span>
              <button
                className="btn btn-sm"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Log out
              </button>
            </>
          )}
        </div>
      </header>
      <main style={{ padding: 20, maxWidth: 1200, margin: '0 auto' }}>{children}</main>
    </div>
  );
}
