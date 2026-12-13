import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  LayoutDashboard,
  BookOpen,
  Dumbbell,
  Home,
  Inbox,
  FileText,
  ReceiptText,
  Languages,
  LogOut,
  Menu,
  MessageSquareText,
  School,
  ShieldCheck,
  Trophy,
  UploadCloud,
  UsersRound,
  Video,
  WalletCards,
  X,
} from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../state/AuthContext';
import { APP_ROLE_LABEL, TEACHING_ROLES, USER_MANAGEMENT_ROLES, type AppRole } from '../types';
import '../classroom.css';
import '../notification-center.css';



const NOTIFICATION_RETRY_DELAY_MS = 650;

function isTransientNotificationNetworkError(error: unknown) {
  if (!error || typeof error !== 'object') return false;

  const candidate = error as {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  };

  const text = [
    candidate.message,
    candidate.details,
    candidate.hint,
  ].filter(Boolean).join(' ').toLowerCase();

  return (!candidate.code || candidate.code.length === 0) && (
    text.includes('failed to fetch') ||
    text.includes('networkerror') ||
    text.includes('network request failed') ||
    text.includes('load failed')
  );
}

function waitNotificationRetryDelay() {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, NOTIFICATION_RETRY_DELAY_MS);
  });
}

const learningMenu = [
  { to: '/', label: 'Beranda', icon: Home, end: true },
  { to: '/belajar', label: 'Belajar', icon: BookOpen },
  { to: '/latihan', label: 'Latihan', icon: Dumbbell },
  { to: '/jlpt', label: 'Ujian', icon: Trophy },
  { to: '/progress', label: 'Progres', icon: BarChart3 },
];

type AppNavigationContentProps = {
  canAdmin: boolean;
  fullName?: string | null;
  role?: AppRole | null;
  notificationUnread: number;
  onNavigate?: () => void;
  onSignOut: () => void;
};

function NavigationLink({
  to,
  label,
  icon: Icon,
  end,
  badge,
  onNavigate,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
  badge?: number;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      end={end}
      to={to}
      onClick={onNavigate}
      className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
    >
      <Icon size={18}/>
      <span className="nav-item-label">{label}</span>
      {Boolean(badge && badge > 0) && (
        <span className="nav-item-notification-badge">
          {badge && badge > 99 ? '99+' : badge}
        </span>
      )}
    </NavLink>
  );
}

function AppNavigationContent({
  canAdmin,
  fullName,
  role,
  notificationUnread,
  onNavigate,
  onSignOut,
}: AppNavigationContentProps) {
  const canTeach = Boolean(role && TEACHING_ROLES.has(role));

  return <>
    <div className="brand">
      <img className="brand-logo-mark" src="/brand/kojac-symbol.png" alt="" />
      <div><strong>KOJAC</strong><span>Japanese LMS</span></div>
    </div>

    <nav aria-label="Navigasi utama KOJAC">
      <div className="app-nav-section">
        <span className="app-nav-section-label">BELAJAR</span>
        {learningMenu.map(({ to, label, icon, end }) => (
          <NavigationLink key={to} to={to} label={label} icon={icon} end={end} onNavigate={onNavigate}/>
        ))}
      </div>

      {role === 'siswa' && (
        <div className="app-nav-section">
          <span className="app-nav-section-label">SISWA</span>
          <NavigationLink to="/kelas-saya" label="Kelas Saya" icon={School} onNavigate={onNavigate}/>
          <NavigationLink to="/tugas-saya" label="Tugas Saya" icon={FileText} onNavigate={onNavigate}/>
          <NavigationLink to="/tagihan-saya" label="Tagihan Saya" icon={ReceiptText} onNavigate={onNavigate}/>
          <NavigationLink to="/rekaman-kelas" label="Rekaman Kelas" icon={Video} onNavigate={onNavigate}/>
        </div>
      )}

      {canTeach && (
        <div className="app-nav-section">
          <span className="app-nav-section-label">PENGAJAR</span>
          <NavigationLink to="/pengajar/dashboard" label="Dashboard Pengajar" icon={LayoutDashboard} onNavigate={onNavigate}/>
          <NavigationLink to="/pengajar/monitoring" label="Monitoring Akademik" icon={BarChart3} onNavigate={onNavigate}/>
          <NavigationLink to="/kelas-mengajar" label="Kelas Mengajar" icon={School} onNavigate={onNavigate}/>
          <NavigationLink to="/pengajar/tugas" label="Tugas Kelas" icon={FileText} onNavigate={onNavigate}/>
          <NavigationLink to="/pengajar/honor" label="Honor Saya" icon={WalletCards} onNavigate={onNavigate}/>
          <NavigationLink to="/pengajar/laporan-bulanan" label="Laporan Bulanan Saya" icon={FileText} onNavigate={onNavigate}/>
          <NavigationLink to="/rekaman-kelas" label="Rekaman Kelas" icon={Video} onNavigate={onNavigate}/>
          <NavigationLink to="/pengajar/upload-video" label="Upload Video" icon={UploadCloud} onNavigate={onNavigate}/>
        </div>
      )}

      {canAdmin && (
        <div className="app-nav-section">
          <span className="app-nav-section-label">MANAJEMEN</span>
          <NavigationLink to="/manajemen/dashboard" label="Dashboard Manajemen" icon={LayoutDashboard} onNavigate={onNavigate}/>
          <NavigationLink to="/admin" label="Pengguna & Kelas" icon={ShieldCheck} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/siswa" label="Siswa" icon={UsersRound} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/pengajar" label="Pengajar" icon={School} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/kritik-saran" label="Kritik & Saran Masuk" icon={Inbox} onNavigate={onNavigate}/>
          <NavigationLink to="/rekap-kelas" label="Rekap Kelas" icon={BarChart3} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/laporan-pembelajaran" label="Laporan Pembelajaran" icon={FileText} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/invoice" label="Invoice Pembayaran" icon={ReceiptText} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/honor" label="Pelaporan & Honor" icon={WalletCards} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/pembayaran-honor" label="Pembayaran Honor" icon={WalletCards} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/nomor-dokumen" label="Nomor Dokumen" icon={FileText} onNavigate={onNavigate}/>
          <NavigationLink to="/manajemen/laporan-pengajar-bulanan" label="Laporan Bulanan Pengajar" icon={FileText} onNavigate={onNavigate}/>
        </div>
      )}

      <div className="app-nav-section">
        <span className="app-nav-section-label">LAINNYA</span>
        <NavigationLink
          to="/notifikasi"
          label="Notifikasi"
          icon={Bell}
          badge={notificationUnread}
          onNavigate={onNavigate}
        />
        <NavigationLink to="/kritik-saran" label="Kritik & Saran" icon={MessageSquareText} onNavigate={onNavigate}/>
      </div>
    </nav>

    <div className="sidebar-bottom">
      <div className="user-mini"><Languages size={17}/><div><strong>{fullName || 'Pengguna KOJAC'}</strong><span>{role ? APP_ROLE_LABEL[role] : 'Umum'}</span></div></div>
      <button className="ghost-btn" onClick={() => { onNavigate?.(); onSignOut(); }}><LogOut size={17}/> Keluar</button>
    </div>
  </>;
}

export function AppShell() {
  const { user, profile, role, signOut } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationUnread, setNotificationUnread] = useState(0);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const notificationMountedRef = useRef(false);
  const notificationRequestRef = useRef<Promise<void> | null>(null);
  const lastNotificationPathRef = useRef(location.pathname);
  const canAdmin = role ? USER_MANAGEMENT_ROLES.includes(role) : false;

  const refreshNotificationUnread = useCallback(() => {
    if (!user) return Promise.resolve();

    if (notificationRequestRef.current) {
      return notificationRequestRef.current;
    }

    const request = (async () => {
      let result = await supabase.rpc('get_my_unread_notification_count');

      if (!notificationMountedRef.current) return;

      if (result.error && isTransientNotificationNetworkError(result.error)) {
        await waitNotificationRetryDelay();

        if (!notificationMountedRef.current) return;

        result = await supabase.rpc('get_my_unread_notification_count');

        if (!notificationMountedRef.current) return;

        if (result.error && isTransientNotificationNetworkError(result.error)) {
          console.warn(
            'KOJAC unread notification count temporarily unavailable after one retry',
            result.error.message,
          );
          return;
        }
      }

      if (result.error) {
        console.error('KOJAC unread notification count failed', result.error);
        return;
      }

      setNotificationUnread(
        typeof result.data === 'number'
          ? result.data
          : Number(result.data ?? 0),
      );
    })().finally(() => {
      if (notificationRequestRef.current === request) {
        notificationRequestRef.current = null;
      }
    });

    notificationRequestRef.current = request;
    return request;
  }, [user]);

  useEffect(() => {
    notificationMountedRef.current = true;

    return () => {
      notificationMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    void refreshNotificationUnread();

    const interval = window.setInterval(() => {
      void refreshNotificationUnread();
    }, 30_000);

    const onFocus = () => void refreshNotificationUnread();
    const onChanged = () => void refreshNotificationUnread();

    window.addEventListener('focus', onFocus);
    window.addEventListener('kojac:notifications-changed', onChanged);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('kojac:notifications-changed', onChanged);
    };
  }, [refreshNotificationUnread]);

  useEffect(() => {
    if (lastNotificationPathRef.current === location.pathname) return;
    lastNotificationPathRef.current = location.pathname;
    void refreshNotificationUnread();
  }, [location.pathname, refreshNotificationUnread]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1024px)');
    const handleChange = () => {
      if (!mediaQuery.matches) setDrawerOpen(false);
    };

    handleChange();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return undefined;

    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    const computedPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;

    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeyDown);
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
      window.scrollTo(0, scrollY);
    };
  }, [drawerOpen]);

  const closeDrawer = () => setDrawerOpen(false);
  const handleSignOut = () => void signOut();

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <AppNavigationContent
          canAdmin={canAdmin}
          fullName={profile?.full_name}
          role={role}
          notificationUnread={notificationUnread}
          onSignOut={handleSignOut}
        />
      </aside>

      <header className="mobile-nav-topbar">
        <button
          ref={menuButtonRef}
          type="button"
          className="mobile-nav-menu-button"
          aria-label="Buka menu navigasi"
          aria-controls="mobile-navigation-drawer"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <Menu size={22}/>
        </button>
        <div className="mobile-nav-brand" aria-label="KOJAC">
          <img className="brand-logo-mark" src="/brand/kojac-symbol.png" alt="" />
          <strong>KOJAC</strong>
        </div>
      </header>

      <div className={`mobile-nav-layer ${drawerOpen ? 'is-open' : ''}`} aria-hidden={!drawerOpen}>
        <div className="mobile-nav-overlay" onClick={closeDrawer} />
        <aside
          id="mobile-navigation-drawer"
          className="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
        >
          <button ref={closeButtonRef} type="button" className="mobile-nav-close" aria-label="Tutup menu navigasi" onClick={closeDrawer}>
            <X size={21}/>
          </button>
          <AppNavigationContent
            canAdmin={canAdmin}
            fullName={profile?.full_name}
            role={role}
            notificationUnread={notificationUnread}
            onNavigate={closeDrawer}
            onSignOut={handleSignOut}
          />
        </aside>
      </div>

      <main className="main"><Outlet /></main>
    </div>
  );
}

