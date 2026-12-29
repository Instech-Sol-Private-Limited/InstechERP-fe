'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import CurrencyViewToggle from '../../components/CurrencyViewToggle';
import {
  BarChart3,
  Briefcase,
  ChevronRight,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Users,
  WalletCards,
} from 'lucide-react';
import toast from 'react-hot-toast';

const NAV = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['superadmin', 'admin', 'accountant'] },
  { href: '/dashboard/projects', icon: FolderOpen, label: 'Projects', roles: ['superadmin', 'admin', 'accountant'] },
  { href: '/dashboard/expenses', icon: Receipt, label: 'Finance', roles: ['superadmin', 'admin', 'accountant'] },
  { href: '/hr', icon: WalletCards, label: 'HR', roles: ['superadmin', 'admin', 'hr', 'accountant'] },
  { href: '/dashboard/pm', icon: Users, label: 'PM', roles: ['superadmin', 'admin', 'project_manager'] },
  { href: '/dashboard/reports', icon: BarChart3, label: 'Reports', roles: ['superadmin', 'admin', 'accountant'] },
  { href: '/dashboard/superadmin', icon: ShieldCheck, label: 'Super Admin', roles: ['superadmin'] },
  { href: '/dashboard/settings', icon: Settings, label: 'Settings', roles: ['superadmin', 'admin', 'project_manager', 'accountant'] },
];
function Brand({ collapsed = false }) {
  return (
    <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
      {!collapsed && (
        <div>
          <p className="text-sm font-bold leading-tight text-erp-ink">
            Instech ERP
          </p>
          <p className="text-xs text-erp-muted">
            Workspace
          </p>
        </div>
      )}
    </div>
  );
}

function Sidebar({ collapsed, onClose }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const allowedNav = useMemo(
    () => NAV.filter((item) => item.roles.includes(user?.role)).map((item) =>
      item.href === '/hr' && user?.role === 'accountant' ? { ...item, label: 'Payroll' } : item
    ),
    [user]
  );

  const handleLogout = () => {
    logout();
    toast.success('Logged out');
    router.push('/login');
  };

  return (
    <aside className={`flex flex-col h-full bg-erp-bg border-r border-erp-line ${collapsed ? 'w-16' : 'w-72'} transition-all duration-200`}>
      
      {/* Brand */}
      <div className={`p-5 border-b border-erp-line ${collapsed ? 'px-3' : ''}`}>
        <Brand collapsed={collapsed} />
      </div>

      {/* Search */}
      {!collapsed && (
        <div className="px-4 pt-4">
          <div className="flex items-center gap-2 px-3 py-2.5 border border-erp-line rounded-xl text-sm text-erp-muted">
            <Search size={16} />
            <span>Search</span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {allowedNav.map(({ href, icon: Icon, label }) => {
          const active =
            href === '/hr'
              ? pathname === '/hr'
              : pathname === href ||
                (href !== '/dashboard' && pathname.startsWith(href));

          return (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
              ${
                active
                  ? 'bg-erp-button text-erp-bg'
                  : 'text-erp-muted hover:text-erp-ink'
              }`}
            >
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
              {!collapsed && active && (
                <ChevronRight size={14} className="ml-auto text-erp-muted" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* User */}
      <div className="p-3 border-t border-erp-line">
        <div className={`flex items-center gap-3 px-3 py-3 rounded-xl border border-erp-line ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-9 h-9 rounded-lg bg-erp-bg flex items-center justify-center text-erp-ink text-sm font-bold">
            {user?.name?.[0]?.toUpperCase() || '?'}
          </div>

          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-erp-ink truncate">
                {user?.name}
              </p>
              <p className="text-xs text-erp-muted truncate capitalize">
                {(user?.role || '').replace('_', ' ')}
              </p>
            </div>
          )}
        </div>

        <button
          onClick={handleLogout}
          className={`mt-2 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-erp-muted hover:text-erp-danger hover:bg-erp-danger/10 transition-all ${collapsed ? 'justify-center' : ''}`}
        >
          <LogOut size={18} />
          {!collapsed && 'Sign Out'}
        </button>
      </div>
    </aside>
  );
}

export default function DashboardLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  useEffect(() => {
    if (user?.role === 'employee') {
      router.replace('/portal');
    }

    if (user?.role === 'hr' && pathname !== '/hr') {
      router.push('/hr');
    }

    if (
      user?.role === 'project_manager' &&
      pathname !== '/dashboard/pm' &&
      pathname !== '/dashboard/settings'
    ) {
      router.push('/dashboard/pm');
    }
  }, [user, router, pathname]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="app-shell flex h-screen overflow-hidden bg-erp-bg">

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex">
        <Sidebar collapsed={collapsed} onClose={() => {}} />
      </div>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-72 h-full bg-erp-panel shadow-erp-md">
            <Sidebar collapsed={false} onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 overflow-hidden">

        {/* Header */}
        <header className="h-16 border-b border-erp-line bg-erp-bg flex items-center justify-between px-4 lg:px-8">
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-erp-muted hover:text-erp-ink transition-colors"
            >
              <Menu size={22} />
            </button>

            <div className="hidden lg:block">
              <p className="text-sm font-semibold text-erp-ink">
                Instech ERP
              </p>
              <p className="text-xs text-erp-muted">
                Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-erp-muted">
            <CurrencyViewToggle compact />
            <span className="hidden sm:inline">Role</span>
            <span className="badge capitalize">
              {(user?.role || '').replace('_', ' ')}
            </span>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 md:p-8 max-w-[1400px] mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}


// 'use client';
// import { useEffect, useMemo, useState } from 'react';
// import Link from 'next/link';
// import { usePathname, useRouter } from 'next/navigation';
// import { useAuth } from '../../contexts/AuthContext';
// import CurrencyViewToggle from '../../components/CurrencyViewToggle';
// import {
//   BarChart3,
//   Briefcase,
//   ChevronRight,
//   FolderOpen,
//   LayoutDashboard,
//   LogOut,
//   Menu,
//   Receipt,
//   Search,
//   Settings,
//   ShieldCheck,
//   Users,
//   WalletCards,
// } from 'lucide-react';
// import toast from 'react-hot-toast';

// const NAV = [
//   { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['superadmin', 'admin'] },
//   { href: '/dashboard/projects', icon: FolderOpen, label: 'Projects', roles: ['superadmin', 'admin'] },
//   { href: '/dashboard/expenses', icon: Receipt, label: 'Finance', roles: ['superadmin', 'admin'] },
//   { href: '/hr', icon: WalletCards, label: 'HR', roles: ['superadmin', 'admin', 'hr'] },
//   { href: '/dashboard/pm', icon: Users, label: 'PM', roles: ['superadmin', 'admin', 'project_manager'] },
//   { href: '/dashboard/reports', icon: BarChart3, label: 'Reports', roles: ['superadmin', 'admin'] },
//   { href: '/dashboard/superadmin', icon: ShieldCheck, label: 'Super Admin', roles: ['superadmin'] },
//   { href: '/dashboard/settings', icon: Settings, label: 'Settings', roles: ['superadmin', 'admin', 'project_manager'] },
// ];

// function Brand({ collapsed = false }) {
//   return (
//     <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
//       <div className="flex-shrink-0 w-11 h-11 premium-gradient rounded-2xl flex items-center justify-center shadow-lg shadow-blue-950/20 ring-1 ring-white/20">
//         <Briefcase className="w-5 h-5 text-white" />
//       </div>
//       {!collapsed && <div><p className="text-lg font-black text-slate-950 leading-tight tracking-tight">Instech ERP</p><p className="text-xs text-blue-700 font-semibold">Command Suite</p></div>}
//     </div>
//   );
// }

// function Sidebar({ collapsed, onClose }) {
//   const pathname = usePathname();
//   const router = useRouter();
//   const { user, logout } = useAuth();
//   const allowedNav = useMemo(() => NAV.filter((item) => item.roles.includes(user?.role || 'admin')), [user]);
//   const handleLogout = () => { logout(); toast.success('Logged out'); router.push('/login'); };

//   return (
//     <aside className={`flex flex-col h-full bg-white/95 backdrop-blur-xl border-r border-slate-200/80 ${collapsed ? 'w-16' : 'w-72'} transition-all duration-300`}>
//       <div className={`p-5 border-b border-slate-200 ${collapsed ? 'px-3' : ''}`}><Brand collapsed={collapsed} /></div>
//       {!collapsed && <div className="px-4 pt-4"><div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 flex items-center gap-2 text-sm text-slate-500"><Search size={16}/><span>Quick search</span></div></div>}
//       <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
//         {allowedNav.map(({ href, icon: Icon, label }) => {
//           const active = href === '/hr' ? pathname === '/hr' : (pathname === href || (href !== '/dashboard' && pathname.startsWith(href)));
//           return (
//             <Link key={href} href={href} onClick={onClose} className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-150 group ${active ? 'premium-gradient text-white shadow-lg shadow-blue-950/20' : 'text-slate-500 hover:text-slate-950 hover:bg-slate-100'}`}>
//               <Icon size={18} className="flex-shrink-0" />
//               {!collapsed && <span>{label}</span>}
//               {!collapsed && active && <ChevronRight size={14} className="ml-auto opacity-70" />}
//             </Link>
//           );
//         })}
//       </nav>
//       <div className="p-3 border-t border-slate-200">
//         <div className={`flex items-center gap-3 px-3 py-3 rounded-2xl bg-slate-50 border border-slate-200 ${collapsed ? 'justify-center' : ''}`}>
//           <div className="w-9 h-9 rounded-xl bg-white border border-slate-300 flex items-center justify-center text-slate-800 text-sm font-bold flex-shrink-0">{user?.name?.[0]?.toUpperCase() || '?'}</div>
//           {!collapsed && <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p><p className="text-xs text-slate-500 truncate capitalize">{(user?.role || '').replace('_', ' ')}</p></div>}
//         </div>
//         <button onClick={handleLogout} className={`mt-2 w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all duration-150 ${collapsed ? 'justify-center' : ''}`}>
//           <LogOut size={18} /> {!collapsed && 'Sign Out'}
//         </button>
//       </div>
//     </aside>
//   );
// }

// export default function DashboardLayout({ children }) {
//   const router = useRouter();
//   const pathname = usePathname();
//   const { user } = useAuth();
//   useEffect(() => {
//     if (user?.role === 'hr' && pathname !== '/hr') router.push('/hr');
//     if (user?.role === 'project_manager' && pathname !== '/dashboard/pm' && pathname !== '/dashboard/settings') router.push('/dashboard/pm');
//   }, [user, router, pathname]);
//   const [sidebarOpen, setSidebarOpen] = useState(false);
//   const [collapsed] = useState(false);

//   return (
//     <div className="flex h-screen overflow-hidden bg-[#f7f8fb]">
//       <div className="hidden lg:flex flex-col flex-shrink-0"><Sidebar collapsed={collapsed} onClose={() => {}} /></div>
//       {sidebarOpen && <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} /><div className="relative flex flex-col w-72 h-full"><Sidebar collapsed={false} onClose={() => setSidebarOpen(false)} /></div></div>}
//       <div className="flex flex-col flex-1 overflow-hidden">
//         <header className="h-16 border-b border-slate-200 bg-white/90 backdrop-blur-xl flex-shrink-0 flex items-center justify-between px-4 lg:px-8">
//           <div className="flex items-center gap-3">
//             <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-500 hover:text-slate-900"><Menu size={22} /></button>
//             <div className="hidden lg:block"><p className="text-sm font-bold text-slate-950">Instech ERP</p><p className="text-xs text-slate-500">Live workspace</p></div>
//           </div>
//           <div className="flex items-center gap-3 text-xs text-slate-500"><CurrencyViewToggle compact /><span className="hidden sm:inline">Role</span><span className="badge bg-slate-50 text-slate-700 border-slate-200 capitalize">{(user?.role || '').replace('_', ' ')}</span></div>
//         </header>
//         <main className="flex-1 overflow-y-auto"><div className="p-4 md:p-8 max-w-[1540px] mx-auto animate-fade-in">{children}</div></main>
//       </div>
//     </div>
//   );
// }
