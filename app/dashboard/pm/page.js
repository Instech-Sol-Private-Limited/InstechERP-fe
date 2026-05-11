"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  FolderOpen,
  Link as LinkIcon,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import { projectManagerAPI } from "../../../lib/api";
import { useAuth } from "../../../contexts/AuthContext";

const emptyAssignment = {
  project: "",
  employee: "",
  roleTitle: "Developer",
  allocationPercent: 100,
  status: "active",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  notes: "",
};
const emptyLog = {
  project: "",
  employee: "",
  date: new Date().toISOString().slice(0, 10),
  hours: "",
  taskTitle: "",
  taskDetails: "",
  blockers: "",
  deliverableLink: "",
  sprint: "",
  status: "pending",
};
const healthTone = {
  on_track: "bg-emerald-50 text-emerald-700 border-emerald-100",
  at_risk: "bg-amber-50 text-amber-700 border-amber-100",
  blocked: "bg-red-50 text-red-700 border-red-100",
  needs_attention: "bg-blue-50 text-blue-700 border-blue-100",
};

function toDateInput(value) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}
function dateText(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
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
    <div className="stat-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-950 mt-2">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
        </div>
        <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700">
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export default function ProjectManagerPage() {
  const { user } = useAuth();
  const canApproveLogs = ["superadmin", "admin"].includes(user?.role);
  const [data, setData] = useState({
    stats: {},
    projects: [],
    employees: [],
    assignments: [],
    logs: [],
  });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("workspace");
  const [query, setQuery] = useState("");
  const [assignmentForm, setAssignmentForm] = useState(emptyAssignment);
  const [logForm, setLogForm] = useState(emptyLog);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [editingLog, setEditingLog] = useState(null);

  const load = async () => {
    try {
      const { data: res } = await projectManagerAPI.dashboard();
      setData(
        res.data || {
          stats: {},
          projects: [],
          employees: [],
          assignments: [],
          logs: [],
        },
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to load PM workspace.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const filteredProjects = useMemo(
    () =>
      data.projects.filter((p) =>
        `${p.name} ${p.clientName || ""} ${p.platform}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [data.projects, query],
  );
  const filteredAssignments = useMemo(
    () =>
      data.assignments.filter((a) =>
        `${a.project?.name || ""} ${a.employee?.employeeName || ""} ${a.roleTitle || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [data.assignments, query],
  );
  const filteredLogs = useMemo(
    () =>
      data.logs.filter((l) =>
        `${l.project?.name || ""} ${l.taskTitle || ""} ${l.employee?.employeeName || ""} ${l.taskDetails || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [data.logs, query],
  );
  const projectHours = useMemo(() => {
    const map = {};
    data.logs.forEach((l) => {
      const key = l.project?.name || "Unknown";
      map[key] = (map[key] || 0) + (Number(l.hours) || 0);
    });
    return Object.entries(map)
      .map(([project, hours]) => ({ project, hours: Number(hours.toFixed(2)) }))
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 8);
  }, [data.logs]);

  const saveAssignment = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...assignmentForm,
        allocationPercent: Number(assignmentForm.allocationPercent || 0),
      };
      if (editingAssignment)
        await projectManagerAPI.updateAssignment(
          editingAssignment._id,
          payload,
        );
      else await projectManagerAPI.createAssignment(payload);
      toast.success(
        editingAssignment ? "Assignment updated" : "Resource assigned",
      );
      setAssignmentForm(emptyAssignment);
      setEditingAssignment(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save assignment.");
    }
  };
  const editAssignment = (a) => {
    setEditingAssignment(a);
    setAssignmentForm({
      project: a.project?._id || a.project || "",
      employee: a.employee?._id || a.employee || "",
      roleTitle: a.roleTitle || "",
      allocationPercent: a.allocationPercent || 100,
      status: a.status || "active",
      startDate: toDateInput(a.startDate),
      endDate: toDateInput(a.endDate),
      notes: a.notes || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const removeAssignment = async (id) => {
    if (!confirm("Delete this resource assignment?")) return;
    try {
      await projectManagerAPI.deleteAssignment(id);
      toast.success("Assignment deleted");
      load();
    } catch {
      toast.error("Failed to delete assignment.");
    }
  };

  const saveLog = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...logForm,
        hours: Number(logForm.hours || 0),
        employee: logForm.employee || null,
      };
      if (editingLog)
        await projectManagerAPI.updateTimeLog(editingLog._id, payload);
      else await projectManagerAPI.createTimeLog(payload);
      toast.success(editingLog ? "Time log updated" : "Time log saved");
      setLogForm(emptyLog);
      setEditingLog(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save time log.");
    }
  };
  const editLog = (l) => {
    setEditingLog(l);
    setLogForm({
      project: l.project?._id || l.project || "",
      employee: l.employee?._id || l.employee || "",
      date: toDateInput(l.date),
      hours: l.hours || "",
      taskTitle: l.taskTitle || "",
      taskDetails: l.taskDetails || "",
      blockers: l.blockers || "",
      deliverableLink: l.deliverableLink || "",
      sprint: l.sprint || "",
      status: l.status || "pending",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const removeLog = async (id) => {
    if (!confirm("Delete this task/time update?")) return;
    try {
      await projectManagerAPI.deleteTimeLog(id);
      toast.success("Time log deleted");
      load();
    } catch {
      toast.error("Failed to delete time log.");
    }
  };
  const quickStatus = async (log, status) => {
    try {
      await projectManagerAPI.updateTimeLog(log._id, { status });
      toast.success("Time log status updated");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not update status");
    }
  };

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-950 rounded-full animate-spin" />
      </div>
    );

  return (
    <div className="space-y-7">
      <section className="bg-erp-panel hero-card p-6 md:p-8">
        <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
              Assigned projects, resources and task reporting
            </h1>
            <p className="text-gray-500 text-sm mt-2 max-w-2xl leading-relaxed">
              Project managers can manage resource allocation and delivery
              reporting only. Pricing, payments and income are intentionally
              hidden from this role.
            </p>
          </div>
          <div className="relative xl:w-96">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input-base pl-10 bg-erp-panel border border-slate-300"
              placeholder="Search projects, resources or tasks..."
            />
          </div>
        </div>
      </section>

<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
  <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
        <FolderOpen size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Projects</span>
    </div>
    <p className="text-2xl font-bold text-gray-900 tracking-tight">
      {data.stats.totalProjects || 0}
    </p>
    <p className="text-xs text-gray-500 mt-1">{data.stats.activeProjects || 0} active</p>
  </div>

  <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
        <UserCheck size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Allocations</span>
    </div>
    <p className="text-2xl font-bold text-gray-900 tracking-tight">
      {data.stats.activeAssignments || 0}
    </p>
    <p className="text-xs text-gray-500 mt-1">{data.stats.busyResources || 0} busy resources</p>
  </div>

  <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 rounded-lg group-hover:scale-105 transition-transform">
        <Clock size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Hours</span>
    </div>
    <p className="text-2xl font-bold text-gray-900 tracking-tight">
      {(data.stats.totalHours || 0).toFixed(1)}h
    </p>
    <p className="text-xs text-gray-500 mt-1">Operational only</p>
  </div>

  <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
        <CheckCircle2 size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Logs</span>
    </div>
    <p className="text-2xl font-bold text-gray-900 tracking-tight">
      {data.stats.approvedLogs || 0}
    </p>
    <p className="text-xs text-gray-500 mt-1">{data.stats.submittedLogs || 0} submitted</p>
  </div>

  <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 rounded-lg group-hover:scale-105 transition-transform">
        <CalendarDays size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Risks</span>
    </div>
    <p className="text-2xl font-bold text-gray-900 tracking-tight">
      {(data.stats.overdueProjects || 0) + (data.stats.blockedProjects || 0)}
    </p>
    <p className="text-xs text-gray-500 mt-1">Overdue / blocked</p>
  </div>
</div>

      <div className="flex flex-wrap gap-2 ">
        {["workspace", "resources", "time", "reports"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={` module-tab ${tab === t ? "module-tab-active" : "module-tab-idle bg-erp-panel"} capitalize`}
          >
            {t === "time" ? "Time Logs" : t}
          </button>
        ))}
      </div>

      {tab === "workspace" && (
        <div className="grid xl:grid-cols-3 gap-5">
          {filteredProjects.map((p) => (
            <div key={p._id} className="bg-erp-panel border border-slate-300 card card-hover p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-lg text-slate-950">
                    {p.name}
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    {p.clientName || "No client"} ·{" "}
                    <span className="capitalize">{p.platform}</span>
                  </p>
                </div>
                <span
                  className={`badge capitalize ${healthTone[p.healthStatus] || healthTone.on_track}`}
                >
                  {String(p.healthStatus || "on_track").replace("_", " ")}
                </span>
              </div>
              <div className="mt-5 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-slate-950"
                  style={{
                    width: `${Math.min(p.completionPercent || 0, 100)}%`,
                  }}
                />
              </div>
              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">
                    Progress
                  </p>
                  <p className="font-bold text-slate-950 mt-1">
                    {p.completionPercent || 0}%
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">
                    Hours
                  </p>
                  <p className="font-bold text-slate-950 mt-1">
                    {(p.operationalHours || 0).toFixed(1)}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">
                    Updates
                  </p>
                  <p className="font-bold text-slate-950 mt-1">
                    {p.taskUpdateCount || 0}
                  </p>
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-500 flex items-center justify-between">
                <span>Stage</span>
                <span className="font-semibold text-slate-800 capitalize">
                  {String(p.deliveryStage || "development").replace("_", " ")}
                </span>
              </div>
              <div className="mt-2 text-sm text-slate-500 flex items-center justify-between">
                <span>Deadline</span>
                <span className="font-semibold text-slate-800">
                  {dateText(p.deadline)}
                </span>
              </div>
            </div>
          ))}
          {!filteredProjects.length && (
            <div className="xl:col-span-3 card p-12 text-center text-slate-500">
              No assigned projects. Ask Super Admin/Admin to assign projects to
              this Project Manager account.
            </div>
          )}
        </div>
      )}

      {tab === "resources" && (
        <div className="grid xl:grid-cols-5 gap-6">
          <form
            onSubmit={saveAssignment}
            className="bg-erp-panel border border-slate-300 card p-6 xl:col-span-2 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  {editingAssignment ? "Edit allocation" : "Assign resource"}
                </h2>
                <p className="text-sm text-slate-500">
                  Assign employees to your assigned projects.
                </p>
              </div>
              {editingAssignment && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignment(null);
                    setAssignmentForm(emptyAssignment);
                  }}
                  className="btn-ghost px-3 py-2"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <Field label="Project">
              <select
                required
                className="input-base bg-erp-panel border border-slate-300"
                value={assignmentForm.project}
                onChange={(e) =>
                  setAssignmentForm({
                    ...assignmentForm,
                    project: e.target.value,
                  })
                }
              >
                <option value="">Select project</option>
                {data.projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Resource">
              <select
                required
                className="input-base bg-erp-panel border border-slate-300"
                value={assignmentForm.employee}
                onChange={(e) =>
                  setAssignmentForm({
                    ...assignmentForm,
                    employee: e.target.value,
                  })
                }
              >
                <option value="">Select employee</option>
                {data.employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.employeeName}{" "}
                    {emp.designation ? `- ${emp.designation}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Role">
                <input
                  className="input-base bg-erp-panel border border-slate-300"
                  value={assignmentForm.roleTitle}
                  onChange={(e) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      roleTitle: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Allocation %">
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="input-base bg-erp-panel border border-slate-300"
                  value={assignmentForm.allocationPercent}
                  onChange={(e) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      allocationPercent: e.target.value,
                    })
                  }
                />
              </Field>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              <Field label="Start">
                <input
                  type="date"
                  className="input-base bg-erp-panel border border-slate-300"
                  value={assignmentForm.startDate}
                  onChange={(e) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      startDate: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="End">
                <input
                  type="date"
                  className="input-base bg-erp-panel border border-slate-300"
                  value={assignmentForm.endDate}
                  onChange={(e) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      endDate: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Status">
                <select
                  className="input-base bg-erp-panel border border-slate-300"
                  value={assignmentForm.status}
                  onChange={(e) =>
                    setAssignmentForm({
                      ...assignmentForm,
                      status: e.target.value,
                    })
                  }
                >
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="completed">Completed</option>
                </select>
              </Field>
            </div>
            <Field label="Notes">
              <textarea
                className="input-base min-h-[96px] bg-erp-panel border border-slate-300"
                value={assignmentForm.notes}
                onChange={(e) =>
                  setAssignmentForm({
                    ...assignmentForm,
                    notes: e.target.value,
                  })
                }
                placeholder="Responsibilities, sprint scope or coordination notes..."
              />
            </Field>
            <button className="btn-primary w-full inline-flex justify-center items-center gap-2">
              <Plus size={16} />{" "}
              {editingAssignment ? "Update Allocation" : "Assign Resource"}
            </button>
          </form>
          <div className="bg-erp-panel border border-slate-300 card xl:col-span-3 overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-950">
                Resource allocations
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="th">Project</th>
                    <th className="th">Resource</th>
                    <th className="th">Role</th>
                    <th className="th">Allocation</th>
                    <th className="th">Status</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAssignments.map((a) => (
                    <tr key={a._id} className="border-t border-slate-100">
                      <td className="td">
                        <p className="font-semibold text-slate-900">
                          {a.project?.name || "—"}
                        </p>
                        <p className="text-xs text-slate-500 capitalize">
                          {a.project?.platform || ""}
                        </p>
                      </td>
                      <td className="td">
                        <p className="font-semibold text-slate-900">
                          {a.employee?.employeeName || "—"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {a.employee?.designation || ""}
                        </p>
                      </td>
                      <td className="td">{a.roleTitle}</td>
                      <td className="td font-mono font-semibold">
                        {a.allocationPercent || 0}%
                      </td>
                      <td className="td">
                        <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                          {a.status}
                        </span>
                      </td>
                      <td className="td text-right">
                        <button
                          onClick={() => editAssignment(a)}
                          className="btn-ghost px-2 py-1 mr-2"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => removeAssignment(a._id)}
                          className="btn-danger px-2 py-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredAssignments.length && (
                <div className="py-12 text-center text-sm text-slate-500">
                  No assignments found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "time" && (
        <div className="grid xl:grid-cols-5 gap-6">
          <form onSubmit={saveLog} className="bg-erp-panel border border-slate-300 card p-6 xl:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  {editingLog ? "Edit task update" : "Log time & task update"}
                </h2>
                <p className="text-sm text-slate-500">
                  This update will reflect inside the project detail page.
                </p>
              </div>
              {editingLog && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLog(null);
                    setLogForm(emptyLog);
                  }}
                  className="btn-ghost px-3 py-2"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <Field label="Project">
              <select
                required
                className="input-base bg-erp-panel border border-slate-300"
                value={logForm.project}
                onChange={(e) =>
                  setLogForm({ ...logForm, project: e.target.value })
                }
              >
                <option value="">Select project</option>
                {data.projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Resource">
              <select
                className="input-base bg-erp-panel border border-slate-300"
                value={logForm.employee}
                onChange={(e) =>
                  setLogForm({ ...logForm, employee: e.target.value })
                }
              >
                <option value="">Optional</option>
                {data.employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.employeeName}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid md:grid-cols-3 gap-4">
              <Field label="Date">
                <input
                  type="date"
                  className="input-base bg-erp-panel border border-slate-300"
                  value={logForm.date}
                  onChange={(e) =>
                    setLogForm({ ...logForm, date: e.target.value })
                  }
                />
              </Field>
              <Field label="Hours">
                <input
                  required
                  type="number"
                  step="0.25"
                  min="0"
                  max="24"
                  className="input-base bg-erp-panel border border-slate-300" 
                  value={logForm.hours}
                  onChange={(e) =>
                    setLogForm({ ...logForm, hours: e.target.value })
                  }
                />
              </Field>
              <Field label="Status">
                <select
                  className="input-base bg-erp-panel border border-slate-300"
                  value={logForm.status}
                  onChange={(e) =>
                    setLogForm({ ...logForm, status: e.target.value })
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="pending">Pending</option>
                  <option value="submitted">Submitted</option>
                  {canApproveLogs && <option value="approved">Approved</option>}
                  {canApproveLogs && <option value="rejected">Rejected</option>}
                </select>
              </Field>
            </div>
            <Field label="Sprint / week">
              <input
                className="input-base bg-erp-panel border border-slate-300"
                value={logForm.sprint}
                onChange={(e) =>
                  setLogForm({ ...logForm, sprint: e.target.value })
                }
                placeholder="Week 1, Sprint 02..."
              />
            </Field>
            <Field label="Task completed">
              <input
                required
                className="input-base bg-erp-panel border border-slate-300"
                value={logForm.taskTitle}
                onChange={(e) =>
                  setLogForm({ ...logForm, taskTitle: e.target.value })
                }
                placeholder="e.g. Implemented checkout fixes"
              />
            </Field>
            <Field label="Detailed work report">
              <textarea
                className="input-base min-h-[110px] bg-erp-panel border border-slate-300"
                value={logForm.taskDetails}
                onChange={(e) =>
                  setLogForm({ ...logForm, taskDetails: e.target.value })
                }
                placeholder="Completed work, links, PRs, QA notes..."
              />
            </Field>
            <Field label="Blockers / risks">
              <textarea
                className="input-base min-h-[76px] bg-erp-panel border border-slate-300"
                value={logForm.blockers}
                onChange={(e) =>
                  setLogForm({ ...logForm, blockers: e.target.value })
                }
                placeholder="Optional blockers or dependencies..."
              />
            </Field>
            <Field label="Deliverable link">
              <input
                className="input-base bg-erp-panel border border-slate-300"
                value={logForm.deliverableLink}
                onChange={(e) =>
                  setLogForm({ ...logForm, deliverableLink: e.target.value })
                }
                placeholder="PR, staging URL or document link"
              />
            </Field>
            <button className="btn-primary w-full inline-flex justify-center items-center gap-2">
              <Clock size={16} />{" "}
              {editingLog ? "Update Time Log" : "Save Time Log"}
            </button>
          </form>
          <div className="bg-erp-panel border border-slate-300 card xl:col-span-3 overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-950">
                Timesheet & task reporting
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="th">Date</th>
                    <th className="th">Project</th>
                    <th className="th">Task</th>
                    <th className="th">Hours</th>
                    <th className="th">Status</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((l) => (
                    <tr key={l._id} className="border-t border-slate-100">
                      <td className="td whitespace-nowrap">
                        {dateText(l.date)}
                      </td>
                      <td className="td">
                        <p className="font-semibold text-slate-900">
                          {l.project?.name || "—"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {l.employee?.employeeName || l.loggedBy?.name || "—"}
                        </p>
                      </td>
                      <td className="td max-w-md">
                        <p className="font-semibold text-slate-900">
                          {l.taskTitle}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-1">
                          {l.blockers
                            ? `Blocker: ${l.blockers}`
                            : l.taskDetails}
                        </p>
                        {l.deliverableLink && (
                          <p className="text-xs text-blue-700 mt-1 inline-flex items-center gap-1">
                            <LinkIcon size={12} /> Deliverable attached
                          </p>
                        )}
                      </td>
                      <td className="td font-mono font-semibold">
                        {Number(l.hours || 0).toFixed(2)}h
                      </td>
                      <td className="td">
                        <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                          {l.status}
                        </span>
                      </td>
                      <td className="td text-right">
                        {canApproveLogs && l.status !== "approved" && (
                          <button
                            onClick={() => quickStatus(l, "approved")}
                            className="btn-secondary px-2 py-1 mr-2"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => editLog(l)}
                          className="btn-ghost px-2 py-1 mr-2"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => removeLog(l._id)}
                          className="btn-danger px-2 py-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!filteredLogs.length && (
                <div className="py-12 text-center text-sm text-slate-500">
                  No time logs found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "reports" && (
        <div className="grid xl:grid-cols-3 gap-6">
          <div className="bg-erp-panel border border-slate-300 card p-6 xl:col-span-2">
            <h2 className="text-lg font-bold text-slate-950 mb-6">
              Hours by Project
            </h2>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={projectHours}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="project"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar dataKey="hours" fill="#0f172a" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-erp-panel border border-slate-300 card p-6">
            <h2 className="text-lg font-bold text-slate-950 mb-5">Access</h2>
            <div className="space-y-3 text-sm text-slate-600">
              <p className="flex gap-2">
                <CheckCircle2
                  size={16}
                  className="text-emerald-600 flex-shrink-0"
                />{" "}
                Assigned projects only.
              </p>
              <p className="flex gap-2">
                <CheckCircle2
                  size={16}
                  className="text-emerald-600 flex-shrink-0"
                />{" "}
                Logs sync to projects.
              </p>
              <p className="flex gap-2">
                <CheckCircle2
                  size={16}
                  className="text-emerald-600 flex-shrink-0"
                />{" "}
                Resource allocation enabled.
              </p>
              <p className="flex gap-2">
                <CheckCircle2
                  size={16}
                  className="text-emerald-600 flex-shrink-0"
                />{" "}
                Finance hidden.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
