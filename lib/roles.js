// Salaries are visible to HR, the accountant and the Super Admin only.
// The backend enforces this (utils/salaryAccess.js); this only decides what to show.
export const canSeeSalaries = (user) =>
  ['superadmin', 'hr', 'accountant'].includes(user?.role);

// The accountant can view projects but not create or edit them.
export const canManageProjects = (user) =>
  ['superadmin', 'admin'].includes(user?.role);
