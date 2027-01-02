import { AlarmClock, Briefcase, Bug, CalendarClock, CalendarDays, Coins, FileText, Flag, FolderOpen, GitPullRequestArrow, HeartHandshake, Landmark, LifeBuoy, ListChecks, Mail, MessagesSquare, PencilLine, PhoneCall, Receipt, Scale, ScrollText, Store, Users } from 'lucide-react';
import { GraduationCap, Laptop, Megaphone, RefreshCw } from 'lucide-react';
import { opensArea } from './designations';
import { canManageProjects, followsProjects, hasFullAccess, inBdTeam, isPortalUser, makesProjects, runsAccounts, runsHr, runsProjects, usesDocuments, usesMeetings, worksInBd, worksInDevelopment } from './roles';

const OFFICE = ['superadmin', 'operations_manager', 'admin', 'accountant', 'hr'];
const LEADS = ['project_manager', 'bd_manager', 'accountant'];

// What somebody can add from anywhere, in the "New" menu and in the search.
// Each address opens the page with its form; the backend still decides what is allowed.
export const actionsFor = (user) => {
  const portal = isPortalUser(user);
  return [
    ['/tasks?add=1', 'To-do', ListChecks],
    inBdTeam(user, 'upwork') && ['/bd?tab=log&add=1', 'Log a proposal', PencilLine],
    inBdTeam(user, 'fiverr') && ['/bd?tab=fiverr&add=1', 'Fiverr buyer or offer', Store],
    inBdTeam(user, 'outreach') && ['/bd?tab=outreach&add=1', 'Outreach contact', PhoneCall],
    worksInBd(user) && ['/bd?tab=leads&add=1', 'Add a client', HeartHandshake],
    inBdTeam(user, 'upwork') && ['/bd?tab=connects&add=1', 'Connects bought', Coins],
    (worksInBd(user) || user.role === 'project_manager') && [`${user.role === 'project_manager' ? '/delivery' : '/bd'}?tab=requests&add=1`, 'Request to BD or project manager', MessagesSquare],
    !portal && ['/management?add=1', user.role === 'superadmin' ? 'Ask a department' : 'Report or ask something', MessagesSquare],
    usesMeetings(user) && user.role !== 'superadmin' && ['/meetings?add=1', 'Book a meeting with the founder', CalendarClock],
    hasFullAccess(user) && ['/founder?tab=decisions&add=1', 'Write down a decision', Scale],
    hasFullAccess(user) && ['/founder?tab=goals&add=1', 'Company goal', Flag],
    makesProjects(user) && ['/dashboard/projects/new', 'New project', FolderOpen],
    runsAccounts(user) && ['/accounts?tab=invoices&add=1', 'New invoice', FileText],
    runsAccounts(user) && ['/accounts?tab=bills&add=1', 'Add bill', ScrollText],
    OFFICE.includes(user.role) && [user.role === 'hr' ? '/hr?tab=expenses&add=1' : '/dashboard/expenses?add=1', 'Add expense', Receipt],
    runsAccounts(user) && ['/accounts?tab=loans&add=1', 'Advance or loan', Coins],
    runsAccounts(user) && ['/accounts?tab=loans&view=company&add=1', 'Company loan', Landmark],
    (canManageProjects(user) || user.role === 'hr') && ['/hr?tab=employees&add=1', 'Add employee', Users],
    runsHr(user) && ['/hr?tab=recruitment&add=1', 'New position', Briefcase],
    (runsHr(user) || user.role === 'admin') && ['/news?add=1', 'Write company news', Megaphone],
    (runsHr(user) || LEADS.includes(user.role)) && ['/dashboard/training?add=1', 'Give training', GraduationCap],
    (hasFullAccess(user) || user.role === 'admin') && ['/operations?tab=equipment&add=1', 'Add equipment', Laptop],
    (hasFullAccess(user) || user.role === 'admin') && ['/operations?tab=subscriptions&add=1', 'Add a subscription', RefreshCw],
    LEADS.includes(user.role) && ['/dashboard/hiring?tab=hiring&add=1', 'Request a position', Briefcase],
    user.role === 'project_manager' && ['/dashboard/pm?tab=time&add=1', 'Log time', AlarmClock],
    runsProjects(user) && ['/delivery?tab=changes&add=1', 'New scope change', GitPullRequestArrow],
    followsProjects(user) && ['/delivery?tab=support&add=1', 'Client ticket', LifeBuoy],
    portal && ['/portal?tab=work&add=1', 'Log time', AlarmClock],
    (portal || user.employee) && ['/portal?tab=leaves&add=1', 'Request leave', CalendarDays],
    portal ? ['/portal?tab=expenses&add=1', 'Request an expense', Receipt] : ['/dashboard/approvals?tab=mine&add=1', 'Request an expense', Receipt],
    (portal || user.employee) && ['/portal?tab=requests&add=1', 'Ask HR, Accounts or Operations', MessagesSquare],
    (portal || user.employee) && ['/portal?tab=training&add=1', 'Ask for training', GraduationCap],
    worksInDevelopment(user) && opensArea(user, 'bugs') && ['/development?tab=bugs&add=1', 'Report a bug', Bug],
    usesDocuments(user) && ['/documents?add=1', 'Write a document', FileText],
    ['/email?add=1', 'New email', Mail],
  ].filter(Boolean).map(([href, label, icon]) => ({ href, label, icon }));
};

// The four that each role needs most, on its home page. The founder's own page has its own.
const OFTEN = {
  hr: ['/hr?tab=employees', '/hr?tab=recruitment', '/documents', '/hr?tab=expenses'],
  accountant: ['/accounts?tab=invoices', '/accounts?tab=bills', '/dashboard/expenses', '/accounts?tab=loans&add'],
  admin: ['/dashboard/projects/new', '/dashboard/expenses', '/documents', '/management'],
  project_manager: ['/dashboard/pm?tab=time', '/delivery?tab=changes', '/documents', '/management'],
  bd_manager: ['/bd?tab=log', '/bd?tab=leads', '/bd?tab=connects', '/management'],
  bd: ['/bd?tab=log', '/bd?tab=fiverr', '/bd?tab=outreach', '/bd?tab=leads', '/bd?tab=connects', '/portal?tab=leaves'],
  portal: ['/portal?tab=work', '/portal?tab=leaves', '/portal?tab=requests', '/portal?tab=expenses'],
};
const SHORTER = { 'Ask HR, Accounts or Operations': 'Ask for help', 'Request an expense': 'Ask for money', 'Report or ask something': 'Report or ask', 'Write a document': 'New document', 'Connects bought': 'Add connects' };
export const quickActions = (user) => {
  const all = actionsFor(user);
  return (OFTEN[user.role] || (isPortalUser(user) ? OFTEN.portal : [])).map((start) => all.find((a) => a.href.startsWith(start))).filter(Boolean).slice(0, 4).map((a) => ({ ...a, label: SHORTER[a.label] || a.label }));
};
