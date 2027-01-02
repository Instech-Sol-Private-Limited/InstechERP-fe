import { ArrowDownUp, History, Sparkles } from 'lucide-react';
import {
  ArrowLeftRight, BadgeCheck, BarChart3, BookOpen, Briefcase, CalendarCheck, CalendarDays, Clock, DoorOpen, FileCheck2, FileText, Fingerprint, FolderOpen, Coins, Inbox, Landmark, Gauge, Mail, GitPullRequestArrow, ListTodo, Award, Bug, CreditCard, Scale, Code2, FlaskConical, StickyNote, Rocket, Sun,
  HeartHandshake, Home, Banknote, KanbanSquare, LayoutDashboard, ListChecks, PencilLine, Milestone, Trophy, Lock, Percent, Receipt, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Target, User, UserMinus, UserPlus, Users, WalletCards, Workflow, ClipboardCheck, MessagesSquare,
} from 'lucide-react';
import { Laptop, LifeBuoy, Package, RefreshCw, Wrench } from 'lucide-react';
import { Compass, Flag, HeartPulse, PieChart, TrendingUp } from 'lucide-react';
import { opensArea } from './designations';
import { CalendarClock, LayoutTemplate, PhoneCall, Stamp, Store } from 'lucide-react';
import { GraduationCap, Megaphone, Vote } from 'lucide-react';
import { MANAGER_ROLES, PORTAL_ROLES, followsProjects, hasFullAccess, isPortalUser, leadsGoals, makesProjects, managesPaper, movesData, runsAccounts, usesDocuments, usesMeetings, inBdTeam, worksInBd, worksInDevelopment } from './roles';

const MONEY = ['superadmin', 'admin', 'accountant'];
const SALARIES = ['superadmin', 'hr', 'accountant'];
const RECORDS = ['superadmin', 'admin', 'hr', 'accountant'];
const TIME = ['superadmin', 'admin', 'hr'];
const LEADS = ['superadmin', ...MANAGER_ROLES];
const HR = ['superadmin', 'hr'];
const ACCOUNTS = ['superadmin', 'accountant'];
const DELIVERY = ['superadmin', 'admin', 'project_manager'];
const OPERATIONS = ['superadmin', 'admin'];
const BD_LEADS = ['superadmin', 'admin', 'bd_manager'];
const BD = [...BD_LEADS, 'bd'];
// The managers who take part in hiring and onboarding for their own team.
const OTHER_LEADS = ['project_manager', 'bd_manager', 'accountant'];

const EVERYBODY = ['superadmin', 'admin', ...MANAGER_ROLES, ...PORTAL_ROLES];
const MINE = [...PORTAL_ROLES, 'linked'];

// Pages that belong together are one line in the menu and tabs at the top of the page.
const line = (name, items) => ({ name, items });

// Managers find it with the other departments, developers below their own portal.
const development = (roles, today) => [
  ['/development?tab=today', today, Sun, roles],
  ['/development?tab=board', 'Scrum board', KanbanSquare, roles],
  line('Quality', [
    ['/development?tab=reviews', 'Code reviews', Code2, roles],
    ['/development?tab=bugs', 'Bugs', Bug, roles],
    ['/development?tab=testing', 'Testing', FlaskConical, roles],
  ]),
  // Everybody else has them under Projects.
  ['/development?tab=support', 'Client tickets', LifeBuoy, roles.filter((r) => r === 'developer')],
  ['/development?tab=releases', 'Releases', Rocket, roles],
  line('Notes and skills', [
    ['/development?tab=notes', 'Technical notes', StickyNote, roles],
    ['/development?tab=skills', 'Skills', Award, roles],
  ]),
  ['/development?tab=kpis', 'Development KPIs', Target, roles.filter((r) => r !== 'developer')],
];

// One menu for everyone; each role sees its own part. The backend decides what a role can really do.
// A department is [name, icon, lines]. A line is one page, or line(name, pages) when several pages share it.
// A page is [address, label, icon, roles, label when it is the only one of its department].
// To add a page, put it into the line it belongs to. Only a new kind of work needs a line of its own: at most seven in a department.
const GROUPS = [
  ['Home', Home, [
    ['/dashboard', 'Dashboard', LayoutDashboard, MONEY],
    ['/hr?tab=dashboard', 'Dashboard', LayoutDashboard, ['hr']],
    ['/delivery?tab=overview', 'Projects overview', LayoutDashboard, ['project_manager']],
    ['/bd?tab=today', 'BD today', LayoutDashboard, ['bd_manager']],
    ['/portal?tab=overview', 'Today', LayoutDashboard, PORTAL_ROLES],
    ['/portal?tab=work', 'My work', FolderOpen, PORTAL_ROLES],
    ['/tasks', 'To-do list', ListChecks, [...LEADS, 'admin', ...PORTAL_ROLES]],
    ['/news', 'Company news', Megaphone, EVERYBODY],
    ['/email', 'Email', Mail, [...LEADS, 'admin', ...PORTAL_ROLES]],
    ['/meetings', 'Meetings', CalendarClock, [...LEADS, 'admin', 'bd']],
    ['/ai', 'AI help', Sparkles, EVERYBODY],
  ]],
  ['Approvals', Inbox, [
    line('Approvals', [
      ['/dashboard/approvals', 'Approvals', Inbox, [...LEADS, 'admin']],
      ['/management', 'Reports and requests', MessagesSquare, [...LEADS, 'admin']],
    ]),
  ]],
  ['Company', Compass, [
    line('Health', [
      ['/founder?tab=health', 'Company health', HeartPulse, ['superadmin']],
      ['/founder?tab=analysis', 'Analysis', Sparkles, ['superadmin']],
    ]),
    line('Cash and profit', [
      ['/founder?tab=cash', 'Cash ahead', TrendingUp, ['superadmin']],
      ['/founder?tab=clients', 'Clients and profit', PieChart, ['superadmin']],
    ]),
    line('Goals and decisions', [
      ['/founder?tab=goals', 'Goals', Flag, ['superadmin', ...OTHER_LEADS, 'hr'], 'Company goals'],
      ['/founder?tab=decisions', 'Decisions', Scale, ['superadmin']],
    ]),
    ['/dashboard/reports', 'Reports', BarChart3, MONEY],
  ]],
  ['BD', HeartHandshake, [
    ['/bd?tab=today', 'BD today', Sun, ['superadmin', 'admin', 'bd']],
    // One for each team. People only see the teams they work in.
    line('Daily log', [
      ['/bd?tab=log', 'Upwork log', PencilLine, BD, 'Daily log'],
      ['/bd?tab=fiverr', 'Fiverr', Store, BD],
      ['/bd?tab=outreach', 'Outreach', PhoneCall, BD],
    ]),
    line('Leads and handovers', [
      ['/bd?tab=leads', 'Leads', HeartHandshake, BD],
      ['/bd?tab=handovers', 'Handovers', FileCheck2, BD],
    ]),
    // The same projects that project managers work on. Admins find them below.
    line('Projects', [
      ['/delivery?tab=projects', 'Projects', FolderOpen, ['bd_manager', 'bd']],
      ['/delivery?tab=milestones', 'Milestone tracker', Milestone, ['bd_manager', 'bd']],
      ['/delivery?tab=support', 'Client support', LifeBuoy, ['bd_manager', 'bd']],
    ]),
    ['/bd?tab=connects', 'Connects', Coins, BD],
    ['/bd?tab=requests', 'Requests', MessagesSquare, BD],
    line('Results', [
      ['/bd?tab=month', 'Month and KPIs', Target, BD_LEADS],
      ['/bd?tab=money', 'Withdrawals', Banknote, BD_LEADS],
      ['/bd?tab=incentives', 'Incentives', Trophy, ['superadmin', 'bd_manager']],
      ['/bd?tab=settings', 'BD settings', SlidersHorizontal, BD_LEADS],
      ['/bd?tab=incentives', 'My incentives', Trophy, ['bd']],
    ]),
  ]],
  ['Projects', FolderOpen, [
    ['/delivery?tab=overview', 'Projects overview', LayoutDashboard, ['superadmin', 'admin']],
    line('Projects and plans', [
      ['/dashboard/projects', 'All projects', FolderOpen, MONEY, 'Projects'],
      ['/delivery?tab=projects', 'Plans and tasks', ListTodo, DELIVERY],
      ['/delivery?tab=milestones', 'Milestone tracker', Milestone, DELIVERY],
    ]),
    line('Changes and requests', [
      ['/delivery?tab=changes', 'Scope changes', GitPullRequestArrow, DELIVERY],
      ['/delivery?tab=requests', 'Requests to BD', MessagesSquare, ['project_manager']],
    ]),
    ['/delivery?tab=support', 'Client support', LifeBuoy, DELIVERY],
    line('Team and time', [
      ['/delivery?tab=workload', 'Workload', Gauge, DELIVERY],
      ['/dashboard/pm?tab=resources', 'Assignments', Users, DELIVERY],
      ['/dashboard/pm?tab=time', 'Time logs', Clock, DELIVERY],
      ['/dashboard/pm?tab=workspace', 'Hours by project', FolderOpen, DELIVERY],
      ['/dashboard/pm?tab=reports', 'Hours report', BarChart3, DELIVERY],
    ]),
    ['/delivery?tab=kpis', 'Project KPIs', Target, DELIVERY],
  ]],
  ['Development', Code2, [...development(DELIVERY, 'Development today'), ...development(['developer'], 'What to do next')]],
  ['Accounts', Landmark, [
    line('Overview', [
      ['/accounts?tab=overview', 'Accounts overview', Landmark, ACCOUNTS],
      ['/accounts?tab=kpis', 'Accounts KPIs', Target, ACCOUNTS],
    ]),
    line('Money in', [
      ['/accounts?tab=invoices', 'Invoices', FileText, ACCOUNTS],
      ['/accounts?tab=clients', 'Client payments', Banknote, ACCOUNTS],
    ]),
    line('Money out', [
      ['/accounts?tab=bills', 'Bills', ScrollText, ACCOUNTS],
      ['/dashboard/expenses', 'Expenses', Receipt, MONEY],
      ['/hr?tab=expenses', 'Expenses', Receipt, ['hr']],
      ['/accounts?tab=connects', 'Connects to log', WalletCards, ACCOUNTS],
      ['/accounts?tab=incentives', 'BD incentives', Trophy, ['accountant']],
    ]),
    line('Bank and balance', [
      ['/accounts?tab=bank', 'Bank and cash', ArrowLeftRight, ACCOUNTS],
      ['/accounts?tab=balance', 'Balance sheet', Scale, ACCOUNTS],
    ]),
    line('Month-end and taxes', [
      ['/accounts?tab=close', 'Month-end', Lock, ACCOUNTS],
      ['/accounts?tab=taxes', 'Taxes', Percent, ACCOUNTS],
    ]),
    ['/accounts?tab=asks', 'Employee requests', MessagesSquare, ACCOUNTS],
    ['/accounts?tab=settings', 'Accounts settings', SlidersHorizontal, ACCOUNTS],
  ]],
  ['Payroll', WalletCards, [
    line('Payroll', [
      ['/hr?tab=payroll', 'Salaries', WalletCards, SALARIES],
      ['/hr?tab=requests', 'Salary approvals', FileCheck2, SALARIES],
      ['/accounts?tab=loans', 'Advances and loans', Coins, ACCOUNTS],
      ['/accounts?tab=settlements', 'Final settlements', UserMinus, ACCOUNTS],
    ]),
  ]],
  ['People and HR', Users, [
    ['/hr?tab=dashboard', 'People overview', CalendarCheck, MONEY],
    line('Employees', [
      ['/hr?tab=employees', 'Employees', Users, RECORDS],
      ['/hr?tab=documents', 'Employee documents', FileCheck2, HR],
    ]),
    line('Joining and leaving', [
      ['/hr?tab=recruitment', 'Recruitment', Briefcase, HR],
      ['/hr?tab=onboarding', 'Onboarding', UserPlus, HR],
      ['/hr?tab=offboarding', 'Offboarding', DoorOpen, HR],
    ]),
    ['/hr?tab=asks', 'Employee requests', MessagesSquare, HR],
    ['/hr?tab=policies', 'Policies', BookOpen, HR],
    line('Performance and training', [
      ['/dashboard/team', 'Team performance', Target, HR],
      ['/dashboard/training', 'Training', GraduationCap, HR],
      ['/hr?tab=surveys', 'Staff surveys', Vote, HR],
      ['/hr?tab=kpis', 'HR KPIs', Target, HR],
    ]),
  ]],
  ['Attendance and leave', Clock, [
    line('Attendance', [
      ['/hr?tab=attendance', 'Attendance', Clock, TIME],
      ['/hr?tab=corrections', 'Corrections', ClipboardCheck, SALARIES, 'Attendance corrections'],
    ]),
    ['/hr?tab=leaves', 'Leave', CalendarDays, TIME],
    line('Shifts and devices', [
      ['/hr?tab=shifts', 'Shifts', CalendarCheck, TIME],
      ['/hr?tab=devices', 'Devices', Fingerprint, TIME],
    ]),
  ]],
  ['Operations', Package, [
    ['/operations?tab=overview', 'Operations overview', LayoutDashboard, OPERATIONS],
    ['/operations?tab=help', 'IT and office help', Wrench, OPERATIONS],
    ['/operations?tab=buying', 'Buying', Package, OPERATIONS],
    ['/operations?tab=equipment', 'Equipment', Laptop, OPERATIONS],
    ['/operations?tab=subscriptions', 'Subscriptions', RefreshCw, OPERATIONS],
  ]],
  ['Documents', FileText, [
    line('Documents', [
      ['/documents', 'Documents', FileText, [...LEADS, 'admin', 'bd']],
      ['/documents/templates', 'Templates', LayoutTemplate, [...LEADS, 'admin', 'bd']],
      ['/documents/letterhead', 'Letterhead', Stamp, TIME],
    ]),
  ]],
  ['My team', Users, [
    line('My team', [
      ['/dashboard/team', 'Team performance', Target, OTHER_LEADS],
      ['/dashboard/training', 'Training', GraduationCap, OTHER_LEADS],
      ['/dashboard/hiring', 'Hiring', Briefcase, OTHER_LEADS],
      ['/dashboard/steps', 'Joining and leaving', ArrowLeftRight, OTHER_LEADS],
    ]),
  ]],
  // Everybody's own pages. Most of them need a login that is linked to an employee record.
  ['My account', User, [
    ['/portal?tab=account', 'Profile', User, EVERYBODY],
    ['/portal?tab=overview', 'My day', LayoutDashboard, ['linked']],
    line('Time and leave', [
      ['/portal?tab=attendance', 'My timesheet', Clock, MINE],
      ['/portal?tab=leaves', 'My leave', CalendarDays, MINE],
    ]),
    line('Pay and expenses', [
      ['/portal?tab=payslips', 'My salary', WalletCards, MINE],
      ['/portal?tab=expenses', 'My expenses', Receipt, PORTAL_ROLES],
    ]),
    ['/portal?tab=requests', 'My requests', MessagesSquare, MINE],
    line('Documents and policies', [
      ['/portal?tab=documents', 'My documents', FileText, MINE],
      ['/portal?tab=policies', 'Policies to read', BookOpen, MINE],
    ]),
    line('Training and surveys', [
      ['/portal?tab=training', 'My training', GraduationCap, MINE],
      ['/portal?tab=surveys', 'Surveys', Vote, MINE],
    ]),
  ]],
  // Only while the cards are switched on for this person; management always finds the switch (showsCards).
  ['Cards', CreditCard, [
    line('Cards', [
      ['/cards?tab=me', 'My card', CreditCard, EVERYBODY],
      ['/cards?tab=story', 'The story', BookOpen, EVERYBODY],
      ['/cards?tab=confirm', 'To confirm', BadgeCheck, EVERYBODY],
      ['/cards?tab=team', 'The team', Users, EVERYBODY],
      ['/cards?tab=rules', 'How it works', Scale, EVERYBODY],
    ]),
  ]],
  ['Import and export', ArrowDownUp, [['/data', 'Import and export', ArrowDownUp, [...MANAGER_ROLES, 'admin', 'bd']]]],
  ['Admin', Settings, [
    ['/dashboard/automations', 'Automations', Workflow, ['superadmin']],
    line('Logins and access', [
      ['/dashboard/superadmin', 'User accounts', ShieldCheck, ['superadmin']],
      ['/dashboard/designations', 'Designations', BadgeCheck, ['superadmin']],
    ]),
    line('Data and logs', [
      ['/data', 'Import and export', ArrowDownUp, ['superadmin']],
      ['/dashboard/activity', 'Activity and logs', History, ['superadmin']],
    ]),
    line('Settings', [
      ['/dashboard/settings', 'Settings', Settings, ['superadmin']],
      ['/dashboard/ai', 'AI use and settings', Sparkles, ['superadmin']],
    ]),
  ]],
];
const pagesOf = (lines) => lines.flatMap((l) => l.items || [l]);

const seenBy = (user) => (roles) => roles.includes(hasFullAccess(user) ? 'superadmin' : user?.role) || (!!user?.employee && !isPortalUser(user) && roles.includes('linked'));

// Shorter names for the menu.
const SHORT = { 'People and HR': 'People', 'Attendance and leave': 'Attendance' };

// On a tab the department is already clear, so its name is left out.
const tabLabel = (label) => {
  const short = label.replace(/^(Accounts|Projects?|BD|Development|HR|People|Operations) (?=(overview|today|KPIs|settings|results)$)/, '');
  return short[0].toUpperCase() + short.slice(1);
};

const showsCards = (href, cards) => {
  if (!href.startsWith('/cards')) return true;
  if (href === '/cards?tab=confirm') return cards?.waiting > 0;
  return !!cards?.on || (!!cards?.manages && !['/cards?tab=me', '/cards?tab=story'].includes(href));
};

const BD_PAGES = { '/bd?tab=log': 'upwork', '/bd?tab=connects': 'upwork', '/bd?tab=fiverr': 'fiverr', '/bd?tab=outreach': 'outreach' };

// [{ title, name, icon, items, lines }]. `items` are all pages of the department: { href, label, tab, icon }.
// `lines` are the same pages as the menu shows them: { name, title, items }.
export const navFor = (user, cards) => {
  const sees = ([href, , , roles]) => seenBy(user)(roles) && showsCards(href, cards) && (!BD_PAGES[href] || inBdTeam(user, BD_PAGES[href])) && (!href.startsWith('/development?tab=') || opensArea(user, href.split('tab=')[1]));
  return GROUPS.flatMap(([title, icon, all]) => {
    const seen = all.map((l) => ({ name: l.name, items: (l.items || [l]).filter(sees) })).filter((l) => l.items.length);
    const only = pagesOf(seen).length === 1;
    const lines = seen.map(({ name, items }) => {
      const pages = items.map(([href, label, itemIcon, , alone]) => {
        const full = (only && alone) || label;
        return { href, label: full, tab: tabLabel(full), icon: itemIcon };
      });
      return pages.length > 1 ? { name, title: name, items: pages } : { name: pages[0].tab, title: pages[0].label, items: pages };
    });
    return lines.length ? [{ title, name: SHORT[title] || title, icon, lines, items: lines.flatMap((l) => l.items) }] : [];
  });
};

export const ROLE_LABELS = {
  superadmin: 'Super Admin', operations_manager: 'Operations Manager', admin: 'Admin', hr: 'HR', accountant: 'Accountant',
  project_manager: 'Project Manager', bd_manager: 'BD Manager', developer: 'Dev team', bd: 'BD', employee: 'Employee',
};

export const homeFor = (user) => (isPortalUser(user) ? '/portal' : { hr: '/hr', project_manager: '/delivery', bd_manager: '/bd' }[user?.role] || '/dashboard');

// Pages open to roles that only have a few. Admins and the accountant open what is in their menu. A page that is in
// neither stays closed, so a new one is never open to everybody by accident.
const HR_PAGES = ['/dashboard/training', '/dashboard/hiring', '/dashboard/steps'];
const TEAM_PAGES = ['/dashboard/approvals', '/dashboard/team', ...HR_PAGES];
const PAGES = { hr: ['/hr', ...TEAM_PAGES], project_manager: ['/delivery', '/development', '/dashboard/pm', ...TEAM_PAGES], bd_manager: ['/bd', ...TEAM_PAGES] };

export const canOpen = (user, pathname) => {
  if (pathname === '/ai') return !!user;
  if (['/tasks', '/news', '/email', '/cards'].includes(pathname)) return !!user;
  if (pathname === '/data') return movesData(user);
  if (pathname === '/meetings') return usesMeetings(user);
  if (pathname === '/documents/letterhead') return managesPaper(user);
  if (pathname.startsWith('/documents')) return usesDocuments(user);
  if (pathname === '/portal') return !!user;
  if (pathname === '/hr/import') return hasFullAccess(user);
  if (pathname === '/founder') return leadsGoals(user);
  if (pathname === '/development') return worksInDevelopment(user);
  if (pathname === '/bd/import') return hasFullAccess(user);
  if (pathname === '/bd') return worksInBd(user);
  if (pathname === '/delivery') return followsProjects(user);
  if (pathname === '/dashboard/projects/new') return makesProjects(user);
  if (isPortalUser(user)) return false;
  if (user?.role === 'admin' && ['/dashboard/team', ...HR_PAGES].includes(pathname)) return false;
  if (pathname === '/accounts') return runsAccounts(user);
  if (pathname === '/management') return true;
  if (['/dashboard/automations', '/dashboard/designations', '/dashboard/settings', '/dashboard/ai', '/dashboard/activity'].some((p) => pathname.startsWith(p))) return hasFullAccess(user);
  if (hasFullAccess(user)) return true;
  if (PAGES[user?.role]) return PAGES[user.role].includes(pathname);
  if (pathname === '/dashboard/projects/import') return hasFullAccess(user);
  if (pathname.startsWith('/dashboard/projects/')) return MONEY.includes(user?.role);
  return GROUPS.some(([, , lines]) => pagesOf(lines).some(([href, , , roles]) => href.split('?')[0] === pathname && seenBy(user)(roles)));
};
