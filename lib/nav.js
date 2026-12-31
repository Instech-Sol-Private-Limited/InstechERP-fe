import {
  ArrowLeftRight, BadgeCheck, BarChart3, BookOpen, Briefcase, CalendarCheck, CalendarDays, Clock, DoorOpen, FileCheck2, FileText, Fingerprint, FolderOpen, Coins, Inbox, Landmark, Gauge, Mail, GitPullRequestArrow, ListTodo, Award, Bug, Code2, FlaskConical, StickyNote, Rocket, Sun,
  HeartHandshake, Banknote, LayoutDashboard, ListChecks, PencilLine, Milestone, Trophy, Lock, Percent, Receipt, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Target, User, UserMinus, UserPlus, Users, WalletCards, Workflow, ClipboardCheck, MessagesSquare,
} from 'lucide-react';
import { opensArea } from './designations';
import { MANAGER_ROLES, PORTAL_ROLES, followsProjects, hasFullAccess, isPortalUser, makesProjects, runsAccounts, worksInBd, worksInDevelopment } from './roles';

const MONEY = ['superadmin', 'admin', 'accountant'];
const SALARIES = ['superadmin', 'hr', 'accountant'];
const RECORDS = ['superadmin', 'admin', 'hr', 'accountant'];
const TIME = ['superadmin', 'admin', 'hr'];
const LEADS = ['superadmin', ...MANAGER_ROLES];
const HR = ['superadmin', 'hr'];
const ACCOUNTS = ['superadmin', 'accountant'];
const DELIVERY = ['superadmin', 'admin', 'project_manager'];
const BD_LEADS = ['superadmin', 'admin', 'bd_manager'];
const BD = [...BD_LEADS, 'bd'];
// The managers who take part in hiring and onboarding for their own team.
const OTHER_LEADS = ['project_manager', 'bd_manager', 'accountant'];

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
// The first group is always in view, the others are departments that open one at a time: [name, icon, items].
// An item is [address, label, icon, roles, label when it is the only one of its department].
const GROUPS = [
  [null, null, [
    ['/dashboard', 'Dashboard', LayoutDashboard, MONEY],
    ['/hr?tab=dashboard', 'Dashboard', LayoutDashboard, ['hr']],
    ['/portal?tab=overview', 'Today', LayoutDashboard, PORTAL_ROLES],
    ['/portal?tab=work', 'My work', FolderOpen, PORTAL_ROLES],
    ['/tasks', 'My tasks', ListChecks, [...LEADS, 'admin', ...PORTAL_ROLES]],
    ['/dashboard/approvals', 'Approvals', Inbox, [...LEADS, 'admin']],
    ['/email', 'Email', Mail, [...LEADS, 'admin', ...PORTAL_ROLES]],
    ['/dashboard/reports', 'Reports', BarChart3, MONEY],
    ['/portal?tab=attendance', 'Timesheet', Clock, PORTAL_ROLES],
    ['/portal?tab=leaves', 'Leave', CalendarDays, PORTAL_ROLES],
    ['/portal?tab=requests', 'Requests', MessagesSquare, PORTAL_ROLES],
    ['/portal?tab=payslips', 'Payslips', WalletCards, PORTAL_ROLES],
    ['/portal?tab=expenses', 'Expenses', Receipt, PORTAL_ROLES],
    ['/portal?tab=policies', 'Policies', BookOpen, PORTAL_ROLES],
    ['/portal?tab=account', 'Account', User, PORTAL_ROLES],
  ]],
  ['BD', HeartHandshake, [
    ['/bd?tab=today', 'BD today', Sun, BD],
    ['/bd?tab=log', 'Daily log', PencilLine, BD],
    ['/bd?tab=leads', 'Leads', HeartHandshake, BD],
    ['/bd?tab=handovers', 'Handovers', FileCheck2, BD],
    ['/delivery?tab=milestones', 'Milestone tracker', Milestone, ['bd_manager', 'bd']],
    // The same projects that project managers work on. Admins find them below.
    ['/delivery?tab=projects', 'Projects', FolderOpen, ['bd_manager', 'bd']],
    ['/bd?tab=requests', 'Requests', MessagesSquare, BD],
    ['/bd?tab=connects', 'Connects', Coins, BD],
    ['/bd?tab=month', 'BD results', Target, BD_LEADS],
    ['/bd?tab=incentives', 'My incentives', Trophy, ['bd']],
  ]],
  ['Projects', FolderOpen, [
    ['/delivery?tab=overview', 'Projects overview', LayoutDashboard, DELIVERY],
    ['/dashboard/projects', 'All projects', FolderOpen, MONEY, 'Projects'],
    ['/delivery?tab=projects', 'Plans and tasks', ListTodo, DELIVERY],
    ['/delivery?tab=milestones', 'Milestone tracker', Milestone, DELIVERY],
    ['/delivery?tab=requests', 'Requests to BD', MessagesSquare, ['project_manager']],
    ['/delivery?tab=changes', 'Scope changes', GitPullRequestArrow, DELIVERY],
    ['/delivery?tab=workload', 'Workload', Gauge, DELIVERY],
    ['/dashboard/pm', 'Team and time', Clock, ['superadmin', 'admin']],
    ['/dashboard/pm?tab=resources', 'Assignments', Users, ['project_manager']],
    ['/dashboard/pm?tab=time', 'Time logs', Clock, ['project_manager']],
    ['/dashboard/pm?tab=reports', 'Hours report', BarChart3, ['project_manager']],
    ['/delivery?tab=kpis', 'Project KPIs', Target, DELIVERY],
  ]],
  ['Development', Code2, [...development(DELIVERY, 'Development today'), ...development(['developer'], 'What to do next')]],
  ['Accounts', Landmark, [
    ['/accounts?tab=overview', 'Accounts overview', Landmark, ACCOUNTS],
    ['/accounts?tab=invoices', 'Invoices', FileText, ACCOUNTS],
    ['/accounts?tab=clients', 'Client payments', Banknote, ACCOUNTS],
    ['/accounts?tab=connects', 'Connects to log', WalletCards, ACCOUNTS],
    ['/accounts?tab=incentives', 'BD incentives', Trophy, ['accountant']],
    ['/accounts?tab=bills', 'Bills', ScrollText, ACCOUNTS],
    ['/dashboard/expenses', 'Expenses', Receipt, MONEY],
    ['/hr?tab=expenses', 'Expenses', Receipt, ['hr']],
    ['/accounts?tab=bank', 'Bank and cash', ArrowLeftRight, ACCOUNTS],
    ['/accounts?tab=taxes', 'Taxes', Percent, ACCOUNTS],
    ['/accounts?tab=close', 'Month-end', Lock, ACCOUNTS],
    ['/accounts?tab=asks', 'Employee requests', MessagesSquare, ACCOUNTS],
    ['/accounts?tab=kpis', 'Accounts KPIs', Target, ACCOUNTS],
    ['/accounts?tab=settings', 'Accounts settings', SlidersHorizontal, ACCOUNTS],
  ]],
  ['Payroll', WalletCards, [
    ['/hr?tab=payroll', 'Salaries', WalletCards, SALARIES],
    ['/hr?tab=requests', 'Salary approvals', FileCheck2, SALARIES],
    ['/accounts?tab=loans', 'Advances and loans', Coins, ACCOUNTS],
    ['/accounts?tab=settlements', 'Final settlements', UserMinus, ACCOUNTS],
  ]],
  ['People and HR', Users, [
    ['/hr?tab=dashboard', 'People overview', CalendarCheck, MONEY],
    ['/hr?tab=employees', 'Employees', Users, RECORDS],
    ['/hr?tab=asks', 'Employee requests', MessagesSquare, HR],
    ['/hr?tab=recruitment', 'Recruitment', Briefcase, HR],
    ['/hr?tab=onboarding', 'Onboarding', UserPlus, HR],
    ['/hr?tab=offboarding', 'Offboarding', DoorOpen, HR],
    ['/hr?tab=policies', 'Policies', BookOpen, HR],
    ['/dashboard/team', 'Team performance', Target, HR],
    ['/hr?tab=kpis', 'HR KPIs', Target, HR],
  ]],
  ['Attendance and leave', Clock, [
    ['/hr?tab=attendance', 'Attendance', Clock, TIME],
    ['/hr?tab=leaves', 'Leave', CalendarDays, TIME],
    ['/hr?tab=corrections', 'Corrections', ClipboardCheck, SALARIES, 'Attendance corrections'],
    ['/hr?tab=shifts', 'Shifts', CalendarCheck, TIME],
    ['/hr?tab=devices', 'Devices', Fingerprint, TIME],
  ]],
  ['My team', Users, [
    ['/dashboard/team', 'Team performance', Target, OTHER_LEADS],
    ['/dashboard/hiring', 'Hiring', Briefcase, OTHER_LEADS],
    ['/dashboard/steps', 'Joining and leaving', ArrowLeftRight, OTHER_LEADS],
  ]],
  // Staff see it too, once their login is linked to their employee record.
  ['My portal', User, [
    ['/portal?tab=overview', 'Today', LayoutDashboard, ['linked']],
    ['/portal?tab=attendance', 'My timesheet', Clock, ['linked']],
    ['/portal?tab=leaves', 'My leave', CalendarDays, ['linked']],
    ['/portal?tab=requests', 'My requests', MessagesSquare, ['linked']],
    ['/portal?tab=payslips', 'My payslips', WalletCards, ['linked']],
    ['/portal?tab=policies', 'Policies to read', BookOpen, ['linked']],
  ]],
  ['Admin', Settings, [
    ['/dashboard/automations', 'Automations', Workflow, ['superadmin']],
    ['/dashboard/designations', 'Designations', BadgeCheck, ['superadmin']],
    ['/dashboard/superadmin', 'User accounts', ShieldCheck, ['superadmin']],
    ['/dashboard/settings', 'Settings', Settings, ['superadmin', 'admin', 'hr', 'project_manager', 'accountant', 'bd_manager']],
  ]],
];

const seenBy = (user) => (roles) => roles.includes(hasFullAccess(user) ? 'superadmin' : user?.role) || (!!user?.employee && !isPortalUser(user) && roles.includes('linked'));

// [{ title, icon, items: [{ href, label, icon }] }]. A department with one page is shown as that page.
export const navFor = (user) =>
  GROUPS.map(([title, icon, items]) => ({ title, icon, items: items.filter(([href, , , roles]) => seenBy(user)(roles) && (!href.startsWith('/development?tab=') || opensArea(user, href.split('tab=')[1]))) }))
    .filter((g) => g.items.length)
    .map(({ title, icon, items }) => ({
      title: items.length === 1 ? null : title,
      icon,
      items: items.map(([href, label, itemIcon, , alone]) => ({ href, label: (items.length === 1 && alone) || label, icon: itemIcon })),
    }));

export const ROLE_LABELS = {
  superadmin: 'Super Admin', operations_manager: 'Operations Manager', admin: 'Admin', hr: 'HR', accountant: 'Accountant',
  project_manager: 'Project Manager', bd_manager: 'BD Manager', developer: 'Dev team', bd: 'BD', employee: 'Employee',
};

export const homeFor = (user) => (isPortalUser(user) ? '/portal' : { hr: '/hr', project_manager: '/delivery', bd_manager: '/bd' }[user?.role] || '/dashboard');

// Pages open to roles that only have a few. Everyone else can open every page but the portal.
const HR_PAGES = ['/dashboard/hiring', '/dashboard/steps'];
const TEAM_PAGES = ['/dashboard/approvals', '/dashboard/team', '/dashboard/settings', ...HR_PAGES];
const PAGES = { hr: ['/hr', ...TEAM_PAGES], project_manager: ['/delivery', '/development', '/dashboard/pm', ...TEAM_PAGES], bd_manager: ['/bd', ...TEAM_PAGES] };

export const canOpen = (user, pathname) => {
  if (['/tasks', '/email'].includes(pathname)) return !!user;
  if (pathname === '/portal') return isPortalUser(user) || !!user?.employee;
  if (pathname === '/development') return worksInDevelopment(user);
  if (pathname === '/bd/import') return hasFullAccess(user);
  if (pathname === '/bd') return worksInBd(user);
  if (pathname === '/delivery') return followsProjects(user);
  if (pathname === '/dashboard/projects/new') return makesProjects(user);
  if (isPortalUser(user)) return false;
  if (user?.role === 'admin' && ['/dashboard/team', ...HR_PAGES].includes(pathname)) return false;
  if (pathname === '/accounts') return runsAccounts(user);
  if (['/dashboard/automations', '/dashboard/designations'].some((p) => pathname.startsWith(p))) return hasFullAccess(user);
  return PAGES[user?.role]?.includes(pathname) ?? true;
};
