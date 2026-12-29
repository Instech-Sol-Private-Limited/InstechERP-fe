"use client";

import { cloneElement, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  KeyRound,
  Filter,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Users,
  WalletCards,
  Receipt,
  X,
} from "lucide-react";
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
  employeesAPI,
  expensesAPI,
  payrollsAPI,
  payrollRunsAPI,
} from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { canSeeSalaries } from "../../lib/roles";
import { displayMoney } from "../../lib/currency";
import { useCurrencyView } from "../../hooks/useCurrencyView";
import CurrencyViewToggle from "../../components/CurrencyViewToggle";
import AttendancePanel from "../../components/hr/AttendancePanel";
import LeavesPanel from "../../components/hr/LeavesPanel";
import ShiftsPanel from "../../components/hr/ShiftsPanel";
import DevicesPanel from "../../components/hr/DevicesPanel";
import PortalAccessForm from "../../components/hr/PortalAccessForm";

const monthNow = new Date().toISOString().slice(0, 7);
const today = new Date().toISOString().slice(0, 10);
const categories = [
  "software",
  "office",
  "salary",
  "marketing",
  "internet",
  "equipment",
  "tax",
  "travel",
  "utilities",
  "rent",
  "maintenance",
  "other",
];
const emptyEmployee = {
  employeeName: "",
  contactNumber: "",
  email: "",
  cnic: "",
  designation: "",
  department: "",
  supervisor: "",
  workLocation: "",
  dateOfJoining: "",
  deviceUserId: "",
  bankName: "",
  bankAccountNumber: "",
  bankAccountTitle: "",
  basicSalary: "",
  status: "active",
  notes: "",
};
const emptyPayroll = {
  employee: "",
  employeeName: "",
  role: "",
  department: "",
  month: monthNow,
  workingDays: 26,
  presentDays: 26,
  paidLeaves: 0,
  unpaidLeaves: 0,
  absentDays: 0,
  lateDays: 0,
  baseSalary: "",
  allowance: 0,
  bonus: 0,
  overtime: 0,
  deductions: 0,
  advance: 0,
  loanDeduction: 0,
  tax: 0,
  currency: "PKR",
  status: "pending",
  paidDate: "",
  paymentMethod: "Bank Transfer",
  note: "",
};
const emptyExpense = {
  title: "",
  category: "office",
  amount: "",
  currency: "PKR",
  date: today,
  paidBy: "",
  paymentMethod: "Bank Transfer",
  vendor: "",
  status: "paid",
  note: "",
};

function Field({ label, children, className = "" }) {
  const child = cloneElement(children, {
    className: `bg-erp-panel border border-slate-300 ${children.props.className || ""}`,
  });

  return (
    <div className={className}>
      <label className="label">{label}</label>
      {child}
    </div>
  );
}
function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className=" bg-erp-panel border border-slate-300 card p-5">
      <div className="w-10 h-10 rounded-2xl  flex items-center justify-center text-slate-700">
        <Icon size={18} />
      </div>
      <p className="text-2xl font-bold text-slate-950 mt-3">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}
const TABS = [
    ["dashboard", "Dashboard"],
    ["employees", "Employees"],
    ["attendance", "Attendance"],
    ["leaves", "Leaves"],
    ["shifts", "Shifts"],
    ["devices", "Devices"],
    ["payroll", "Payroll"],
    ["expenses", "Expenses"],
    ["requests", "Salary Requests"],
];
const tabsFor = (user) =>
  TABS.filter(([id]) => {
    if (user?.role === "accountant")
      return !["attendance", "leaves", "shifts", "devices"].includes(id);
    return canSeeSalaries(user) || !["payroll", "requests"].includes(id);
  });
function Tabs({ items, tab, setTab }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([id, label]) => (
        <button
          key={id}
          onClick={() => setTab(id)}
          className={`module-tab ${tab === id ? "module-tab-active" : "module-tab-idle"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
const input = (value, onChange, props = {}) => (
  <input
    className="input-base"
    value={value ?? ""}
    onChange={(e) => onChange(e.target.value)}
    {...props}
  />
);
const toDateInput = (value) =>
  value ? new Date(value).toISOString().slice(0, 10) : "";

export default function HRPortalPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const { currencyView } = useCurrencyView();
  const [tab, setTab] = useState("dashboard");
  const showSalaries = canSeeSalaries(user);
  const canManageEmployees = !!user && user.role !== "accountant";
  const tabs = tabsFor(user);
  const expenseCategories = categories.filter(
    (c) => showSalaries || c !== "salary",
  );
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [runs, setRuns] = useState([]);
  const [filters, setFilters] = useState({
    month: monthNow,
    status: "",
    q: "",
    category: "",
  });
  const [employeeForm, setEmployeeForm] = useState(emptyEmployee);
  const [payrollForm, setPayrollForm] = useState(emptyPayroll);
  const [expenseForm, setExpenseForm] = useState(emptyExpense);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [editingPayroll, setEditingPayroll] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [accessFor, setAccessFor] = useState(null);
  const [requestNote, setRequestNote] = useState("");
  const [exchangeRate, setExchangeRate] = useState(280);
  const money = (amount, currency = "PKR") =>
    displayMoney(amount, currency, exchangeRate, currencyView);

  const load = async () => {
    setLoading(true);
    try {
      const [e, p, x, r] = await Promise.all([
        employeesAPI.list({
          q: filters.q || undefined,
          status: filters.status || undefined,
        }),
        showSalaries
          ? payrollsAPI.list({
              month: filters.month || undefined,
              status: filters.status || undefined,
            })
          : { data: {} },
        expensesAPI.list({
          month: filters.month || undefined,
          category: filters.category || undefined,
          status: filters.status || undefined,
          q: filters.q || undefined,
        }),
        showSalaries
          ? payrollRunsAPI.list({ month: filters.month || undefined })
          : { data: {} },
      ]);
      setEmployees(e.data.data || []);
      setPayrolls(p.data.data || []);
      setExpenses(x.data.data || []);
      setRuns(r.data.data || []);
      setExchangeRate(
        p.data.currencySettings?.usdToPkrRate ||
          x.data.currencySettings?.usdToPkrRate ||
          280,
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load HR portal");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (!user) return;
    if (user.role === "employee") router.replace("/portal");
    else if (user.role === "project_manager") router.replace("/dashboard/pm");
    else load();
  }, [user?.role]);

  const payrollTotal = payrolls.reduce(
    (s, p) => s + Number(p.netSalaryPKR ?? p.netSalary ?? 0),
    0,
  );
  const expenseTotal = expenses.reduce(
    (s, e) => s + Number(e.amountPKR ?? e.amount ?? 0),
    0,
  );
  const pendingPayroll = payrolls
    .filter((p) => p.status !== "paid")
    .reduce((s, p) => s + Number(p.netSalaryPKR ?? p.netSalary ?? 0), 0);
  const chart = useMemo(
    () =>
      showSalaries
        ? [
            { name: "Payroll", amount: payrollTotal },
            { name: "Expenses", amount: expenseTotal },
            { name: "Pending", amount: pendingPayroll },
          ]
        : [{ name: "Expenses", amount: expenseTotal }],
    [payrollTotal, expenseTotal, pendingPayroll, showSalaries],
  );

  const saveEmployee = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...employeeForm,
        dateOfJoining: employeeForm.dateOfJoining || null,
      };
      if (editingEmployee) await employeesAPI.update(editingEmployee, payload);
      else await employeesAPI.create(payload);
      toast.success(editingEmployee ? "Employee updated" : "Employee saved");
      setEmployeeForm(emptyEmployee);
      setEditingEmployee(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Employee save failed");
    }
  };
  const savePayroll = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...payrollForm,
        paidDate: payrollForm.paidDate || null,
      };
      if (editingPayroll) await payrollsAPI.update(editingPayroll, payload);
      else await payrollsAPI.create(payload);
      toast.success(
        editingPayroll ? "Payroll row updated" : "Payroll row saved",
      );
      setPayrollForm(emptyPayroll);
      setEditingPayroll(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Payroll save failed");
    }
  };
  const saveExpense = async (e) => {
    e.preventDefault();
    try {
      if (editingExpense) await expensesAPI.update(editingExpense, expenseForm);
      else await expensesAPI.create(expenseForm);
      toast.success(editingExpense ? "Expense updated" : "Expense saved");
      setExpenseForm(emptyExpense);
      setEditingExpense(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Expense save failed");
    }
  };
  const remove = async (api, id, label) => {
    if (!confirm(`Delete this ${label}?`)) return;
    try {
      await api.delete(id);
      toast.success(`${label} deleted`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || `Could not delete ${label}`);
    }
  };
  const pickEmployeeForPayroll = (id) => {
    const emp = employees.find((x) => x._id === id);
    if (!emp)
      return setPayrollForm({
        ...payrollForm,
        employee: "",
        employeeName: "",
        role: "",
        department: "",
        baseSalary: "",
      });
    setPayrollForm({
      ...payrollForm,
      employee: emp._id,
      employeeName: emp.employeeName,
      role: emp.designation || "",
      department: emp.department || "",
      baseSalary: emp.basicSalary || 0,
    });
  };
  const editEmployee = (emp) => {
    setEditingEmployee(emp._id);
    setEmployeeForm({
      ...emptyEmployee,
      ...emp,
      dateOfJoining: toDateInput(emp.dateOfJoining),
      basicSalary: emp.basicSalary ?? "",
    });
    setTab("employees");
  };
  const editPayroll = (row) => {
    setEditingPayroll(row._id);
    setPayrollForm({
      ...emptyPayroll,
      ...row,
      employee: row.employee?._id || row.employee || "",
      paidDate: toDateInput(row.paidDate),
    });
    setTab("payroll");
  };
  const editExpense = (row) => {
    setEditingExpense(row._id);
    setExpenseForm({
      ...emptyExpense,
      ...row,
      date: toDateInput(row.date) || today,
    });
    setTab("expenses");
  };
  const submitSalaryRequest = async () => {
    try {
      await payrollRunsAPI.submitMonth({
        month: filters.month,
        note: requestNote,
      });
      toast.success("Salary sheet sent to Super Admin");
      setRequestNote("");
      load();
      setTab("requests");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not submit request");
    }
  };
  const resubmitRequest = async (id) => {
    try {
      await payrollRunsAPI.recalculate(id, {
        resubmit: true,
        note: "Updated and resubmitted by HR",
      });
      toast.success("Request resubmitted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not resubmit");
    }
  };

  return (
    <div className="min-h-screen bg-erp-bg flex">
      <aside className="hidden lg:flex w-72 flex-col bg-erp-bg border-r border-slate-200 p-4">
        <div className="flex items-center gap-3 px-2 py-3">
         
          <div>
            <p className="font-bold text-erp-ink">Instech ERP</p>
            <p className="text-xs text-slate-500">HR Workspace</p>
          </div>
        </div>
        <nav className="mt-6 space-y-2">
          {tabs.map(
            ([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`w-full text-left px-4 py-3 rounded-2xl text-sm font-semibold capitalize transition-all ${tab === id ? "bg-erp-button text-white shadow-sm" : "text-slate-600 hover:text-slate-950 hover:bg-slate-100"}`}
              >
                {label}
              </button>
            ),
          )}
        </nav>
        <div className="mt-auto space-y-3">
          {/* <CurrencyViewToggle /> */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-sm font-semibold text-slate-900">
              {user?.name || "HR User"}
            </p>
            <p className="text-xs text-slate-500 capitalize">
              {(user?.role || "hr").replace("_", " ")}
            </p>
          </div>
          <button
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="btn-ghost w-full flex items-center justify-center gap-2"
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-erp-bg backdrop-blur-xl">
          <div className="max-w-[1540px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
             
              <div>
                <p className="font-semibold text-slate-950">
                   HR Portal
                </p>
                <p className="text-xs text-slate-500">
                  {showSalaries
                    ? "Employees, salary sheets, expenses and approval requests"
                    : "Employees, attendance, leave and expenses"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {user && user.role !== "hr" && (
                <Link
                  href="/dashboard"
                  aria-label="Back to dashboard"
                  className="btn-ghost flex items-center gap-2"
                >
                  <ArrowLeft size={15} />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              )}
              <CurrencyViewToggle compact />
              {/* <button
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="btn-ghost flex items-center gap-2"
              >
                <LogOut size={15} /> Logout
              </button> */}
            </div>
          </div>
        </header>
        <main className="max-w-[1540px] mx-auto px-4 md:px-8 py-8 space-y-7">
          <section className="bg-erp-panel hero-card p-6 md:p-8 flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
            <div>
              {/* <p className="page-kicker">HR Suite</p> */}
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">{showSalaries ? "People & Payroll" : "People"}</h1>
              <p className="text-gray-500 text-sm mt-2 max-w-2xl leading-relaxed">
                {showSalaries
                  ? "Salary, employee records and HR expenses in one flow."
                  : "Employee records, attendance and HR expenses in one flow."}
              </p>
            </div>
          </section>

          {/* The sidebar is hidden on small screens */}
          <div className="lg:hidden">
            <Tabs items={tabs} tab={tab} setTab={setTab} />
          </div>

          <div className="bg-erp-panel card p-4 md:p-5 flex flex-col xl:flex-row gap-3 xl:items-end xl:justify-between">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
              <Field label="Month">
                <input
                  type="month"
                  value={filters.month}
                  onChange={(e) =>
                    setFilters({ ...filters, month: e.target.value })
                  }
                  className="input-base bg-erp-panel border border-slate-300"
                />
              </Field>
              <Field label="Status">
                <select
                  value={filters.status}
                  onChange={(e) =>
                    setFilters({ ...filters, status: e.target.value })
                  }
                  className="input-base bg-erp-panel border border-slate-300 "
                >
                  <option value="">All</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="hold">Hold</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
              <Field label="Expense Category">
                <select
                  value={filters.category}
                  onChange={(e) =>
                    setFilters({ ...filters, category: e.target.value })
                  }
                  className="input-base bg-erp-panel border border-slate-300"
                >
                  <option value="">All Categories</option>
                  {expenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Search">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 "
                  />
                  <input
                    value={filters.q}
                    onChange={(e) =>
                      setFilters({ ...filters, q: e.target.value })
                    }
                    className="input-base pl-10 bg-erp-panel border border-slate-300"
                    placeholder="Employee, vendor..."
                  />
                </div>
              </Field>
            </div>
            <button
              onClick={load}
              className="btn-primary flex items-center justify-center gap-2"
            >
              <Filter size={15} /> Apply Filters
            </button>
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-950 rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {tab === "dashboard" && (
                <div className="space-y-6">
                  <div className="grid md:grid-cols-4 gap-4">
                    <Stat
                      icon={Users}
                      label="Employees"
                      value={employees.length}
                      hint="Active and inactive records"
                    />
                    {showSalaries && (
                    <Stat
                      icon={WalletCards}
                      label="Monthly Payroll"
                      value={money(payrollTotal, "PKR")}
                      hint={filters.month}
                    />
                    )}
                    <Stat
                      icon={Receipt}
                      label="Monthly Expenses"
                      value={money(expenseTotal, "PKR")}
                      hint="Filtered view"
                    />
                    {showSalaries && (
                    <Stat
                      icon={Clock}
                      label="Pending Outflow"
                      value={money(pendingPayroll, "PKR")}
                      hint="Not marked paid"
                    />
                    )}
                  </div>
                  <div className="grid lg:grid-cols-3 gap-6">
                    <div className=" bg-erp-panel border border-slate-300 card p-6 lg:col-span-2">
                      <h2 className="text-lg font-bold text-slate-950">
                        Monthly Snapshot
                      </h2>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={chart}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                          />
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip formatter={(value) => money(value, "PKR")} />
                          <Bar
                            dataKey="amount"
                            fill="#0f172a"
                            radius={[10, 10, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    {showSalaries && (
                    <div className="bg-erp-panel border border-slate-300 card p-6">
                      <h2 className="text-lg font-bold text-slate-950">
                        Approval Flow
                      </h2>
                      <div className="mt-5 space-y-4">
                        {[
                          "Prepare salary sheet",
                          "Submit to Super Admin",
                          "Review / Amendment",
                          "Approve and mark paid",
                        ].map((s, i) => (
                          <div key={s} className="flex gap-3">
                            <div className="timeline-dot">{i + 1}</div>
                            <div>
                              <p className="font-semibold text-slate-950">
                                {s}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    )}
                  </div>
                </div>
              )}

              {tab === "employees" && (
                <div className="grid xl:grid-cols-3 gap-6">
                  {canManageEmployees && (
                  <form onSubmit={saveEmployee} className="bg-erp-panel border border-slate-300 card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-semibold text-slate-950">
                        {editingEmployee ? "Edit Employee" : "Add Employee"}
                      </h2>
                      {editingEmployee && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmployee(null);
                            setEmployeeForm(emptyEmployee);
                          }}
                          className="btn-ghost px-3"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <div className="grid md:grid-cols-2 gap-3">
                      <Field label="Employee Name" className="md:col-span-2">
                        {input(
                          employeeForm.employeeName,
                          (v) =>
                            setEmployeeForm({
                              ...employeeForm,
                              employeeName: v,
                            }),
                          { required: true },
                        )}
                      </Field>
                      <Field label="Designation">
                        {input(employeeForm.designation, (v) =>
                          setEmployeeForm({ ...employeeForm, designation: v }),
                        )}
                      </Field>
                      <Field label="Department">
                        {input(employeeForm.department, (v) =>
                          setEmployeeForm({ ...employeeForm, department: v }),
                        )}
                      </Field>
                      <Field label="Email">
                        {input(
                          employeeForm.email,
                          (v) => setEmployeeForm({ ...employeeForm, email: v }),
                          { type: "email" },
                        )}
                      </Field>
                      <Field label="Contact Number">
                        {input(employeeForm.contactNumber, (v) =>
                          setEmployeeForm({
                            ...employeeForm,
                            contactNumber: v,
                          }),
                        )}
                      </Field>
                      <Field label="CNIC">
                        {input(employeeForm.cnic, (v) =>
                          setEmployeeForm({ ...employeeForm, cnic: v }),
                        )}
                      </Field>
                      <Field label="Supervisor">
                        {input(employeeForm.supervisor, (v) =>
                          setEmployeeForm({ ...employeeForm, supervisor: v }),
                        )}
                      </Field>
                      <Field label="Work Location">
                        {input(employeeForm.workLocation, (v) =>
                          setEmployeeForm({ ...employeeForm, workLocation: v }),
                        )}
                      </Field>
                      <Field label="Joining Date">
                        <input
                          type="date"
                          className="input-base"
                          value={employeeForm.dateOfJoining || ""}
                          onChange={(e) =>
                            setEmployeeForm({
                              ...employeeForm,
                              dateOfJoining: e.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Attendance Device ID">
                        {input(employeeForm.deviceUserId, (v) =>
                          setEmployeeForm({ ...employeeForm, deviceUserId: v }),
                        )}
                      </Field>
                      <Field label="Bank Name">
                        {input(employeeForm.bankName, (v) =>
                          setEmployeeForm({ ...employeeForm, bankName: v }),
                        )}
                      </Field>
                      <Field label="Account Number">
                        {input(employeeForm.bankAccountNumber, (v) =>
                          setEmployeeForm({
                            ...employeeForm,
                            bankAccountNumber: v,
                          }),
                        )}
                      </Field>
                      <Field label="Account Title">
                        {input(employeeForm.bankAccountTitle, (v) =>
                          setEmployeeForm({
                            ...employeeForm,
                            bankAccountTitle: v,
                          }),
                        )}
                      </Field>
                      {showSalaries && (
                      <Field label="Basic Salary">
                        {input(
                          employeeForm.basicSalary,
                          (v) =>
                            setEmployeeForm({
                              ...employeeForm,
                              basicSalary: v,
                            }),
                          { type: "number" },
                        )}
                      </Field>
                      )}
                      <Field label="Status">
                        <select
                          className="input-base"
                          value={employeeForm.status}
                          onChange={(e) =>
                            setEmployeeForm({
                              ...employeeForm,
                              status: e.target.value,
                            })
                          }
                        >
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="terminated">Terminated</option>
                        </select>
                      </Field>
                      <Field label="Notes" className="md:col-span-2">
                        <textarea
                          className="input-base min-h-[90px]"
                          value={employeeForm.notes || ""}
                          onChange={(e) =>
                            setEmployeeForm({
                              ...employeeForm,
                              notes: e.target.value,
                            })
                          }
                        />
                      </Field>
                    </div>
                    <button className="btn-primary w-full flex items-center justify-center gap-2">
                      <Plus size={16} />{" "}
                      {editingEmployee ? "Update Employee" : "Save Employee"}
                    </button>
                  </form>
                  )}
                  <div className={`space-y-4 min-w-0 ${canManageEmployees ? "xl:col-span-2" : "xl:col-span-3"}`}>
                  {accessFor && (
                    <PortalAccessForm
                      key={accessFor._id}
                      employee={accessFor}
                      onClose={() => setAccessFor(null)}
                      onSaved={() => {
                        setAccessFor(null);
                        load();
                      }}
                    />
                  )}
                  <div className="card overflow-x-auto bg-erp-panel border border-slate-300">
                    <table className="w-full text-sm ">
                      <thead>
                        <tr>
                          <th className="th">Employee</th>
                          <th className="th">Department</th>
                          <th className="th">Bank</th>
                          {showSalaries && (
                            <th className="th text-right">Salary</th>
                          )}
                          {canManageEmployees && (
                            <th className="th text-right">Action</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {employees.map((emp) => (
                          <tr
                            key={emp._id}
                            className="border-b border-slate-100"
                          >
                            <td className="td">
                              <p className="font-semibold text-slate-950">
                                {emp.employeeName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {emp.designation || "—"} ·{" "}
                                {emp.contactNumber || emp.email || "No contact"}
                              </p>
                            </td>
                            <td className="td">
                              {emp.department || "—"}
                              <p className="text-xs text-slate-400">
                                {emp.status}
                              </p>
                            </td>
                            <td className="td">
                              {emp.bankName || "—"}
                              <p className="text-xs text-slate-400">
                                {emp.bankAccountTitle ||
                                  emp.bankAccountNumber ||
                                  ""}
                              </p>
                            </td>
                            {showSalaries && (
                              <td className="td text-right font-semibold">
                                {money(emp.basicSalary, "PKR")}
                              </td>
                            )}
                            {canManageEmployees && (
                            <td className="td text-right whitespace-nowrap">
                              <button
                                onClick={() => setAccessFor(emp)}
                                title={emp.portalAccount ? `Portal access: ${emp.portalAccount.status}` : "Give portal access"}
                                aria-label={`Portal access for ${emp.employeeName}`}
                                className={`btn-ghost mr-2 px-3 ${emp.portalAccount?.status === "active" ? "text-emerald-700" : ""}`}
                              >
                                <KeyRound size={14} />
                              </button>
                              <button
                                onClick={() => editEmployee(emp)}
                                className="btn-ghost mr-2 px-3"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() =>
                                  remove(employeesAPI, emp._id, "employee")
                                }
                                className="btn-danger"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </div>
                </div>
              )}

              {tab === "attendance" && <AttendancePanel month={filters.month} />}
              {tab === "leaves" && <LeavesPanel />}
              {tab === "shifts" && <ShiftsPanel />}

              {tab === "devices" && <DevicesPanel />}

              {tab === "payroll" && (
                <div className="grid xl:grid-cols-3 gap-6">
                  <form onSubmit={savePayroll} className="bg-erp-panel border border-slate-300 card p-6 space-y-4">
                    <div className="flex items-center justify-between ">
                      <h2 className="font-semibold text-slate-950">
                        {editingPayroll
                          ? "Edit Payroll Row"
                          : "Add Payroll Row"}
                      </h2>
                      {editingPayroll && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPayroll(null);
                            setPayrollForm(emptyPayroll);
                          }}
                          className="btn-ghost px-3"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <Field label="Employee">
                      <select
                        className="input-base bg-erp-panel border border-slate-300"
                        value={payrollForm.employee || ""}
                        onChange={(e) => pickEmployeeForPayroll(e.target.value)}
                      >
                        <option value="">Manual / Select Employee</option>
                        {employees.map((e) => (
                          <option key={e._id} value={e._id}>
                            {e.employeeName}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <div className="grid md:grid-cols-2 gap-3">
                      <Field label="Employee Name">
                        {input(
                          payrollForm.employeeName,
                          (v) =>
                            setPayrollForm({ ...payrollForm, employeeName: v }),
                          { required: true },
                        )}
                      </Field>
                      <Field label="Role/Designation">
                        {input(payrollForm.role, (v) =>
                          setPayrollForm({ ...payrollForm, role: v }),
                        )}
                      </Field>
                      <Field label="Department">
                        {input(payrollForm.department, (v) =>
                          setPayrollForm({ ...payrollForm, department: v }),
                        )}
                      </Field>
                      <Field label="Month">
                        <input
                          type="month"
                          className="input-base"
                          value={payrollForm.month}
                          onChange={(e) =>
                            setPayrollForm({
                              ...payrollForm,
                              month: e.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Working Days">
                        {input(
                          payrollForm.workingDays,
                          (v) =>
                            setPayrollForm({ ...payrollForm, workingDays: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Present Days">
                        {input(
                          payrollForm.presentDays,
                          (v) =>
                            setPayrollForm({ ...payrollForm, presentDays: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Paid Leaves">
                        {input(
                          payrollForm.paidLeaves,
                          (v) =>
                            setPayrollForm({ ...payrollForm, paidLeaves: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Unpaid Leaves">
                        {input(
                          payrollForm.unpaidLeaves,
                          (v) =>
                            setPayrollForm({ ...payrollForm, unpaidLeaves: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Absent Days">
                        {input(
                          payrollForm.absentDays,
                          (v) =>
                            setPayrollForm({ ...payrollForm, absentDays: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Late Days">
                        {input(
                          payrollForm.lateDays,
                          (v) =>
                            setPayrollForm({ ...payrollForm, lateDays: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Base Salary">
                        {input(
                          payrollForm.baseSalary,
                          (v) =>
                            setPayrollForm({ ...payrollForm, baseSalary: v }),
                          { type: "number", required: true },
                        )}
                      </Field>
                      <Field label="Allowance">
                        {input(
                          payrollForm.allowance,
                          (v) =>
                            setPayrollForm({ ...payrollForm, allowance: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Bonus">
                        {input(
                          payrollForm.bonus,
                          (v) => setPayrollForm({ ...payrollForm, bonus: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Overtime">
                        {input(
                          payrollForm.overtime,
                          (v) =>
                            setPayrollForm({ ...payrollForm, overtime: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Deductions">
                        {input(
                          payrollForm.deductions,
                          (v) =>
                            setPayrollForm({ ...payrollForm, deductions: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Advance">
                        {input(
                          payrollForm.advance,
                          (v) => setPayrollForm({ ...payrollForm, advance: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Loan Deduction">
                        {input(
                          payrollForm.loanDeduction,
                          (v) =>
                            setPayrollForm({
                              ...payrollForm,
                              loanDeduction: v,
                            }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Tax">
                        {input(
                          payrollForm.tax,
                          (v) => setPayrollForm({ ...payrollForm, tax: v }),
                          { type: "number" },
                        )}
                      </Field>
                      <Field label="Currency">
                        <select
                          className="input-base bg-erp-panel border border-slate-300"
                          value={payrollForm.currency}
                          onChange={(e) =>
                            setPayrollForm({
                              ...payrollForm,
                              currency: e.target.value,
                            })
                          }
                        >
                          <option value="PKR">PKR</option>
                          <option value="USD">USD</option>
                        </select>
                      </Field>
                      <Field label="Status">
                        <select
                          className="input-base bg-erp-panel border border-slate-300"
                          value={payrollForm.status}
                          onChange={(e) =>
                            setPayrollForm({
                              ...payrollForm,
                              status: e.target.value,
                            })
                          }
                        >
                          <option value="draft">Draft</option>
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="hold">Hold</option>
                        </select>
                      </Field>
                      <Field label="Paid Date">
                        <input
                          type="date"
                          className="input-base bg-erp-panel border border-slate-300"
                          value={payrollForm.paidDate || ""}
                          onChange={(e) =>
                            setPayrollForm({
                              ...payrollForm,
                              paidDate: e.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Payment Method">
                        {input(payrollForm.paymentMethod, (v) =>
                          setPayrollForm({ ...payrollForm, paymentMethod: v }),
                        )}
                      </Field>
                      <Field label="Note" className="md:col-span-2">
                        <textarea
                          className="input-base min-h-[90px] bg-erp-panel border border-slate-300"
                          value={payrollForm.note || ""}
                          onChange={(e) =>
                            setPayrollForm({
                              ...payrollForm,
                              note: e.target.value,
                            })
                          }
                        />
                      </Field>
                    </div>
                    <button className="btn-primary w-full flex items-center justify-center gap-2">
                      <Plus size={16} />{" "}
                      {editingPayroll ? "Update Payroll" : "Save Payroll"}
                    </button>
                  </form>
                  <div className="xl:col-span-2 card overflow-hidden bg-erp-panel border border-slate-300">
                    <div className="p-5 bg-erp-panel border-b border-slate-200 flex justify-between ">
                      <h2 className="font-semibold text-slate-950">
                        Salary Sheet - {filters.month}
                      </h2>
                      <button
                        onClick={submitSalaryRequest}
                        className="btn-secondary bg-erp-button text-erp-panel flex items-center gap-2"
                      >
                        <Send size={15} /> Send for Approval
                      </button>
                    </div>
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="th">Employee</th>
                          <th className="th">Attendance</th>
                          <th className="th">Gross</th>
                          <th className="th">Status</th>
                          <th className="th text-right">Net</th>
                          <th className="th text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payrolls.map((p) => (
                          <tr key={p._id} className="border-b border-slate-100">
                            <td className="td">
                              <p className="font-semibold text-slate-950">
                                {p.employeeName}
                              </p>
                              <p className="text-xs text-slate-500">
                                {p.role || p.department || "—"} · {p.month}
                              </p>
                            </td>
                            <td className="td">
                              {p.presentDays || 0}/{p.workingDays || 0}
                              <p className="text-xs text-slate-400">
                                Absent {p.absentDays || 0} · Late{" "}
                                {p.lateDays || 0}
                              </p>
                            </td>
                            <td className="td font-semibold">
                              {money(p.grossSalary, p.currency || "PKR")}
                            </td>
                            <td className="td">
                              <span
                                className={`badge ${p.status === "paid" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}
                              >
                                {p.status}
                              </span>
                            </td>
                            <td className="td text-right font-semibold">
                              {money(p.netSalary, p.currency || "PKR")}
                            </td>
                            <td className="td text-right">
                              <button
                                onClick={() => editPayroll(p)}
                                className="btn-ghost mr-2 px-3"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() =>
                                  remove(payrollsAPI, p._id, "payroll")
                                }
                                className="btn-danger"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "expenses" && (
                <div className="grid xl:grid-cols-3 gap-6">
                  <form onSubmit={saveExpense} className="bg-erp-panel border border-slate-300 card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-semibold text-slate-950">
                        {editingExpense ? "Edit Expense" : "Add Expense"}
                      </h2>
                      {editingExpense && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExpense(null);
                            setExpenseForm(emptyExpense);
                          }}
                          className="btn-ghost px-3"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <div className="grid md:grid-cols-2 gap-3">
                      <Field label="Title" className="md:col-span-2">
                        {input(
                          expenseForm.title,
                          (v) => setExpenseForm({ ...expenseForm, title: v }),
                          { required: true },
                        )}
                      </Field>
                      <Field label="Category">
                        <select
                          className="input-base bg-erp-panel border border-slate-300"
                          value={expenseForm.category}
                          onChange={(e) =>
                            setExpenseForm({
                              ...expenseForm,
                              category: e.target.value,
                            })
                          }
                        >
                          {expenseCategories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Amount">
                        {input(
                          expenseForm.amount,
                          (v) => setExpenseForm({ ...expenseForm, amount: v }),
                          { type: "number", required: true },
                        )}
                      </Field>
                      <Field label="Currency">
                        <select
                          className="input-base bg-erp-panel border border-slate-300"
                          value={expenseForm.currency}
                          onChange={(e) =>
                            setExpenseForm({
                              ...expenseForm,
                              currency: e.target.value,
                            })
                          }
                        >
                          <option value="PKR">PKR</option>
                          <option value="USD">USD</option>
                        </select>
                      </Field>
                      <Field label="Date">
                        <input
                          type="date"
                          className="input-base bg-erp-panel border border-slate-300"
                          value={expenseForm.date}
                          onChange={(e) =>
                            setExpenseForm({
                              ...expenseForm,
                              date: e.target.value,
                            })
                          }
                        />
                      </Field>
                      <Field label="Paid By">
                        {input(expenseForm.paidBy, (v) =>
                          setExpenseForm({ ...expenseForm, paidBy: v }),
                        )}
                      </Field>
                      <Field label="Payment Method">
                        {input(expenseForm.paymentMethod, (v) =>
                          setExpenseForm({ ...expenseForm, paymentMethod: v }),
                        )}
                      </Field>
                      <Field label="Vendor">
                        {input(expenseForm.vendor, (v) =>
                          setExpenseForm({ ...expenseForm, vendor: v }),
                        )}
                      </Field>
                      <Field label="Status">
                        <select
                          className="input-base bg-erp-panel border border-slate-300"
                          value={expenseForm.status}
                          onChange={(e) =>
                            setExpenseForm({
                              ...expenseForm,
                              status: e.target.value,
                            })
                          }
                        >
                          <option value="paid">Paid</option>
                          <option value="pending">Pending</option>
                        </select>
                      </Field>
                      <Field label="Note" className="md:col-span-2">
                        <textarea
                          className="input-base min-h-[90px]"
                          value={expenseForm.note || ""}
                          onChange={(e) =>
                            setExpenseForm({
                              ...expenseForm,
                              note: e.target.value,
                            })
                          }
                        />
                      </Field>
                    </div>
                    <button className="btn-primary w-full flex items-center justify-center gap-2">
                      <Plus size={16} />{" "}
                      {editingExpense ? "Update Expense" : "Save Expense"}
                    </button>
                  </form>
                  <div className="xl:col-span-2 card overflow-hidden bg-erp-panel border border-slate-300">
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="th">Expense</th>
                          <th className="th">Category</th>
                          <th className="th">Paid By</th>
                          <th className="th">Status</th>
                          <th className="th text-right">Amount</th>
                          <th className="th text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expenses.map((ex) => (
                          <tr
                            key={ex._id}
                            className="border-b border-slate-100"
                          >
                            <td className="td">
                              <p className="font-semibold text-slate-950">
                                {ex.title}
                              </p>
                              <p className="text-xs text-slate-500">
                                {ex.vendor || "No vendor"} ·{" "}
                                {toDateInput(ex.date)}
                              </p>
                            </td>
                            <td className="td capitalize">{ex.category}</td>
                            <td className="td">
                              {ex.paidBy || "—"}
                              <p className="text-xs text-slate-400">
                                {ex.paymentMethod || ""}
                              </p>
                            </td>
                            <td className="td">{ex.status}</td>
                            <td className="td text-right font-semibold">
                              {money(ex.amount, ex.currency || "PKR")}
                            </td>
                            <td className="td text-right">
                              <button
                                onClick={() => editExpense(ex)}
                                className="btn-ghost mr-2 px-3"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() =>
                                  remove(expensesAPI, ex._id, "expense")
                                }
                                className="btn-danger"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "requests" && (
                <div className="grid xl:grid-cols-3 gap-6">
                  <div className="card p-6 bg-erp-panel border border-slate-300">
                    <h2 className="font-bold text-slate-950">
                      Submit Salary Sheet
                    </h2>
                    <textarea
                      className="input-base mt-4 min-h-[120px] bg-erp-panel border border-slate-300"
                      placeholder="Optional note for Super Admin"
                      value={requestNote}
                      onChange={(e) => setRequestNote(e.target.value)}
                    />
                    <button
                      onClick={submitSalaryRequest}
                      className="btn-primary w-full mt-4 flex items-center justify-center gap-2"
                    >
                      <Send size={16} /> Submit {filters.month}
                    </button>
                  </div>
                  <div className="xl:col-span-2 space-y-3">
                    {runs.map((r) => (
                      <div key={r._id} className="card p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-semibold text-slate-950">
                              {r.title || `Salary Sheet ${r.month}`}
                            </p>
                            <p className="text-sm text-slate-500 mt-1">
                              {r.employeeCount} employees •{" "}
                              {money(r.netTotal, "PKR")} • {r.month}
                            </p>
                            {r.amendmentReason && (
                              <p className="text-sm text-rose-600 mt-2">
                                <AlertTriangle
                                  size={14}
                                  className="inline mr-1"
                                />{" "}
                                {r.amendmentReason}
                              </p>
                            )}
                          </div>
                          <span
                            className={`badge ${r.status === "approved" || r.status === "paid" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : r.status === "amendment_requested" ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}
                          >
                            {String(r.status).replaceAll("_", " ")}
                          </span>
                        </div>
                        {r.status === "amendment_requested" && (
                          <button
                            onClick={() => resubmitRequest(r._id)}
                            className="btn-secondary mt-4 flex items-center gap-2"
                          >
                            <RefreshCw size={15} /> Recalculate & Resubmit
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
