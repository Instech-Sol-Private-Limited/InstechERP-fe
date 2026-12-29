'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Download, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { attendanceDevicesAPI, deviceEventsUrl, employeesAPI } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import { hasFullAccess } from '../../lib/roles';
import { errorText, formatMoment } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Badge, Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader } from '../ui';

function Setup({ device, onClose }) {
  const address = deviceEventsUrl(device.key);
  const url = new URL(address);
  const secure = url.protocol === 'https:';
  const values = [
    ['Server address', url.hostname],
    ['URL', url.pathname],
    ['Port', url.port || (secure ? '443' : '80')],
    ['Protocol', secure ? 'HTTPS' : 'HTTP'],
    ['Full address', address],
  ];
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy. Select the text instead');
    }
  };
  return (
    <Card title={`Connect ${device.name}`} description="The address is only shown now. Anyone who has it can send punches, so keep it private. The full address is for fetching stored records, below">
      <ol className="max-w-2xl list-decimal space-y-2 pl-5 text-ink-2">
        <li>On the same network as the device, open its IP address in a browser and sign in as its admin.</li>
        <li>Go to Configuration, Network, Network Service, HTTP(S), and find HTTP Listening.</li>
        <li>Enter the values below. If the device offers a format, choose JSON.</li>
        <li>Scan once. The person appears on this page within a few seconds.</li>
      </ol>
      <dl className="mt-5 divide-y divide-line rounded-lg border border-line">
        {values.map(([label, value]) => (
          <div key={label} className="flex items-center gap-3 px-4 py-2">
            <dt className="w-28 shrink-0 text-ink-3">{label}</dt>
            <dd className="min-w-0 flex-1 break-all font-medium">{value}</dd>
            <IconButton icon={Copy} label={`Copy ${label}`} onClick={() => copy(value)} />
          </div>
        ))}
      </dl>
      <div className="mt-5"><button type="button" onClick={onClose} className="btn-primary">Done</button></div>
    </Card>
  );
}

const Code = ({ children }) => <code className="break-all rounded bg-ink/5 px-1.5 py-0.5 text-[13px] text-ink">{children}</code>;

// The server cannot reach a device inside the office, so a small program there brings the records over.
function StoredRecords() {
  return (
    <Card
      title="Fetch the records stored on a device"
      description="Brings in earlier attendance, and any scans the ERP missed. They then show in timesheets and monthly summaries"
      action={<a href="/attendance-sync.mjs" download className="btn-secondary"><Download size={16} strokeWidth={1.5} /> Download sync program</a>}
    >
      <ol className="max-w-2xl list-decimal space-y-2 pl-5 text-ink-2">
        <li>Use a computer on the same network as the device, with Node.js 18 or newer.</li>
        <li>In the folder with the program, run <Code>node attendance-sync.mjs</Code></li>
        <li>Enter the full address you got when you added the device here, then the device&apos;s IP address, its admin user name and its password. The password only goes to the device.</li>
        <li>To keep fetching while that computer is on, run <Code>node attendance-sync.mjs --every 15</Code>. This also works for a device without HTTP Listening.</li>
      </ol>
      <p className="mt-4 text-[13px] text-ink-3">If you no longer have the full address, choose New address on the device above. Then update HTTP Listening on the device too, if you use it.</p>
    </Card>
  );
}

export default function DevicesPanel() {
  const confirm = useConfirm();
  const canSetUp = hasFullAccess(useAuth().user); // HR only matches people to the devices
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const [setup, setSetup] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [d, u, e] = await Promise.all([attendanceDevicesAPI.list(), attendanceDevicesAPI.unmatched(), employeesAPI.list({ status: 'active' })]);
      setData({ devices: d.data.data, people: u.data.data, free: e.data.data.filter((x) => !x.deviceUserId) });
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (call, message) => {
    setSaving(true);
    try {
      const res = await call();
      toast.success(message);
      await load();
      return res.data.data;
    } catch (err) {
      toast.error(errorText(err, 'Could not save'));
      return null;
    } finally {
      setSaving(false);
    }
  };
  const save = async (form) => {
    if (editing._id) {
      await attendanceDevicesAPI.update(editing._id, form);
      toast.success('Device saved');
      load();
      return;
    }
    const res = await attendanceDevicesAPI.create(form);
    toast.success('Device added');
    setSetup(res.data.data);
    load();
  };
  const replaceKey = async (d) => {
    if (!(await confirm({ title: `Make a new address for ${d.name}?`, body: 'It stops sending punches until you enter the new address on the device.', action: 'Make new address' }))) return;
    const device = await run(() => attendanceDevicesAPI.newKey(d._id), 'New address ready');
    if (device) setSetup(device);
  };
  const remove = async (d) => {
    if (await confirm({ title: `Remove ${d.name}?`, body: 'Its new punches no longer reach the ERP. Attendance already recorded stays.', action: 'Remove' })) run(() => attendanceDevicesAPI.delete(d._id), 'Device removed');
  };
  const add = canSetUp && <button type="button" onClick={() => setEditing({})} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add device</button>;

  return (
    <>
      <PageHeader title="Attendance devices" description="Hikvision devices that send punches to the ERP. They keep working with Hik-Connect as before" actions={add} />
      {editing && (
        <RecordForm
          title={editing._id ? `Edit ${editing.name}` : 'Add device'}
          submitLabel={editing._id ? 'Save changes' : 'Add device'}
          initial={{ name: editing.name || '', location: editing.location || '', active: editing.active !== false }}
          sections={[{ fields: [
            { name: 'name', label: 'Device name', required: true, maxLength: 60, wide: true, placeholder: 'Main entrance', hint: editing._id ? undefined : 'You get the address to enter on the device next' },
            { name: 'location', label: 'Where it is', optional: true, maxLength: 120, wide: true, placeholder: 'Ground floor, next to the reception' },
            editing._id && { name: 'active', wide: true, render: (form, set) => <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-0.5" checked={form.active} onChange={(e) => set({ active: e.target.checked })} /><span>Use this device<span className="block text-[13px] text-ink-3">When it is off, the ERP refuses its punches</span></span></label> },
          ] }]}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
      {failed ? (
        <LoadError what="attendance devices" onRetry={load} />
      ) : (
        <div className="space-y-6">
          {setup && <Setup device={setup} onClose={() => setSetup(null)} />}
          <Card flush>
            {!data ? (
              <Loading />
            ) : !data.devices.length ? (
              <Empty title="No devices yet" action={add}>Until there is one, employees check in from their portal.{!canSetUp && ' The Operations Manager or the Super Admin adds devices.'}</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {data.devices.map((d) => (
                  <li key={d._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div>
                      <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{d.name}</span>{d.active === false && <Badge tone="warn">Turned off</Badge>}</p>
                      {d.location && <p className="text-ink-2">{d.location}</p>}
                      <p className="text-ink-2">{d.lastSeenAt ? `Last heard from ${formatMoment(d.lastSeenAt)}` : 'Not connected yet'}</p>
                      <p className="text-[13px] text-ink-3">{d.lastPunchAt ? `Last punch ${formatMoment(d.lastPunchAt)}` : 'No punches yet'}{d.syncedUntil && `. Stored records fetched ${formatMoment(d.syncedUntil)}`}</p>
                    </div>
                    {canSetUp && <div className="flex items-center gap-1">
                      <button type="button" disabled={saving} onClick={() => replaceKey(d)} className="btn-quiet btn-sm"><KeyRound size={16} strokeWidth={1.5} /> New address</button>
                      <IconButton icon={Pencil} label={`Edit ${d.name}`} disabled={saving} onClick={() => setEditing(d)} />
                      <IconButton icon={Trash2} label={`Remove ${d.name}`} disabled={saving} onClick={() => remove(d)} />
                    </div>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {canSetUp && !!data?.devices.length && <StoredRecords />}
          {!!data?.people.length && (
            <Card title="People to match" description="They punched but are not linked to an employee. Earlier punches are added once you choose who they are" flush>
              <DataTable
                label="People to match"
                rows={data.people}
                rowKey={(p) => p.personId}
                columns={[
                  { label: 'Name on device', cell: (p) => <span className="font-medium">{p.personName || '—'}</span> },
                  { label: 'Device ID', cell: (p) => p.personId },
                  { label: 'Last punch', cell: (p) => <span className="whitespace-nowrap">{formatMoment(p.lastPunchAt)}</span> },
                  {
                    label: 'Employee',
                    cell: (p) => (
                      <select aria-label={`Employee for device ID ${p.personId}`} disabled={saving} value="" onChange={(ev) => run(() => employeesAPI.update(ev.target.value, { deviceUserId: p.personId }), 'Employee matched')} className="input w-48">
                        <option value="" disabled>Choose employee</option>
                        {data.free.map((e) => <option key={e._id} value={e._id}>{e.employeeName}</option>)}
                      </select>
                    ),
                  },
                ]}
              />
            </Card>
          )}
        </div>
      )}
    </>
  );
}
