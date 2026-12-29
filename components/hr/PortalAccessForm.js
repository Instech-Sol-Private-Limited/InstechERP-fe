'use client';

import toast from 'react-hot-toast';
import { employeesAPI } from '../../lib/api';
import { ROLE_LABELS } from '../../lib/nav';
import { PORTAL_ROLES } from '../../lib/roles';
import RecordForm from '../RecordForm';

export default function PortalAccessForm({ employee, onClose, onSaved }) {
  const account = employee.portalAccount;
  // People in a team usually have that team's role.
  const suggested = { project_manager: 'developer', bd_manager: 'bd' }[employee.manager?.role] || 'employee';
  const save = async ({ email, password, status, role }) => {
    await employeesAPI.portalAccount(employee._id, { email, role, ...(password && { password }), ...(account && { status }) });
    toast.success(account ? 'Portal access updated' : 'Portal login created');
    onSaved();
  };
  return (
    <RecordForm
      title={`Portal access for ${employee.employeeName}`}
      description="They sign in to see their own attendance, leave and work"
      submitLabel={account ? 'Save changes' : 'Create login'}
      initial={{ email: account?.email || employee.email || '', password: '', status: account?.status || 'active', role: account?.role || suggested }}
      onClose={onClose}
      onSave={save}
      sections={[
        {
          fields: [
            { name: 'role', label: 'Role', options: PORTAL_ROLES.map((r) => [r, ROLE_LABELS[r]]), wide: true },
            { name: 'email', label: 'Sign-in email', type: 'email', required: true, wide: true },
            { name: 'password', label: account ? 'New password' : 'Temporary password', optional: !!account, required: !account, minLength: 6, autoComplete: 'off', wide: true, hint: 'At least 6 characters. Share it with them yourself; it is not emailed' },
            account && { name: 'status', label: 'Access', options: [['active', 'Can sign in'], ['disabled', 'Turned off']], wide: true },
          ],
        },
      ]}
    />
  );
}
