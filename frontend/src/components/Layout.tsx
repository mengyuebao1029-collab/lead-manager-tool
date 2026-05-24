import { Link, Outlet, useLocation } from 'react-router-dom';
import RoleSelect from './RoleSelect';
import { useAuth } from '../context/AuthContext';

type NavIconName = 'dashboard' | 'leads' | 'activities' | 'sales' | 'intel';

const NAV_ITEMS: {
  to: string;
  label: string;
  icon: NavIconName;
  match: (p: string) => boolean;
}[] = [
  { to: '/', label: '数据看板', icon: 'dashboard', match: (p) => p === '/' },
  {
    to: '/leads',
    label: '线索智控池',
    icon: 'leads',
    match: (p) => p === '/leads' || p.startsWith('/leads/'),
  },
  {
    to: '/activities',
    label: '市场活动簿',
    icon: 'activities',
    match: (p) => p.startsWith('/activities'),
  },
  {
    to: '/sales-hub',
    label: '销售统筹站',
    icon: 'sales',
    match: (p) => p.startsWith('/sales-hub'),
  },
  {
    to: '/intel',
    label: '行业资讯台',
    icon: 'intel',
    match: (p) => p.startsWith('/intel'),
  },
];

function NavIcon({ name }: { name: NavIconName }) {
  const paths: Record<NavIconName, string> = {
    dashboard:
      'M3 3h6v8H3V3zm8 0h6v5h-6V3zM3 13h6v4H3v-4zm8 2h6v5h-6v-5z',
    leads: 'M4 4h12v2H4V4zm0 4h12v2H4V8zm0 4h8v2H4v-2zm0 4h10v2H4v-2z',
    activities: 'M3 5h14v3H3V5zm0 5h10v3H3v-3zm0 5h14v3H3v-3z',
    sales: 'M8 4a4 4 0 100 8 4 4 0 000-8zm-6 12v-1a6 6 0 0112 0v1H2zM15 11h5v2h-5v-2zm0 4h5v2h-5v-2z',
    intel: 'M4 6h12v2H4V6zm0 4h12v2H4v-2zm0 4h8v2H4v-2z',
  };
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path d={paths[name]} />
    </svg>
  );
}

export default function Layout() {
  const { user, users, setUserId } = useAuth();
  const loc = useLocation();

  return (
    <div className="app-shell">
      <aside className="side-nav" aria-label="主导航">
        <div className="side-nav-brand">
          <img src="/kejie-logo-white.png" alt="科捷物流" className="side-nav-logo" />
          <div className="side-nav-title">
            <strong>营销线索</strong>
            <span>智能管理系统</span>
          </div>
        </div>

        <p className="side-nav-section">核心功能</p>
        <nav className="side-nav-menu">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={item.match(loc.pathname) ? 'active' : ''}
            >
              <span className="side-nav-icon">
                <NavIcon name={item.icon} />
              </span>
              <span className="side-nav-label">{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      <div className="app-body">
        <header className="top-bar">
          <div className="top-bar-spacer" />
          <RoleSelect users={users} value={user?.id || ''} onChange={setUserId} />
        </header>
        <main className="main-content main-content-wide">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
