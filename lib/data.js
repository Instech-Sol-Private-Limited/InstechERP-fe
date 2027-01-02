// Import and export: which lists belong to which page of the menu (keys of utils/data/sets in the backend).
export const LISTS = {
  '/hr?tab=employees': 'employees', '/hr?tab=attendance': 'attendance,punches', '/hr?tab=leaves': 'leave', '/hr?tab=corrections': 'corrections', '/hr?tab=shifts': 'shifts,holidays',
  '/hr?tab=recruitment': 'openings,candidates', '/hr?tab=onboarding': 'journeys,given-property', '/hr?tab=offboarding': 'journeys,given-property', '/hr?tab=policies': 'policies,policy-confirmations', '/hr?tab=asks': 'employee-requests',
  '/hr?tab=kpis': 'kpis', '/dashboard/team': 'kpis,reviews', '/dashboard/training': 'training', '/hr?tab=surveys': 'surveys', '/hr?tab=payroll': 'salaries', '/hr?tab=requests': 'salary-sheets', '/hr?tab=expenses': 'expenses',
  '/dashboard/projects': 'projects', '/delivery?tab=projects': 'projects,plans,tasks,client-updates', '/delivery?tab=milestones': 'plans,payment-stages', '/delivery?tab=changes': 'scope-changes', '/delivery?tab=support': 'support-tickets', '/delivery?tab=requests': 'project-notes',
  '/dashboard/pm': 'assignments,time-logs', '/dashboard/pm?tab=resources': 'assignments', '/dashboard/pm?tab=time': 'time-logs',
  '/development?tab=board': 'tasks,sprints', '/development?tab=reviews': 'code-reviews', '/development?tab=bugs': 'bugs', '/development?tab=testing': 'test-cases,test-runs', '/development?tab=releases': 'releases', '/development?tab=notes': 'tech-notes,tech-sheets', '/development?tab=skills': 'skills',
  '/bd?tab=log': 'proposals', '/bd?tab=fiverr': 'proposals,leads', '/bd?tab=outreach': 'prospects', '/bd?tab=leads': 'leads', '/bd?tab=connects': 'bd-money', '/bd?tab=requests': 'project-notes', '/accounts?tab=incentives': 'incentives-paid', '/accounts?tab=connects': 'bd-money',
  '/accounts?tab=invoices': 'invoices', '/accounts?tab=clients': 'payments,payment-stages', '/accounts?tab=bills': 'expenses,suppliers,expense-requests', '/dashboard/expenses': 'expenses,expense-requests', '/accounts?tab=bank': 'accounts,transfers,statements,statement-rows',
  '/accounts?tab=balance': 'property,company-loans', '/accounts?tab=taxes': 'tax-dates,tax-deposits', '/accounts?tab=close': 'month-closes', '/accounts?tab=asks': 'employee-requests,salary-questions,salary-corrections', '/accounts?tab=loans': 'staff-loans', '/accounts?tab=settlements': 'settlements',
  '/operations?tab=help': 'employee-requests', '/operations?tab=buying': 'expense-requests', '/operations?tab=equipment': 'equipment,given-property', '/operations?tab=subscriptions': 'subscriptions',
  '/founder?tab=goals': 'goals', '/founder?tab=decisions': 'decisions', '/meetings': 'meetings', '/management': 'manager-reports', '/tasks': 'to-do', '/documents': 'documents',
  '/dashboard/automations': 'automations,automation-runs', '/dashboard/designations': 'designations', '/dashboard/superadmin': 'logins', '/dashboard/ai': 'ai-use', '/dashboard/activity': 'activity,system-log', '/email': 'email-templates',
};
export const FOR_MANAGEMENT = ['meetings', 'manager-reports', 'to-do', 'documents', 'email-templates', 'goals', 'decisions'];

const KINDS = { number: 'A number', yes: 'Yes or No', date: 'A date, such as 2026-12-31', day: 'A date, such as 2026-12-31', time: 'A date and time, such as 2026-12-31 09:30', weekdays: 'Days, such as Mon, Tue', ref: 'The name, as it is in the ERP', refs: 'Names, with ; between them', numbers: 'Numbers, with a comma between them' };
const words = (value) => { const text = String(value).replaceAll('_', ' '); return text[0].toUpperCase() + text.slice(1); };
export const choicesOf = (column) => column.choices.map(words);
export function howTo(column) {
  if (column.parts.length) return `One line for each, with | between: ${column.parts.join(' | ')}`;
  if (column.choices.length) return `${column.kind === 'texts' ? 'One or more of' : 'One of'}: ${choicesOf(column).join(', ')}`;
  if (column.kind === 'texts') return column.lines ? 'One on each line' : 'Words, with a comma between them';
  return KINDS[column.kind] || 'Text';
}
