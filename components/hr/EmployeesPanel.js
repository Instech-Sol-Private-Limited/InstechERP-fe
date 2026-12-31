'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { designationsAPI, employeesAPI, settingsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useAddParam } from '../../hooks/useTab';
import { useMoney } from '../../hooks/useMoney';
import { ROLE_LABELS } from '../../lib/nav';
import { PORTAL_ROLES, canSeeSalaries, hasFullAccess } from '../../lib/roles';
import { errorText, plural, toDateInput } from '../../lib/people';
import { EMPLOYMENT_TYPES } from '../../lib/hr';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import PortalAccessForm from './PortalAccessForm';
import { useSignInDetails } from './SignInDetails';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, Person, SearchInput, Segmented, StatusBadge } from '../ui';

const blank = {
  employeeName: '', contactNumber: '', email: '', cnic: '', designationRef: '', department: '', supervisor: '', manager: '', workLocation: '', dateOfJoining: '',
  deviceUserId: '', worksRemotely: false, bankName: '', bankAccountNumber: '', bankAccountTitle: '', basicSalary: '', status: 'active', employmentType: 'full_time', notes: '', address: '', birthday: '', emergencyName: '', emergencyPhone: '',
};

export default function EmployeesPanel() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const linked = useSearchParams().get('q');
  const showSalaries = canSeeSalaries(user);
  const canManage = user?.role !== 'accountant';
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [rate, setRate] = useState();
  const [managers, setManagers] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [signInDetails, showLogin] = useSignInDetails();
  const [query, setQuery] = useState(linked || '');
  const [status, setStatus] = useState(linked ? '' : 'active');
  const [editing, setEditing] = useState(null);
  const [access, setAccess] = useState(null);
  const money = useMoney(rate);
  useAddParam(() => setEditing(blank), canManage);
  // Someone picked in the search shows up whatever their status.
  useEffect(() => {
    if (!linked) return;
    setQuery(linked);
    setStatus('');
  }, [linked]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows((await employeesAPI.list()).data.data || []);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
    settingsAPI.currency().then((res) => setRate(res.data.data?.usdToPkrRate)).catch(() => {});
    if (!canManage) return;
    employeesAPI.managers().then((res) => setManagers(res.data.data)).catch(() => {});
    designationsAPI.list().then((res) => setDesignations(res.data.data)).catch(() => {});
  }, [load, canManage]);

  const shown = useMemo(
    () => (rows || []).filter((e) => (!status || (status === 'active') === (e.status === 'active')) && [e.employeeName, e.designation, e.department, e.email, e.contactNumber].join(' ').toLowerCase().includes(query.trim().toLowerCase())),
    [rows, query, status],
  );
  // A manager whose login is turned off stays on the list of the people they still have.
  const managerOptions = ({ formerManager }) => [['', 'No manager'], ...[...managers, ...(formerManager && !managers.some((m) => m._id === formerManager._id) ? [formerManager] : [])].map((m) => [m._id, `${m.name}, ${ROLE_LABELS[m.role]}`])];
  const departments = [...new Set([...designations, ...(rows || [])].map((e) => e.department).filter(Boolean))].sort();
  const chosen = (id) => designations.find((d) => d._id === id);
  const designationOptions = (e) => [
    ...(e.designationRef ? [] : [['', e.designation ? `${e.designation} (not from the list)` : 'Choose']]),
    ...designations.filter((d) => d.active || d._id === e.designationRef).map((d) => [d._id, d.name]),
  ];
  const designationHint = (id) => {
    const d = chosen(id);
    if (!d) return 'Decides how they sign in and what they can open';
    return `Signs in as ${ROLE_LABELS[d.role]}${PORTAL_ROLES.includes(d.role) || hasFullAccess(user) ? '' : ', once the Operations Manager or the Super Admin approves it'}`;
  };
  // The department follows the designation, unless another one was typed.
  const derive = (patch, form) => (patch.designationRef && (!form.department || form.department === chosen(form.designationRef)?.department) ? { department: chosen(patch.designationRef)?.department || '' } : null);

  const save = async (form) => {
    const data = { ...Object.fromEntries(Object.keys(blank).map((k) => [k, form[k] ?? ''])), dateOfJoining: form.dateOfJoining || null };
    if (showSalaries) data.basicSalary = Number(form.basicSalary || 0);
    else delete data.basicSalary;
    if (!data.designationRef) delete data.designationRef;
    const res = await (form._id ? employeesAPI.update(form._id, data) : employeesAPI.create(data));
    toast.success(form._id ? 'Employee updated' : 'Employee added');
    showLogin(form.employeeName, res.data.data.login);
    load();
  };
  const remove = async (e) => {
    if (!(await confirm({ title: `Delete ${e.employeeName}?`, body: 'Their portal login, attendance and leave history are deleted too, and this cannot be undone. To keep the history, edit them and set the status to inactive.' }))) return;
    try {
      await employeesAPI.delete(e._id);
      toast.success('Employee deleted');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the employee'));
    }
  };
  const add = canManage && <button type="button" onClick={() => setEditing(blank)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add employee</button>;

  const columns = [
    { label: 'Employee', cell: (e) => <Person name={e.employeeName} detail={e.designation || 'No designation'} /> },
    { label: 'Department', cell: (e) => <span>{e.department || '—'}{e.manager && <span className="block text-[13px] text-ink-3">{e.manager.name}&apos;s team</span>}</span> },
    { label: 'Contact', cell: (e) => <span className="break-words">{e.contactNumber || e.email || '—'}{e.contactNumber && e.email && <span className="block text-[13px] text-ink-3">{e.email}</span>}</span> },
    { label: 'Bank', cell: (e) => <span>{e.bankName || '—'}{(e.bankAccountTitle || e.bankAccountNumber) && <span className="block text-[13px] text-ink-3">{e.bankAccountTitle || e.bankAccountNumber}</span>}</span> },
    { label: 'Status', cell: (e) => <StatusBadge status={e.status} /> },
    canManage && { label: 'Portal', cell: (e) => (e.portalAccount ? <Badge tone={e.portalAccount.waiting ? 'warn' : e.portalAccount.status === 'active' ? 'good' : 'plain'}>{e.portalAccount.waiting ? 'Waiting for approval' : e.portalAccount.status !== 'active' ? 'Turned off' : e.portalAccount.isStaff ? 'Staff account' : e.portalAccount.mustChangePassword ? 'Not signed in yet' : 'Can sign in'}</Badge> : <span className="text-ink-3">No login</span>) },
    showSalaries && { label: 'Salary', right: true, cell: (e) => <span className="font-medium text-ink">{money.show(e.basicSalary, 'PKR')}</span> },
  ].filter(Boolean);

  return (
    <>
      <PageHeader title="Employees" description={rows ? plural(rows.filter((e) => e.status === 'active').length, 'active employee') : undefined} actions={add} />
      {signInDetails}
      {access && <PortalAccessForm onLogin={showLogin} employee={access} onClose={() => setAccess(null)} onSaved={load} />}
      {editing && (
        <RecordForm
          title={editing._id ? `Edit ${editing.employeeName}` : 'Add employee'}
          submitLabel={editing._id ? 'Save changes' : 'Add employee'}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={save}
          derive={derive}
          sections={(form) => [
            {
              title: 'Job',
              fields: [
                { name: 'employeeName', label: 'Full name', required: true, wide: true, maxLength: 90 },
                { name: 'designationRef', label: 'Designation', options: designationOptions(editing), required: !editing._id, hint: designationHint(form.designationRef) },
                { name: 'department', label: 'Department', optional: true, list: 'departments', hint: departments.length ? `In use: ${departments.slice(0, 4).join(', ')}` : undefined },
                { name: 'manager', label: 'Manager', options: managerOptions(editing), hint: editing.supervisor && !editing.manager ? `Supervisor on record: ${editing.supervisor}` : 'Approves their leave and expenses, and reviews their work' },
                { name: 'workLocation', label: 'Work location', optional: true },
                { name: 'dateOfJoining', label: 'Joining date', type: 'date', optional: true },
                { name: 'employmentType', label: 'Type', options: EMPLOYMENT_TYPES },
                { name: 'status', label: 'Status', options: [['active', 'Active'], ['inactive', 'Inactive'], ['terminated', 'Terminated']] },
              ],
            },
            {
              title: 'Contact',
              fields: [
                { name: 'contactNumber', label: 'Phone', type: 'tel', optional: true },
                { name: 'email', label: 'Email', type: 'email', optional: true, hint: editing._id ? undefined : 'They sign in with it. Their login is made as soon as you add them' },
                { name: 'cnic', label: 'CNIC', optional: true },
                { name: 'birthday', label: 'Birthday', type: 'date', optional: true },
                { name: 'address', label: 'Home address', wide: true, optional: true, maxLength: 300 },
                { name: 'emergencyName', label: 'Emergency contact', optional: true, maxLength: 90, hint: 'They can fill these in under My account' },
                { name: 'emergencyPhone', label: 'Emergency phone', type: 'tel', optional: true, maxLength: 40 },
                { name: 'deviceUserId', label: 'Attendance device ID', optional: true, hint: 'The person ID on the fingerprint device' },
                { name: 'worksRemotely', wide: true, render: (form, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={!!form.worksRemotely} onChange={(e) => set({ worksRemotely: e.target.checked })} /> Works remotely, and can check in from the portal anywhere</label> },
              ],
            },
            {
              title: showSalaries ? 'Salary and bank' : 'Bank',
              fields: [
                showSalaries && { name: 'basicSalary', label: 'Monthly salary (PKR)', type: 'number' },
                { name: 'bankName', label: 'Bank', optional: true },
                { name: 'bankAccountTitle', label: 'Account title', optional: true },
                { name: 'bankAccountNumber', label: 'Account number', optional: true },
                { name: 'notes', label: 'Notes', type: 'textarea', wide: true, optional: true },
              ],
            },
          ]}
        />
      )}
      {failed ? (
        <LoadError what="employees" onRetry={load} />
      ) : (
        <Card flush>
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search employees" />
            <Segmented label="Status" value={status} onChange={setStatus} items={[['active', 'Active'], ['former', 'Inactive'], ['', 'Everyone']]} />
          </div>
          {!rows ? (
            <Loading />
          ) : (
            <DataTable
              label="Employees"
              rows={shown}
              columns={columns}
              actions={canManage && ((e) => (
                <>
                  {!e.portalAccount?.isStaff && !e.portalAccount?.waiting && <IconButton icon={KeyRound} label={`Portal access for ${e.employeeName}`} onClick={() => setAccess(e)} />}
                  <IconButton icon={Pencil} label={`Edit ${e.employeeName}`} onClick={() => setEditing({ ...blank, ...e, manager: e.manager?._id || '', formerManager: e.manager, dateOfJoining: toDateInput(e.dateOfJoining), basicSalary: e.basicSalary ?? '' })} />
                  <IconButton icon={Trash2} label={`Delete ${e.employeeName}`} onClick={() => remove(e)} />
                </>
              ))}
              empty={rows.length ? <Empty title="Nobody matches">Try another name, or choose Everyone.</Empty> : <Empty title="No employees yet" action={add}>Add your team to track attendance, leave and salaries.</Empty>}
            />
          )}
        </Card>
      )}
      <datalist id="departments">{departments.map((d) => <option key={d} value={d} />)}</datalist>
    </>
  );
}
