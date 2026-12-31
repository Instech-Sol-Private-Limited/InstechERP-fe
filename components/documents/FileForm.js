'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { documentsAPI } from '../../lib/api';
import { plural } from '../../lib/people';
import RecordForm from '../RecordForm';
import FilePick from './FilePick';

const ABOUT = { employee: 'An employee', project: 'A project', none: 'The company, or something else' };
const Tick = ({ checked, onChange, children, note }) => <label className="flex cursor-pointer items-start gap-2.5"><input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 shrink-0" /><span>{children}{note && <span className="block text-[13px] text-ink-3">{note}</span>}</span></label>;

// What a document is, and who can open it. The same questions for a new file and for one that is there already.
export function detailFields(about, info, form) {
  return [
    { name: 'category', label: 'What kind', options: (info.categories[about] || info.categories.none).map((c) => [c.key, c.label]), wide: about !== 'employee' },
    about === 'employee' && { name: 'expiresOn', label: 'Valid until', type: 'date', optional: true, hint: 'HR sees it 30 days before' },
    about === 'employee' && info.seesPay && { name: 'pay', wide: true, render: (f, set) => <Tick checked={f.pay} onChange={(pay) => set({ pay })} note="Only people who may see salaries can open it">It shows a salary</Tick> },
    about === 'project' && info.seesPrices && { name: 'prices', wide: true, render: (f, set) => <Tick checked={f.prices} onChange={(prices) => set({ prices, ...(prices && { team: false }) })} note="Project managers and developers cannot open it">It shows what the client pays</Tick> },
    about === 'project' && !form.prices && { name: 'team', wide: true, render: (f, set) => <Tick checked={f.team} onChange={(team) => set({ team })} note="Otherwise only BD and the project managers see it">The developers on the project can open it</Tick> },
  ].filter(Boolean);
}
const startWith = (about, info) => {
  const c = (info.categories[about] || info.categories.none)[0];
  return { category: c.key, pay: c.pay, prices: c.prices };
};

// Uploads one or more files. `about` and `record` are known when it opens from an employee or a project.
export default function FileForm({ info, about, record, recordName, category, onSaved, onClose }) {
  const [kind, setKind] = useState(about || info.uploads[0]);
  const [records, setRecords] = useState({});
  useEffect(() => {
    if (record || kind === 'none' || records[kind]) return;
    documentsAPI.records(kind).then((res) => setRecords((r) => ({ ...r, [kind]: res.data.data }))).catch(() => toast.error('Could not load the list'));
  }, [kind, record, records]);
  const first = startWith(kind, info);
  const save = async ({ files, name, ...form }) => {
    if (!files.length) { toast.error('Choose a file first'); return false; }
    // One after the other, so a problem with one says which.
    for (const file of files) await documentsAPI.upload({ ...form, record: record || form.record || null, name: files.length === 1 ? name : '', file: { name: file.name, data: file.data } }); // eslint-disable-line no-await-in-loop
    toast.success(files.length === 1 ? 'Uploaded' : `${plural(files.length, 'file')} uploaded`);
    onSaved();
    return true;
  };
  return createPortal(
    <RecordForm
      title="Upload documents"
      description={recordName}
      submitLabel="Upload"
      initial={{ files: [], about: kind, record: '', name: '', expiresOn: '', team: false, ...first, ...(category && { category }) }}
      derive={(patch) => {
        if (patch.about) { setKind(patch.about); return { record: '', team: false, ...startWith(patch.about, info) }; }
        if (patch.category) { const c = (info.categories[kind] || []).find((x) => x.key === patch.category); return c ? { pay: c.pay, prices: c.prices, ...(c.prices && { team: false }) } : {}; }
        return {};
      }}
      onClose={onClose}
      onSave={save}
      sections={(form) => [{ fields: [
        { name: 'files', wide: true, render: (f, set) => <FilePick multiple value={f.files} onChange={(files) => set({ files })} label="Choose files, or drop them here" /> },
        !about && { name: 'about', label: 'What is it about', wide: true, options: info.uploads.map((k) => [k, ABOUT[k]]) },
        !record && form.about !== 'none' && { name: 'record', label: form.about === 'employee' ? 'Employee' : 'Project', required: true, wide: true, options: [['', records[form.about] ? 'Choose' : 'Loading…'], ...(records[form.about] || []).map((r) => [r._id, r.detail ? `${r.label} (${r.detail})` : r.label])] },
        ...detailFields(form.about, info, form),
        form.files.length < 2 && { name: 'name', label: 'Name', wide: true, optional: true, maxLength: 140, placeholder: form.files[0]?.name.replace(/\.[^.]+$/, '') || 'The name of the file' },
      ].filter(Boolean) }]}
    />,
    document.body,
  );
}
