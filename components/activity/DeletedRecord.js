'use client';

import { useEffect, useState } from 'react';
import { activityAPI } from '../../lib/api';
import SidePanel from '../SidePanel';
import { LoadError, Loading } from '../ui';
import { Facts, when } from './parts';

// Everything that was in a deleted record. It can only be read.
export default function DeletedRecord({ model, id, onClose }) {
  const [record, setRecord] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    activityAPI.deleted(model, id).then((res) => setRecord(res.data.data)).catch(() => setFailed(true));
  };
  useEffect(load, [model, id]);
  return (
    <SidePanel label={record ? `Deleted ${record.kind}` : 'Deleted record'} title={record ? record.label || record.kind : 'Deleted record'} onClose={onClose}>
      {failed ? <LoadError what="this record" onRetry={load} /> : !record ? <Loading /> : (
        <div className="space-y-6">
          <p className="rounded-lg bg-bad-tint px-4 py-3 text-bad">{record.kind}, deleted{record.deletedBy && ` by ${record.deletedBy}`} on {when(record.deletedAt)}. Only the Super Admin and the Operations Manager can still see it.</p>
          <Facts rows={[...record.fields.map((f) => [f.field, f.text]), ['Added on', record.createdAt && when(record.createdAt)]]} />
        </div>
      )}
    </SidePanel>
  );
}
