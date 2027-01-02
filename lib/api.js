import axios from 'axios';

const CONFIGURED = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5010/api';
// Browsers do not let a secure page talk to an insecure address. On https the web server passes /api on to
// the backend (scripts/setup-https.sh there), so the ERP needs no other build for its secure address.
const API_BASE = typeof window !== 'undefined' && window.location.protocol === 'https:' && CONFIGURED.startsWith('http:') ? `${window.location.origin}/api` : CONFIGURED;

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    // A 401 from the sign-in form means a wrong password, not an expired session.
    const isLogin = ['/auth/login', '/auth/two-step/verify'].includes(err.config?.url);
    if (err.response?.status === 401 && !isLogin && typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      document.cookie = 'token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      window.location.href = '/login';
    }
    // The company has just asked for two-step sign-in, or somebody reset the password: the right screen comes up.
    if (['TWO_STEP_NEEDED', 'NEW_PASSWORD_NEEDED'].includes(err.response?.data?.code)) window.dispatchEvent(new Event('account-changed'));
    return Promise.reject(err);
  }
);

// Every page keeps a copy of what it loaded, so opening it again shows it at once. Any change empties the copies.
const FRESH = 20 * 1000;
const copies = new Map();
let changes = 0;
let mode = '';
export const forgetCopies = () => {
  changes += 1;
  copies.clear();
};
// Runs a loader on the copies alone (`old`, fails without them) or on the server alone (`new`).
export const loadFrom = (source, loader) => {
  mode = source;
  try {
    return Promise.resolve(loader());
  } catch (err) {
    return Promise.reject(err);
  } finally {
    mode = '';
  }
};
const copyOf = (res) => ({ ...res, data: structuredClone(res.data) });
const get = api.get.bind(api);
api.get = (url, config = {}) => {
  const source = mode;
  if (config.responseType || /count$|^\/notifications/.test(url)) return source === 'old' ? Promise.reject(new Error('No copy')) : get(url, config);
  const key = url + JSON.stringify(config.params || {});
  const kept = copies.get(key);
  if (source === 'old') return kept ? Promise.resolve(copyOf(kept.res)) : Promise.reject(new Error('No copy'));
  if (kept && !source && Date.now() - kept.at < FRESH) return Promise.resolve(copyOf(kept.res));
  const at = changes;
  return get(url, config).then((res) => {
    if (at === changes) copies.set(key, { res: copyOf(res), at: Date.now() });
    return res;
  });
};
['post', 'put', 'patch', 'delete'].forEach((method) => {
  const send = api[method].bind(api);
  api[method] = (...args) => {
    if (/^\/ai\/(ask|fill|help)$/.test(args[0])) return send(...args); // changes no record
    forgetCopies();
    return send(...args).finally(forgetCopies);
  };
});

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.patch('/auth/me', data),
  changePassword: (data) => api.patch('/auth/change-password', data),
  signOutOthers: () => api.post('/auth/sign-out-others'),
  verifyCode: (data) => api.post('/auth/two-step/verify', data),
  twoStep: () => api.get('/auth/two-step'),
  startTwoStep: (data) => api.post('/auth/two-step/start', data),
  confirmTwoStep: (data) => api.post('/auth/two-step/confirm', data),
  newCodes: (data) => api.post('/auth/two-step/codes', data),
  twoStepOff: (data) => api.post('/auth/two-step/off', data),
  saveTwoStepRule: (data) => api.put('/auth/two-step/rule', data),
};

// ─── Projects ────────────────────────────────────────────────────────────────
export const projectsAPI = {
  list: (params) => api.get('/projects', { params }),
  stats: () => api.get('/projects/stats'),
  get: (id) => api.get(`/projects/${id}`),
  projectManagers: () => api.get('/projects/project-managers'),
  update: (id, data) => api.patch(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
};

// ─── Payments ────────────────────────────────────────────────────────────────
export const paymentsAPI = {
  list: (params) => api.get('/payments', { params }),
  forProject: (projectId) => api.get(`/payments/project/${projectId}`),
  create: (data) => api.post('/payments', data),
  update: (id, data) => api.patch(`/payments/${id}`, data),
  delete: (id) => api.delete(`/payments/${id}`),
};

export const settingsAPI = {
  currency: () => api.get('/settings/currency'),
  updateCurrency: (data) => api.patch('/settings/currency', data),
  approvals: () => api.get('/settings/approvals'),
  updateApprovals: (data) => api.patch('/settings/approvals', data),
};

export default api;

// ─── Expenses ────────────────────────────────────────────────────────────────
export const expensesAPI = {
  list: (params) => api.get('/expenses', { params }),
  stats: () => api.get('/expenses/stats'),
  create: (data) => api.post('/expenses', data),
  update: (id, data) => api.patch('/expenses/' + id, data),
  delete: (id) => api.delete('/expenses/' + id),
};

// ─── Payrolls ────────────────────────────────────────────────────────────────
export const payrollsAPI = {
  list: (params) => api.get('/payrolls', { params }),
  create: (data) => api.post('/payrolls', data),
  update: (id, data) => api.patch('/payrolls/' + id, data),
  delete: (id) => api.delete('/payrolls/' + id),
  prepare: (data) => api.post('/payrolls/prepare', data),
  openPoints: (month) => api.get('/payrolls/open-points', { params: { month } }),
  remind: (month) => api.post('/payrolls/open-points/remind', { month }),
};

// ─── Employees ───────────────────────────────────────────────────────────────
export const employeesAPI = {
  list: (params) => api.get('/employees', { params }),
  managers: () => api.get('/employees/managers'),
  create: (data) => api.post('/employees', data),
  update: (id, data) => api.patch('/employees/' + id, data),
  delete: (id) => api.delete('/employees/' + id),
  portalAccount: (id, data) => api.put('/employees/' + id + '/portal-account', data),
};

// Company emails at Hostinger and the Slack invite, for people who join.
export const companyEmailAPI = {
  get: () => api.get('/company-email'),
  seats: () => api.get('/company-email/seats'),
  connect: (data) => api.put('/company-email/hostinger', data),
  disconnect: () => api.delete('/company-email/hostinger'),
  saveSlack: (data) => api.put('/company-email/slack', data),
  give: (id, wanted) => api.post('/company-email/employees/' + id, wanted),
  invite: (id) => api.post('/company-email/employees/' + id + '/slack'),
  access: (id) => api.get('/company-email/employees/' + id + '/access'),
  sendAccess: (id, data) => api.post('/company-email/employees/' + id + '/access', data),
};

// ─── Super Admin Users ───────────────────────────────────────────────────────
export const usersAPI = {
  list: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.patch('/users/' + id, data),
  delete: (id) => api.delete('/users/' + id),
  twoStepOff: (id) => api.post('/users/' + id + '/two-step-off'),
  answerAccess: (id, data) => api.post('/users/' + id + '/access', data),
};

// ─── Designations ────────────────────────────────────────────────────────────
export const designationsAPI = {
  list: () => api.get('/designations'),
  people: () => api.get('/designations/people'),
  create: (data) => api.post('/designations', data),
  update: (id, data) => api.patch('/designations/' + id, data),
  delete: (id) => api.delete('/designations/' + id),
  addPerson: (id, employee) => api.post('/designations/' + id + '/people', { employee }),
};

// ─── Project Manager Portal ─────────────────────────────────────────────────
export const projectManagerAPI = {
  dashboard: () => api.get('/project-manager/dashboard'),
  projects: () => api.get('/project-manager/projects'),
  projectDetail: (id) => api.get('/project-manager/projects/' + id),
  assignments: () => api.get('/project-manager/assignments'),
  createAssignment: (data) => api.post('/project-manager/assignments', data),
  updateAssignment: (id, data) => api.patch('/project-manager/assignments/' + id, data),
  deleteAssignment: (id) => api.delete('/project-manager/assignments/' + id),
  timeLogs: (params) => api.get('/project-manager/time-logs', { params }),
  createTimeLog: (data) => api.post('/project-manager/time-logs', data),
  approveTimeLogs: (ids) => api.post('/project-manager/time-logs/approve', { ids }),
  updateTimeLog: (id, data) => api.patch('/project-manager/time-logs/' + id, data),
  deleteTimeLog: (id) => api.delete('/project-manager/time-logs/' + id),
};

// ─── Payroll Approval Requests ───────────────────────────────────────────────
export const payrollRunsAPI = {
  list: (params) => api.get('/payroll-runs', { params }),
  get: (id) => api.get('/payroll-runs/' + id),
  submitMonth: (data) => api.post('/payroll-runs/submit-month', data),
  recalculate: (id, data) => api.patch('/payroll-runs/' + id + '/recalculate', data),
  review: (id, data) => api.patch('/payroll-runs/' + id + '/review', data),
  delete: (id) => api.delete('/payroll-runs/' + id),
};

// ─── Enterprise Reports ─────────────────────────────────────────────────────
export const reportsAPI = {
  enterprise: (params) => api.get('/reports/enterprise', { params }),
};

// ─── Attendance and Leave (HR) ───────────────────────────────────────────────
export const attendanceAPI = {
  list: (params) => api.get('/attendance', { params }),
  mark: (data) => api.put('/attendance', data),
  summary: (params) => api.get('/attendance/summary', { params }),
  timesheet: (employee, params) => api.get('/attendance/timesheet/' + employee, { params }),
  office: () => api.get('/attendance/office'),
  saveOffice: (data) => api.put('/attendance/office', data),
  rules: () => api.get('/attendance/rules'),
  saveRules: (data) => api.put('/attendance/rules', data),
  planSetup: (file) => api.post('/attendance-setup/plan', { file }),
  setUp: (file, choices) => api.post('/attendance-setup', { file, choices }),
};
export const attendanceDevicesAPI = {
  list: () => api.get('/attendance-devices'),
  unmatched: () => api.get('/attendance-devices/unmatched'),
  create: (data) => api.post('/attendance-devices', data),
  update: (id, data) => api.patch('/attendance-devices/' + id, data),
  newKey: (id) => api.post('/attendance-devices/' + id + '/key'),
  delete: (id) => api.delete('/attendance-devices/' + id),
};
// The address an attendance device sends its punches to.
export const deviceEventsUrl = (key) => new URL(`${CONFIGURED}/device-events/${key}`, window.location.origin).href;
export const leavesAPI = {
  list: (params) => api.get('/leaves', { params }),
  balances: () => api.get('/leaves/balances'),
  saveAllowance: (data) => api.put('/leaves/allowance', data),
};

// ─── Employee Portal ─────────────────────────────────────────────────────────
export const accountAPI = {
  mine: () => api.get('/account'),
  update: (data) => api.patch('/account', data),
  pictures: () => api.get('/account/pictures'),
  savePicture: (image) => api.put('/account/picture', { image }),
  removePicture: () => api.delete('/account/picture'),
};

export const cardsAPI = {
  on: () => api.get('/avatars/on'),
  me: () => api.get('/avatars/me'),
  waiting: () => api.get('/avatars/waiting'),
  today: () => api.get('/avatars/today'),
  team: () => api.get('/avatars/team'),
  rules: () => api.get('/avatars/rules'),
  saveSettings: (data) => api.put('/avatars/settings', data),
  saveRules: (data) => api.put('/avatars/rules', data),
  dropRules: () => api.delete('/avatars/rules'),
  saveArt: (art) => api.put('/avatars/art', { art }),
  setRank: (person, rank) => api.put(`/avatars/rank/${person}`, { rank }),
  thank: (person, text) => api.post('/avatars/thanks', { person, text }),
  learned: (data) => api.post('/avatars/learned', data),
  takeBack: (id) => api.delete(`/avatars/learned/${id}`),
  answer: (id, ok) => api.post(`/avatars/learned/${id}/answer`, { ok }),
};

export const portalAPI = {
  overview: () => api.get('/portal'),
  timesheet: (params) => api.get('/portal/timesheet', { params }),
  checkIn: (position) => api.post('/portal/attendance/check-in', position),
  checkOut: (position) => api.post('/portal/attendance/check-out', position),
  leaves: () => api.get('/portal/leaves'),
  requestLeave: (data) => api.post('/portal/leaves', data),
  cancelLeave: (id) => api.patch('/portal/leaves/' + id + '/cancel'),
  work: () => api.get('/portal/work'),
  project: (id) => api.get('/portal/work/projects/' + id),
  updateTask: (id, data) => api.patch('/portal/work/tasks/' + id, data),
  createTime: (data) => api.post('/portal/work/time', data),
  updateTime: (id, data) => api.patch('/portal/work/time/' + id, data),
  deleteTime: (id) => api.delete('/portal/work/time/' + id),
  performance: () => api.get('/portal/performance'),
  payslips: () => api.get('/portal/payslips'),
  requests: () => api.get('/portal/requests'),
  askCorrection: (data) => api.post('/portal/requests/attendance', data),
  askAboutSalary: (data) => api.post('/portal/requests/payroll', data),
  ask: (data) => api.post('/portal/requests/desk', data),
  reply: (id, data) => api.post('/portal/requests/desk/' + id + '/reply', data),
  cancelRequest: (kind, id) => api.post('/portal/requests/' + kind + '/' + id + '/cancel'),
};

// ─── Requests to and from employees, and attendance corrections ──────────────
export const operationsAPI = {
  overview: () => api.get('/operations'),
  equipment: () => api.get('/operations/equipment'),
  addEquipment: (data) => api.post('/operations/equipment', data),
  updateEquipment: (id, data) => api.patch('/operations/equipment/' + id, data),
  deleteEquipment: (id) => api.delete('/operations/equipment/' + id),
  equipmentStep: (id, step, data) => api.post(`/operations/equipment/${id}/${step}`, data),
  subscriptions: () => api.get('/operations/subscriptions'),
  addSubscription: (data) => api.post('/operations/subscriptions', data),
  updateSubscription: (id, data) => api.patch('/operations/subscriptions/' + id, data),
  deleteSubscription: (id) => api.delete('/operations/subscriptions/' + id),
  subscriptionStep: (id, step, data) => api.post(`/operations/subscriptions/${id}/${step}`, data),
  buying: () => api.get('/operations/buying'),
  order: (id, data) => api.post(`/operations/buying/${id}/order`, data),
  arrive: (id, data) => api.post(`/operations/buying/${id}/arrive`, data),
  drop: (id, data) => api.post(`/operations/buying/${id}/drop`, data),
};
export const requestsAPI = {
  count: () => api.get('/requests/count'),
  list: (desk) => api.get('/requests/desk/' + desk),
  send: (desk, data) => api.post('/requests/desk/' + desk, data),
  reply: (desk, id, data) => api.post('/requests/desk/' + desk + '/' + id + '/reply', data),
  close: (desk, id, data) => api.post('/requests/desk/' + desk + '/' + id + '/close', data),
};
export const correctionsAPI = {
  report: (month) => api.get('/corrections', { params: { month } }),
  saveRules: (data) => api.put('/corrections/rules', data),
  checked: (ids) => api.post('/corrections/checked', { ids }),
  pay: (id, data) => api.post('/corrections/' + id + '/pay', data),
};

// ─── Shifts (HR) ─────────────────────────────────────────────────────────────
export const shiftsAPI = {
  list: () => api.get('/shifts'),
  create: (data) => api.post('/shifts', data),
  update: (id, data) => api.patch('/shifts/' + id, data),
  delete: (id) => api.delete('/shifts/' + id),
};

export const holidaysAPI = {
  list: (params) => api.get('/holidays', { params }),
  create: (data) => api.post('/holidays', data),
  update: (id, data) => api.patch('/holidays/' + id, data),
  delete: (id) => api.delete('/holidays/' + id),
};

// ─── HR department ───────────────────────────────────────────────────────────
export const policiesAPI = {
  mine: () => api.get('/policies/mine'),
  confirm: (id, version) => api.post('/policies/' + id + '/confirm', { version }),
  list: () => api.get('/policies'),
  templates: () => api.get('/policies/templates'),
  rules: () => api.get('/policies/rules'),
  saveRules: (data) => api.put('/policies/rules', data),
  refresh: (id) => api.post('/policies/' + id + '/refresh'),
  confirmations: (id) => api.get('/policies/' + id + '/confirmations'),
  create: (data) => api.post('/policies', data),
  update: (id, data) => api.patch('/policies/' + id, data),
  send: (id) => api.post('/policies/' + id + '/send'),
  answer: (id, data) => api.post('/policies/' + id + '/answer', data),
  reviewed: (id) => api.post('/policies/' + id + '/reviewed'),
  archive: (id, archived) => api.post('/policies/' + id + '/archive', { archived }),
  deleteDraft: (id) => api.delete('/policies/' + id + '/draft'),
};
export const newsAPI = {
  list: () => api.get('/news'),
  home: () => api.get('/news/home'),
  read: (id, confirm) => api.post('/news/' + id + '/read', { confirm }),
  readers: (id) => api.get('/news/' + id + '/readers'),
  create: (data) => api.post('/news', data),
  update: (id, data) => api.patch('/news/' + id, data),
  delete: (id) => api.delete('/news/' + id),
};
export const trainingAPI = {
  mine: () => api.get('/training/mine'),
  ask: (data) => api.post('/training/mine', data),
  takeBack: (id) => api.delete('/training/mine/' + id),
  start: (id) => api.post('/training/mine/' + id + '/start'),
  finish: (id, data) => api.post('/training/mine/' + id + '/finish', data),
  list: () => api.get('/training'),
  give: (data) => api.post('/training', data),
  update: (id, data) => api.patch('/training/' + id, data),
  answer: (id, data) => api.post('/training/' + id + '/answer', data),
  confirm: (id, data) => api.post('/training/' + id + '/confirm', data),
  back: (id, comment) => api.post('/training/' + id + '/back', { comment }),
  delete: (id) => api.delete('/training/' + id),
};
export const surveysAPI = {
  mine: () => api.get('/surveys/mine'),
  answer: (id, answers) => api.post('/surveys/' + id + '/answers', { answers }),
  list: () => api.get('/surveys'),
  create: (data) => api.post('/surveys', data),
  update: (id, data) => api.patch('/surveys/' + id, data),
  delete: (id) => api.delete('/surveys/' + id),
  open: (id) => api.post('/surveys/' + id + '/open'),
  close: (id) => api.post('/surveys/' + id + '/close'),
  lastDay: (id, data) => api.post('/surveys/' + id + '/last-day', data),
  results: (id) => api.get('/surveys/' + id + '/results'),
};
const opening = (id) => '/recruitment/openings/' + id;
const candidate = (id) => '/recruitment/candidates/' + id;
export const recruitmentAPI = {
  list: () => api.get('/recruitment'),
  options: () => api.get('/recruitment/options'),
  createOpening: (data) => api.post('/recruitment/openings', data),
  updateOpening: (id, data) => api.patch(opening(id), data),
  answerOpening: (id, data) => api.post(opening(id) + '/answer', data),
  setOpeningStatus: (id, status) => api.post(opening(id) + '/status', { status }),
  deleteOpening: (id) => api.delete(opening(id)),
  createCandidate: (data) => api.post('/recruitment/candidates', data),
  updateCandidate: (id, data) => api.patch(candidate(id), data),
  deleteCandidate: (id) => api.delete(candidate(id)),
  move: (id, data) => api.post(candidate(id) + '/stage', data),
  addInterview: (id, data) => api.post(candidate(id) + '/interviews', data),
  cancelInterview: (id, interview) => api.delete(candidate(id) + '/interviews/' + interview),
  score: (id, data) => api.put(candidate(id) + '/scorecard', data),
  offer: (id, data) => api.post(candidate(id) + '/offer', data),
  answerOffer: (id, data) => api.post(candidate(id) + '/offer/answer', data),
  setOfferStatus: (id, data) => api.post(candidate(id) + '/offer/status', data),
  hire: (id, data) => api.post(candidate(id) + '/hire', data),
};
export const journeysAPI = {
  mine: () => api.get('/journeys/mine'),
  list: (kind) => api.get('/journeys', { params: { kind } }),
  create: (data) => api.post('/journeys', data),
  update: (id, data) => api.patch('/journeys/' + id, data),
  updateStep: (id, step, data) => api.patch('/journeys/' + id + '/steps/' + step, data),
  addStep: (id, data) => api.post('/journeys/' + id + '/steps', data),
  deleteStep: (id, step) => api.delete('/journeys/' + id + '/steps/' + step),
  exitInterview: (id, data) => api.put('/journeys/' + id + '/exit-interview', data),
  left: (id) => api.post('/journeys/' + id + '/left'),
  openWork: (id) => api.get('/journeys/' + id + '/work'),
  handOver: (id, data) => api.post('/journeys/' + id + '/work', data),
  cancel: (id) => api.post('/journeys/' + id + '/cancel'),
  standardSteps: (kind) => api.get('/journeys/steps/' + kind),
  saveStandardSteps: (kind, steps) => api.put('/journeys/steps/' + kind, { steps }),
  probation: () => api.get('/journeys/probation'),
  setProbation: (employee, data) => api.put('/journeys/probation/' + employee, data),
  assets: () => api.get('/journeys/assets'),
  spare: () => api.get('/journeys/spare'),
  addAsset: (data) => api.post('/journeys/assets', data),
  updateAsset: (id, data) => api.patch('/journeys/assets/' + id, data),
  deleteAsset: (id) => api.delete('/journeys/assets/' + id),
};
export const hrAPI = {
  figures: () => api.get('/hr/figures'),
  saveTargets: (data) => api.put('/hr/targets', data),
  attention: () => api.get('/hr/attention'),
};

// ─── Accounts department ─────────────────────────────────────────────────────
export const accountsAPI = {
  overview: () => api.get('/accounts/overview'),
  settings: () => api.get('/accounts/settings'),
  saveSettings: (data) => api.patch('/accounts/settings', data),
  figures: () => api.get('/accounts/figures'),
  saveTargets: (data) => api.put('/accounts/targets', data),
};
// Bills and invoices the ERP makes again by itself. `kind` is bill or invoice.
export const repeatsAPI = {
  list: (kind) => api.get('/accounts/repeats/' + kind),
  update: (id, data) => api.patch('/accounts/repeats/' + id, data),
  delete: (id) => api.delete('/accounts/repeats/' + id),
};
const invoice = (id) => '/accounts/invoices/' + id;
export const invoicesAPI = {
  list: () => api.get('/accounts/invoices'),
  create: (data) => api.post('/accounts/invoices', data),
  update: (id, data) => api.patch(invoice(id), data),
  delete: (id) => api.delete(invoice(id)),
  send: (id) => api.post(invoice(id) + '/send'),
  remind: (id, note) => api.post(invoice(id) + '/reminder', { note }),
  void: (id, reason) => api.post(invoice(id) + '/void', { reason }),
  pay: (id, data) => api.post(invoice(id) + '/payments', data),
  copy: (id) => api.post(invoice(id) + '/copy'),
};
export const billsAPI = {
  list: () => api.get('/accounts/bills'),
  create: (data) => api.post('/accounts/bills', data),
  update: (id, data) => api.patch('/accounts/bills/' + id, data),
  delete: (id) => api.delete('/accounts/bills/' + id),
  answer: (id, data) => api.post('/accounts/bills/' + id + '/answer', data),
  pay: (id, data) => api.post('/accounts/bills/' + id + '/pay', data),
  createVendor: (data) => api.post('/accounts/bills/vendors', data),
  alike: (data) => api.post('/accounts/bills/alike', data),
  right: (id) => api.post('/accounts/bills/' + id + '/right'),
  updateVendor: (id, data) => api.patch('/accounts/bills/vendors/' + id, data),
};
export const cashAPI = {
  list: () => api.get('/accounts/cash'),
  names: () => api.get('/accounts/cash/names'),
  create: (data) => api.post('/accounts/cash', data),
  update: (id, data) => api.patch('/accounts/cash/' + id, data),
  delete: (id) => api.delete('/accounts/cash/' + id),
  month: (id, month) => api.get('/accounts/cash/' + id + '/month/' + month),
  check: (id, month, data) => api.put('/accounts/cash/' + id + '/check/' + month, data),
  transfer: (data) => api.post('/accounts/cash/transfers', data),
  deleteTransfer: (id) => api.delete('/accounts/cash/transfers/' + id),
  link: (data) => api.post('/accounts/cash/link', data),
};
const statement = (account) => '/accounts/statements/' + account;
export const statementsAPI = {
  get: (account) => api.get(statement(account)),
  upload: (account, data) => api.post(statement(account), data),
  remove: (account, id) => api.delete(statement(account) + '/uploads/' + id),
  matchClear: (account) => api.post(statement(account) + '/clear'),
  match: (account, line, records) => api.put(statement(account) + '/lines/' + line + '/match', { records }),
  aside: (account, line, reason) => api.put(statement(account) + '/lines/' + line + '/aside', { reason }),
  undo: (account, line) => api.post(statement(account) + '/lines/' + line + '/undo'),
};
export const loansAPI = {
  list: () => api.get('/accounts/loans'),
  create: (data) => api.post('/accounts/loans', data),
  update: (id, data) => api.patch('/accounts/loans/' + id, data),
  delete: (id) => api.delete('/accounts/loans/' + id),
  answer: (id, data) => api.post('/accounts/loans/' + id + '/answer', data),
  give: (id, data) => api.post('/accounts/loans/' + id + '/give', data),
  repay: (id, data) => api.post('/accounts/loans/' + id + '/repay', data),
  undoRepay: (id, part) => api.delete('/accounts/loans/' + id + '/repay/' + part),
  writeOff: (id, reason) => api.post('/accounts/loans/' + id + '/write-off', { reason }),
};
const borrowed = (id) => '/accounts/borrowing/' + id;
export const borrowingAPI = {
  list: () => api.get('/accounts/borrowing'),
  create: (data) => api.post('/accounts/borrowing', data),
  update: (id, data) => api.patch(borrowed(id), data),
  delete: (id) => api.delete(borrowed(id)),
  answer: (id, data) => api.post(borrowed(id) + '/answer', data),
  receive: (id, data) => api.post(borrowed(id) + '/receive', data),
  pay: (id, data) => api.post(borrowed(id) + '/pay', data),
  undoPay: (id, payment) => api.delete(borrowed(id) + '/payments/' + payment),
};
export const balanceAPI = {
  sheet: (on) => api.get('/accounts/balance', { params: { on } }),
  assets: () => api.get('/accounts/balance/assets'),
  addAsset: (data) => api.post('/accounts/balance/assets', data),
  skipAsset: (expense) => api.post('/accounts/balance/assets/skip', { expense }),
  updateAsset: (id, data) => api.patch('/accounts/balance/assets/' + id, data),
  deleteAsset: (id) => api.delete('/accounts/balance/assets/' + id),
  ownerMoney: () => api.get('/accounts/balance/owner-money'),
  addOwnerMoney: (data) => api.post('/accounts/balance/owner-money', data),
  deleteOwnerMoney: (id) => api.delete('/accounts/balance/owner-money/' + id),
};
const settlement = (id) => '/accounts/settlements/' + id;
export const settlementsAPI = {
  list: () => api.get('/accounts/settlements'),
  create: (journey) => api.post('/accounts/settlements', { journey }),
  recalculate: (id) => api.post(settlement(id) + '/recalculate'),
  update: (id, data) => api.patch(settlement(id), data),
  delete: (id) => api.delete(settlement(id)),
  send: (id) => api.post(settlement(id) + '/send'),
  answer: (id, data) => api.post(settlement(id) + '/answer', data),
  pay: (id, data) => api.post(settlement(id) + '/pay', data),
};
export const taxesAPI = {
  list: () => api.get('/accounts/taxes'),
  deposit: (data) => api.post('/accounts/taxes/deposits', data),
  deleteDeposit: (id) => api.delete('/accounts/taxes/deposits/' + id),
  addDate: (data) => api.post('/accounts/taxes/dates', data),
  updateDate: (id, data) => api.patch('/accounts/taxes/dates/' + id, data),
  deleteDate: (id) => api.delete('/accounts/taxes/dates/' + id),
  doneDate: (id, data) => api.post('/accounts/taxes/dates/' + id + '/done', data),
};
const close = (month) => '/accounts/close/' + month;
export const closeAPI = {
  list: () => api.get('/accounts/close'),
  get: (month) => api.get(close(month)),
  tick: (month, key, done) => api.put(close(month) + '/ticks/' + key, { done }),
  send: (month) => api.post(close(month) + '/send'),
  close: (month) => api.post(close(month) + '/close'),
  open: (month, comment) => api.post(close(month) + '/open', { comment }),
};

// ─── Project Management department ───────────────────────────────────────────
const delivery = (id) => '/delivery/projects/' + id;
const planList = (id, list) => delivery(id) + '/plan/' + list;
export const deliveryAPI = {
  overview: () => api.get('/delivery/overview'),
  checkImport: (projects) => api.post('/delivery/import/check', { projects }),
  importProjects: (projects) => api.post('/delivery/import', { projects }),
  workload: () => api.get('/delivery/workload'),
  figures: () => api.get('/delivery/figures'),
  saveTargets: (data) => api.put('/delivery/targets', data),
  people: () => api.get('/delivery/people'),
  projects: () => api.get('/delivery/projects'),
  milestones: () => api.get('/delivery/projects/milestones'),
  newProject: (lead) => api.get('/delivery/projects/new', { params: { lead: lead || undefined } }),
  create: (data) => api.post('/delivery/projects', data),
  correct: (id, data) => api.patch(delivery(id) + '/sheet', data),
  review: (id, data) => api.post(delivery(id) + '/review', data),
  project: (id) => api.get(delivery(id)),
  update: (id, data) => api.patch(delivery(id), data),
  changeTimeline: (id, data) => api.post(delivery(id) + '/timeline', data),
  saveBrief: (id, data) => api.put(delivery(id) + '/brief', data),
  agreeBrief: (id) => api.post(delivery(id) + '/brief/agree'),
  reopenBrief: (id) => api.post(delivery(id) + '/brief/reopen'),
  startPlan: (id, data) => api.post(delivery(id) + '/plan/start', data),
  startChecklist: (id, kind) => api.post(delivery(id) + '/checklist/start', { kind }),
  addItem: (id, list, data) => api.post(planList(id, list), data),
  updateItem: (id, list, item, data) => api.patch(planList(id, list) + '/' + item, data),
  deleteItem: (id, list, item) => api.delete(planList(id, list) + '/' + item),
  draftUpdate: (id) => api.get(delivery(id) + '/updates/draft'),
  addUpdate: (id, data) => api.post(delivery(id) + '/updates', data),
  deleteUpdate: (id, update) => api.delete(delivery(id) + '/updates/' + update),
  saveHandover: (id, data) => api.put(delivery(id) + '/handover', data),
};
export const notesAPI = {
  list: (project) => api.get('/notes', { params: { project } }),
  create: (data) => api.post('/notes', data),
  reply: (id, data) => api.post('/notes/' + id + '/reply', data),
  done: (id) => api.post('/notes/' + id + '/done'),
  pass: (id) => api.post('/notes/' + id + '/pass'),
};
export const managementAPI = {
  count: () => api.get('/management/count'),
  list: () => api.get('/management'),
  figures: () => api.get('/management/figures'),
  create: (data) => api.post('/management', data),
  reply: (id, data) => api.post('/management/' + id + '/reply', data),
  done: (id) => api.post('/management/' + id + '/done'),
  task: (id, data) => api.post('/management/' + id + '/task', data),
};
// Meetings with the founder.
export const meetingsAPI = {
  count: () => api.get('/meetings/count'),
  list: () => api.get('/meetings'),
  times: (params) => loadFrom('new', () => api.get('/meetings/times', { params })),
  create: (data) => api.post('/meetings', data),
  update: (id, data) => api.patch('/meetings/' + id, data),
  move: (id, data) => api.post('/meetings/' + id + '/move', data),
  answer: (id, data) => api.post('/meetings/' + id + '/answer', data),
  cancel: (id, data) => api.post('/meetings/' + id + '/cancel', data),
  saveSettings: (data) => api.put('/meetings/settings', data),
  block: (data) => api.post('/meetings/busy', data),
  unblock: (id) => api.delete('/meetings/busy/' + id),
};
export const projectTasksAPI = {
  create: (data) => api.post('/delivery/tasks', data),
  update: (id, data) => api.patch('/delivery/tasks/' + id, data),
  check: (id, data) => api.post('/delivery/tasks/' + id + '/check', data),
  delete: (id) => api.delete('/delivery/tasks/' + id),
};
export const changesAPI = {
  list: () => api.get('/delivery/changes'),
  create: (data) => api.post('/delivery/changes', data),
  update: (id, data) => api.patch('/delivery/changes/' + id, data),
  decide: (id, data) => api.post('/delivery/changes/' + id + '/decide', data),
  answer: (id, accepted) => api.post('/delivery/changes/' + id + '/answer', { accepted }),
  delete: (id) => api.delete('/delivery/changes/' + id),
};

export const supportAPI = {
  list: () => api.get('/support'),
  create: (data) => api.post('/support/tickets', data),
  update: (id, data) => api.patch('/support/tickets/' + id, data),
  answer: (id, data) => api.post(`/support/tickets/${id}/answer`, data),
  note: (id, text) => api.post(`/support/tickets/${id}/notes`, { text }),
  state: (id, data) => api.post(`/support/tickets/${id}/state`, data),
  time: (id, data) => api.post(`/support/tickets/${id}/time`, data),
  delete: (id) => api.delete('/support/tickets/' + id),
  savePlan: (project, data) => api.put('/support/plans/' + project, data),
};

// ─── Development department ──────────────────────────────────────────────────
const dev = (path) => '/development' + path;
export const developmentAPI = {
  today: () => api.get(dev('/today')),
  saveUpdate: (data) => api.put(dev('/today'), data),
  figures: () => api.get(dev('/figures')),
  saveTargets: (data) => api.put(dev('/targets'), data),
};
export const boardAPI = {
  get: () => api.get(dev('/board')),
  move: (id, data) => api.post(dev(`/board/tasks/${id}/move`), data),
  setLimit: (data) => api.put(dev('/board/limits'), data),
  createSprint: (data) => api.post(dev('/board/sprints'), data),
  updateSprint: (id, data) => api.patch(dev('/board/sprints/' + id), data),
  startSprint: (id) => api.post(dev(`/board/sprints/${id}/start`)),
  finishSprint: (id, to) => api.post(dev(`/board/sprints/${id}/finish`), { to }),
  deleteSprint: (id) => api.delete(dev('/board/sprints/' + id)),
};
export const reviewsAPI = {
  list: () => api.get(dev('/reviews')),
  create: (data) => api.post(dev('/reviews'), data),
  update: (id, data) => api.patch(dev('/reviews/' + id), data),
  answer: (id, data) => api.post(dev(`/reviews/${id}/answer`), data),
  again: (id) => api.post(dev(`/reviews/${id}/again`)),
  cancel: (id) => api.post(dev(`/reviews/${id}/cancel`)),
};
export const bugsAPI = {
  list: () => api.get(dev('/bugs')),
  create: (data) => api.post(dev('/bugs'), data),
  update: (id, data) => api.patch(dev('/bugs/' + id), data),
  take: (id) => api.post(dev(`/bugs/${id}/take`)),
  saveCause: (id, cause) => api.put(dev(`/bugs/${id}/cause`), { cause }),
  retest: (id, data) => api.post(dev(`/bugs/${id}/retest`), data),
};
export const testingAPI = {
  list: (project) => api.get(dev('/testing'), { params: project ? { project } : {} }),
  createCase: (data) => api.post(dev('/testing/cases'), data),
  startCases: (project, kind) => api.post(dev('/testing/cases/start'), { project, kind }),
  updateCase: (id, data) => api.patch(dev('/testing/cases/' + id), data),
  deleteCase: (id) => api.delete(dev('/testing/cases/' + id)),
  createRun: (data) => api.post(dev('/testing/runs'), data),
  run: (id) => api.get(dev('/testing/runs/' + id)),
  saveResult: (id, result, data) => api.patch(dev(`/testing/runs/${id}/results/${result}`), data),
  finishRun: (id) => api.post(dev(`/testing/runs/${id}/finish`)),
  deleteRun: (id) => api.delete(dev('/testing/runs/' + id)),
};
const release = (id) => dev('/releases/' + id);
export const releasesAPI = {
  list: () => api.get(dev('/releases')),
  create: (data) => api.post(dev('/releases'), data),
  update: (id, data) => api.patch(release(id), data),
  check: (id, check, done) => api.put(release(id) + '/checks/' + check, { done }),
  send: (id) => api.post(release(id) + '/send'),
  decide: (id, data) => api.post(release(id) + '/decide', data),
  withdraw: (id) => api.post(release(id) + '/withdraw'),
  live: (id) => api.post(release(id) + '/live'),
  problem: (id, what) => api.post(release(id) + '/problem', { what }),
  solved: (id, fix) => api.post(release(id) + '/solved', { fix }),
  delete: (id) => api.delete(release(id)),
};
export const techNotesAPI = {
  list: (project) => api.get(dev('/notes'), { params: project ? { project } : {} }),
  saveSheet: (project, data) => api.put(dev('/notes/sheet/' + project), data),
  create: (data) => api.post(dev('/notes'), data),
  update: (id, data) => api.patch(dev('/notes/' + id), data),
  delete: (id) => api.delete(dev('/notes/' + id)),
};
export const skillsAPI = {
  list: () => api.get(dev('/skills')),
  save: (data) => api.put(dev('/skills/mine'), data),
  delete: (id) => api.delete(dev('/skills/mine/' + id)),
  confirm: (id, level) => api.post(dev(`/skills/${id}/confirm`), { level }),
};

// ─── Teams, approvals and expense requests ───────────────────────────────────
export const teamAPI = {
  get: (params) => api.get('/team', { params }),
  member: (id, params) => api.get('/team/members/' + id, { params }),
  review: (id, data) => api.put('/team/members/' + id + '/review', data),
  createKpi: (data) => api.post('/team/kpis', data),
  updateKpi: (id, data) => api.patch('/team/kpis/' + id, data),
  deleteKpi: (id) => api.delete('/team/kpis/' + id),
};
export const approvalsAPI = {
  list: () => api.get('/approvals'),
  count: () => api.get('/approvals/count'),
  decide: (kind, id, data) => api.patch('/approvals/' + kind + '/' + id, data),
};
export const expenseRequestsAPI = {
  list: () => api.get('/expense-requests'),
  create: (data) => api.post('/expense-requests', data),
  cancel: (id) => api.patch('/expense-requests/' + id + '/cancel'),
};

// ─── Automations, tasks and notifications ────────────────────────────────────
export const automationsAPI = {
  catalog: () => api.get('/automations/catalog'),
  list: () => api.get('/automations'),
  get: (id) => api.get('/automations/' + id),
  create: (data) => api.post('/automations', data),
  update: (id, data) => api.put('/automations/' + id, data),
  setEnabled: (id, enabled) => api.patch('/automations/' + id + '/enabled', { enabled }),
  delete: (id) => api.delete('/automations/' + id),
  preview: (data) => api.post('/automations/preview', data),
  runs: (params) => api.get('/automations/runs', { params }),
  stopRun: (id) => api.post('/automations/runs/' + id + '/stop'),
  retryRun: (id) => api.post('/automations/runs/' + id + '/retry'),
  turnOn: (template) => api.post('/automations/templates/' + template),
};
export const tasksAPI = {
  list: (params) => api.get('/tasks', { params }),
  count: () => api.get('/tasks/count'),
  people: () => api.get('/tasks/people'),
  create: (data) => api.post('/tasks', data),
  close: (id, data) => api.patch('/tasks/' + id, data),
};
export const notificationsAPI = {
  list: () => api.get('/notifications'),
  read: (data) => api.post('/notifications/read', data),
};

// ─── Email ───────────────────────────────────────────────────────────────────
const box = (id, rest = '') => '/mail/boxes/' + id + rest;
export const mailAPI = {
  get: () => api.get('/mail'),
  count: () => api.get('/mail/count'),
  manage: () => api.get('/mail/manage'),
  connect: (data) => api.post('/mail/boxes', data),
  update: (id, data) => api.patch(box(id), data),
  disconnect: (id) => api.delete(box(id)),
  folders: (id) => api.get(box(id, '/folders')),
  messages: (id, params) => api.get(box(id, '/messages'), { params }),
  message: (id, uid, folder) => api.get(box(id, '/messages/' + uid), { params: { folder } }),
  file: (id, uid, part, folder) => api.get(box(id, '/messages/' + uid + '/files/' + part), { params: { folder }, responseType: 'blob' }),
  mark: (id, uid, folder, data) => api.patch(box(id, '/messages/' + uid), data, { params: { folder } }),
  move: (id, uid, folder, to) => api.post(box(id, '/messages/' + uid + '/move'), { to }, { params: { folder } }),
  send: (id, data) => api.post(box(id, '/send'), data),
};
export const mailTemplatesAPI = {
  list: () => api.get('/mail/templates'),
  create: (data) => api.post('/mail/templates', data),
  update: (id, data) => api.patch('/mail/templates/' + id, data),
  delete: (id) => api.delete('/mail/templates/' + id),
  records: (about) => api.get('/mail/templates/records/' + about),
  fill: (id, record) => api.post('/mail/templates/' + id + '/fill', { record }),
  preview: (data) => api.post('/mail/templates/preview', data),
};

// ─── Business Development ────────────────────────────────────────────────────
export const bdAPI = {
  count: () => api.get('/bd/count'),
  today: () => api.get('/bd/today'),
  handovers: () => api.get('/bd/handovers'),
  setBd: (id, bd) => api.put('/bd/projects/' + id + '/bd', { bd }),
  figures: (month) => api.get('/bd/figures', { params: { month } }),
  saveTargets: (data) => api.put('/bd/targets', data),
  settings: () => api.get('/bd/settings'),
  saveSettings: (data) => api.put('/bd/settings', data),
  fiverr: (month) => api.get('/bd/fiverr', { params: { month } }),
  teams: () => api.get('/bd/teams'),
  saveTeams: (id, teams) => api.put('/bd/teams/' + id, { teams }),
  incentives: () => api.get('/bd/incentives'),
  payIncentive: (data) => api.post('/bd/incentives/payouts', data),
  deletePayout: (id) => api.delete('/bd/incentives/payouts/' + id),
  setRate: (data) => api.put('/bd/incentives/rate', data),
  checkImport: (file) => api.post('/bd/import/check', { file }),
  import: (file, people) => api.post('/bd/import', { file, people }),
};
const purchase = (id, rest = '') => '/bd/connects/' + id + rest;
export const connectsAPI = {
  list: () => api.get('/bd/connects'),
  create: (data) => api.post('/bd/connects', data),
  update: (id, data) => api.patch(purchase(id), data),
  delete: (id) => api.delete(purchase(id)),
  invoice: (id) => api.get(purchase(id, '/invoice'), { responseType: 'blob' }),
  log: (id, data) => api.post(purchase(id, '/log'), data),
  ask: (id, question) => api.post(purchase(id, '/ask'), { question }),
  undo: (id) => api.post(purchase(id, '/undo')),
};
export const bdMoneyAPI = {
  list: () => api.get('/bd/money'),
  create: (data) => api.post('/bd/money', data),
  update: (id, data) => api.patch('/bd/money/' + id, data),
  delete: (id) => api.delete('/bd/money/' + id),
};
export const proposalsAPI = {
  list: (month) => api.get('/bd/proposals', { params: { month } }),
  create: (data) => api.post('/bd/proposals', data),
  update: (id, data) => api.patch('/bd/proposals/' + id, data),
  delete: (id) => api.delete('/bd/proposals/' + id),
  answered: (id, data) => api.post('/bd/proposals/' + id + '/answered', data),
};
const prospect = (id, rest = '') => '/bd/prospects/' + id + rest;
export const prospectsAPI = {
  list: (params) => api.get('/bd/prospects', { params }),
  create: (data) => api.post('/bd/prospects', data),
  update: (id, data) => api.patch(prospect(id), data),
  delete: (id) => api.delete(prospect(id)),
  touch: (id, data) => api.post(prospect(id, '/touches'), data),
  close: (id, closedWhy) => api.post(prospect(id, '/close'), { closedWhy }),
  reopen: (id) => api.post(prospect(id, '/reopen')),
};
const lead = (id, rest = '') => '/bd/leads/' + id + rest;
export const leadsAPI = {
  list: () => api.get('/bd/leads'),
  create: (data) => api.post('/bd/leads', data),
  update: (id, data) => api.patch(lead(id), data),
  delete: (id) => api.delete(lead(id)),
  note: (id, data) => api.post(lead(id, '/notes'), data),
  won: (id, data) => api.post(lead(id, '/won'), data),
  saveDraft: (id, data) => api.put(lead(id, '/draft'), data),
  dead: (id, data) => api.post(lead(id, '/dead'), data),
  reopen: (id) => api.post(lead(id, '/reopen')),
  link: (id, project) => api.post(lead(id, '/link'), { project }),
};
const clientPayment = (id, rest = '') => '/bd/payments/' + id + rest;
export const clientPaymentsAPI = {
  list: () => api.get('/bd/payments'),
  create: (data) => api.post('/bd/payments', data),
  update: (id, data) => api.patch(clientPayment(id), data),
  delete: (id) => api.delete(clientPayment(id)),
  request: (id, early) => api.post(clientPayment(id, '/request'), { early }),
  undoRequest: (id) => api.post(clientPayment(id, '/request/undo')),
  remind: (id, note) => api.post(clientPayment(id, '/reminder'), { note }),
  paid: (id, data) => api.post(clientPayment(id, '/paid'), data),
  undoPaid: (id) => api.post(clientPayment(id, '/paid/undo')),
  confirm: (id, data) => api.post(clientPayment(id, '/confirm'), data),
};

// ─── Documents ───────────────────────────────────────────────────────────────
export const documentsAPI = {
  list: (params) => api.get('/documents', { params }),
  upload: (data) => api.post('/documents/upload', data),
  file: (id) => api.get('/documents/' + id + '/file', { responseType: 'blob' }),
  replace: (id, data) => api.post('/documents/' + id + '/file', data),
  edit: (id, data) => api.post('/documents/' + id + '/edit', data),
  paper: (id) => api.get('/documents/' + id + '/paper'),
  paperFile: (id) => api.get('/documents/' + id + '/paper/file', { responseType: 'arraybuffer' }),
  versions: (id) => api.get('/documents/' + id + '/versions'),
  version: (id, number) => api.get('/documents/' + id + '/versions/' + number),
  versionFile: (id, number) => api.get('/documents/' + id + '/versions/' + number + '/file', { responseType: 'blob' }),
  restore: (id, number) => api.post('/documents/' + id + '/versions/' + number + '/restore'),
  send: (id, data) => api.post('/documents/' + id + '/send', data),
  takeBack: (id, send) => api.delete('/documents/' + id + '/sends/' + send),
  people: () => api.get('/documents/employees/people'),
  papers: () => api.get('/documents/employees'),
  askForPapers: (employees) => api.post('/documents/employees/ask', { employees }),
  records: (about) => api.get('/documents/records/' + about),
  get: (id) => api.get('/documents/' + id),
  create: (data) => api.post('/documents', data),
  save: (id, data) => api.put('/documents/' + id, data),
  final: (id) => api.post('/documents/' + id + '/final'),
  reopen: (id) => api.post('/documents/' + id + '/reopen'),
  copy: (id) => api.post('/documents/' + id + '/copy'),
  delete: (id) => api.delete('/documents/' + id),
};
// The tools of the people who run the company.
export const founderAPI = {
  home: () => api.get('/founder/home'),
  hideSetup: () => api.post('/founder/setup/hide'),
  health: () => api.get('/founder/health'),
  target: (data) => api.put('/founder/targets', data),
  cash: () => api.get('/founder/cash'),
  clients: () => api.get('/founder/clients'),
  goals: (quarter) => api.get('/founder/goals', { params: quarter ? { quarter } : {} }),
  addGoal: (data) => api.post('/founder/goals', data),
  updateGoal: (id, data) => api.patch('/founder/goals/' + id, data),
  deleteGoal: (id) => api.delete('/founder/goals/' + id),
  noteGoal: (id, data) => api.post('/founder/goals/' + id + '/notes', data),
  decisions: () => api.get('/founder/decisions'),
  addDecision: (data) => api.post('/founder/decisions', data),
  updateDecision: (id, data) => api.patch('/founder/decisions/' + id, data),
  deleteDecision: (id) => api.delete('/founder/decisions/' + id),
};
// What an employee was sent and hands in, and the files of their projects.
export const myDocumentsAPI = {
  list: () => api.get('/my-documents'),
  give: (data) => api.post('/my-documents', data),
  sentFile: (id) => api.get('/my-documents/sent/' + id + '/file', { responseType: 'blob' }),
  givenFile: (id) => api.get('/my-documents/given/' + id + '/file', { responseType: 'blob' }),
  project: (id) => api.get('/my-documents/project/' + id),
  projectFile: (project, id) => api.get('/my-documents/project/' + project + '/' + id + '/file', { responseType: 'blob' }),
};
export const docTemplatesAPI = {
  list: () => api.get('/documents/templates'),
  get: (id) => api.get('/documents/templates/' + id),
  create: (data) => api.post('/documents/templates', data),
  save: (id, data) => api.put('/documents/templates/' + id, data),
  delete: (id) => api.delete('/documents/templates/' + id),
};
export const letterheadsAPI = {
  list: () => api.get('/documents/letterheads'),
  get: (id) => api.get('/documents/letterheads/' + id),
  file: (id) => api.get('/documents/letterheads/' + id + '/file', { responseType: 'arraybuffer' }),
  create: (data) => api.post('/documents/letterheads', data),
  update: (id, data) => api.patch('/documents/letterheads/' + id, data),
  delete: (id) => api.delete('/documents/letterheads/' + id),
};

// ─── Import and export ───────────────────────────────────────────────────────
// What is downloaded, or looked at before an answer, always comes fresh from the server.
const fresh = { responseType: 'json' };
export const activityAPI = {
  list: (params) => api.get('/activity', { params, ...fresh }),
  choices: () => api.get('/activity/choices'),
  deleted: (model, id) => api.get(`/activity/deleted/${model}/${id}`, fresh),
  restore: (model, id) => api.post(`/activity/deleted/${model}/${id}/restore`),
  system: (params) => api.get('/activity/system', { params, ...fresh }),
};

export const dataAPI = {
  lists: () => api.get('/data'),
  requests: () => api.get('/data/requests'),
  export: (data) => api.post('/data/exports', data),
  page: (data) => api.post('/data/pages', data),
  check: (data) => api.post('/data/check', data),
  import: (data) => api.post('/data/imports', data),
  file: (id) => api.get('/data/requests/' + id + '/file', fresh),
  preview: (id) => api.get('/data/requests/' + id, fresh),
  decide: (id, data) => api.patch('/data/requests/' + id, data),
  takeBack: (id) => api.delete('/data/requests/' + id),
};

// ─── AI help ─────────────────────────────────────────────────────────────────
// Which department asks, for the page with the use and the cost.
const hereNow = () => window.location.pathname + window.location.search;
export const aiAPI = {
  status: () => api.get('/ai/status'),
  help: (data) => api.post('/ai/help', { ...data, page: hereNow() }),
  question: (data) => api.post('/ai/ask', data),
  brief: () => api.get('/ai/brief'),
  makeBrief: (pages) => api.post('/ai/brief', { pages }),
  fill: (data) => api.post('/ai/fill', { ...data, page: hereNow() }),
  usage: (month) => api.get('/ai/usage', { params: { month } }),
  allow: (person, allowed) => api.put('/ai/people/' + person, { allowed }),
  use: (id, data) => api.post('/ai/uses/' + id, data),
  get: () => api.get('/ai'),
  settings: (data) => api.put('/ai/settings', data),
  addLesson: (data) => api.post('/ai/lessons', data),
  setLesson: (id, status) => api.patch('/ai/lessons/' + id, { status }),
  deleteLesson: (id) => api.delete('/ai/lessons/' + id),
  analysis: () => api.get('/ai/analysis'),
  figures: () => api.get('/ai/analysis/figures'),
  analyse: () => api.post('/ai/analysis'),
  ask: (question) => api.post('/ai/analysis/ask', { question }),
  answer: (id, data) => api.post('/ai/suggestions/' + id, data),
  giveTask: (id, data) => api.post('/ai/suggestions/' + id + '/task', data),
};
