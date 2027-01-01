'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RotateCcw } from 'lucide-react';
import { activityAPI } from '../../lib/api';
import { errorText } from '../../lib/people';
import { useConfirm } from '../Confirm';
import SidePanel from '../SidePanel';
import { LoadError, Loading } from '../ui';
import { Facts, when } from './parts';

const listOf = (along) => along.map(({ kind, count }) => `${kind} (${count})`).join(', ');

// Everything that was in a deleted record. It can only be read, or brought back.
export default function DeletedRecord({ model, id, onRestored, onClose }) {
  const [record, setRecord] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(null);
  const confirm = useConfirm();
  const load = () => {
    setFailed(false);
    activityAPI.deleted(model, id).then((res) => setRecord(res.data.data)).catch(() => setFailed(true));
  };
  useEffect(load, [model, id]);
  const name = record && (record.label || record.kind);

  const restore = async (leave) => {
    const along = record.along.length ? ` This was deleted along with it and comes back too: ${listOf(record.along)}.` : '';
    if (!(await confirm({ title: `Restore ${name}?`, body: `Everybody who could see it before will see it again.${along}`, action: 'Restore', danger: false }))) return;
    setBusy(true);
    try {
      const { data } = (await activityAPI.restore(model, id)).data;
      toast.success(`${name} is restored`);
      onRestored();
      if (data.left.length) setLeft(data.left);
      else leave();
    } catch (err) {
      toast.error(errorText(err, 'Could not restore this record'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel
      label={record ? `Deleted ${record.kind}` : 'Deleted record'}
      title={name || 'Deleted record'}
      footer={record && !left && ((leave) => <button type="button" disabled={busy} onClick={() => restore(leave)} className="btn-primary"><RotateCcw size={16} strokeWidth={1.75} /> {busy ? 'Restoring' : 'Restore'}</button>)}
      onClose={onClose}
    >
      {failed ? <LoadError what="this record" onRetry={load} /> : !record ? <Loading /> : left ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">{name} is restored, but not everything could come back with it.</p>
          <Facts rows={left.map((l) => [l.name, l.why])} />
        </div>
      ) : (
        <div className="space-y-6">
          <p className="rounded-lg bg-bad-tint px-4 py-3 text-bad">{record.kind}, deleted{record.deletedBy && ` by ${record.deletedBy}`} on {when(record.deletedAt)}. Only the Super Admin and the Operations Manager can still see it.</p>
          <Facts rows={[...record.fields.map((f) => [f.field, f.text]), ['Added on', record.createdAt && when(record.createdAt)], ['Deleted with it', listOf(record.along)]]} />
        </div>
      )}
    </SidePanel>
  );
}
