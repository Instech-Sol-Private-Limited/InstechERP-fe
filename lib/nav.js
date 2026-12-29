import {
  ArrowLeftRight, BadgeCheck, BarChart3, BookOpen, Briefcase, CalendarCheck, CalendarDays, Clock, DoorOpen, FileCheck2, FileText, Fingerprint, FolderOpen, Coins, Inbox, Landmark, Gauge, Mail, GitPullRequestArrow, ListTodo, Award, Bug, Code2, FlaskConical, StickyNote, Rocket, Sun,
  LayoutDashboard, ListChecks, Lock, Percent, Receipt, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Target, User, UserMinus, UserPlus, Users, WalletCards, Workflow, ClipboardCheck, MessagesSquare,
} from 'lucide-react';
import { opensArea } from './designations';
import { MANAGER_ROLES, PORTAL_ROLES, hasFullAccess, isPortalUser, runsAccounts, runsProjects, worksInDevelopment } from './roles';

const MONEY = ['superadmin', 'admin', 'accountant'];
const SALARIES = ['superadmin', 'hr', 'accountant'];
const RECORDS = ['superadmin', 'admin', 'hr', 'accountant'];
const TIME = ['superadmin', 'admin', 'hr'];
const LEADS = ['superadmin', ...MANAGER_ROLES];
const HR = ['superadmin', 'hr'];
const ACCOUNTS = ['superadmin', 'accountant'];
const DELIVERY = ['superadmin', 'admin', 'project_manager'];
// The managers who take part in hiring and onboarding for their own team.
const OTHER_LEADS = ['project_manager', 'bd_manager', 'accountant'];
// Staff see these too, once their login is linked to their employee record.
const OWN = [...PORTAL_ROLES, 'linked'];

// Managers find it with the other departments, developers below their own portal.
const development = (roles, today) => [
  ['/development?tab=today', today, Sun, roles],
  ['/development?tab=reviews', 'Code reviews', Code2, roles],
  ['/development?tab=bugs', 'Bugs', Bug, roles],
  ['/development?tab=testing', 'Testing', FlaskConical, roles],
  ['/development?tab=releases', 'Releases', Rocket, roles],
  ['/development?tab=notes', 'Technical notes', StickyNote, roles],
  ['/development?tab=skills', 'Skills', Award, roles],
  ['/development?tab=kpis', 'Development KPIs', Target, roles.filter((r) => r !== 'developer')],
];

// One menu for everyone; each role sees its own part. The backend decides what a role can really do.
const GROUPS = [
  [null, [
    ['/dashboard', 'Dashboard', LayoutDashboard, MONEY],
    ['/hr?tab=dashboard', 'Dashboard', LayoutDashboard, ['hr']],
    ['/dashboard/reports', 'Reports', BarChart3, MONEY],
  ]],
  ['Team', [
    ['/tasks', 'My tasks', ListChecks, [...LEADS, 'admin']],
    ['/email', 'Email', Mail, [...LEADS, 'admin']],
    ['/dashboard/approvals', 'Approvals', Inbox, [...LEADS, 'admin']],
    ['/dashboard/team', 'Team performance', Target, LEADS],
    ['/dashboard/hiring', 'Hiring', Briefcase, OTHER_LEADS],
    ['/dashboard/steps', 'Joining and leaving', ArrowLeftRight, OTHER_LEADS],
  ]],
  ['Work', [
    ['/dashboard/projects', 'Projects', FolderOpen, MONEY],
    ['/dashboard/pm', 'Team and time', Clock, ['superadmin', 'admin']],
    ['/dashboard/pm?tab=resources', 'Assignments', Users, ['project_manager']],
    ['/dashboard/pm?tab=time', 'Time logs', Clock, ['project_manager']],
    ['/dashboard/pm?tab=reports', 'Hours report', BarChart3, ['project_manager']],
  ]],
  ['Project management', [
    ['/delivery?tab=overview', 'Projects overview', LayoutDashboard, DELIVERY],
    ['/delivery?tab=projects', 'Plans and tasks', ListTodo, DELIVERY],
    ['/delivery?tab=changes', 'Scope changes', GitPullRequestArrow, DELIVERY],
    ['/delivery?tab=workload', 'Workload', Gauge, DELIVERY],
    ['/delivery?tab=kpis', 'Project KPIs', Target, DELIVERY],
  ]],
  ['Development', development(DELIVERY, 'Development today')],
  ['Money', [
    ['/dashboard/expenses', 'Expenses', Receipt, MONEY],
    ['/hr?tab=expenses', 'Expenses', Receipt, ['hr']],
    ['/hr?tab=payroll', 'Payroll', WalletCards, SALARIES],
    ['/hr?tab=requests', 'Salary approvals', FileCheck2, SALARIES],
  ]],
  ['Accounts department', [
    ['/accounts?tab=overview', 'Accounts overview', Landmark, ACCOUNTS],
    ['/accounts?tab=asks', 'Employee requests', MessagesSquare, ACCOUNTS],
    ['/accounts?tab=invoices', 'Invoices', FileText, ACCOUNTS],
    ['/accounts?tab=bills', 'Bills', ScrollText, ACCOUNTS],
    ['/accounts?tab=bank', 'Bank and cash', ArrowLeftRight, ACCOUNTS],
    ['/accounts?tab=loans', 'Advances and loans', Coins, ACCOUNTS],
    ['/accounts?tab=settlements', 'Final settlements', UserMinus, ACCOUNTS],
    ['/accounts?tab=taxes', 'Taxes', Percent, ACCOUNTS],
    ['/accounts?tab=close', 'Month-end', Lock, ACCOUNTS],
    ['/accounts?tab=kpis', 'Accounts KPIs', Target, ACCOUNTS],
    ['/accounts?tab=settings', 'Accounts settings', SlidersHorizontal, ACCOUNTS],
  ]],
  ['People', [
    ['/hr?tab=dashboard', 'Overview', CalendarCheck, MONEY],
    ['/hr?tab=employees', 'Employees', Users, RECORDS],
    ['/hr?tab=attendance', 'Attendance', Clock, TIME],
    ['/hr?tab=corrections', 'Corrections', ClipboardCheck, SALARIES],
    ['/hr?tab=leaves', 'Leave', CalendarDays, TIME],
    ['/hr?tab=shifts', 'Shifts', CalendarCheck, TIME],
    ['/hr?tab=devices', 'Devices', Fingerprint, TIME],
  ]],
  ['HR department', [
    ['/hr?tab=asks', 'Employee requests', MessagesSquare, HR],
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
    ['/portal?tab=requests', 'Requests', MessagesSquare, OWN],
    ['/portal?tab=payslips', 'Payslips', WalletCards, OWN],
    ['/tasks', 'My tasks', ListChecks, PORTAL_ROLES],
    ['/email', 'Email', Mail, PORTAL_ROLES],
    ['/portal?tab=expenses', 'Expenses', Receipt, PORTAL_ROLES],
    ['/portal?tab=work', 'My work', FolderOpen, PORTAL_ROLES],
    ['/portal?tab=policies', 'Policies', BookOpen, OWN],
    ['/portal?tab=account', 'Account', User, PORTAL_ROLES],
  ]],
  ['Development', development(['developer'], 'What to do next')],
  ['Admin', [
    ['/dashboard/automations', 'Automations', Workflow, ['superadmin']],
    ['/dashboard/designations', 'Designations', BadgeCheck, ['superadmin']],
    ['/dashboard/superadmin', 'User accounts', ShieldCheck, ['superadmin']],
    ['/dashboard/settings', 'Settings', Settings, ['superadmin', 'admin', 'hr', 'project_manager', 'accountant', 'bd_manager']],
  ]],
];

const seenBy = (user) => (roles) => roles.includes(hasFullAccess(user) ? 'superadmin' : user?.role) || (!!user?.employee && roles.includes('linked'));

export const navFor = (user) =>
  GROUPS.map(([title, items]) => [title, items.filter(([href, , , roles]) => seenBy(user)(roles) && (!href.startsWith('/development?tab=') || opensArea(user, href.split('tab=')[1]))).map(([href, label, icon]) => ({ href, label, icon }))])
    .filter(([, items]) => items.length)
    .map(([title, items]) => ({ title: title === 'Admin' && items.length === 1 ? null : title, items }));

export const ROLE_LABELS = {
  superadmin: 'Super Admin', operations_manager: 'Operations Manager', admin: 'Admin', hr: 'HR', accountant: 'Accountant',
  project_manager: 'Project Manager', bd_manager: 'BD Manager', developer: 'Dev team', bd: 'BD', employee: 'Employee',
};

export const homeFor = (user) => (isPortalUser(user) ? '/portal' : { hr: '/hr', project_manager: '/delivery', bd_manager: '/dashboard/team' }[user?.role] || '/dashboard');

// Pages open to roles that only have a few. Everyone else can open every page but the portal.
const HR_PAGES = ['/dashboard/hiring', '/dashboard/steps'];
const TEAM_PAGES = ['/dashboard/approvals', '/dashboard/team', '/dashboard/settings', ...HR_PAGES];
const PAGES = { hr: ['/hr', ...TEAM_PAGES], project_manager: ['/delivery', '/development', '/dashboard/pm', ...TEAM_PAGES], bd_manager: TEAM_PAGES };

export const canOpen = (user, pathname) => {
  if (['/tasks', '/email'].includes(pathname)) return !!user;
  if (pathname === '/portal') return isPortalUser(user) || !!user?.employee;
  if (pathname === '/development') return worksInDevelopment(user);
  if (isPortalUser(user)) return false;
  if (user?.role === 'admin' && ['/dashboard/team', ...HR_PAGES].includes(pathname)) return false;
  if (pathname === '/accounts') return runsAccounts(user);
  if (pathname === '/delivery') return runsProjects(user);
  if (['/dashboard/automations', '/dashboard/designations'].some((p) => pathname.startsWith(p))) return hasFullAccess(user);
  return PAGES[user?.role]?.includes(pathname) ?? true;
};
