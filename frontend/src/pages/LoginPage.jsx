import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('arun@teamflow.dev');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
      navigate('/projects');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <form onSubmit={submit} className="card" style={{ padding: 32, width: 340 }}>
        <h1 style={{ fontSize: 22, marginTop: 0 }}>TeamFlow</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: -8 }}>
          {mode === 'login' ? 'Sign in to your workspace' : 'Create an account'}
        </p>
        {mode === 'register' && (
          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: 12 }}>Name</label>
            <input style={{ width: '100%' }} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
        )}
        <div style={{ marginBottom: 10 }}>
          <label style={{ fontSize: 12 }}>Email</label>
          <input style={{ width: '100%' }} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 12 }}>Password</label>
          <input style={{ width: '100%' }} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}
        <button className="btn btn-primary" type="submit" style={{ width: '100%' }}>
          {mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        <p style={{ fontSize: 12, marginTop: 12, textAlign: 'center' }}>
          {mode === 'login' ? (
            <>No account? <a href="#" onClick={(e) => { e.preventDefault(); setMode('register'); }}>Register</a></>
          ) : (
            <>Have an account? <a href="#" onClick={(e) => { e.preventDefault(); setMode('login'); }}>Sign in</a></>
          )}
        </p>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
          Seeded demo login: arun@teamflow.dev / password123 (run <code>npm run seed</code> in backend)
        </p>
      </form>
    </div>
  );
}
