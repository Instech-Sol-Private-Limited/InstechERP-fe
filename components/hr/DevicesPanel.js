'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, KeyRound, Trash2 } from 'lucide-react';
import { attendanceDevicesAPI, deviceEventsUrl, employeesAPI } from '../../lib/api';
import { errorText, formatMoment } from '../../lib/people';

const PANEL = 'bg-erp-panel border border-slate-300 card';
const INPUT = 'input-base bg-erp-panel border border-slate-300';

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
      toast.error('Could not copy. Select the text instead.');
    }
  };
  return (
    <div className={`${PANEL} p-5 md:p-6 space-y-4`}>
      <div>
        <h2 className="font-semibold text-slate-950">Connect {device.name}</h2>
        <p className="text-sm text-slate-600 mt-1">On the same network as the device, open its IP address in a browser and sign in as its admin. Go to Configuration, Network, Network Service, HTTP(S), find HTTP Listening, and enter these values. The URL is only shown now, and anyone who has it can send punches, so keep it private.</p>
      </div>
      <dl className="space-y-2 text-sm">
        {values.map(([label, value]) => (
          <div key={label} className="flex items-center gap-3">
            <dt className="text-slate-500 w-32 shrink-0">{label}</dt>
            <dd className="font-mono text-slate-950 break-all">{value}</dd>
            <button type="button" aria-label={`Copy ${label}`} onClick={() => copy(value)} className="btn-ghost px-2 py-1"><Copy size={13} /></button>
          </div>
        ))}
      </dl>
      <p className="text-sm text-slate-600">If the device offers a format, choose JSON. Then scan once: the person appears below within a few seconds.</p>
      <button onClick={onClose} className="btn-primary">Done</button>
    </div>
  );
}

export default function DevicesPanel() {
  const [devices, setDevices] = useState(null);
  const [people, setPeople] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [name, setName] = useState('');
  const [setup, setSetup] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, u, e] = await Promise.all([attendanceDevicesAPI.list(), attendanceDevicesAPI.unmatched(), employeesAPI.list({ status: 'active' })]);
      setDevices(d.data.data);
      setPeople(u.data.data);
      setEmployees(e.data.data);
    } catch (err) {
      setDevices((current) => current || []);
      toast.error(errorText(err, 'Could not load attendance devices'));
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
  const add = async (e) => {
    e.preventDefault();
    const device = await run(() => attendanceDevicesAPI.create({ name }), 'Device added');
    if (!device) return;
    setSetup(device);
    setName('');
  };
  const replaceKey = async (d) => {
    if (!confirm(`Make a new address for ${d.name}? It stops sending punches until you enter the new address on the device.`)) return;
    const device = await run(() => attendanceDevicesAPI.newKey(d._id), 'New address ready');
    if (device) setSetup(device);
  };
  const remove = (d) => {
    if (confirm(`Remove ${d.name}? Its new punches will no longer reach the ERP. Attendance already recorded stays.`)) run(() => attendanceDevicesAPI.delete(d._id), 'Device removed');
  };
  const free = employees.filter((e) => !e.deviceUserId);

  return (
    <div className="space-y-6">
      {setup && <Setup device={setup} onClose={() => setSetup(null)} />}
      <div className={`${PANEL} p-5 md:p-6`}>
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h2 className="font-semibold text-slate-950">Attendance devices</h2>
            <p className="text-sm text-slate-500">Hikvision devices that send punches to the ERP. They keep working with Hik-Connect as before.</p>
          </div>
          <form onSubmit={add} className="flex items-end gap-2">
            <div>
              <label className="label" htmlFor="device-name">Device name</label>
              <input id="device-name" required maxLength={60} placeholder="Main entrance" className={INPUT} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <button disabled={saving} className="btn-primary whitespace-nowrap">Add device</button>
          </form>
        </div>
        {!devices ? (
          <p className="text-sm text-slate-500 py-6 text-center">Loading…</p>
        ) : !devices.length ? (
          <p className="text-sm text-slate-500 py-6 text-center">No devices yet. Until you add one, employees check in from their portal.</p>
        ) : (
          <ul className="divide-y divide-slate-200 mt-4">
            {devices.map((d) => (
              <li key={d._id} className="py-4 flex items-center justify-between gap-4 flex-wrap text-sm">
                <div>
                  <p className="font-semibold text-slate-950">{d.name}</p>
                  <p className="text-slate-500">{d.lastSeenAt ? `Last heard from ${formatMoment(d.lastSeenAt)}` : 'Not connected yet'}</p>
                  <p className="text-slate-500">{d.lastPunchAt ? `Last punch ${formatMoment(d.lastPunchAt)}` : 'No punches yet'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button disabled={saving} onClick={() => replaceKey(d)} className="btn-ghost py-2 text-xs flex items-center gap-2"><KeyRound size={14} /> New address</button>
                  <button aria-label={`Remove ${d.name}`} disabled={saving} onClick={() => remove(d)} className="btn-danger"><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!!people.length && (
        <div className={`${PANEL} overflow-hidden`}>
          <div className="p-5">
            <h2 className="font-semibold text-slate-950">People to match</h2>
            <p className="text-sm text-slate-500">These people have punched but are not linked to an employee. Their earlier punches are added once you choose who they are.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr><th className="th">Name on device</th><th className="th">Device ID</th><th className="th">Last punch</th><th className="th">Employee</th></tr></thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.personId} className="border-b border-slate-100">
                    <td className="td font-semibold text-slate-950">{p.personName || '—'}</td>
                    <td className="td">{p.personId}</td>
                    <td className="td whitespace-nowrap">{formatMoment(p.lastPunchAt)}</td>
                    <td className="td">
                      <select aria-label={`Employee for device ID ${p.personId}`} disabled={saving} value="" onChange={(ev) => run(() => employeesAPI.update(ev.target.value, { deviceUserId: p.personId }), 'Employee matched')} className={`${INPUT} min-w-[180px]`}>
                        <option value="" disabled>Choose employee</option>
                        {free.map((e) => <option key={e._id} value={e._id}>{e.employeeName}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
