'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { designationsAPI } from '../../../lib/api';
import { useAddParam } from '../../../hooks/useTab';
import { useRecords } from '../../../hooks/useRecords';
import { ABOUT_ROLES, AREAS, LEVELS, WORK, suggest } from '../../../lib/designations';
import { ROLE_LABELS } from '../../../lib/nav';
import { plural } from '../../../lib/people';
import { labelOf } from '../../../lib/projects';
import { useConfirm } from '../../../components/Confirm';
import { useSignInDetails } from '../../../components/hr/SignInDetails';
import RecordForm from '../../../components/RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, PageHeader, PageLoading, SearchInput } from '../../../components/ui';

const ROLES = ['developer', 'bd', 'employee', 'project_manager', 'bd_manager', 'hr', 'accountant', 'admin', 'operations_manager'];
const blank = { name: '', department: 'Development', about: '', role: 'developer', work: [], access: { reviews: 'full', bugs: 'full', testing: 'view', releases: 'view', notes: 'full' }, active: true };
const fetcher = async () => {
  const [d, p] = await Promise.all([designationsAPI.list(), designationsAPI.people()]);
  return { data: { data: { designations: d.data.data, people: p.data.data } } };
};

function DesignationForm({ designation: d, people, departments, onClose, onSave }) {
  const confirm = useConfirm();
  const save = async ({ name, department, about, role, work, access, active }) => {
    if (d._id && role !== d.role && people.length) {
      const ok = await confirm({ title: `Change the role to ${ROLE_LABELS[role]}?`, body: `${plural(people.length, 'person has', 'people have')} this designation. Their logins change at once: ${ABOUT_ROLES[role]}.`, action: 'Change role', danger: false });
      if (!ok) return false;
    }
    return onSave({ name, department, about, role, active, ...(role === 'developer' ? { work, access } : { work: [] }) });
  };
  return (
    <RecordForm
      title={d._id ? `Edit ${d.name}` : 'Add designation'}
      description={d._id && people.length ? `Changes reach ${plural(people.length, 'person', 'people')} at once` : undefined}
      submitLabel={d._id ? 'Save changes' : 'Add designation'}
      initial={{ ...blank, ...d, access: { ...blank.access, ...d.access } }}
      onClose={onClose}
      onSave={save}
      sections={(form) => [
        {
          fields: [
            { name: 'name', label: 'Designation', required: true, maxLength: 60, placeholder: 'Laravel Developer' },
            { name: 'department', label: 'Department', optional: true, maxLength: 80, list: 'designation-departments' },
            { name: 'about', label: 'What they do', wide: true, optional: true, maxLength: 300 },
            { name: 'role', label: 'Signs in as', wide: true, options: ROLES.map((r) => [r, ROLE_LABELS[r]]), hint: ABOUT_ROLES[form.role] },
            { name: 'active', wide: true, render: (f, set) => <label className="flex items-center gap-2.5"><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /> HR can choose it for new people</label> },
            { name: 'departments', wide: true, render: () => <datalist id="designation-departments">{departments.map((x) => <option key={x} value={x} />)}</datalist> },
          ],
        },
        form.role === 'developer' && {
          title: 'What they can open in Development',
          fields: AREAS.map(([area, label, levels]) => ({
            name: `access-${area}`,
            render: (f, set) => (
              <label className="block">
                <span className="mb-1.5 block text-[13px] text-ink-2">{label}</span>
                <select className="input" value={f.access[area]} onChange={(e) => set({ access: { ...f.access, [area]: e.target.value } })}>{LEVELS.map((l, i) => <option key={l} value={l}>{levels[i]}</option>)}</select>
              </label>
            ),
          })),
        },
        form.role === 'developer' && {
          title: 'Kind of work',
          fields: [{ name: 'work', wide: true, render: (f, set) => (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {WORK.map(([id, label]) => <label key={id} className="flex items-center gap-2.5"><input type="checkbox" checked={f.work.includes(id)} onChange={(e) => set({ work: e.target.checked ? [...f.work, id] : f.work.filter((w) => w !== id) })} /> {label}</label>)}
              </div>
              <p className="mt-3 text-[13px] text-ink-3">Project managers see these people first when they give out such a task</p>
            </>
          ) }],
        },
      ].filter(Boolean)}
    />
  );
}

// People who were added before there was a list keep their old job title until somebody chooses.
function Unmatched({ people, designations, busy, onChoose }) {
  const active = designations.filter((d) => d.active);
  const [chosen, setChosen] = useState({});
  return (
    <Card title="People without a designation from the list" description="They keep the access they have until you choose one. The suggestion comes from their job title" flush>
      <DataTable
        label="People without a designation"
        rows={people}
        columns={[
          { label: 'Person', cell: (p) => <span className="block"><span className="font-medium">{p.employeeName}</span><span className="block text-[13px] text-ink-3">{p.designation || 'No job title'}</span></span> },
          { label: 'Signs in as', cell: (p) => (p.role ? ROLE_LABELS[p.role] : <span className="text-ink-3">No login</span>) },
          {
            label: 'Designation',
            cell: (p) => {
              const id = chosen[p._id] ?? suggest(p.designation, active);
              const next = active.find((d) => d._id === id);
              return (
                <div>
                  <div className="flex items-center gap-2">
                    <select aria-label={`Designation for ${p.employeeName}`} className="input w-56" value={id} onChange={(e) => setChosen({ ...chosen, [p._id]: e.target.value })}>
                      <option value="">Choose</option>
                      {active.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                    </select>
                    <button type="button" disabled={busy || !next} onClick={() => onChoose(p, next)} className="btn-secondary btn-sm" aria-label={`Save the designation of ${p.employeeName}`}>Save</button>
                  </div>
                  {next && p.role && next.role !== p.role && <p className="mt-1.5 text-[13px] text-warn">Will sign in as {ROLE_LABELS[next.role]}</p>}
                </div>
              );
            },
          },
        ]}
      />
    </Card>
  );
}

export default function DesignationsPage() {
  const confirm = useConfirm();
  const { data, failed, busy, load, run } = useRecords(fetcher);
  const [signInDetails, showLogin] = useSignInDetails();
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  useAddParam(() => setEditing({}));
  const holders = useMemo(() => {
    const map = {};
    for (const p of data?.people || []) if (p.designationRef) (map[p.designationRef] ||= []).push(p.employeeName);
    return map;
  }, [data]);
  if (failed) return <LoadError what="the designations" onRetry={load} />;
  if (!data) return <PageLoading />;
  const { designations, people } = data;
  const unmatched = people.filter((p) => !p.designationRef && p.role !== 'superadmin');
  const shown = designations.filter((d) => `${d.name} ${d.department} ${ROLE_LABELS[d.role]} ${d.work.map((w) => labelOf(WORK, w)).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const departments = [...new Set(designations.map((d) => d.department || 'Other'))];

  const save = (form) => run(async () => {
    const res = await (editing._id ? designationsAPI.update(editing._id, form) : designationsAPI.create(form));
    const { changed } = res.data.data;
    toast.success(changed ? `Saved. ${plural(changed, 'login')} changed` : editing._id ? 'Saved' : 'Designation added');
  });
  const remove = async (d) => {
    if (await confirm({ title: `Delete ${d.name}?`, body: 'Nobody has it. You can add it again later.' })) run(() => designationsAPI.delete(d._id), 'Deleted');
  };
  const choose = (p, d) => run(async () => {
    const res = await designationsAPI.addPerson(d._id, p._id);
    showLogin(p.employeeName, res.data.data.login);
  }, `${p.employeeName} is now ${d.name}`);

  return (
    <>
      {signInDetails}
      {editing && <DesignationForm designation={editing} people={holders[editing._id] || []} departments={departments} onClose={() => setEditing(null)} onSave={save} />}
      <PageHeader title="Designations" description="The jobs in the company. A designation decides how somebody signs in and what they can open" actions={<button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add designation</button>} />
      <div className="space-y-6">
        {unmatched.length > 0 && <Unmatched people={unmatched} designations={designations} busy={busy} onChoose={choose} />}
        <SearchInput value={query} onChange={setQuery} placeholder="Search designations" />
        {departments.map((department) => {
          const rows = shown.filter((d) => (d.department || 'Other') === department);
          return rows.length > 0 && (
            <Card key={department} title={department} flush>
              <ul className="divide-y divide-line border-t border-line">
                {rows.map((d) => (
                  <li key={d._id} className="flex items-start justify-between gap-4 px-5 py-4">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="font-medium">{d.name}</span><Badge tone={['employee', 'developer', 'bd'].includes(d.role) ? 'plain' : 'info'}>{ROLE_LABELS[d.role]}</Badge>{!d.active && <Badge tone="warn">Not for new people</Badge>}</p>
                      {d.about && <p className="mt-0.5 text-ink-2">{d.about}</p>}
                      {d.role === 'developer' && <p className="mt-1 text-[13px] text-ink-3">{AREAS.filter(([a]) => d.access[a] !== 'none').map(([a, label]) => `${label}${d.access[a] === 'view' ? (a === 'bugs' ? ' (reports and tests)' : ' (view)') : ''}`).join(', ') || 'Nothing in Development'}</p>}
                      {holders[d._id] && <p className="mt-1 text-[13px] text-ink-3" title={holders[d._id].join(', ')}>{holders[d._id].slice(0, 5).join(', ')}{holders[d._id].length > 5 && ` and ${holders[d._id].length - 5} more`}</p>}
                    </div>
                    <div className="-my-1.5 flex shrink-0">
                      <IconButton icon={Pencil} label={`Edit ${d.name}`} onClick={() => setEditing(d)} />
                      <IconButton icon={Trash2} label={holders[d._id] ? `${d.name} is in use` : `Delete ${d.name}`} disabled={busy || !!holders[d._id]} onClick={() => remove(d)} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
        {!shown.length && <Card flush><Empty title="No designation matches" /></Card>}
      </div>
    </>
  );
}
