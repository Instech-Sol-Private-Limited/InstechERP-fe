"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Edit3,
  LockKeyhole,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usersAPI, settingsAPI, employeesAPI } from "../../../lib/api";
import { useAuth } from "../../../contexts/AuthContext";

const permissionSets = {
  hr: {
    projects: false,
    payments: false,
    expenses: true,
    payrolls: true,
    employees: true,
    users: false,
    reports: false,
    resources: false,
    timeLogs: false,
  },
  project_manager: {
    projects: true,
    payments: false,
    expenses: false,
    payrolls: false,
    employees: true,
    users: false,
    reports: true,
    resources: true,
    timeLogs: true,
  },
  admin: {
    projects: true,
    payments: true,
    expenses: true,
    payrolls: false,
    employees: true,
    users: false,
    reports: true,
    resources: true,
    timeLogs: true,
  },
  accountant: {
    projects: true,
    payments: true,
    expenses: true,
    payrolls: true,
    employees: true,
    users: false,
    reports: true,
    resources: false,
    timeLogs: false,
  },
};
const blank = {
  name: "",
  email: "",
  password: "",
  role: "hr",
  status: "active",
  permissions: permissionSets.hr,
};
const perms = [
  "projects",
  "payments",
  "expenses",
  "payrolls",
  "employees",
  "reports",
  "resources",
  "timeLogs",
];
const roleLabels = {
  superadmin: "Super Admin",
  admin: "Admin",
  hr: "HR",
  project_manager: "Project Manager",
  accountant: "Accountant",
  employee: "Employee",
};

function roleTone(role) {
  if (role === "superadmin") return "bg-slate-950 text-white border-slate-950";
  if (role === "admin") return "bg-blue-50 text-blue-700 border-blue-100";
  if (role === "hr") return "bg-emerald-50 text-emerald-700 border-emerald-100";
  if (role === "accountant") return "bg-amber-50 text-amber-700 border-amber-100";
  return "bg-purple-50 text-purple-700 border-purple-100";
}

export default function SuperAdminPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState("");
  const [rate, setRate] = useState("280");
  const [rateLoading, setRateLoading] = useState(false);

  const load = async () => {
    try {
      const { data } = await usersAPI.list();
      setUsers(data.data || []);
    } catch {
      toast.error("Unable to load users");
    }
    try {
      const { data } = await employeesAPI.list();
      setEmployees(data.data || []);
    } catch {
      toast.error("Unable to load employees");
    }
  };
  const loadRate = async () => {
    try {
      const { data } = await settingsAPI.currency();
      setRate(String(data.data?.usdToPkrRate || 280));
    } catch {}
  };
  useEffect(() => {
    load();
    loadRate();
  }, []);
  const saveRate = async (e) => {
    e.preventDefault();
    setRateLoading(true);
    try {
      await settingsAPI.updateCurrency({ usdToPkrRate: Number(rate) });
      toast.success("Exchange rate updated");
    } catch (err) {
      toast.error(
        err.response?.data?.errors?.[0]?.msg || "Could not update rate",
      );
    } finally {
      setRateLoading(false);
    }
  };

  const filtered = useMemo(
    () =>
      users.filter((u) =>
        `${u.name} ${u.email} ${u.role} ${u.status}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [users, query],
  );
  const counts = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.status === "active").length,
      hr: users.filter((u) => u.role === "hr").length,
      pm: users.filter((u) => u.role === "project_manager").length,
      admin: users.filter((u) => u.role === "admin").length,
    }),
    [users],
  );

  // An employee login belongs to an employee record, so it is picked, not typed.
  const isEmployee = form.role === "employee";
  const withoutLogin = employees.filter(
    (e) => e.status === "active" && !e.portalAccount,
  );
  const pickEmployee = (id) => {
    const employee = employees.find((e) => e._id === id);
    setEmployeeId(id);
    setForm((f) => ({ ...f, email: employee?.email || "" }));
  };

  const reset = () => {
    setForm(blank);
    setEmployeeId("");
    setEditingId(null);
  };
  const setRole = (role) => {
    setForm((f) => ({
      ...f,
      role,
      permissions: permissionSets[role] || f.permissions,
    }));
  };
  const isLocked = (p) =>
    (form.role === "hr" &&
      ["projects", "payments", "reports", "resources", "timeLogs"].includes(
        p,
      )) ||
    (form.role === "project_manager" &&
      ["payments", "expenses", "payrolls", "users"].includes(p)) ||
    (form.role === "admin" && p === "payrolls") ||
    form.role === "accountant";

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingId) {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        delete payload.email;
        await usersAPI.update(editingId, payload);
        toast.success("Account updated");
      } else if (isEmployee) {
        await employeesAPI.portalAccount(employeeId, {
          email: form.email,
          password: form.password,
        });
        toast.success("Employee login created");
      } else {
        await usersAPI.create(form);
        toast.success("Account created");
      }
      reset();
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not save account");
    } finally {
      setLoading(false);
    }
  };

  const edit = (u) => {
    if (u.role === "superadmin")
      return toast("Super Admin account is protected.");
    if (u.role === "employee")
      return toast("Employee logins are managed on the HR page.");
    setEditingId(u._id);
    setForm({
      name: u.name || "",
      email: u.email || "",
      password: "",
      role: u.role || "hr",
      status: u.status || "active",
      permissions: {
        ...(permissionSets[u.role] || {}),
        ...(u.permissions || {}),
      },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleStatus = async (u) => {
    try {
      await usersAPI.update(u._id, {
        status: u.status === "active" ? "disabled" : "active",
      });
      toast.success("Status updated");
      load();
    } catch {
      toast.error("Could not update status");
    }
  };
  const remove = async (u) => {
    if (!confirm(`Delete account for ${u.name}?`)) return;
    try {
      await usersAPI.delete(u._id);
      toast.success("Account deleted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not delete account");
    }
  };

  if (user?.role !== "superadmin")
    return (
      <div className="card p-8">Only Super Admin can access this page.</div>
    );
  return (
    <div className="space-y-7">
      <section className="bg-erp-panel hero-card p-6 md:p-8 flex items-start justify-between gap-4 flex-wrap">
        <div>
          
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">Access Control</h1>
        </div>
        <div className="badge bg-erp-panel text-slate-700 border-slate-300">
          <LockKeyhole size={14} /> Owner-only access
        </div>
      </section>

      <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-erp-panel stat-card">
          <Users className="text-slate-500" />
          <p className="text-2xl font-bold">{counts.total}</p>
          <p className="text-sm text-slate-500">Total Accounts</p>
        </div>
        <div className="bg-erp-panel stat-card">
          <ShieldCheck className="text-slate-500" />
          <p className="text-2xl font-bold">{counts.active}</p>
          <p className="text-sm text-slate-500">Active Users</p>
        </div>
        <div className="bg-erp-panel stat-card">
          <UserPlus className="text-slate-500" />
          <p className="text-2xl font-bold">{counts.admin}</p>
          <p className="text-sm text-slate-500">Admins</p>
        </div>
        <div className="bg-erp-panel stat-card">
          <Users className="text-slate-500" />
          <p className="text-2xl font-bold">{counts.hr}</p>
          <p className="text-sm text-slate-500">HR Users</p>
        </div>
        <div className="bg-erp-panel stat-card">
          <Users className="text-slate-500" />
          <p className="text-2xl font-bold">{counts.pm}</p>
          <p className="text-sm text-slate-500">Project Managers</p>
        </div>
      </div>

      <form
        onSubmit={saveRate}
        className="card p-5 flex flex-col md:flex-row md:items-end md:justify-between gap-4 bg-erp-panel"
      >
        <div>
          <p className="page-kicker">Company Currency Control</p>
          <h2 className="text-lg font-bold text-slate-950 mt-1">
            USD → PKR Rate
          </h2>
        </div>
        <div className="flex gap-3 items-end">
          <div>
            <label className="label">1 USD = PKR</label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="input-base w-44 bg-erp-panel border border-slate-300"
            />
          </div>
          <button className="btn-primary" disabled={rateLoading}>
            {rateLoading ? "Saving..." : "Save Rate"}
          </button>
        </div>
      </form>

      <div className="grid xl:grid-cols-5 gap-6">
        <form onSubmit={submit} className="bg-erp-panel card p-6 xl:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                {editingId ? "Edit Account" : "Create Account"}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={reset}
                className="btn-ghost px-3 py-2"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div>
            <label className="label" htmlFor="account-role">Role</label>
            <select
              id="account-role"
              className="input-base bg-erp-panel border border-slate-300"
              value={form.role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="hr">HR</option>
              <option value="project_manager">Project Manager</option>
              <option value="accountant">Accountant</option>
              <option value="admin">Admin</option>
              {!editingId && <option value="employee">Employee</option>}
            </select>
          </div>
          {isEmployee ? (
            <div>
              <label className="label" htmlFor="account-employee">
                Employee
              </label>
              <select
                id="account-employee"
                className="input-base bg-erp-panel border border-slate-300"
                value={employeeId}
                onChange={(e) => pickEmployee(e.target.value)}
                required
              >
                <option value="">Select an employee</option>
                {withoutLogin.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.employeeName}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-2">
                Only active employees without a login are listed. To add someone
                new, first create their record under{" "}
                <Link href="/hr" className="underline">
                  HR, Employees
                </Link>
                .
              </p>
            </div>
          ) : (
          <div>
            <label className="label">Full name</label>
            <input
              className="input-base bg-erp-panel border border-slate-300"
              placeholder="Full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          )}
          <div>
            <label className="label">Email</label>
            <input
              className="input-base bg-erp-panel border border-slate-300"
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
              disabled={!!editingId}
            />
          </div>
          <div>
            <label className="label">
              {editingId ? "New password (optional)" : "Temporary password"}
            </label>
            <input
              className="input-base bg-erp-panel border border-slate-300"
              type="password"
              placeholder={
                editingId
                  ? "Leave blank to keep current password"
                  : "Temporary password"
              }
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required={!editingId}
            />
          </div>
          {!isEmployee && (
            <>
          <div>
            <label className="label">Status</label>
            <select
              className="input-base bg-erp-panel border border-slate-300"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          <div className="bg-erp-panel border border-slate-300 rounded-2xl bg-slate-50 border border-slate-200 p-4">
            <p className="label mb-3">Permission Matrix</p>
            <div className="grid grid-cols-2 gap-2">
              {perms.map((p) => (
                <label
                  key={p}
                  className={`flex items-center gap-2 text-sm capitalize ${isLocked(p) ? "text-slate-400" : "text-slate-700"}`}
                >
                  <input
                    type="checkbox"
                    checked={!!form.permissions[p]}
                    disabled={isLocked(p)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        permissions: {
                          ...form.permissions,
                          [p]: e.target.checked,
                        },
                      })
                    }
                  />
                  {p.replace("timeLogs", "time logs")}
                </label>
              ))}
            </div>
          </div>
            </>
          )}
          <button
            className="btn-primary w-full inline-flex items-center justify-center gap-2"
            disabled={loading}
          >
            {editingId ? <Save size={16} /> : <UserPlus size={16} />}{" "}
            {loading
              ? "Saving..."
              : editingId
                ? "Update Account"
                : "Create Account"}
          </button>
        </form>

        <div className="bg-erp-panel card xl:col-span-3 overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                Team Accounts
              </h2>
            </div>
            <input
              className="input-base max-w-xs bg-erp-panel border border-slate-300"
              placeholder="Search accounts..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th">User</th>
                  <th className="th">Role</th>
                  <th className="th">Permissions</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u._id} className="border-t border-slate-100">
                    <td className="td">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="td">
                      <span className={`badge ${roleTone(u.role)}`}>
                        {roleLabels[u.role] || u.role}
                      </span>
                    </td>
                    <td className="td">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {Object.entries(u.permissions || {})
                          .filter(([, v]) => v)
                          .map(([k]) => (
                            <span
                              key={k}
                              className="badge bg-slate-50 border-slate-200 text-slate-600 capitalize"
                            >
                              {k.replace("timeLogs", "time logs")}
                            </span>
                          ))}
                      </div>
                    </td>
                    <td className="td">
                      <span
                        className={`badge ${u.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-red-50 text-red-700 border-red-100"}`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="td text-right">
                      {u.role !== "superadmin" && (
                        <div className="flex justify-end gap-2">
                          <button
                            className="btn-ghost px-2 py-2"
                            onClick={() => edit(u)}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            className="btn-ghost px-2 py-2"
                            onClick={() => toggleStatus(u)}
                          >
                            {u.status === "active" ? "Disable" : "Enable"}
                          </button>
                          <button
                            className="btn-danger px-2 py-2"
                            onClick={() => remove(u)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <div className="py-12 text-center text-sm text-slate-500">
                No accounts found.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
