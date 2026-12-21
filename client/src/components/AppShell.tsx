import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronRight,
  CircleHelp,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';

const routeNames: Record<string, string> = {
  '/admin/dashboard': 'Overview',
  '/dashboard': 'Overview',
  '/projects': 'Projects',
  '/my-tickets': 'My tickets',
  '/admin/users': 'People & access',
  '/profile': 'Account settings',
};

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    window.localStorage.getItem('tracework-theme') === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('tracework-theme', theme);
  }, [theme]);

  if (!user) return <>{children}</>;

  const dashPath = user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard';
  const title =
    routeNames[location.pathname] ??
    (location.pathname.startsWith('/projects/') ? 'Project workspace' : 'Workspace');
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      notify('error', 'Sign out could not be completed. Please try again.');
    }
  };

  const links = [
    { to: dashPath, label: 'Overview', icon: LayoutDashboard },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/my-tickets', label: 'My tickets', icon: Activity },
    ...(user.role === 'ADMIN'
      ? [{ to: '/admin/users', label: 'People & access', icon: Users }]
      : []),
  ];

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className={`app-sidebar${collapsed ? ' is-collapsed' : ''}`} aria-label="Primary navigation">
        <div>
          <div className="sidebar-brand">
            <div className="brand-lockup">
              <span className="brand-mark" aria-hidden="true"><ShieldCheck size={20} /></span>
              <span className="brand-copy">
                <span className="brand-title">Tracework</span>
                <span className="brand-caption">Quality workspace</span>
              </span>
            </div>
            <button
              type="button"
              className="sidebar-collapse"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              data-testid="sidebar-toggle"
            >
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>

          <div className="sidebar-nav-wrap">
            <p className="sidebar-section-label">Workspace</p>
            <nav className="sidebar-nav">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={label}
                  to={to}
                  end={to === dashPath}
                  className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                  title={label}
                  aria-label={label}
                  data-testid={`nav-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                  {!collapsed && <ChevronRight className="nav-chevron" size={14} aria-hidden="true" />}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        <div className="sidebar-footer">
          <NavLink
            to="/profile"
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            title="Account settings"
            aria-label="Account settings"
          >
            <UserRound size={17} aria-hidden="true" />
            <span>Account settings</span>
          </NavLink>
          <button type="button" className="sidebar-link sidebar-logout" onClick={handleLogout} title="Sign out" aria-label="Sign out">
            <LogOut size={17} aria-hidden="true" />
            <span>Sign out</span>
          </button>
          {!collapsed && (
            <div className="sidebar-user">
              <span className="user-avatar" aria-hidden="true">{initials}</span>
              <span className="user-meta">
                <strong>{user.name}</strong>
                <span>{user.role === 'ADMIN' ? 'Administrator' : user.role === 'QA' ? 'Quality analyst' : 'Developer'}</span>
              </span>
              <CircleHelp size={15} color="#a2adbd" aria-hidden="true" />
            </div>
          )}
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-context" aria-label="Current page">
            <span>Workspace</span>
            <ChevronRight size={13} aria-hidden="true" />
            <strong>{title}</strong>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((value) => value === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-pressed={theme === 'dark'}
              data-testid="theme-toggle"
            >
              {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>
            <div className="topbar-status" aria-label="Application status: ready">
              <span className="status-dot" aria-hidden="true" />
              Ready for testing
            </div>
          </div>
        </header>
        <main className="app-content" id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
