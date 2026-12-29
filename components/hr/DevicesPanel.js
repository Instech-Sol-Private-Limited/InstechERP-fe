'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { attendanceDevicesAPI, deviceEventsUrl, employeesAPI } from '../../lib/api';
import { errorText, formatMoment } from '../../lib/people';
import { useConfirm } from '../Confirm';
import RecordForm from '../RecordForm';
import { Card, DataTable, Empty, IconButton, LoadError, Loading, PageHeader } from '../ui';

function Setup({ device, onClose }) {
  const url = new URL(deviceEventsUrl(device.key));
  const secure = url.protocol === 'https:';
  const values = [
    ['Server address', url.hostname],
    ['URL', url.pathname],
    ['Port', url.port || (secure ? '443' : '80')],
    ['Protocol', secure ? 'HTTPS' : 'HTTP'],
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
    <Card title={`Connect ${device.name}`} description="The URL is only shown now. Anyone who has it can send punches, so keep it private">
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

export default function DevicesPanel() {
  const confirm = useConfirm();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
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
  const create = async (form) => {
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
  const add = <button type="button" onClick={() => setAdding(true)} className="btn-primary"><Plus size={16} strokeWidth={1.5} /> Add device</button>;

  return (
    <>
      <PageHeader title="Attendance devices" description="Hikvision devices that send punches to the ERP. They keep working with Hik-Connect as before" actions={add} />
      {adding && <RecordForm title="Add device" submitLabel="Add device" initial={{ name: '' }} sections={[{ fields: [{ name: 'name', label: 'Device name', required: true, maxLength: 60, wide: true, placeholder: 'Main entrance', hint: 'You get the address to enter on the device next' }] }]} onSave={create} onClose={() => setAdding(false)} />}
      {failed ? (
        <LoadError what="attendance devices" onRetry={load} />
      ) : (
        <div className="space-y-6">
          {setup && <Setup device={setup} onClose={() => setSetup(null)} />}
          <Card flush>
            {!data ? (
              <Loading />
            ) : !data.devices.length ? (
              <Empty title="No devices yet" action={add}>Until you add one, employees check in from their portal.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {data.devices.map((d) => (
                  <li key={d._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div>
                      <p className="font-medium">{d.name}</p>
                      <p className="text-ink-2">{d.lastSeenAt ? `Last heard from ${formatMoment(d.lastSeenAt)}` : 'Not connected yet'}</p>
                      <p className="text-[13px] text-ink-3">{d.lastPunchAt ? `Last punch ${formatMoment(d.lastPunchAt)}` : 'No punches yet'}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" disabled={saving} onClick={() => replaceKey(d)} className="btn-quiet btn-sm"><KeyRound size={16} strokeWidth={1.5} /> New address</button>
                      <IconButton icon={Trash2} label={`Remove ${d.name}`} disabled={saving} onClick={() => remove(d)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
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
