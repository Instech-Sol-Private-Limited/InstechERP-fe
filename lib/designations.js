// What a designation can open in Development. The backend keeps the same keys (utils/development/areas.js).
export const AREAS = [
  ['reviews', 'Code reviews', ['Not shown', 'Reads them', 'Asks for and answers them']],
  ['bugs', 'Bugs', ['Not shown', 'Reports them and tests fixes', 'Fixes them too']],
  ['testing', 'Testing', ['Not shown', 'Sees the results', 'Writes and runs tests']],
  ['releases', 'Releases', ['Not shown', 'Sees them', 'Prepares them and puts them live']],
  ['notes', 'Technical notes', ['Not shown', 'Reads them', 'Writes them']],
];
export const LEVELS = ['none', 'view', 'full'];

export const WORK = [
  ['design', 'Design'], ['frontend', 'Frontend'], ['backend', 'Backend'], ['mobile', 'Mobile app'], ['wordpress', 'WordPress'], ['shopify', 'Shopify'], ['cms', 'CMS'],
  ['ai', 'AI'], ['devops', 'Hosting and servers'], ['qa', 'Testing'], ['seo', 'SEO'], ['content', 'Content'], ['analysis', 'Analysis'],
];
// Work that has no code to review.
export const WITHOUT_CODE = ['design', 'qa', 'seo', 'content', 'analysis'];

// Whether a menu item in Development is for this person. Today and Skills are for everyone there.
export const opensArea = (user, area) => user?.role !== 'developer' || !user.access || !(area in user.access) || user.access[area] !== 'none';

// What each role can see, in one line.
export const ABOUT_ROLES = {
  operations_manager: 'Everything, salaries included, and the final approval. Only the Super Admin account is off limits',
  bd_manager: 'Leads the BDs: the daily log, leads, client payments, attendance, KPIs, reviews, and first approval of leave and expenses',
  hr: 'Employees, attendance, leave, expenses and salaries',
  project_manager: 'Leads the dev team: projects, time logs, KPIs, reviews and first approvals. No prices or salaries',
  accountant: 'The Accounts department: payroll, invoices, bills, tax and reports. Views projects and employees',
  admin: 'Everything except salaries and accounts',
  employee: 'Only their own attendance, leave, expense requests and work',
  developer: 'Their own portal, and the parts of Development their designation opens',
  bd: 'Their own portal, proposals, leads, client payments and incentives',
};

const words = (text) => String(text || '').toLowerCase().replace(/front[\s-]end/g, 'frontend').replace(/back[\s-]end/g, 'backend').replace(/full[\s-]stack/g, 'fullstack').replace(/word[\s-]press/g, 'wordpress').split(/[^a-z]+/).filter(Boolean);
const COMMON = ['developer', 'engineer', 'manager', 'executive', 'senior', 'sr', 'lead', 'specialist', 'officer', 'web', 'software'];

// The designation that looks most like the job title somebody typed. Empty when more than one could be meant.
export const suggest = (title, designations) => {
  const wanted = words(title);
  const same = designations.find((d) => words(d.name).join(' ') === wanted.join(' '));
  if (same || !wanted.length) return same?._id || '';
  const scored = designations.map((d) => [d._id, words(d.name).filter((w) => !COMMON.includes(w) && wanted.includes(w)).length - words(d.name).length / 100]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  return scored.length && scored[0][1] !== scored[1]?.[1] ? scored[0][0] : '';
};
