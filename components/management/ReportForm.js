'use client';

import { useEffect, useState } from 'react';
import { managementAPI } from '../../lib/api';
import { ACROSS_KINDS, UP_KINDS } from '../../lib/management';
import RecordForm from '../RecordForm';
import Figures from './Figures';

// The numbers are looked up by the ERP, so a weekly update starts with them.
function MyFigures({ on, onChange }) {
  const [figures, setFigures] = useState(null);
  useEffect(() => {
    managementAPI.figures().then((res) => setFigures(res.data.data)).catch(() => setFigures([]));
  }, []);
  if (!figures?.length) return null;
  return (
    <div className="rounded-lg border border-line">
      <label className="flex cursor-pointer items-center gap-2.5 px-4 py-3"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} /> Send my numbers with it</label>
      {on && <div className="border-t border-line px-4 py-3"><Figures rows={figures} /></div>}
    </div>
  );
}

const PLACEHOLDERS = { problem: 'What is wrong, and what you need', decision: 'What has to be decided, and what you suggest', update: 'What went well, what is next', request: 'What you need, and what for', note: 'What they should know' };

export default function ReportForm({ from, run, onClose }) {
  const { receivers, managers, projects, today } = from;
  const up = receivers.filter((r) => r.up);
  const first = (up.find((r) => !r.empty) || up[0] || receivers[0]).role;
  const kindsFor = (to) => (receivers.find((r) => r.role === to)?.up ? UP_KINDS : ACROSS_KINDS);
  const covered = (to) => receivers.find((r) => r.role === to)?.empty;
  return (
    <RecordForm
      title={up.length ? 'New report or request' : 'New request'}
      submitLabel="Send"
      initial={{ to: first, person: '', kind: kindsFor(first)[0][0], title: '', text: '', project: '', due: '', figures: true }}
      derive={(patch, f) => (patch.to && !kindsFor(patch.to).some(([k]) => k === f.kind) ? { kind: kindsFor(patch.to)[0][0] } : null)}
      onClose={onClose}
      onSave={(f) => run(() => managementAPI.create({ ...f, figures: f.kind === 'update' && f.figures, project: f.project || undefined, person: f.to === 'project_manager' ? f.person : undefined, due: f.due || undefined }), 'Sent')}
      sections={(f) => [{ fields: [
        {
          name: 'to', label: 'To', wide: f.to !== 'project_manager', options: receivers.map((r) => [r.role, r.name]),
          hint: f.to === 'superadmin' ? 'Only the Super Admin reads it' : covered(f.to) ? 'Nobody has this role yet, so it goes to the Super Admin' : undefined,
        },
        f.to === 'project_manager' && { name: 'person', label: 'Who', options: [['', 'All of them'], ...managers.map((m) => [m._id, m.name])] },
        { name: 'kind', label: 'What it is', wide: true, options: kindsFor(f.to) },
        { name: 'title', label: 'Title', required: true, wide: true, maxLength: 120 },
        { name: 'text', label: 'Message', type: 'textarea', required: f.kind !== 'update', optional: f.kind === 'update', wide: true, maxLength: 4000, placeholder: PLACEHOLDERS[f.kind], ai: {} },
        f.kind === 'update' && { name: 'figures', wide: true, render: (form, set) => <MyFigures on={form.figures} onChange={(figures) => set({ figures })} /> },
        projects.length > 0 && { name: 'project', label: 'Project', optional: true, wide: ['update', 'note'].includes(f.kind), options: [['', 'None in particular'], ...projects.map((p) => [p._id, p.name])] },
        !['update', 'note'].includes(f.kind) && { name: 'due', label: 'Answer needed by', type: 'date', optional: true, min: today, wide: !projects.length, hint: 'In two days if you leave it empty' },
      ].filter(Boolean) }]}
    />
  );
}
