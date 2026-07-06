import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';

// Polls rather than opening a socket - the doc's own "known limitation" is
// that in-app alerts have a short delay, which this honestly reflects
// instead of pretending to be instant.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const ref = useRef(null);

  async function load() {
    try {
      const data = await api.get('/notifications');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      /* not logged in yet, ignore */
    }
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  async function markAllRead() {
    await api.patch('/notifications/read-all');
    load();
  }

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="btn" onClick={() => setOpen((o) => !o)} aria-label="Notifications">
        🔔 {unreadCount > 0 && <span className="badge badge-urgent">{unreadCount}</span>}
      </button>
      {open && (
        <div
          className="card"
          style={{ position: 'absolute', right: 0, top: 40, width: 320, maxHeight: 400, overflowY: 'auto', zIndex: 50, padding: 8 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px' }}>
            <strong style={{ fontSize: 13 }}>Notifications</strong>
            <button className="btn btn-sm" onClick={markAllRead}>Mark all read</button>
          </div>
          {notifications.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: 13, padding: 8 }}>Nothing yet.</p>
          )}
          {notifications.map((n) => (
            <div
              key={n._id}
              style={{
                padding: '8px 6px',
                fontSize: 13,
                borderTop: '1px solid var(--border)',
                background: n.read ? 'transparent' : 'var(--bg-subtle)',
              }}
            >
              {n.message}
              <div style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 2 }}>
                {new Date(n.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
