import {
  BarChart3, BookOpen, Briefcase, DoorOpen, ListChecks, UserPlus, CalendarCheck, CalendarDays, Clock, FileCheck2, Fingerprint, FolderOpen, LayoutDashboard,
  Inbox, Receipt, Settings, ShieldCheck, Target, User, Users, WalletCards,
} from 'lucide-react';
import { MANAGER_ROLES, PORTAL_ROLES, hasFullAccess, isPortalUser } from './roles';

const MONEY = ['superadmin', 'admin', 'accountant'];
const SALARIES = ['superadmin', 'hr', 'accountant'];
const RECORDS = ['superadmin', 'admin', 'hr', 'accountant'];
const TIME = ['superadmin', 'admin', 'hr'];
const LEADS = ['superadmin', ...MANAGER_ROLES];
const HR = ['superadmin', 'hr'];
// The managers who take part in hiring and onboarding for their own team.
const OTHER_LEADS = ['project_manager', 'bd_manager', 'accountant'];
// Staff see these too, once their login is linked to their employee record.
const OWN = [...PORTAL_ROLES, 'linked'];

// One menu for everyone; each role sees its own part. The backend decides what a role can really do.
const GROUPS = [
  [null, [
    ['/dashboard', 'Dashboard', LayoutDashboard, MONEY],
    ['/hr?tab=dashboard', 'Dashboard', LayoutDashboard, ['hr']],
    ['/dashboard/reports', 'Reports', BarChart3, MONEY],
  ]],
  ['Team', [
    ['/dashboard/approvals', 'Approvals', Inbox, [...LEADS, 'admin']],
    ['/dashboard/team', 'Team performance', Target, LEADS],
    ['/dashboard/hiring', 'Hiring', Briefcase, OTHER_LEADS],
    ['/dashboard/steps', 'Joining and leaving', ListChecks, OTHER_LEADS],
  ]],
  ['Work', [
    ['/dashboard/projects', 'Projects', FolderOpen, MONEY],
    ['/dashboard/pm', 'Team and time', Clock, ['superadmin', 'admin']],
    ['/dashboard/pm?tab=workspace', 'My projects', FolderOpen, ['project_manager']],
    ['/dashboard/pm?tab=resources', 'Assignments', Users, ['project_manager']],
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
  ['HR department', [
    ['/hr?tab=recruitment', 'Recruitment', Briefcase, HR],
    ['/hr?tab=onboarding', 'Onboarding', UserPlus, HR],
    ['/hr?tab=offboarding', 'Offboarding', DoorOpen, HR],
    ['/hr?tab=policies', 'Policies', BookOpen, HR],
    ['/hr?tab=kpis', 'HR KPIs', Target, HR],
  ]],
  ['My portal', [
    ['/portal?tab=overview', 'Today', LayoutDashboard, OWN],
    ['/portal?tab=attendance', 'Timesheet', Clock, OWN],
    ['/portal?tab=leaves', 'Leave', CalendarDays, OWN],
    ['/portal?tab=expenses', 'Expenses', Receipt, PORTAL_ROLES],
    ['/portal?tab=work', 'My work', FolderOpen, PORTAL_ROLES],
    ['/portal?tab=policies', 'Policies', BookOpen, OWN],
    ['/portal?tab=account', 'Account', User, PORTAL_ROLES],
  ]],
  ['Admin', [
    ['/dashboard/superadmin', 'Accounts', ShieldCheck, ['superadmin']],
    ['/dashboard/settings', 'Settings', Settings, ['superadmin', 'admin', 'hr', 'project_manager', 'accountant', 'bd_manager']],
  ]],
];

const seenBy = (user) => (roles) => roles.includes(hasFullAccess(user) ? 'superadmin' : user?.role) || (!!user?.employee && roles.includes('linked'));

export const navFor = (user) =>
  GROUPS.map(([title, items]) => [title, items.filter(([, , , roles]) => seenBy(user)(roles)).map(([href, label, icon]) => ({ href, label, icon }))])
    .filter(([, items]) => items.length)
    .map(([title, items]) => ({ title: title === 'Admin' && items.length === 1 ? null : title, items }));

export const ROLE_LABELS = {
  superadmin: 'Super Admin', operations_manager: 'Operations Manager', admin: 'Admin', hr: 'HR', accountant: 'Accountant',
  project_manager: 'Project Manager', bd_manager: 'BD Manager', developer: 'Developer', bd: 'BD', employee: 'Employee',
};

export const homeFor = (user) => (isPortalUser(user) ? '/portal' : { hr: '/hr', project_manager: '/dashboard/pm', bd_manager: '/dashboard/team' }[user?.role] || '/dashboard');

// Pages open to roles that only have a few. Everyone else can open every page but the portal.
const HR_PAGES = ['/dashboard/hiring', '/dashboard/steps'];
const TEAM_PAGES = ['/dashboard/approvals', '/dashboard/team', '/dashboard/settings', ...HR_PAGES];
const PAGES = { hr: ['/hr', ...TEAM_PAGES], project_manager: ['/dashboard/pm', ...TEAM_PAGES], bd_manager: TEAM_PAGES };

export const canOpen = (user, pathname) => {
  if (pathname === '/portal') return isPortalUser(user) || !!user?.employee;
  if (isPortalUser(user)) return false;
  if (user?.role === 'admin' && ['/dashboard/team', ...HR_PAGES].includes(pathname)) return false;
  return PAGES[user?.role]?.includes(pathname) ?? true;
};
