'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { holidaysAPI } from '../../lib/api';
import { errorText, formatRange, localToday } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading } from '../ui';

const thisYear = () => Number(localToday().slice(0, 4));

export default function HolidaysPanel() {
  const confirm = useConfirm();
  const [year, setYear] = useState(thisYear());
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows((await holidaysAPI.list({ year })).data.data);
    } catch {
      setFailed(true);
    }
  }, [year]);
  useEffect(() => {
    load();
  }, [load]);

  const save = async ({ _id, name, startDate, endDate, confirmed }) => {
    const data = { name, startDate, endDate: endDate || startDate, confirmed: String(confirmed) !== 'false' };
    await (_id ? holidaysAPI.update(_id, data) : holidaysAPI.create(data));
    toast.success(_id ? 'Holiday updated' : 'Holiday added');
    load();
  };
  const remove = async (h) => {
    if (!(await confirm({ title: `Delete ${h.name}?`, body: 'These days become normal working days again.' }))) return;
    try {
      await holidaysAPI.delete(h._id);
      toast.success('Holiday deleted');
      load();
    } catch (err) {
      toast.error(errorText(err, 'Could not delete the holiday'));
    }
  };

  if (failed) return <LoadError what="the holidays" onRetry={load} />;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <select aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))} className="input w-28">
          {[-1, 0, 1].map((by) => <option key={by} value={thisYear() + by}>{thisYear() + by}</option>)}
        </select>
        <button type="button" onClick={() => setEditing({ name: '', startDate: '', endDate: '', confirmed: true })} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add holiday</button>
      </div>
      {editing && (
        <RecordForm
          title={editing._id ? `Edit ${editing.name}` : 'Add holiday'}
          submitLabel={editing._id ? 'Save changes' : 'Add holiday'}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={save}
          sections={(form) => [{
            fields: [
              { name: 'name', label: 'Name', required: true, maxLength: 80, wide: true, placeholder: 'Eid ul-Fitr' },
              { name: 'startDate', label: 'First day', type: 'date', required: true },
              { name: 'endDate', label: 'Last day', type: 'date', min: form.startDate || undefined, optional: true, hint: 'Empty for one day' },
              { name: 'confirmed', label: 'Date', wide: true, options: [['true', 'Certain'], ['false', 'Expected, depends on the moon']] },
            ],
          }]}
        />
      )}
      <Card flush>
        {!rows ? <Loading /> : (
          <DataTable
            label={`Holidays in ${year}`}
            rows={rows}
            columns={[
              { label: 'Holiday', cell: (h) => <span className="font-medium">{h.name}</span> },
              { label: 'Days', cell: (h) => formatRange(h.startDate, h.endDate) },
              { label: 'Date', cell: (h) => (h.confirmed === false ? <Badge tone="warn" dot>To be confirmed</Badge> : 'Certain') },
            ]}
            actions={(h) => (
              <>
                <IconButton icon={Pencil} label={`Edit ${h.name}`} onClick={() => setEditing(h)} />
                <IconButton icon={Trash2} label={`Delete ${h.name}`} onClick={() => remove(h)} />
              </>
            )}
            empty={<Empty title={`No holidays in ${year}`}>Nobody counts as late or absent on a holiday, and it is not taken off their leave.</Empty>}
          />
        )}
      </Card>
    </>
  );
}
