import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import logo from '../../assets/logo.png';
import { useAuth } from '../../context/AuthContext';
import ResetPasswordModal from '../../components/ProfileMenu/ResetPasswordModal';
import './MemberLayout.css';

const memberLinks = [
  {
    label: 'Dashboard',
    path: '/dashboard',
    end: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
      </svg>
    ),
  },
  {
    label: 'Members',
    path: '/member-search',
    end: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    label: 'Offline Services',
    path: '/services',
    end: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
  { divider: true, label: 'Help & Guide' },
  {
    label: 'User Guide',
    path: '/user-guide',
    end: false,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
];

export default function MemberLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, canAccess } = useAuth();
  const [showReset, setShowReset] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const currentTitle =
    memberLinks.find((l) => !l.divider && location.pathname.startsWith(l.path))?.label || 'Member Portal';

  return (
    <div className="ml-root">
      {drawerOpen && (
        <div
          className="ml-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`ml-sidebar ${drawerOpen ? 'ml-sidebar--open' : ''}`}>
        <div className="ml-brand" onClick={() => navigate('/')}>
          <img src={logo} alt="PRMCF" className="ml-logo" />
          <div className="ml-brand-text">
            <span className="ml-brand-name">PRMCF</span>
            <span className="ml-brand-sub">Member Portal</span>
          </div>
          <button
            type="button"
            className="ml-drawer-close"
            onClick={(e) => {
              e.stopPropagation();
              setDrawerOpen(false);
            }}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        <nav className="ml-nav">
          {memberLinks.map((link, i) =>
            link.divider ? (
              <div key={`divider-${i}`} className="ml-nav-divider">
                <span>{link.label}</span>
              </div>
            ) : (
              <NavLink
                key={link.path}
                to={link.path}
                end={link.end}
                className={({ isActive }) =>
                  `ml-nav-item${isActive ? ' ml-nav-item--active' : ''}`
                }
              >
                {link.icon}
                <span>{link.label}</span>
              </NavLink>
            )
          )}

          {canAccess('admin') && (
            <>
              <div className="ml-nav-divider">
                <span>Administration</span>
              </div>
              <NavLink to="/admin" className="ml-nav-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span>Admin Panel</span>
              </NavLink>
            </>
          )}
        </nav>

        <div className="ml-sidebar-footer">
          {user && (
            <div className="ml-user-info">
              <div className="ml-user-name">{user.name}</div>
              <div className="ml-user-type">
                {user.member_id ? `${user.member_id} · ` : ''}
                {user.type_name || 'Member'}
              </div>
            </div>
          )}
          <button type="button" className="ml-back-btn" onClick={() => navigate('/')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back to Site
          </button>
          <button type="button" className="ml-logout-btn" onClick={() => setShowReset(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Reset Password
          </button>
          <button type="button" className="ml-logout-btn" onClick={handleLogout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Logout
          </button>
        </div>
      </aside>

      <main className="ml-main">
        <div className="ml-mobile-bar">
          <button
            type="button"
            className="ml-mobile-menu-btn"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open portal menu"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
            <span>Menu</span>
          </button>
          <span className="ml-mobile-title">{currentTitle}</span>
        </div>

        <Outlet />
      </main>

      {showReset && <ResetPasswordModal onClose={() => setShowReset(false)} />}
    </div>
  );
}
