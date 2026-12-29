'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { projectsAPI } from '../../../../lib/api';
import { useAuth } from '../../../../contexts/AuthContext';
import { canManageProjects } from '../../../../lib/roles';
import toast from 'react-hot-toast';
import { ArrowLeft, FolderPlus } from 'lucide-react';

export default function NewProjectPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (user && !canManageProjects(user)) router.replace('/dashboard/projects');
  }, [user, router]);
  const [managers, setManagers] = useState([]);
  const [form, setForm] = useState({
    name: '',
    description: '',
    platform: 'upwork',
    currency: 'USD',
    type: 'hourly',
    hourlyRate: '',
    fixedAmount: '',
    clientName: '',
    clientEmail: '',
    priority: 'medium',
    serviceFeePercent: '10',
    taxPercent: '0',
    deadline: '',
    tags: '',
    startDate: new Date().toISOString().slice(0, 10),
    status: 'active',
    projectManagers: [],
  });

  useEffect(() => {
    projectsAPI.projectManagers().then((res) => setManagers(res.data.data || [])).catch(() => setManagers([]));
  }, []);

  const handle = (e) => {
    const { name, value } = e.target;
    setForm((f) => {
      const next = { ...f, [name]: value };
      if (name === 'platform') next.currency = ['upwork', 'fiverr'].includes(value) ? 'USD' : 'PKR';
      return next;
    });
  };

  const toggleManager = (id) => {
    setForm((f) => ({
      ...f,
      projectManagers: f.projectManagers.includes(id) ? f.projectManagers.filter((pm) => pm !== id) : [...f.projectManagers, id],
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, tags: form.tags ? form.tags.split(',').map((t) => t.trim()).filter(Boolean) : [] };
      if (form.type === 'hourly') delete payload.fixedAmount;
      else delete payload.hourlyRate;
      const res = await projectsAPI.create(payload);
      toast.success('Project created!');
      router.push(`/dashboard/projects/${res.data.data._id}`);
    } catch (err) {
      const msg = err.response?.data?.errors?.[0]?.msg || err.response?.data?.message || 'Failed to create project.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <Link href="/dashboard/projects" className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-600 text-sm mb-4 transition-colors">
          <ArrowLeft size={15} /> Back to Projects
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center">
            <FolderPlus size={20} className="text-slate-700" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">New Project</h1>
            <p className="text-slate-500 text-sm">Add a new Upwork, Fiverr or direct project</p>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="bg-erp-panel card p-8">
        <form onSubmit={submit} className="space-y-6">
          {/* Basic info */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-200">Project Details</h3>
            <div>
              <label className="label">Project Name *</label>
              <input type="text" name="name" value={form.name} onChange={handle} placeholder="e.g. Canonical Data Base, Logo Design…" required className="input-base bg-erp-panel border border-slate-300" />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Client Name</label>
                <input type="text" name="clientName" value={form.clientName} onChange={handle} placeholder="Client or company name" className="input-base bg-erp-panel border border-slate-300" />
              </div>
              <div>
                <label className="label">Client Email</label>
                <input type="email" name="clientEmail" value={form.clientEmail} onChange={handle} placeholder="client@email.com" className="input-base bg-erp-panel border border-slate-300" />
              </div>
            </div>
            <div>
              <label className="label">Description</label>
              <textarea name="description" value={form.description} onChange={handle} placeholder="Brief description of the project…" rows={3} className="input-base resize-none bg-erp-panel border border-slate-300" />
            </div>
          </div>

          {/* Platform & Type */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-200">Platform & Type</h3>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Platform *</label>
                <select name="platform" value={form.platform} onChange={handle} required className="input-base bg-erp-panel border border-slate-300">
                  <option value="upwork">Upwork</option>
                  <option value="fiverr">Fiverr</option>
                  <option value="direct">Direct Client</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="label">Currency *</label>
                <select name="currency" value={form.currency} onChange={handle} required className="input-base bg-erp-panel border border-slate-300">
                  <option value="USD">USD — Upwork/Fiverr</option>
                  <option value="PKR">PKR — Pakistani Clients</option>
                </select>
              </div>
              <div>
                <label className="label">Project Type *</label>
                <select name="type" value={form.type} onChange={handle} required className="input-base bg-erp-panel border border-slate-300">
                  <option value="hourly">Hourly</option>
                  <option value="fixed">Fixed Price</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Priority</label>
                <select name="priority" value={form.priority} onChange={handle} className="input-base bg-erp-panel border border-slate-300">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="label">Platform Fee %</label>
                <input type="number" name="serviceFeePercent" value={form.serviceFeePercent} onChange={handle} min="0" max="100" step="0.01" className="input-base bg-erp-panel border border-slate-300" placeholder="Upwork 10, Fiverr 20" />
              </div>
              <div>
                <label className="label">Tax %</label>
                <input type="number" name="taxPercent" value={form.taxPercent} onChange={handle} min="0" max="100" step="0.01" className="input-base bg-erp-panel border border-slate-300" placeholder="e.g. 0, 5, 15" />
              </div>
              <div className="sm:col-span-3">
                <label className="label">Tags</label>
                <input type="text" name="tags" value={form.tags} onChange={handle} className="input-base bg-erp-panel border border-slate-300" placeholder="React, AI, Shopify" />
              </div>
            </div>

            {/* Conditional rate/amount */}
            {form.type === 'hourly' ? (
              <div>
                <label className="label">Hourly Rate ({form.currency}/hr) *</label>
                <input type="number" name="hourlyRate" value={form.hourlyRate} onChange={handle} placeholder="e.g. 20" min="0" step="0.01" required className="input-base bg-erp-panel border border-slate-300" />
              </div>
            ) : (
              <div>
                <label className="label">Fixed Amount ({form.currency}) *</label>
                <input type="number" name="fixedAmount" value={form.fixedAmount} onChange={handle} placeholder="e.g. 500" min="0" step="0.01" required className="input-base" />
              </div>
            )}
          </div>

          {/* Project Management */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-200">Project Management</h3>
            <div>
              <label className="label">Assigned Project Managers</label>
              <div className="grid sm:grid-cols-2 gap-3">
                {managers.map((pm) => (
                  <button type="button" key={pm._id} onClick={() => toggleManager(pm._id)} className={`text-left rounded-2xl border p-3 transition-all ${form.projectManagers.includes(pm._id) ? 'border-slate-950 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <p className="text-sm font-semibold text-slate-950">{pm.name}</p>
                    <p className="text-xs text-slate-500">{pm.email}</p>
                  </button>
                ))}
                {!managers.length && <p className="text-sm text-slate-500 sm:col-span-2">No Project Manager users found. Create one from Super Admin → Users.</p>}
              </div>
            </div>
          </div>

          {/* Dates & Status */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider pb-2 border-b border-slate-200">Status</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Start Date</label>
                <input type="date" name="startDate" value={form.startDate} onChange={handle} className="input-base bg-erp-panel border border-slate-300" />
              </div>
              <div>
                <label className="label">Deadline</label>
                <input type="date" name="deadline" value={form.deadline} onChange={handle} className="input-base bg-erp-panel border border-slate-300" />
              </div>
              <div>
                <label className="label">Status</label>
                <select name="status" value={form.status} onChange={handle} className="input-base bg-erp-panel border border-slate-300">
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <Link href="/dashboard/projects" className="btn-ghost flex-1 text-center text-sm">Cancel</Link>
            <button type="submit" disabled={loading} className="btn-primary flex-1 text-sm">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Creating…
                </span>
              ) : (
                'Create Project'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
