import axios from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5010/api';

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
    const isLogin = err.config?.url === '/auth/login';
    if (err.response?.status === 401 && !isLogin && typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      document.cookie = 'token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.patch('/auth/me', data),
  changePassword: (data) => api.patch('/auth/change-password', data),
};

// ─── Projects ────────────────────────────────────────────────────────────────
export const projectsAPI = {
  list: (params) => api.get('/projects', { params }),
  stats: () => api.get('/projects/stats'),
  get: (id) => api.get(`/projects/${id}`),
  projectManagers: () => api.get('/projects/project-managers'),
  create: (data) => api.post('/projects', data),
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

// ─── Super Admin Users ───────────────────────────────────────────────────────
export const usersAPI = {
  list: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.patch('/users/' + id, data),
  delete: (id) => api.delete('/users/' + id),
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
};
export const attendanceDevicesAPI = {
  list: () => api.get('/attendance-devices'),
  unmatched: () => api.get('/attendance-devices/unmatched'),
  create: (data) => api.post('/attendance-devices', data),
  newKey: (id) => api.post('/attendance-devices/' + id + '/key'),
  delete: (id) => api.delete('/attendance-devices/' + id),
};
// The address an attendance device sends its punches to.
export const deviceEventsUrl = (key) => new URL(`${API_BASE}/device-events/${key}`, window.location.origin).href;
export const leavesAPI = {
  list: (params) => api.get('/leaves', { params }),
};

// ─── Employee Portal ─────────────────────────────────────────────────────────
export const portalAPI = {
  overview: () => api.get('/portal'),
  timesheet: (params) => api.get('/portal/timesheet', { params }),
  checkIn: () => api.post('/portal/attendance/check-in'),
  checkOut: () => api.post('/portal/attendance/check-out'),
  leaves: () => api.get('/portal/leaves'),
  requestLeave: (data) => api.post('/portal/leaves', data),
  cancelLeave: (id) => api.patch('/portal/leaves/' + id + '/cancel'),
  work: () => api.get('/portal/work'),
  performance: () => api.get('/portal/performance'),
};

// ─── Shifts (HR) ─────────────────────────────────────────────────────────────
export const shiftsAPI = {
  list: () => api.get('/shifts'),
  create: (data) => api.post('/shifts', data),
  update: (id, data) => api.patch('/shifts/' + id, data),
  delete: (id) => api.delete('/shifts/' + id),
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
};
export const tasksAPI = {
  list: (params) => api.get('/tasks', { params }),
  count: () => api.get('/tasks/count'),
  close: (id, data) => api.patch('/tasks/' + id, data),
};
export const notificationsAPI = {
  list: () => api.get('/notifications'),
  read: (data) => api.post('/notifications/read', data),
};
