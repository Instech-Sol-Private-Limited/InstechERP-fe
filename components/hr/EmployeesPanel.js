'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Pencil, Plus, Upload } from 'lucide-react';
import { companyEmailAPI, designationsAPI, employeesAPI, settingsAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { useAddParam } from '../../hooks/useTab';
import { useMoney } from '../../hooks/useMoney';
import { useRecords } from '../../hooks/useRecords';
import { ROLE_LABELS } from '../../lib/nav';
import { PORTAL_ROLES, canSeeSalaries, hasFullAccess, runsHr } from '../../lib/roles';
import { errorText, toDateInput } from '../../lib/people';
import { EMPLOYMENT_TYPES } from '../../lib/hr';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { CompanyEmailForm, companyEmailField, hasCompanyEmail, useCompanyEmail, wantedEmail } from './CompanyEmail';
import EmployeeProfile from './EmployeeProfile';
import PortalAccessForm from './PortalAccessForm';
import { useSignInDetails } from './SignInDetails';
import { Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader, Person, SearchInput, Segmented, StatusBadge } from '../ui';

const blank = {
  employeeName: '', contactNumber: '', email: '', cnic: '', designationRef: '', department: '', supervisor: '', manager: '', workLocation: '', dateOfJoining: '',
  deviceUserId: '', worksRemotely: false, bankName: '', bankAccountNumber: '', bankAccountTitle: '', basicSalary: '', status: 'active', employmentType: 'full_time', notes: '', address: '', birthday: '', emergencyName: '', emergencyPhone: '',
};

const matches = (e, text) => [e.employeeName, e.designation, e.department, e.email, e.contactNumber].join(' ').toLowerCase().includes(text.trim().toLowerCase());

// How they sign in, in a word or two. The profile says it in full.
const portalWord = (account) => {
  if (!account) return ['No login', 'text-ink-3'];
  if (account.waiting) return ['Waiting', 'font-medium text-warn'];
  if (account.status !== 'active') return ['Turned off', 'text-ink-3'];
  if (account.isStaff) return ['Staff'];
  return account.mustChangePassword ? ['Not used yet', 'text-ink-3'] : ['Active'];
};

export default function EmployeesPanel() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const router = useRouter();
  const linked = useSearchParams().get('q');
  const showSalaries = canSeeSalaries(user);
  const canManage = user?.role !== 'accountant';
  const { data: rows, failed, load } = useRecords(() => employeesAPI.list());
  const [rate, setRate] = useState();
  const [managers, setManagers] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [signInDetails, showLogin] = useSignInDetails(() => load());
  const [query, setQuery] = useState(linked || '');
  const [status, setStatus] = useState(linked ? '' : 'active');
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [access, setAccess] = useState(null);
  const [emailFor, setEmailFor] = useState(null);
  const welcome = useCompanyEmail(user);
  const money = useMoney(rate);
  const startAdding = () => setEditing({ ...blank, emailKind: 'new' });
  useAddParam(startAdding, canManage);
  // Someone picked in the search shows up whatever their status, with their profile open when it can only be them.
  const answered = useRef(null);
  useEffect(() => {
    if (!linked) answered.current = null;
    if (!linked || !rows || answered.current === linked) return;
    answered.current = linked;
    setQuery(linked);
    setStatus('');
    const named = rows.filter((e) => e.employeeName.toLowerCase() === linked.trim().toLowerCase());
    const found = named.length ? named : rows.filter((e) => matches(e, linked));
    if (found.length === 1) setOpenId(found[0]._id);
  }, [linked, rows]);
  // Without the name in the address, the same person can be picked again.
  const closeProfile = () => {
    setOpenId(null);
    if (linked) router.replace('/hr?tab=employees', { scroll: false });
  };

  useEffect(() => {
    settingsAPI.currency().then((res) => setRate(res.data.data?.usdToPkrRate)).catch(() => {});
    if (!canManage) return;
    employeesAPI.managers().then((res) => setManagers(res.data.data)).catch(() => {});
    designationsAPI.list().then((res) => setDesignations(res.data.data)).catch(() => {});
  }, [canManage]);

  const shown = useMemo(
    () => (rows || []).filter((e) => (!status || (status === 'active') === (e.status === 'active')) && matches(e, query)),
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
    const res = await (form._id ? employeesAPI.update(form._id, data) : employeesAPI.create({ ...data, wantedEmail: wantedEmail(form, welcome, form.employeeName) }));
    toast.success(form._id ? 'Employee updated' : 'Employee added');
    showLogin(form.employeeName, res.data.data.login, null, form._id ? null : res.data.data.companyEmail);
    load();
  };
  const invite = async (e) => {
    try {
      const { slack } = (await companyEmailAPI.invite(e._id)).data.data;
      toast.success(slack === 'sending' ? 'The Slack invite is on its way' : 'It is sent once the Slack link is renewed');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not send the invite'));
    }
  };
  const remove = async (e) => {
    if (!(await confirm({ title: `Delete ${e.employeeName}?`, body: 'Their portal login, attendance and leave history are deleted too, and this cannot be undone. To keep the history, edit them and set the status to inactive.' }))) return;
    try {
      await employeesAPI.delete(e._id);
      toast.success('Employee deleted');
      closeProfile();
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the employee'));
    }
  };
  const edit = (e) => setEditing({ ...blank, ...e, manager: e.manager?._id || '', formerManager: e.manager, dateOfJoining: toDateInput(e.dateOfJoining), basicSalary: e.basicSalary ?? '' });
  const opened = rows?.find((e) => e._id === openId);
  const add = canManage && <button type="button" onClick={startAdding} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add employee</button>;

  const columns = [
    { label: 'Employee', cell: (e) => <Person name={e.employeeName} detail={e.designation || 'No designation'} /> },
    { label: 'Department', cell: (e) => <span>{e.department || '—'}{e.manager && <span className="block text-[13px] text-ink-3">{e.manager.name}&apos;s team</span>}</span> },
    { label: 'Contact', wide: true, cell: (e) => <span className="break-words">{e.contactNumber || e.email || '—'}{e.contactNumber && e.email && <span className="block text-[13px] text-ink-3">{e.email}</span>}</span> },
    status !== 'active' && { label: 'Status', cell: (e) => <StatusBadge status={e.status} /> },
    canManage && { label: 'Portal', cell: (e) => { const [word, tone = ''] = portalWord(e.portalAccount); return <span className={`whitespace-nowrap ${tone}`}>{word}</span>; } },
    showSalaries && { label: 'Salary', right: true, cell: (e) => <span className="font-medium text-ink">{money.show(e.basicSalary, 'PKR')}</span> },
  ].filter(Boolean);

  return (
    <>
      <PageHeader title="Employees" actions={add && <>{runsHr(user) && <Link href={hasFullAccess(user) ? '/hr/import' : '/data?import=employees'} className="btn-secondary"><Upload size={16} strokeWidth={1.5} /> Import</Link>}{add}</>} />
      {signInDetails}
      {opened && (
        <EmployeeProfile
          employee={opened}
          salary={showSalaries && money.show(opened.basicSalary, 'PKR')}
          canManage={canManage}
          givesAccess={runsHr(user)}
          sendsAccess={runsHr(user) && (!opened.portalAccount?.isStaff || hasFullAccess(user))}
          onSent={load}
          paid={showSalaries}
          seesDocuments={canManage || user?.role === 'accountant'}
          onEdit={() => edit(opened)}
          onAccess={() => setAccess(opened)}
          welcome={welcome}
          onEmail={() => setEmailFor(opened)}
          onInvite={() => invite(opened)}
          onDelete={() => remove(opened)}
          onClose={closeProfile}
        />
      )}
      {access && <PortalAccessForm onLogin={showLogin} employee={access} onClose={() => setAccess(null)} onSaved={load} />}
      {emailFor && <CompanyEmailForm employee={emailFor} setup={welcome} onClose={() => setEmailFor(null)} onDone={(login, made) => { showLogin(emailFor.employeeName, login, null, made); load(); }} />}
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
              fields: [
                { name: 'employeeName', label: 'Full name', required: true, wide: true, maxLength: 90 },
                { name: 'designationRef', label: 'Designation', options: designationOptions(editing), required: !editing._id, hint: designationHint(form.designationRef) },
                { name: 'department', label: 'Department', optional: true, list: 'departments', hint: departments.length ? `In use: ${departments.slice(0, 4).join(', ')}` : undefined },
                { name: 'manager', label: 'Manager', options: managerOptions(editing), hint: editing.supervisor && !editing.manager ? `Supervisor on record: ${editing.supervisor}` : 'Approves their leave and expenses, and reviews their work' },
                { name: 'email', label: 'Email', type: 'email', optional: true, hint: editing._id ? undefined : hasCompanyEmail(form, welcome) ? 'Their personal address. You can email their login to it' : 'People sign in with a company email. With one here, their login is made as soon as you add them' },
                showSalaries && { name: 'basicSalary', label: 'Monthly salary (PKR)', type: 'number' },
                { name: 'dateOfJoining', label: 'Joining date', type: 'date', ...(editing._id ? { optional: true } : { required: true }) },
                !editing._id && companyEmailField({ setup: welcome, name: (f) => f.employeeName }),
                editing._id && { name: 'status', label: 'Status', options: [['active', 'Active'], ['inactive', 'Inactive'], ['terminated', 'Terminated']] },
              ],
            },
            {
              title: 'Contact and personal details',
              about: `Phone, ${showSalaries ? 'CNIC, ' : ''}birthday, address, emergency contact`,
              more: true,
              fields: [
                { name: 'contactNumber', label: 'Phone', type: 'tel', optional: true },
                showSalaries && { name: 'cnic', label: 'CNIC', optional: true },
                { name: 'birthday', label: 'Birthday', type: 'date', optional: true },
                { name: 'address', label: 'Home address', wide: true, optional: true, maxLength: 300 },
                { name: 'emergencyName', label: 'Emergency contact', optional: true, maxLength: 90, hint: 'They can fill these in under My account' },
                { name: 'emergencyPhone', label: 'Emergency phone', type: 'tel', optional: true, maxLength: 40 },
              ],
            },
            showSalaries && {
              title: 'Bank',
              about: 'Where the salary goes',
              more: true,
              fields: [
                { name: 'bankName', label: 'Bank', optional: true },
                { name: 'bankAccountTitle', label: 'Account title', optional: true },
                { name: 'bankAccountNumber', label: 'Account number', optional: true, wide: true },
              ],
            },
            {
              title: 'Work details',
              about: 'Type of job, place, attendance device, notes',
              more: true,
              fields: [
                { name: 'employmentType', label: 'Type', options: EMPLOYMENT_TYPES },
                { name: 'workLocation', label: 'Work location', optional: true },
                { name: 'deviceUserId', label: 'Attendance device ID', optional: true, wide: true, hint: 'The person ID on the fingerprint device' },
                { name: 'worksRemotely', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={!!f.worksRemotely} onChange={(e) => set({ worksRemotely: e.target.checked })} /> Works remotely, and can check in from the portal anywhere</label> },
                { name: 'notes', label: 'Notes', type: 'textarea', wide: true, optional: true },
              ],
            },
          ].filter(Boolean)}
        />
      )}
      {failed ? (
        <LoadError what="employees" onRetry={load} />
      ) : (
        <Card flush>
          <div className="filters border-b border-line p-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Search employees" />
            <Segmented label="Status" value={status} onChange={setStatus} items={[['active', rows ? `Active (${rows.filter((e) => e.status === 'active').length})` : 'Active'], ['former', 'Inactive'], ['', 'Everyone']]} />
          </div>
          {!rows ? (
            <Loading />
          ) : (
            <DataTable
              label="Employees"
              rows={shown}
              columns={columns}
              onOpen={(e) => setOpenId(e._id)}
              actions={canManage && ((e) => <IconButton icon={Pencil} label={`Edit ${e.employeeName}`} onClick={() => edit(e)} />)}
              empty={rows.length ? <Empty title="Nobody matches">Try another name, or choose Everyone.</Empty> : <Empty title="No employees yet">Add your team to track attendance, leave and salaries.</Empty>}
            />
          )}
        </Card>
      )}
      <datalist id="departments">{departments.map((d) => <option key={d} value={d} />)}</datalist>
    </>
  );
}
