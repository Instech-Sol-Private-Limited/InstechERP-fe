'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { projectsAPI } from '../../../../lib/api';
import { useAuth } from '../../../../contexts/AuthContext';
import { canManageProjects } from '../../../../lib/roles';
import { errorText, localToday } from '../../../../lib/people';
import { CURRENCIES, PLATFORMS, PRIORITIES, PROJECT_STATUSES, PROJECT_TYPES } from '../../../../lib/projects';
import { FieldGrid } from '../../../../components/RecordForm';
import { Card, PageHeader } from '../../../../components/ui';
import ManagerPicker from '../../../../components/ManagerPicker';

const FEES = { upwork: '10', fiverr: '20', direct: '0', other: '0' };
const blank = () => ({
  name: '', description: '', platform: 'upwork', currency: 'USD', type: 'hourly', hourlyRate: '', fixedAmount: '', clientName: '', clientEmail: '',
  priority: 'medium', serviceFeePercent: '10', taxPercent: '0', deadline: '', tags: '', startDate: localToday(), status: 'active', projectManagers: [],
});

export default function NewProjectPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [managers, setManagers] = useState([]);
  const [form, setForm] = useState(blank);
  useEffect(() => {
    if (user && !canManageProjects(user)) router.replace('/dashboard/projects');
  }, [user, router]);
  useEffect(() => {
    projectsAPI.projectManagers().then((res) => setManagers(res.data.data || [])).catch(() => setManagers([]));
  }, []);

  // The platform decides the usual currency and fee; both stay editable.
  const set = (patch) =>
    setForm((f) => ({ ...f, ...patch, ...(patch.platform && { currency: ['upwork', 'fiverr'].includes(patch.platform) ? 'USD' : 'PKR', serviceFeePercent: FEES[patch.platform] }) }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) };
      delete payload[form.type === 'hourly' ? 'fixedAmount' : 'hourlyRate'];
      const res = await projectsAPI.create(payload);
      toast.success('Project created');
      router.push(`/dashboard/projects/${res.data.data._id}`);
    } catch (err) {
      toast.error(errorText(err, 'Could not create the project'));
      setSaving(false);
    }
  };
  const price = form.type === 'hourly'
    ? { name: 'hourlyRate', label: `Hourly rate (${form.currency})`, type: 'number', required: true, placeholder: '20' }
    : { name: 'fixedAmount', label: `Fixed amount (${form.currency})`, type: 'number', required: true, placeholder: '500' };
  const grid = (fields) => <FieldGrid form={form} set={set} fields={fields} />;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New project" back={{ href: '/dashboard/projects', label: 'Projects' }} />
      <form onSubmit={submit} className="space-y-6">
        <Card title="Project and client">
          {grid([
            { name: 'name', label: 'Project name', required: true, wide: true, maxLength: 100, placeholder: 'Clinic booking app' },
            { name: 'clientName', label: 'Client name', optional: true },
            { name: 'clientEmail', label: 'Client email', type: 'email', optional: true },
            { name: 'description', label: 'Description', type: 'textarea', wide: true, optional: true, maxLength: 1000 },
            { name: 'tags', label: 'Tags', wide: true, optional: true, hint: 'Separate with commas, for example React, Shopify' },
          ])}
        </Card>
        <Card title="Price">
          {grid([
            { name: 'platform', label: 'Where it came from', options: PLATFORMS },
            { name: 'currency', label: 'Currency', options: CURRENCIES },
            { name: 'type', label: 'How it is billed', options: PROJECT_TYPES },
            price,
            { name: 'serviceFeePercent', label: 'Platform fee, %', type: 'number', max: 100, hint: 'Filled in from the platform; change it if yours differs' },
            { name: 'taxPercent', label: 'Tax, %', type: 'number', max: 100 },
          ])}
        </Card>
        <Card title="Schedule">
          {grid([
            { name: 'startDate', label: 'Start date', type: 'date' },
            { name: 'deadline', label: 'Deadline', type: 'date', optional: true },
            { name: 'priority', label: 'Priority', options: PRIORITIES },
            { name: 'status', label: 'Status', options: PROJECT_STATUSES },
          ])}
        </Card>
        <Card title="Project managers" description="They see this project, but never its price or payments">
          <ManagerPicker managers={managers} value={form.projectManagers} onChange={(projectManagers) => set({ projectManagers })} />
        </Card>
        <div className="flex justify-end gap-2">
          <Link href="/dashboard/projects" className="btn-secondary">Cancel</Link>
          <button disabled={saving} className="btn-primary">{saving ? 'Creating…' : 'Create project'}</button>
        </div>
      </form>
    </div>
  );
}
