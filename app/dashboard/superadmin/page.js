'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { employeesAPI, usersAPI } from '../../../lib/api';
import { useAuth } from '../../../contexts/AuthContext';
import { useAddParam } from '../../../hooks/useTab';
import { ROLE_LABELS } from '../../../lib/nav';
import { PORTAL_ROLES, hasFullAccess } from '../../../lib/roles';
import { errorText, plural } from '../../../lib/people';
import { useConfirm } from '../../../components/Confirm';
import RecordForm from '../../../components/RecordForm';
import { Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, Person, SearchInput, StatusBadge } from '../../../components/ui';

const AREAS = [
  ['projects', 'Projects'],
  ['payments', 'Payments'],
  ['expenses', 'Expenses'],
  ['payrolls', 'Payroll'],
  ['employees', 'Employees'],
  ['reports', 'Reports'],
  ['resources', 'Team planning'],
  ['timeLogs', 'Time logs'],
];
const grant = (...on) => Object.fromEntries([...AREAS.map(([id]) => id), 'users'].map((id) => [id, on.includes(id)]));
const DEFAULTS = {
  hr: grant('expenses', 'payrolls', 'employees'),
  project_manager: grant('projects', 'employees', 'reports', 'resources', 'timeLogs'),
  admin: grant('projects', 'payments', 'expenses', 'employees', 'reports', 'resources', 'timeLogs'),
  accountant: grant('projects', 'payments', 'expenses', 'payrolls', 'employees', 'reports'),
  operations_manager: grant(...AREAS.map(([id]) => id), 'users'),
  bd_manager: grant(),
};
const ABOUT = {
  operations_manager: 'Everything, salaries included, and the final approval. Only the Super Admin account is off limits',
  bd_manager: 'Leads the BDs: their attendance, KPIs, reviews, and first approval of leave and expenses',
  hr: 'Employees, attendance, leave, expenses and salaries',
  project_manager: 'Leads the dev team: projects, time logs, KPIs, reviews and first approvals. No prices or salaries',
  accountant: 'The Accounts department: payroll, invoices, bills, tax and reports. Views projects and employees',
  admin: 'Everything except salaries and accounts',
  employee: 'Only their own attendance, leave, expense requests and work',
  developer: 'Same portal as an employee, for the dev team',
  bd: 'Same portal as an employee, for business development',
};
// These can't be switched for a role: the server refuses them, or they come with the role.
const LOCKED = {
  hr: ['projects', 'payments', 'reports', 'resources', 'timeLogs'],
  project_manager: ['payments', 'expenses', 'payrolls'],
  admin: ['payrolls'],
  accountant: AREAS.map(([id]) => id),
  operations_manager: AREAS.map(([id]) => id),
  bd_manager: AREAS.map(([id]) => id),
};
const blank = { name: '', email: '', password: '', role: 'hr', status: 'active', permissions: DEFAULTS.hr, employeeId: '', employee: '' };

const Permissions = (form, set) => (
  <fieldset>
    <legend className="mb-2 text-[13px] text-ink-2">Can use</legend>
    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
      {AREAS.map(([id, label]) => {
        const locked = LOCKED[form.role]?.includes(id);
        return (
          <label key={id} className={`flex items-center gap-2.5 ${locked ? 'text-ink-3' : ''}`}>
            <input type="checkbox" checked={!!form.permissions[id]} disabled={locked} onChange={(e) => set({ permissions: { ...form.permissions, [id]: e.target.checked } })} /> {label}
          </label>
        );
      })}
    </div>
    <p className="mt-3 text-[13px] text-ink-3">Greyed out areas are fixed for this role</p>
  </fieldset>
);

export default function AccountsPage() {
  const { user } = useAuth();
  const isOwner = hasFullAccess(user);
  const confirm = useConfirm();
  const [users, setUsers] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [editing, setEditing] = useState(null);
  useAddParam(() => setEditing(blank), isOwner);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [u, e] = await Promise.all([usersAPI.list(), employeesAPI.list()]);
      setUsers(u.data.data || []);
      setEmployees(e.data.data || []);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    if (isOwner) load();
  }, [isOwner, load]);

  const shown = useMemo(() => (users || []).filter((u) => (!role || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(query.trim().toLowerCase())), [users, role, query]);
  // An employee login belongs to an employee record, so it is picked, not typed.
  const withoutLogin = employees.filter((e) => e.status === 'active' && !e.portalAccount);

  if (!isOwner) return <Card flush><Empty title="Only the Super Admin and the Operations Manager can manage accounts" /></Card>;

  const save = async ({ _id, employeeId, employee, ...form }) => {
    if (_id) {
      const { email, password, ...payload } = form;
      await usersAPI.update(_id, { ...payload, employee: employee || null, ...(password && { password }) });
      toast.success('Account updated');
    } else if (PORTAL_ROLES.includes(form.role)) {
      await employeesAPI.portalAccount(employeeId, { email: form.email, password: form.password, role: form.role });
      toast.success('Portal login created');
    } else {
      await usersAPI.create({ ...form, employee: employee || null });
      toast.success('Account created');
    }
    load();
  };
  const edit = (u) => setEditing({ _id: u._id, name: u.name || '', email: u.email || '', password: '', role: u.role, status: u.status || 'active', employee: u.employee || '', permissions: { ...DEFAULTS[u.role], ...u.permissions } });
  const toggle = async (u) => {
    const off = u.status === 'active';
    if (off && !(await confirm({ title: `Turn off ${u.name}'s account?`, body: 'They can no longer sign in. You can turn it on again at any time.', action: 'Turn off' }))) return;
    try {
      await usersAPI.update(u._id, { status: off ? 'disabled' : 'active' });
      toast.success(off ? 'Account turned off' : 'Account turned on');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not change the account'));
    }
  };
  const remove = async (u) => {
    if (!(await confirm({ title: `Delete ${u.name}'s account?`, body: PORTAL_ROLES.includes(u.role) ? 'They lose their portal login. Their employee record stays.' : 'They can no longer sign in. Projects and payments they added stay with you.' }))) return;
    try {
      await usersAPI.delete(u._id);
      toast.success('Account deleted');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the account'));
    }
  };
  const derive = (patch) => {
    if (patch.role) return { permissions: DEFAULTS[patch.role] || {} };
    if (patch.employeeId !== undefined) return { email: employees.find((e) => e._id === patch.employeeId)?.email || '' };
    return {};
  };
  const sections = (form) => {
    const isEmployee = PORTAL_ROLES.includes(form.role);
    return [
      {
        fields: [
          { name: 'role', label: 'Role', wide: true, hint: ABOUT[form.role], options: ['operations_manager', 'hr', 'accountant', 'project_manager', 'bd_manager', 'admin', ...(form._id ? [] : ['developer', 'bd', 'employee'])].map((r) => [r, ROLE_LABELS[r]]) },
          isEmployee
            ? { name: 'employeeId', label: 'Employee', wide: true, required: true, options: [['', 'Choose an employee'], ...withoutLogin.map((e) => [e._id, e.employeeName])], hint: <>Lists active employees without a login. Add someone new under <Link href="/hr?tab=employees" className="link">Employees</Link></> }
            : { name: 'name', label: 'Full name', wide: true, required: true, maxLength: 60 },
          { name: 'email', label: 'Email', type: 'email', wide: true, required: true, disabled: !!form._id, hint: form._id ? 'The email cannot be changed' : undefined },
          { name: 'password', label: form._id ? 'New password' : 'Temporary password', optional: !!form._id, required: !form._id, minLength: 6, autoComplete: 'off', wide: true, hint: 'At least 6 characters. Share it with them yourself; it is not emailed' },
          !isEmployee && { name: 'employee', label: 'Their employee record', optional: true, wide: true, hint: 'Gives them their own timesheet and leave requests', options: [['', 'Not linked'], ...employees.filter((e) => e._id === form.employee || (e.status === 'active' && !e.portalAccount)).map((e) => [e._id, e.employeeName])] },
          !isEmployee && { name: 'status', label: 'Status', options: [['active', 'Active'], ['disabled', 'Turned off']] },
        ],
      },
      !isEmployee && { title: 'Access', fields: [{ name: 'permissions', wide: true, render: Permissions }] },
    ].filter(Boolean);
  };

  return (
    <>
      <PageHeader title="User accounts" description={users ? `${plural(users.length, 'account')}, ${users.filter((u) => u.status === 'active').length} can sign in` : 'Who can sign in, and what they can use'} actions={<button type="button" onClick={() => setEditing(blank)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add account</button>} />
      {editing && <RecordForm title={editing._id ? `Edit ${editing.name}` : 'Add account'} submitLabel={editing._id ? 'Save changes' : 'Create account'} initial={editing} derive={derive} sections={sections} onSave={save} onClose={() => setEditing(null)} />}
      {failed ? (
        <LoadError what="accounts" onRetry={load} />
      ) : (
        <Card flush>
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search accounts" />
            <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="input w-auto">
              <option value="">All roles</option>
              {Object.entries(ROLE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
          {!users ? (
            <Loading />
          ) : (
            <DataTable
              label="Accounts"
              rows={shown}
              columns={[
                { label: 'Person', cell: (u) => <Person name={u.name} detail={u.email} /> },
                { label: 'Role', cell: (u) => ROLE_LABELS[u.role] || u.role },
                { label: 'Can use', cell: (u) => <span className="block max-w-sm text-[13px] text-ink-2">{hasFullAccess(u) ? 'Everything' : PORTAL_ROLES.includes(u.role) ? 'Their own portal' : u.role === 'bd_manager' ? 'Their team and approvals' : AREAS.filter(([id]) => u.permissions?.[id]).map(([, label]) => label).join(', ') || 'Nothing'}</span> },
                { label: 'Status', cell: (u) => <StatusBadge status={u.status} /> },
              ]}
              actions={(u) =>
                u.role !== 'superadmin' && u._id !== user._id && (
                  <>
                    <button type="button" onClick={() => toggle(u)} className="btn-quiet btn-sm">{u.status === 'active' ? 'Turn off' : 'Turn on'}</button>
                    {PORTAL_ROLES.includes(u.role) ? <Link href={`/hr?tab=employees&q=${encodeURIComponent(u.name)}`} className="btn-quiet btn-sm">Open record</Link> : <IconButton icon={Pencil} label={`Edit ${u.name}`} onClick={() => edit(u)} />}
                    <IconButton icon={Trash2} label={`Delete ${u.name}`} onClick={() => remove(u)} />
                  </>
                )
              }
              empty={<Empty title="No accounts match" />}
            />
          )}
        </Card>
      )}
    </>
  );
}
