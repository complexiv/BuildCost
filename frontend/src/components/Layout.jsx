import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const NAV = [
  ['/dashboard', 'Dashboard'],
  ['/construction', 'Construction Calculator'],
  ['/renovation', 'Renovation Calculator'],
  ['/materials', 'Material Estimator'],
  ['/history', 'Project History'],
  ['/guides', 'Cost Guide'],
  ['/account', 'Account'],
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = user.role === 'admin' ? [...NAV, ['/admin', 'Admin']] : NAV;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo"><span className="logo-mark" />BuildCost</div>
        <nav>
          {items.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main">
        <div className="topbar">
          <span className="user-chip"><span className="avatar" />{user.name}</span>
          <button className="btn btn-secondary btn-sm" onClick={() => { logout(); navigate('/login'); }}>Đăng xuất</button>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
