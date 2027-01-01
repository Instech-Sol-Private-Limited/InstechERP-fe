'use client';

import { useState } from 'react';
import { FileSpreadsheet, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { dataAPI } from '../../lib/api';
import { errorText, localToday } from '../../lib/people';
import { saveTable } from '../../lib/sheets';
import { Field } from '../RecordForm';
import SidePanel from '../SidePanel';

export async function downloadRequest(request, kind) {
  const { columns, rows, fileName } = (await dataAPI.file(request._id)).data.data;
  const name = fileName.replace(/\.csv$/i, '') || `${request.label} ${localToday()}`;
  const made = await saveTable(name, { headers: columns.map((c) => c.label), rows }, kind);
  if (made !== kind) toast('A text in it is too long for Excel, so it is a CSV.');
}

// Chooses the days, and what it is for when somebody else has to say yes.
export default function ExportPanel({ set, direct, onClose, onAsked }) {
  const [form, setForm] = useState({ from: '', to: '', note: '' });
  const [busy, setBusy] = useState(false);
  const change = (patch) => setForm((f) => ({ ...f, ...patch }));
  const go = async (kind) => {
    setBusy(true);
    try {
      const { data } = await dataAPI.export({ set: set.key, ...form });
      if (direct) await downloadRequest(data.data, kind);
      onClose();
      onAsked(direct);
    } catch (err) {
      toast.error(errorText(err, 'Could not export. Please try again.'));
      setBusy(false);
    }
  };
  const headings = set.columns.map((c) => c.label).join(', ');
  return (
    <SidePanel
      title={`Export ${set.label}`}
      onClose={onClose}
      footer={direct ? (
        <>
          <button type="button" disabled={busy} onClick={() => go('csv')} className="btn-secondary">CSV</button>
          <button type="button" disabled={busy} onClick={() => go('xlsx')} className="btn-primary"><FileSpreadsheet size={16} strokeWidth={1.5} /> {busy ? 'Preparing…' : 'Download Excel'}</button>
        </>
      ) : <button type="button" disabled={busy} onClick={() => go()} className="btn-primary"><Send size={16} strokeWidth={1.5} /> {busy ? 'Asking…' : 'Ask for approval'}</button>}
    >
      <div className="space-y-5">
        {set.days && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From" optional><input type="date" className="input" value={form.from} max={form.to || undefined} onChange={(e) => change({ from: e.target.value })} /></Field>
            <Field label="Until" optional hint="Leave both empty for everything"><input type="date" className="input" value={form.to} min={form.from || undefined} onChange={(e) => change({ to: e.target.value })} /></Field>
          </div>
        )}
        {!direct && <Field label="What is it for?" optional><textarea className="input" maxLength={500} value={form.note} onChange={(e) => change({ note: e.target.value })} /></Field>}
        {!direct && <p className="text-ink-2">The Operations Manager or the Super Admin has to say yes. You get a message, and can then download it for 7 days.</p>}
        <div>
          <p className="text-[13px] text-ink-3">What is in it</p>
          <p className="mt-1 text-ink-2">{headings}</p>
        </div>
      </div>
    </SidePanel>
  );
}
