import { Navigate } from 'react-router-dom';
import { TEACHING_ROLES } from '../types';
import { useAuth } from '../state/AuthContext';
import { Monitoring } from '../features/monitoring/Monitoring';

export default function MonitoringPage() {
  const { role, loading, user } = useAuth();
  if (loading) return <div className="full-center">Memuat…</div>;
  return user && role && TEACHING_ROLES.has(role) ? <Monitoring key={user.id + role} /> : <Navigate to="/" replace />;
}
