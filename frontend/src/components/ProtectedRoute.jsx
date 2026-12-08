import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// No token -> back to login. If a role is required and it does not match -> /my-parcels.
export default function ProtectedRoute({ role, children }) {
  const { token, role: myRole } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (role && myRole !== role) return <Navigate to="/my-parcels" replace />;
  return children;
}
