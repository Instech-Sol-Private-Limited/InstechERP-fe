'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ExternalLink, LocateFixed } from 'lucide-react';
import { attendanceAPI } from '../../lib/api';
import { currentPosition, locationAvailable } from '../../lib/location';
import { errorText } from '../../lib/people';
import { Field } from '../RecordForm';
import { Card, LoadError, Loading } from '../ui';

// "31.5204, 74.3587", the way Google Maps copies a place.
function readPlace(text) {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (!match) return null;
  const [latitude, longitude] = [Number(match[1]), Number(match[2])];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export default function OfficeLocation({ canEdit }) {
  const [form, setForm] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [secure, setSecure] = useState(true);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { officeOnly, latitude, longitude, radius } = (await attendanceAPI.office()).data.data;
      setForm({ officeOnly, radius, place: latitude === null ? '' : `${latitude}, ${longitude}` });
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    setSecure(locationAvailable());
    load();
  }, [load]);

  const useHere = async () => {
    setBusy(true);
    try {
      const { latitude, longitude, accuracy } = await currentPosition();
      set({ place: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` });
      if (accuracy > 100) toast(`This position may be off by ${Math.round(accuracy)} m. Check it on the map before you save`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  const save = async (e) => {
    e.preventDefault();
    const place = readPlace(form.place);
    if (form.place.trim() && !place) return toast.error('Enter the location as two numbers, such as 31.5204, 74.3587');
    if (form.officeOnly && !place) return toast.error('Set the office location first');
    setBusy(true);
    try {
      await attendanceAPI.saveOffice({ officeOnly: form.officeOnly, radius: Number(form.radius), latitude: place?.latitude ?? null, longitude: place?.longitude ?? null });
      toast.success('Office location saved');
      await load();
    } catch (err) {
      toast.error(errorText(err, 'Could not save the office location'));
    } finally {
      setBusy(false);
    }
  };

  if (failed) return <LoadError what="the office location" onRetry={load} />;
  if (!form) return <Card flush><Loading /></Card>;
  const place = readPlace(form.place);
  return (
    <div className="max-w-2xl space-y-4">
      {!secure && <p className="rounded-lg bg-warn-tint px-4 py-3 text-warn">The ERP is not opened with https, so browsers will not share anyone&apos;s location. Set up https before you turn this on, or nobody can check in from the portal.</p>}
      <Card title="Office location" description="Used only when someone checks in or out from the portal. Their position is compared with the office and not saved">
        <form onSubmit={save}>
          <fieldset disabled={!canEdit || busy} className="space-y-5">
            <label className="flex items-start gap-2.5">
              <input type="checkbox" className="mt-1" checked={form.officeOnly} onChange={(e) => set({ officeOnly: e.target.checked })} />
              <span>Allow portal check-in and check-out only at the office<span className="block text-[13px] text-ink-3">People marked as working remotely can still use it from anywhere. Change that under Employees</span></span>
            </label>
            <Field label="Location" hint="In Google Maps, right-click the office and choose the numbers at the top to copy them, then paste them here">
              <input className="input" inputMode="text" placeholder="31.5204, 74.3587" value={form.place} onChange={(e) => set({ place: e.target.value })} />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={useHere} disabled={!secure} className="btn-secondary btn-sm"><LocateFixed size={16} strokeWidth={1.5} /> I am at the office now</button>
              {place && <a href={`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`} target="_blank" rel="noreferrer" className="btn-quiet btn-sm"><ExternalLink size={16} strokeWidth={1.5} /> Check on the map</a>}
            </div>
            <Field label="Allowed distance (metres)" hint="150 suits most offices. Phones indoors can be off by some tens of metres">
              <input type="number" required min={30} max={5000} step={10} className="input sm:w-40" value={form.radius} onChange={(e) => set({ radius: e.target.value })} />
            </Field>
            {canEdit ? <button className="btn-primary">Save</button> : <p className="text-[13px] text-ink-3">HR or the Super Admin can change this.</p>}
          </fieldset>
        </form>
      </Card>
    </div>
  );
}
