import React from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Car as CarIcon,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings as SettingsIcon,
  UserCog,
} from 'lucide-react';
import { BUSINESS_INFO, BottomNav, Button, ThemeToggle, cn, type BottomNavItem } from '@royal-cars/ui';

function getStaffInitials(name?: string | null): string {
  if (!name) return BUSINESS_INFO.managerInitials;
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || BUSINESS_INFO.managerInitials;
}
import { fetchAdminStats } from '../lib/api';
import { useAuth } from './AuthContext';

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/cars/new') return 'Add Car';
  if (pathname.startsWith('/cars/') && pathname.endsWith('/edit')) return 'Edit Car';
  if (pathname.startsWith('/cars')) return 'Cars Inventory';
  if (pathname.startsWith('/enquiries')) return 'Enquiries';
  if (pathname.startsWith('/account')) return 'Account & Security';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'Royal Cars Admin';
}

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { staff, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const [globalSearch, setGlobalSearch] = React.useState('');

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: fetchAdminStats,
    staleTime: 10 * 1000,
    refetchInterval: 15 * 1000,
  });

  const unreadCount = stats?.newEnquiries ?? 0;
  const pageTitle = getPageTitle(location.pathname);
  const isManager = staff?.role === 'MANAGER';

  // Desktop keyboard shortcuts: "/" focuses search, "N" creates a new car
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        navigate('/cars/new');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const navItems: Array<BottomNavItem & { to: string }> = [
    {
      id: 'dashboard',
      to: '/',
      label: 'Dashboard',
      icon: <LayoutDashboard className="h-5 w-5" aria-hidden="true" />,
      onClick: () => navigate('/'),
    },
    {
      id: 'cars',
      to: '/cars',
      label: 'Cars',
      icon: <CarIcon className="h-5 w-5" aria-hidden="true" />,
      onClick: () => navigate('/cars'),
    },
    {
      id: 'enquiries',
      to: '/enquiries',
      label: 'Enquiries',
      icon: <MessageSquare className="h-5 w-5" aria-hidden="true" />,
      badgeCount: unreadCount,
      onClick: () => navigate('/enquiries'),
    },
    {
      id: 'account',
      to: '/account',
      label: 'Account',
      icon: <UserCog className="h-5 w-5" aria-hidden="true" />,
      onClick: () => navigate('/account'),
    },
    ...(isManager
      ? [
          {
            id: 'settings',
            to: '/settings',
            label: 'Settings',
            icon: <SettingsIcon className="h-5 w-5" aria-hidden="true" />,
            onClick: () => navigate('/settings'),
          },
        ]
      : []),
  ];

  const activeId = location.pathname.startsWith('/cars')
    ? 'cars'
    : location.pathname.startsWith('/enquiries')
      ? 'enquiries'
      : location.pathname.startsWith('/account')
        ? 'account'
        : location.pathname.startsWith('/settings')
          ? 'settings'
          : 'dashboard';

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    navigate(q ? `/cars?search=${encodeURIComponent(q)}` : '/cars');
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-[100dvh] flex bg-background text-on-surface">
      {/* Tablet Collapsed Left Rail (768px - 1023px) */}
      <aside
        aria-label="Tablet navigation rail"
        className="hidden md:flex lg:hidden flex-col items-center justify-between w-[72px] shrink-0 border-r border-outline-variant bg-surface-card py-4 sticky top-0 h-[100dvh]"
      >
        <div className="flex flex-col items-center gap-4">
          <Link
            to="/"
            title="Royal Cars Admin"
            className="inline-flex h-11 w-11 items-center justify-center rounded-btn bg-[#002046] text-[#FFC83F] shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
          >
            <CarIcon className="h-5 w-5" aria-hidden="true" />
          </Link>

          <nav className="flex flex-col items-center gap-2 pt-2">
            {navItems.map((item) => {
              const isActive = item.id === activeId;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.to === '/'}
                  title={item.label}
                  aria-label={item.label}
                  className={cn(
                    'relative inline-flex h-11 w-11 items-center justify-center rounded-btn transition-colors group',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                    isActive
                      ? 'bg-own-board-bg text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  )}
                >
                  {item.icon}
                  {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                    <span className="rc-badge-pulse absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-pill bg-secondary-container text-on-secondary-container font-display text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badgeCount > 99 ? '99+' : item.badgeCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          title="Sign Out"
          aria-label="Sign Out"
          className="inline-flex h-11 w-11 items-center justify-center rounded-btn text-error hover:bg-error-container/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </aside>

      {/* Desktop Fixed Left Sidebar (>=1024px, 240px) */}
      <aside
        aria-label="Desktop sidebar navigation"
        className="hidden lg:flex flex-col justify-between w-60 shrink-0 border-r border-outline-variant bg-surface-card p-4 sticky top-0 h-[100dvh]"
      >
        <div className="flex flex-col gap-6">
          <Link
            to="/"
            className="flex items-center gap-3 px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container rounded-btn"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn bg-[#002046] text-[#FFC83F] shadow-card">
              <CarIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold text-primary leading-tight truncate">
                Royal Cars
              </p>
              <p className="text-[11px] font-medium text-on-surface-variant truncate">
                Staff Admin Panel
              </p>
            </div>
          </Link>

          <nav className="flex flex-col gap-1" aria-label="Sidebar links">
            {navItems.map((item) => {
              const isActive = item.id === activeId;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.to === '/'}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-btn px-3.5 py-2.5 text-sm font-semibold transition-colors min-h-[44px]',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container',
                    isActive
                      ? 'bg-own-board-bg text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                    <span className="rc-badge-pulse rounded-pill bg-secondary-container px-2 py-0.5 font-display text-[11px] font-bold text-on-secondary-container tabular-nums">
                      {item.badgeCount > 99 ? '99+' : item.badgeCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Profile & Sign Out */}
        <div className="pt-4 border-t border-outline-variant flex flex-col gap-3">
          <Link
            to="/account"
            title="Account & Security"
            className="px-1.5 py-1.5 -mx-1 rounded-btn flex items-center gap-2.5 hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
          >
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-own-board-bg text-primary font-display text-xs font-extrabold"
              aria-hidden="true"
            >
              {getStaffInitials(staff?.name)}
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-on-surface truncate">
                {staff?.name ?? BUSINESS_INFO.contactPerson}
              </p>
              <p className="text-[11px] text-on-surface-variant truncate">
                {staff?.email}
              </p>
            </div>
          </Link>
          <Button
            variant="danger-soft"
            size="sm"
            fullWidth
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={() => logout()}
          >
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top App Bar */}
        <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-card/95 backdrop-blur-md rc-safe-top">
          <div className="rc-container-admin h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                to="/"
                className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-[#002046] text-[#FFC83F]"
                aria-label="Royal Cars Admin Home"
              >
                <CarIcon className="h-4 w-4" aria-hidden="true" />
              </Link>
              <h1 className="font-display text-lg lg:text-xl font-extrabold text-on-surface truncate">
                {pageTitle}
              </h1>
            </div>

            {/* Desktop Global Search (>=1024px) */}
            <form
              onSubmit={handleGlobalSearchSubmit}
              className="hidden lg:flex items-center flex-1 max-w-md mx-4"
            >
              <div className="relative w-full">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search stock by model or reg no... ( / )"
                  aria-label="Global car search"
                  className="w-full h-10 rounded-input bg-surface-container border border-outline-variant pl-9 pr-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/25"
                />
              </div>
            </form>

            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <Link to="/cars/new" title="Add New Car (Shortcut: N)">
                <Button
                  variant="gold"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  className="min-h-[44px] px-3.5"
                >
                  Add Car
                </Button>
              </Link>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 w-full pb-24 md:pb-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation (<768px) */}
      <BottomNav items={navItems} activeId={activeId} mobileOnly />
    </div>
    </MotionConfig>
  );
};
