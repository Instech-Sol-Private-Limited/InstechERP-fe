import {
  BarChart3, CalendarCheck, CalendarDays, Clock, FileCheck2, Fingerprint, FolderOpen, LayoutDashboard,
  Receipt, Settings, ShieldCheck, User, Users, WalletCards,
} from 'lucide-react';

const MONEY = ['superadmin', 'admin', 'accountant'];
const SALARIES = ['superadmin', 'hr', 'accountant'];
const RECORDS = ['superadmin', 'admin', 'hr', 'accountant'];
const TIME = ['superadmin', 'admin', 'hr'];

// One menu for everyone; each role sees its own part. The backend decides what a role can really do.
const GROUPS = [
  [null, [
    ['/dashboard', 'Dashboard', LayoutDashboard, MONEY],
    ['/hr?tab=dashboard', 'Dashboard', LayoutDashboard, ['hr']],
    ['/dashboard/reports', 'Reports', BarChart3, MONEY],
  ]],
  ['Work', [
    ['/dashboard/projects', 'Projects', FolderOpen, MONEY],
    ['/dashboard/pm', 'Team and time', Clock, ['superadmin', 'admin']],
    ['/dashboard/pm?tab=workspace', 'My projects', FolderOpen, ['project_manager']],
    ['/dashboard/pm?tab=resources', 'Team', Users, ['project_manager']],
    ['/dashboard/pm?tab=time', 'Time logs', Clock, ['project_manager']],
    ['/dashboard/pm?tab=reports', 'Hours report', BarChart3, ['project_manager']],
  ]],
  ['Money', [
    ['/dashboard/expenses', 'Expenses', Receipt, MONEY],
    ['/hr?tab=expenses', 'Expenses', Receipt, ['hr']],
    ['/hr?tab=payroll', 'Payroll', WalletCards, SALARIES],
    ['/hr?tab=requests', 'Salary approvals', FileCheck2, SALARIES],
  ]],
  ['People', [
    ['/hr?tab=dashboard', 'Overview', CalendarCheck, MONEY],
    ['/hr?tab=employees', 'Employees', Users, RECORDS],
    ['/hr?tab=attendance', 'Attendance', Clock, TIME],
    ['/hr?tab=leaves', 'Leave', CalendarDays, TIME],
    ['/hr?tab=shifts', 'Shifts', CalendarCheck, TIME],
    ['/hr?tab=devices', 'Devices', Fingerprint, TIME],
  ]],
  ['My portal', [
    ['/portal?tab=overview', 'Today', LayoutDashboard, ['employee']],
    ['/portal?tab=attendance', 'Timesheet', Clock, ['employee']],
    ['/portal?tab=leaves', 'Leave', CalendarDays, ['employee']],
    ['/portal?tab=work', 'My work', FolderOpen, ['employee']],
    ['/portal?tab=account', 'Account', User, ['employee']],
  ]],
  ['Admin', [
    ['/dashboard/superadmin', 'Accounts', ShieldCheck, ['superadmin']],
    ['/dashboard/settings', 'Settings', Settings, ['superadmin', 'admin', 'hr', 'project_manager', 'accountant']],
  ]],
];

export const navFor = (role) =>
  GROUPS.map(([title, items]) => [title, items.filter(([, , , roles]) => roles.includes(role)).map(([href, label, icon]) => ({ href, label, icon }))])
    .filter(([, items]) => items.length)
    .map(([title, items]) => ({ title: title === 'Admin' && items.length === 1 ? null : title, items }));

export const ROLE_LABELS = { superadmin: 'Super Admin', admin: 'Admin', hr: 'HR', project_manager: 'Project Manager', accountant: 'Accountant', employee: 'Employee' };

export const homeFor = (role) => ({ employee: '/portal', hr: '/hr', project_manager: '/dashboard/pm' })[role] || '/dashboard';

export const canOpen = (role, pathname) => {
  if (role === 'employee') return pathname === '/portal';
  if (role === 'hr') return ['/hr', '/dashboard/settings'].includes(pathname);
  if (role === 'project_manager') return ['/dashboard/pm', '/dashboard/settings'].includes(pathname);
  return pathname !== '/portal';
};
