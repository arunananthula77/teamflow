import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import ProjectListPage from './pages/ProjectListPage';
import ProjectBoardPage from './pages/ProjectBoardPage';
import RCAListPage from './pages/RCAListPage';
import RCADetailPage from './pages/RCADetailPage';
import DashboardPage from './pages/DashboardPage';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();

  // Applies the persisted per-user theme instantly, without a page reload -
  // exactly the requirement from the product doc.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', user?.theme || 'light');
  }, [user?.theme]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/projects" element={<RequireAuth><ProjectListPage /></RequireAuth>} />
      <Route path="/projects/:projectId/board" element={<RequireAuth><ProjectBoardPage /></RequireAuth>} />
      <Route path="/projects/:projectId/rcas" element={<RequireAuth><RCAListPage /></RequireAuth>} />
      <Route path="/projects/:projectId/rcas/:rcaId" element={<RequireAuth><RCADetailPage /></RequireAuth>} />
      <Route path="/projects/:projectId/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  );
}
