'use client';

import toast from 'react-hot-toast';
import { employeesAPI } from '../../lib/api';
import { ROLE_LABELS } from '../../lib/nav';
import { PORTAL_ROLES } from '../../lib/roles';
import RecordForm from '../RecordForm';

// The password is made by the server and shown once, so nobody has to think one up.
export default function PortalAccessForm({ employee, onClose, onSaved, onLogin }) {
  const account = employee.portalAccount;
  // People in a team usually have that team's role.
  const suggested = { project_manager: 'developer', bd_manager: 'bd' }[employee.manager?.role] || 'employee';
  const fixed = !!employee.designationRef;
  const save = async ({ email, status, role, newPassword, twoStepOff }) => {
    const res = await employeesAPI.portalAccount(employee._id, { email, ...(!fixed && { role }), ...(account && { status, newPassword, twoStepOff }) });
    const login = res.data.data;
    if (login.state === 'changed') toast.success('Sign-in access updated');
    else onLogin(employee.employeeName, login);
    onSaved();
  };
  return (
    <RecordForm
      title={`Sign-in access for ${employee.employeeName}`}
      description={fixed ? `Signs in as ${employee.designation}` : 'They sign in to see their own attendance, leave and work'}
      submitLabel={account ? 'Save changes' : 'Create login'}
      initial={{ email: account?.email || employee.companyEmail || '', newPassword: false, twoStepOff: false, status: account?.status || 'active', role: account?.role || suggested }}
      onClose={onClose}
      onSave={save}
      sections={[
        {
          fields: [
            !fixed && { name: 'role', label: 'Role', options: PORTAL_ROLES.map((r) => [r, ROLE_LABELS[r]]), wide: true, hint: 'Choose a designation on their record to set this for them' },
            { name: 'email', label: 'Sign-in email', type: 'email', required: true, wide: true, hint: account ? 'Their company email' : 'Their company email. You get a one-time password to give them' },
            account && { name: 'status', label: 'Access', options: [['active', 'Can sign in'], ['disabled', 'Turned off']], wide: true },
            account && { name: 'newPassword', wide: true, render: (form, set) => <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5" checked={form.newPassword} onChange={(e) => set({ newPassword: e.target.checked })} /><span>Make a new one-time password<span className="block text-[13px] text-ink-3">For somebody who forgot theirs, or whose first one ran out. The old one stops working</span></span></label> },
            account?.twoStepOn && { name: 'twoStepOff', wide: true, render: (form, set) => <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5" checked={form.twoStepOff} onChange={(e) => set({ twoStepOff: e.target.checked })} /><span>Turn off two-step sign-in<span className="block text-[13px] text-ink-3">For somebody who lost their phone and recovery codes. Make sure it is really them who asks</span></span></label> },
          ],
        },
      ]}
    />
  );
}
