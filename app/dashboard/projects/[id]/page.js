"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { format } from "date-fns";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  ExternalLink,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { paymentsAPI, projectsAPI } from "../../../../lib/api";
import { useAuth } from "../../../../contexts/AuthContext";
import { canManageProjects } from "../../../../lib/roles";
import { displayMoney } from "../../../../lib/currency";
import { useCurrencyView } from "../../../../hooks/useCurrencyView";
import CurrencyViewToggle from "../../../../components/CurrencyViewToggle";

const statusTone = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-100",
  completed: "bg-slate-50 text-slate-600 border-slate-200",
  paused: "bg-amber-50 text-amber-700 border-amber-100",
  cancelled: "bg-red-50 text-red-700 border-red-100",
};
const healthTone = {
  on_track: "bg-emerald-50 text-emerald-700 border-emerald-100",
  at_risk: "bg-amber-50 text-amber-700 border-amber-100",
  blocked: "bg-red-50 text-red-700 border-red-100",
  needs_attention: "bg-blue-50 text-blue-700 border-blue-100",
};

function dateText(value) {
  if (!value) return "Not set";
  return format(new Date(value), "MMM d, yyyy");
}
function toDateInput(value) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}
function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="bg-erp-panel card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-950 mt-2">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
        </div>
        <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-slate-700">
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function AddPaymentForm({ project, onAdded }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    hours: "",
    amount: "",
    currency: project.currency || "USD",
    feeAmount: "",
    taxAmount: "",
    status: "received",
    paymentMethod: "",
    note: "",
  });
  const handle = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const calcAmount = () => {
    if (project.type === "hourly" && form.hours && project.hourlyRate)
      setForm((f) => ({
        ...f,
        amount: (parseFloat(f.hours) * project.hourlyRate).toFixed(2),
      }));
  };
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        projectId: project._id,
        amount: parseFloat(form.amount),
        currency: form.currency,
        feeAmount: form.feeAmount ? parseFloat(form.feeAmount) : undefined,
        taxAmount: form.taxAmount ? parseFloat(form.taxAmount) : undefined,
        status: form.status,
        paymentMethod: form.paymentMethod,
        date: form.date,
        note: form.note,
      };
      if (project.type === "hourly" && form.hours)
        payload.hours = parseFloat(form.hours);
      await paymentsAPI.create(payload);
      toast.success("Payment logged");
      setOpen(false);
      setForm({
        date: new Date().toISOString().slice(0, 10),
        hours: "",
        amount: "",
        currency: project.currency || "USD",
        feeAmount: "",
        taxAmount: "",
        status: "received",
        paymentMethod: "",
        note: "",
      });
      onAdded();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add payment.");
    } finally {
      setLoading(false);
    }
  };
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="btn-primary inline-flex items-center gap-2"
      >
        <Plus size={15} /> Log Payment
      </button>
    );
  return (
    <form onSubmit={submit} className="card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-slate-950">Log payment</h3>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn-ghost px-3 py-2"
        >
          <X size={15} />
        </button>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        <Field label="Date">
          <input
            type="date"
            name="date"
            required
            value={form.date}
            onChange={handle}
            className="input-base"
          />
        </Field>
        {project.type === "hourly" && (
          <Field label="Billable hours">
            <input
              type="number"
              name="hours"
              value={form.hours}
              onChange={handle}
              onBlur={calcAmount}
              min="0"
              step="0.25"
              required
              className="input-base"
            />
          </Field>
        )}
        <Field label="Payment Currency">
          <select
            name="currency"
            value={form.currency}
            onChange={handle}
            className="input-base"
          >
            <option value="USD">USD</option>
            <option value="PKR">PKR</option>
          </select>
        </Field>
        <Field label={`Amount (${form.currency})`}>
          <input
            type="number"
            name="amount"
            value={form.amount}
            onChange={handle}
            min="0"
            step="0.01"
            required
            className="input-base"
          />
        </Field>
        <Field label={`Fee (${form.currency})`}>
          <input
            type="number"
            name="feeAmount"
            value={form.feeAmount}
            onChange={handle}
            min="0"
            step="0.01"
            className="input-base"
            placeholder={`Default ${project.serviceFeePercent || 0}%`}
          />
        </Field>
        <Field label={`Tax (${form.currency})`}>
          <input
            type="number"
            name="taxAmount"
            value={form.taxAmount}
            onChange={handle}
            min="0"
            step="0.01"
            className="input-base"
            placeholder={`Default ${project.taxPercent || 0}%`}
          />
        </Field>
        <Field label="Status">
          <select
            name="status"
            value={form.status}
            onChange={handle}
            className="input-base"
          >
            <option value="received">Received</option>
            <option value="pending">Pending</option>
          </select>
        </Field>
        <Field label="Method">
          <input
            name="paymentMethod"
            value={form.paymentMethod}
            onChange={handle}
            className="input-base"
            placeholder="Wise, Payoneer, Bank"
          />
        </Field>
      </div>
      <Field label="Note">
        <input
          name="note"
          value={form.note}
          onChange={handle}
          className="input-base"
          placeholder="Milestone, week number or invoice reference"
        />
      </Field>
      <button disabled={loading} className="btn-primary w-full">
        {loading ? "Saving..." : "Save Payment"}
      </button>
    </form>
  );
}

export default function ProjectDetailPage() {
  const { user } = useAuth();
  const canManage = canManageProjects(user);
  const { id } = useParams();
  const router = useRouter();
  const [project, setProject] = useState(null);
  const [payments, setPayments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [saving, setSaving] = useState(false);
  const rate = project?.exchangeRate || 280;
  const currency = project?.currency || "USD";
  const { currencyView } = useCurrencyView();

  const load = useCallback(async () => {
    try {
      const [pr, pm, mgr] = await Promise.all([
        projectsAPI.get(id),
        paymentsAPI.forProject(id),
        projectsAPI.projectManagers().catch(() => ({ data: { data: [] } })),
      ]);
      setProject(pr.data.data);
      setPayments(pm.data.data || []);
      setManagers(mgr.data.data || []);
    } catch (err) {
      toast.error("Project not found.");
      router.push("/dashboard/projects");
    } finally {
      setLoading(false);
    }
  }, [id, router]);
  useEffect(() => {
    load();
  }, [load]);

  const updateProject = async (updates) => {
    setSaving(true);
    try {
      const { data } = await projectsAPI.update(id, updates);
      setProject((p) => ({ ...p, ...data.data }));
      toast.success("Project updated");
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const removePayment = async (paymentId) => {
    if (!confirm("Delete this payment entry?")) return;
    try {
      await paymentsAPI.delete(paymentId);
      toast.success("Payment deleted");
      load();
    } catch {
      toast.error("Failed to delete payment.");
    }
  };

  const taskHoursByResource = useMemo(() => {
    const map = {};
    (project?.timeLogs || []).forEach((l) => {
      const key = l.employee?.employeeName || l.loggedBy?.name || "Unassigned";
      map[key] = (map[key] || 0) + (Number(l.hours) || 0);
    });
    return Object.entries(map).map(([name, hours]) => ({ name, hours }));
  }, [project]);

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-950 rounded-full animate-spin" />
      </div>
    );
  if (!project) return null;

  const progress =
    project.type === "fixed" && project.fixedAmount > 0
      ? Math.min((project.totalEarned / project.fixedAmount) * 100, 100)
      : null;
  const pmIds = (project.projectManagers || []).map((pm) => pm._id || pm);

  return (
    <div className="space-y-7">
      <Link
        href="/dashboard/projects"
        className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-950 text-sm transition-colors"
      >
        <ArrowLeft size={15} /> Back to Projects
      </Link>

      <section className="bg-erp-panel hero-card p-6 md:p-8">
        <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span
                className={`badge capitalize ${statusTone[project.status]}`}
              >
                {project.status}
              </span>
              <span
                className={`badge capitalize ${healthTone[project.healthStatus] || healthTone.on_track}`}
              >
                {String(project.healthStatus || "on_track").replace("_", " ")}
              </span>
              <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                {String(project.deliveryStage || "development").replace(
                  "_",
                  " ",
                )}
              </span>
            </div>
            <h1 className="page-title truncate">{project.name}</h1>
            {project.description && (
              <p className="page-subtitle">{project.description}</p>
            )}
            <div className="flex flex-wrap gap-2 mt-5 text-sm text-slate-500">
              <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                {project.platform}
              </span>
              <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                {project.type}
              </span>
              <span className="badge bg-slate-50 text-slate-600 border-slate-200">
                <CalendarDays size={12} /> {dateText(project.deadline)}
              </span>
            </div>
          </div>
          <div className="xl:w-[360px] space-y-3">
            {/* <CurrencyViewToggle /> */}
            <div className="card p-4 bg-slate-50/70">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-semibold text-slate-950">
                  Delivery progress
                </span>
                <span className="font-mono font-bold">
                  {project.completionPercent || 0}%
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white border border-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-slate-950"
                  style={{
                    width: `${Math.min(project.completionPercent || 0, 100)}%`,
                  }}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                <div>
                  <p className="font-bold text-slate-950">
                    {(project.operationalHours || 0).toFixed(1)}
                  </p>
                  <p className="text-[11px] text-slate-500">PM hours</p>
                </div>
                <div>
                  <p className="font-bold text-slate-950">
                    {project.assignments?.length || 0}
                  </p>
                  <p className="text-[11px] text-slate-500">resources</p>
                </div>
                <div>
                  <p className="font-bold text-slate-950">
                    {project.taskUpdateCount || project.timeLogs?.length || 0}
                  </p>
                  <p className="text-[11px] text-slate-500">updates</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid md:grid-cols-4 gap-4">
        <Stat
          icon={DollarSign}
          label="Net earned"
          value={displayMoney(
            project.netEarned || project.totalEarned,
            currency,
            rate,
            currencyView,
          )}
          sub={`Gross ${displayMoney(project.totalEarned, currency, rate, currencyView)}`}
        />
        <Stat
          icon={Clock}
          label="Billable hours"
          value={`${(project.totalHours || 0).toFixed(1)}h`}
          sub="From payment logs"
        />
        <Stat
          icon={Users}
          label="Resources"
          value={project.assignments?.length || 0}
          sub="Active and historical"
        />
        <Stat
          icon={CheckCircle2}
          label="Task updates"
          value={project.timeLogs?.length || 0}
          sub="PM reporting entries"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(canManage
          ? ["overview", "delivery", "resources", "finance", "settings"]
          : ["overview", "resources", "finance"]
        ).map(
          (t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`module-tab ${tab === t ? "module-tab-active" : "module-tab-idle bg-erp-panel"} capitalize`}
            >
              {t}
            </button>
          ),
        )}
      </div>

      {tab === "overview" && (
        <div className="grid xl:grid-cols-3 gap-6">
          <div className="bg-erp-panel  card p-6 xl:col-span-2">
            <h2 className="text-lg font-bold text-slate-950">Task Timeline</h2>
            <div className="mt-6 space-y-4">
              {(project.timeLogs || []).slice(0, 8).map((log) => (
                <div key={log._id} className="flex gap-4">
                  <div className="timeline-dot">
                    <Clock size={15} />
                  </div>
                  <div className="flex-1 rounded-2xl border border-slate-200 p-4 bg-white">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-slate-950">
                          {log.taskTitle}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {dateText(log.date)} ·{" "}
                          {log.employee?.employeeName ||
                            log.loggedBy?.name ||
                            "Unassigned"}{" "}
                          · {(log.hours || 0).toFixed(2)}h
                        </p>
                      </div>
                      <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                        {log.status}
                      </span>
                    </div>
                    {log.taskDetails && (
                      <p className="text-sm text-slate-600 mt-3 leading-6">
                        {log.taskDetails}
                      </p>
                    )}
                    {log.blockers && (
                      <p className="text-sm text-amber-700 bg-amber-50 border border-amber-100 rounded-2xl p-3 mt-3">
                        Blocker: {log.blockers}
                      </p>
                    )}
                    {log.deliverableLink && (
                      <a
                        href={log.deliverableLink}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 mt-3"
                      >
                        Open deliverable <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
              {!project.timeLogs?.length && (
                <div className="text-center py-12 text-sm text-slate-500">
                  No PM task updates yet. Logs added from PM Workspace will
                  appear here.
                </div>
              )}
            </div>
          </div>
          <div className="space-y-6">
            <div className="bg-erp-panel card p-6">
              <h2 className="text-lg font-semibold text-slate-950 mb-4">
                Project managers
              </h2>
              <div className="space-y-3">
                {(project.projectManagers || []).map((pm) => (
                  <div
                    key={pm._id || pm}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3"
                  >
                    <div className="w-9 h-9 rounded-xl bg-slate-950 text-white flex items-center justify-center text-sm font-bold">
                      {pm.name?.[0] || "P"}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-950">
                        {pm.name || "Project Manager"}
                      </p>
                      <p className="text-xs text-slate-500">{pm.email}</p>
                    </div>
                  </div>
                ))}
                {!project.projectManagers?.length && (
                  <p className="text-sm text-slate-500">
                    No project manager assigned.
                  </p>
                )}
              </div>
            </div>
            <div className="bg-erp-panel card p-6">
              <h2 className="text-lg font-semibold text-slate-950 mb-4">
                Workload by resource
              </h2>
              <div className="space-y-3">
                {taskHoursByResource.map((row) => (
                  <div key={row.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-600">{row.name}</span>
                      <span className="font-mono font-semibold">
                        {row.hours.toFixed(1)}h
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-slate-950 rounded-full"
                        style={{
                          width: `${Math.min((row.hours / Math.max(project.operationalHours || 1, 1)) * 100, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
                {!taskHoursByResource.length && (
                  <p className="text-sm text-slate-500">
                    No resource hours yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "delivery" && (
        <div className="bg-erp-panel card p-6">
          <h2 className="text-lg font-semibold text-slate-950 mb-5">
            Delivery controls
          </h2>
          <div className="grid md:grid-cols-4 gap-4">
            <Field label="Stage">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={project.deliveryStage || "development"}
                onChange={(e) =>
                  updateProject({ deliveryStage: e.target.value })
                }
              >
                <option value="discovery">Discovery</option>
                <option value="planning">Planning</option>
                <option value="development">Development</option>
                <option value="qa">QA</option>
                <option value="review">Review</option>
                <option value="delivered">Delivered</option>
                <option value="support">Support</option>
              </select>
            </Field>
            <Field label="Health">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={project.healthStatus || "on_track"}
                onChange={(e) =>
                  updateProject({ healthStatus: e.target.value })
                }
              >
                <option value="on_track">On track</option>
                <option value="needs_attention">Needs attention</option>
                <option value="at_risk">At risk</option>
                <option value="blocked">Blocked</option>
              </select>
            </Field>
            <Field label="Completion %">
              <input
                className="input-base bg-erp-panel border border-slate-300"
                type="number"
                min="0"
                max="100"
                value={project.completionPercent || 0}
                onChange={(e) =>
                  setProject({ ...project, completionPercent: e.target.value })
                }
                onBlur={(e) =>
                  updateProject({ completionPercent: Number(e.target.value) })
                }
              />
            </Field>
            <Field label="Status">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={project.status}
                onChange={(e) => updateProject({ status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </Field>
          </div>
          <p className="text-xs text-slate-500 mt-4">
            {saving ? "Saving changes..." : "Changes are saved immediately."}
          </p>
        </div>
      )}

      {tab === "resources" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-erp-panel card p-6">
            <h2 className="text-lg font-semibold text-slate-950 mb-5">
              Assigned project managers
            </h2>
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {managers.map((pm) => {
                const checked = pmIds.includes(pm._id);
                return (
                  <label
                    key={pm._id}
                    className={`flex items-center gap-3 rounded-2xl border p-3 cursor-pointer transition-all ${checked ? "border-slate-950 bg-slate-50" : "border-slate-200 hover:bg-slate-50"}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canManage}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...pmIds, pm._id]
                          : pmIds.filter((id) => id !== pm._id);
                        updateProject({ projectManagers: next });
                      }}
                    />
                    <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-700">
                      {pm.name?.[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-950">
                        {pm.name}
                      </p>
                      <p className="text-xs text-slate-500">{pm.email}</p>
                    </div>
                  </label>
                );
              })}
              {!managers.length && (
                <p className="text-sm text-slate-500">
                  Create Project Manager users from Super Admin first.
                </p>
              )}
            </div>
          </div>
          <div className="bg-erp-panel card p-6">
            <h2 className="text-lg font-semibold text-slate-950 mb-5">
              Resource allocations
            </h2>
            <div className="space-y-3">
              {(project.assignments || []).map((a) => (
                <div
                  key={a._id}
                  className="rounded-2xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-950">
                        {a.employee?.employeeName || "Resource"}
                      </p>
                      <p className="text-sm text-slate-500">
                        {a.roleTitle} · {a.allocationPercent || 0}% allocation
                      </p>
                    </div>
                    <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                      {a.status}
                    </span>
                  </div>
                  {a.notes && (
                    <p className="text-sm text-slate-600 mt-3">{a.notes}</p>
                  )}
                </div>
              ))}
              {!project.assignments?.length && (
                <p className="text-sm text-slate-500">
                  No resources assigned yet. PMs can assign resources from PM
                  Workspace.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "finance" && (
        <div className="space-y-6">
          <AddPaymentForm project={project} onAdded={load} />
          <div className="bg-erp-panel card overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  Payment ledger
                </h2>
              </div>
              <ShieldCheck className="text-slate-400" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="th">Date</th>
                    <th className="th">Hours</th>
                    <th className="th">Gross</th>
                    <th className="th">Fee</th>
                    <th className="th">Tax</th>
                    <th className="th">Net</th>
                    <th className="th">Status</th>
                    <th className="th text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id} className="border-t border-slate-100">
                      <td className="td whitespace-nowrap">
                        {dateText(p.date)}
                      </td>
                      <td className="td font-mono">
                        {p.hours ? `${p.hours}h` : "—"}
                      </td>
                      <td className="td font-mono font-semibold">
                        {displayMoney(
                          p.amount,
                          p.currency || currency,
                          rate,
                          currencyView,
                        )}
                      </td>
                      <td className="td font-mono text-slate-500">
                        {displayMoney(
                          p.feeAmount,
                          p.currency || currency,
                          rate,
                          currencyView,
                        )}
                      </td>
                      <td className="td font-mono text-slate-500">
                        {displayMoney(
                          p.taxAmount || 0,
                          p.currency || currency,
                          rate,
                          currencyView,
                        )}
                      </td>
                      <td className="td font-mono font-semibold text-slate-950">
                        {displayMoney(
                          p.netAmount,
                          p.currency || currency,
                          rate,
                          currencyView,
                        )}
                      </td>
                      <td className="td">
                        <span
                          className={`badge ${p.status === "received" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-amber-50 text-amber-700 border-amber-100"}`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="td text-right">
                        <button
                          onClick={() => removePayment(p._id)}
                          className="btn-danger px-2 py-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!payments.length && (
                <div className="py-12 text-center text-sm text-slate-500">
                  No payments logged yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="bg-erp-panel card p-6">
          <h2 className="text-lg font-semibold text-slate-950 mb-5">
            Project settings
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Project name">
              <input
                className="input-base bg-erp-panel border border-slate-300"
                value={project.name}
                onChange={(e) =>
                  setProject({ ...project, name: e.target.value })
                }
              />
            </Field>
            <Field label="Client name">
              <input
                className="input-base bg-erp-panel border border-slate-300"
                value={project.clientName || ""}
                onChange={(e) =>
                  setProject({ ...project, clientName: e.target.value })
                }
              />
            </Field>
            <Field label="Project Currency">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={project.currency || "USD"}
                onChange={(e) =>
                  setProject({ ...project, currency: e.target.value })
                }
              >
                <option value="USD">USD — Upwork/Fiverr</option>
                <option value="PKR">PKR — Pakistani Clients</option>
              </select>
            </Field>
            <Field label="Deadline">
              <input
                type="date"
                className="input-base bg-erp-panel border border-slate-300"
                value={toDateInput(project.deadline)}
                onChange={(e) =>
                  setProject({ ...project, deadline: e.target.value })
                }
              />
            </Field>
            <Field label="Priority">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={project.priority || "medium"}
                onChange={(e) =>
                  setProject({ ...project, priority: e.target.value })
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>
            <Field label="Project Type">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={project.type || "hourly"}
                onChange={(e) =>
                  setProject({ ...project, type: e.target.value })
                }
              >
                <option value="hourly">Hourly</option>
                <option value="fixed">Fixed Price</option>
              </select>
            </Field>
            <Field label={`Hourly Rate (${project.currency || "USD"})`}>
              <input
                type="number"
                step="0.01"
                className="input-base bg-erp-panel border border-slate-300"
                value={project.hourlyRate || ""}
                onChange={(e) =>
                  setProject({ ...project, hourlyRate: e.target.value })
                }
              />
            </Field>
            <Field label={`Fixed Amount (${project.currency || "USD"})`}>
              <input
                type="number"
                step="0.01"
                className="input-base bg-erp-panel border border-slate-300"
                value={project.fixedAmount || ""}
                onChange={(e) =>
                  setProject({ ...project, fixedAmount: e.target.value })
                }
              />
            </Field>
            <Field label="Platform Fee %">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="input-base bg-erp-panel border border-slate-300"
                value={project.serviceFeePercent || 0}
                onChange={(e) =>
                  setProject({ ...project, serviceFeePercent: e.target.value })
                }
              />
            </Field>
            <Field label="Tax %">
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="input-base bg-erp-panel border border-slate-300"
                value={project.taxPercent || 0}
                onChange={(e) =>
                  setProject({ ...project, taxPercent: e.target.value })
                }
              />
            </Field>
            <div className="md:col-span-2">
              <Field label="Description">
                <textarea
                  className="input-base min-h-[120px] bg-erp-panel border border-slate-300"
                  value={project.description || ""}
                  onChange={(e) =>
                    setProject({ ...project, description: e.target.value })
                  }
                />
              </Field>
            </div>
          </div>
          <button
            onClick={() =>
              updateProject({
                name: project.name,
                clientName: project.clientName,
                deadline: project.deadline,
                priority: project.priority,
                description: project.description,
                currency: project.currency,
                type: project.type,
                hourlyRate: Number(project.hourlyRate || 0),
                fixedAmount: Number(project.fixedAmount || 0),
                serviceFeePercent: Number(project.serviceFeePercent || 0),
                taxPercent: Number(project.taxPercent || 0),
              })
            }
            disabled={saving}
            className="btn-primary mt-5 inline-flex items-center gap-2"
          >
            <Save size={15} /> Save Settings
          </button>
        </div>
      )}
    </div>
  );
}
