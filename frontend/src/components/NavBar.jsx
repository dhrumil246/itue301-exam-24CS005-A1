import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { customer, token, role, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const link = (to, label) => (
    <Link to={to} aria-current={pathname === to ? 'page' : undefined}>
      {label}
    </Link>
  );

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand">
          Swift<span>Parcel</span>
        </Link>
        <nav>
          {!token && link('/', 'Login')}
          {token && role !== 'agent' && link('/book', 'Book parcel')}
          {token && role !== 'agent' && link('/my-parcels', 'My parcels')}
          {token && role === 'agent' && link('/agent', 'Agent panel')}
        </nav>
        {token && (
          <div className="nav-user">
            <span>{customer?.name}</span>
            <button className="btn btn-ghost" onClick={handleLogout}>
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
