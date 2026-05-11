"use client";
import { useEffect, useMemo, useState } from "react";
import { expensesAPI, payrollsAPI } from "../../../lib/api";
import { useAuth } from "../../../contexts/AuthContext";
import toast from "react-hot-toast";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Plus,
  Receipt,
  Trash2,
  Wallet,
  Users,
  TrendingDown,
  X,
  Briefcase,
  Calendar,
  Tag,
  DollarSign,
  User,
  CreditCard,
  FileText,
  Search,
  Filter,
} from "lucide-react";
import { format } from "date-fns";
import { displayMoney } from "../../../lib/currency";
import { useCurrencyView } from "../../../hooks/useCurrencyView";
import CurrencyViewToggle from "../../../components/CurrencyViewToggle";

const cats = [
  "software",
  "office",
  "salary",
  "marketing",
  "internet",
  "equipment",
  "tax",
  "travel",
  "other",
];
const monthNow = new Date().toISOString().slice(0, 7);
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function Money({ value, currency, rate, view, className = "" }) {
  return (
    <span className={`font-mono tracking-tight ${className}`}>
      {displayMoney(value, currency || "PKR", rate || 280, view)}
    </span>
  );
}

function Field({ label, children, className = "" }) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}

function AddExpense({ onDone }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "software",
    amount: "",
    date: new Date().toISOString().slice(0, 10),
    vendor: "",
    paymentMethod: "Bank Transfer",
    status: "paid",
    note: "",
  });
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await expensesAPI.create(form);
      toast.success("Expense added");
      setOpen(false);
      setForm({ ...form, title: "", amount: "", vendor: "", note: "" });
      onDone();
    } catch {
      toast.error("Could not add expense");
    } finally {
      setSaving(false);
    }
  };
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="group relative inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl shadow-sm hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 transition-all duration-200"
      >
        <Plus
          size={16}
          className="group-hover:scale-110 transition-transform"
        />
        <span>Add Expense</span>
      </button>
    );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-all duration-200">
      <div className="bg-erp-panel rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0  backdrop-blur-sm border-b border-gray-100 px-6 py-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">New Expense</h3>
          <button
            onClick={() => setOpen(false)}
            className="p-1 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>
        <form onSubmit={submit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Expense title" className="md:col-span-2">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900 placeholder:text-gray-400"
                placeholder="e.g. Upwork Connects / Office rent"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </Field>
            <Field label="Category">
              <select
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900 capitalize"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {cats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
            </Field>
            <Field label="Date">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Vendor / supplier">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Vendor name"
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              />
            </Field>
            <Field label="Payment method">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Bank Transfer"
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value })
                }
              />
            </Field>
            <Field label="Status">
              <select
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>
            </Field>
            <Field label="Note" className="md:col-span-2">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Optional note"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex gap-3 justify-end mt-8 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-white bg-gray-900 rounded-xl hover:bg-gray-800 disabled:opacity-50 transition-colors shadow-sm"
            >
              {saving ? "Saving..." : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddPayroll({ onDone }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    employeeName: "",
    role: "",
    month: monthNow,
    baseSalary: "",
    bonus: 0,
    deductions: 0,
    status: "pending",
    paymentMethod: "Bank Transfer",
    note: "",
  });
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await payrollsAPI.create(form);
      toast.success("Payroll added");
      setOpen(false);
      setForm({
        ...form,
        employeeName: "",
        role: "",
        baseSalary: "",
        bonus: 0,
        deductions: 0,
        note: "",
      });
      onDone();
    } catch {
      toast.error("Could not add payroll");
    } finally {
      setSaving(false);
    }
  };
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="group relative inline-flex items-center gap-2 px-5 py-2.5 bg-erp-panel border border-slate-300 text-gray-700 text-sm font-medium rounded-xl shadow-sm hover:bg-gray-50 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-200 transition-all duration-200"
      >
        <Users
          size={16}
          className="group-hover:scale-110 transition-transform"
        />
        <span>Add Payroll</span>
      </button>
    );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm transition-all duration-200">
      <div className="bg-erp-panel rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0  backdrop-blur-sm border-b border-gray-100 px-6 py-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">New Payroll</h3>
          <button
            onClick={() => setOpen(false)}
            className="p-1 rounded-full hover:bg-gray-100 transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>
        <form onSubmit={submit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Employee name">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Employee name"
                value={form.employeeName}
                onChange={(e) =>
                  setForm({ ...form, employeeName: e.target.value })
                }
                required
              />
            </Field>
            <Field label="Role">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Designation"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              />
            </Field>
            <Field label="Payroll month">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                type="month"
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                required
              />
            </Field>
            <Field label="Base salary">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={form.baseSalary}
                onChange={(e) =>
                  setForm({ ...form, baseSalary: e.target.value })
                }
                required
              />
            </Field>
            <Field label="Bonus">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={form.bonus}
                onChange={(e) => setForm({ ...form, bonus: e.target.value })}
              />
            </Field>
            <Field label="Deductions">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={form.deductions}
                onChange={(e) =>
                  setForm({ ...form, deductions: e.target.value })
                }
              />
            </Field>
            <Field label="Status">
              <select
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
              </select>
            </Field>
            <Field label="Payment method">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Bank Transfer"
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value })
                }
              />
            </Field>
            <Field label="Note" className="md:col-span-2">
              <input
                className="w-full px-4 py-2.5 bg-erp-panel border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-gray-400 focus:border-gray-400 transition-all text-gray-900"
                placeholder="Optional note"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
              />
            </Field>
          </div>
          <div className="flex gap-3 justify-end mt-8 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-medium text-white bg-gray-900 rounded-xl hover:bg-gray-800 disabled:opacity-50 transition-colors shadow-sm"
            >
              {saving ? "Saving..." : "Save Payroll"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ExpensesPage() {
  const { user } = useAuth();
  const { currencyView } = useCurrencyView();
  const [expenses, setExpenses] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const rate = stats?.exchangeRate || 280;

  const load = async () => {
    setLoading(true);
    try {
      const [e, p, s] = await Promise.all([
        expensesAPI.list(),
        payrollsAPI.list(),
        expensesAPI.stats(),
      ]);
      setExpenses(e.data.data);
      setPayrolls(p.data.data);
      setStats(s.data.data);
    } catch {
      toast.error("Failed to load expense module");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const chart = useMemo(
    () =>
      (stats?.monthlyExpenses || []).map((x) => {
        const [y, m] = x.month.split("-");
        return {
          name: `${MONTH_NAMES[+m - 1]} ${y.slice(2)}`,
          amount: x.amount,
        };
      }),
    [stats],
  );

  const delExpense = async (id) => {
    if (!confirm("Delete this expense?")) return;
    await expensesAPI.delete(id);
    toast.success("Expense deleted");
    load();
  };

  const delPayroll = async (id) => {
    if (!confirm("Delete this payroll record?")) return;
    await payrollsAPI.delete(id);
    toast.success("Payroll deleted");
    load();
  };

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <section className="bg-erp-panel rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-gray-500 text-sm font-medium mb-1"></div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
            Expenses & Payroll
          </h1>
          <p className="text-gray-500 text-sm mt-1 max-w-md">
            Track business spending and manage employee compensation in one
            place.
          </p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <AddPayroll onDone={load} />
          <AddExpense onDone={load} />
        </div>
      </section>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-gray-800 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
                  <Receipt size={20} className="text-gray-700" />
                </div>
                <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Expenses
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900 tracking-tight">
                <Money
                  currency="PKR"
                  rate={rate}
                  view={currencyView}
                  value={stats?.totalExpenses}
                />
              </p>
              <p className="text-xs text-gray-500 mt-1">Total paid expenses</p>
            </div>

            <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
                  <Users size={20} className="text-gray-700" />
                </div>
                <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Payroll
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900 tracking-tight">
                <Money
                  currency="PKR"
                  rate={rate}
                  view={currencyView}
                  value={stats?.totalPayroll}
                />
              </p>
              <p className="text-xs text-gray-500 mt-1">Total paid payroll</p>
            </div>

            <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
                  <Wallet size={20} className="text-gray-700" />
                </div>
                <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Pending
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900 tracking-tight">
                <Money
                  currency="PKR"
                  rate={rate}
                  view={currencyView}
                  value={
                    (stats?.pendingExpenses || 0) + (stats?.pendingPayroll || 0)
                  }
                />
              </p>
              <p className="text-xs text-gray-500 mt-1">Upcoming outflows</p>
            </div>

            <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all duration-200">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2  rounded-lg group-hover:scale-105 transition-transform">
                  <TrendingDown size={20} className="text-gray-700" />
                </div>
                <span className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                  Records
                </span>
              </div>
              <p className="text-2xl font-bold text-gray-900 tracking-tight">
                {expenses.length + payrolls.length}
              </p>
              <p className="text-xs text-gray-500 mt-1">Total transactions</p>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-base font-semibold text-gray-900">
                  Monthly Trend
                </h2>
                <div className="h-px flex-1 mx-4 bg-gray-100"></div>
                <span className="text-xs text-gray-400">Last 12 months</span>
              </div>
              {chart.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={chart}>
                    <defs>
                      <linearGradient
                        id="expenseGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#1f2937"
                          stopOpacity={0.12}
                        />
                        <stop
                          offset="95%"
                          stopColor="#1f2937"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "12px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
                        fontSize: "12px",
                        color: "#0f172a",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="#1f2937"
                      strokeWidth={2}
                      fill="url(#expenseGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="p-3 bg-gray-50 rounded-full mb-3">
                    <TrendingDown size={24} className="text-erp-muted" />
                  </div>
                  <p className="text-erp-muted text-sm">No expense data yet</p>
                  <p className="text-erp-muted text-xs mt-1">
                    Add your first expense to see trends
                  </p>
                </div>
              )}
            </div>

            <div className="bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-base font-semibold text-gray-900">
                  Expense Categories
                </h2>
                <div className="h-px flex-1 mx-4 bg-gray-100"></div>
                <span className="text-[10px] font-medium text-erp-muted uppercase tracking-wider bg-gray-50 px-2 py-1 rounded-full">
                  Breakdown
                </span>
              </div>
              {stats?.categoryBreakdown?.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={stats.categoryBreakdown}
                    layout="vertical"
                    margin={{ left: 20, right: 10 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#f1f5f9"
                      horizontal={false}
                    />
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="category"
                      tick={{
                        fill: "#334155",
                        fontSize: 11,
                        fontWeight: 500,
                        textTransform: "capitalize",
                      }}
                      axisLine={false}
                      tickLine={false}
                      width={80}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "12px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
                        fontSize: "12px",
                        padding: "8px 12px",
                      }}
                      formatter={(value) => [
                        `$${value.toLocaleString()}`,
                        "Amount",
                      ]}
                    />
                    <Bar
                      dataKey="amount"
                      fill="#1f2937"
                      radius={[0, 6, 6, 0]}
                      barSize={24}
                      background={{ fill: "#f8fafc", radius: [0, 6, 6, 0] }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="p-3 bg-gray-50 rounded-full mb-3">
                    <Tag size={24} className="text-erp-muted" />
                  </div>
                  <p className="text-erp-muted text-sm font-medium">
                    No category data
                  </p>
                  <p className="text-erp-muted text-xs mt-1">
                    Add expenses to see breakdown
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Tables Grid */}
          <div className="grid xl:grid-cols-2 gap-6">
            {/* Expenses Table */}
            <div className="bg-erp-panel rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-gray-900">
                    Recent Expenses
                  </h2>
                  <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-full">
                    {expenses.length} records
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-50 bg-gray-50/30">
                      <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Title
                      </th>
                      <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Category
                      </th>
                      <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date
                      </th>
                      <th className="text-right py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Amount
                      </th>
                      <th className="text-right py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((e) => (
                      <tr
                        key={e._id}
                        className="border-b border-gray-50 hover:bg-gray-50/30 transition-colors"
                      >
                        <td className="py-3 px-6">
                          <p className="font-medium text-gray-900">{e.title}</p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {e.vendor || e.paymentMethod || "—"}
                          </p>
                        </td>
                        <td className="py-3 px-6">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                            {e.category}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-gray-500 text-xs">
                          {format(new Date(e.date), "MMM d, yyyy")}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <Money
                            currency={e.currency || "PKR"}
                            rate={rate}
                            view={currencyView}
                            value={e.amount}
                            className="text-gray-900 font-medium"
                          />
                        </td>
                        <td className="py-3 px-6 text-right">
                          <button
                            onClick={() => delExpense(e._id)}
                            className="opacity-40 hover:opacity-100 transition-opacity p-1 rounded-full hover:bg-gray-100"
                          >
                            <Trash2 size={14} className="text-gray-500" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {expenses.length === 0 && (
                      <tr>
                        <td
                          colSpan="5"
                          className="py-12 text-center text-erp-muted text-sm"
                        >
                          No expenses recorded yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payroll Table */}
            <div className="bg-erp-panel rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-gray-900">
                    Payroll Records
                  </h2>
                  <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-full">
                    {payrolls.length} records
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-50 bg-gray-50/30">
                      <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Employee
                      </th>
                      <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Month
                      </th>
                      <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="text-right py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Net Salary
                      </th>
                      <th className="text-right py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrolls.map((p) => (
                      <tr
                        key={p._id}
                        className="border-b border-gray-50 hover:bg-gray-50/30 transition-colors"
                      >
                        <td className="py-3 px-6">
                          <p className="font-medium text-gray-900">
                            {p.employeeName}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {p.role || "Team member"}
                          </p>
                        </td>
                        <td className="py-3 px-6 text-gray-500 text-xs">
                          {p.month}
                        </td>
                        <td className="py-3 px-6">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "paid" ? "bg-gray-100 text-gray-700" : "bg-gray-100 text-amber-700"}`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right">
                          <Money
                            currency={p.currency || "PKR"}
                            rate={rate}
                            view={currencyView}
                            value={p.netSalary}
                            className="text-gray-900 font-medium"
                          />
                        </td>
                        <td className="py-3 px-6 text-right">
                          <button
                            onClick={() => delPayroll(p._id)}
                            className="opacity-40 hover:opacity-100 transition-opacity p-1 rounded-full hover:bg-gray-100"
                          >
                            <Trash2 size={14} className="text-gray-500" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {payrolls.length === 0 && (
                      <tr>
                        <td
                          colSpan="5"
                          className="py-12 text-center text-erp-muted text-sm"
                        >
                          No payroll records yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// "use client";
// import { useEffect, useMemo, useState } from "react";
// import { expensesAPI, payrollsAPI } from "../../../lib/api";
// import { useAuth } from "../../../contexts/AuthContext";
// import toast from "react-hot-toast";
// import {
//   Area,
//   AreaChart,
//   Bar,
//   BarChart,
//   CartesianGrid,
//   ResponsiveContainer,
//   Tooltip,
//   XAxis,
//   YAxis,
// } from "recharts";
// import {
//   Plus,
//   Receipt,
//   Trash2,
//   Wallet,
//   Users,
//   TrendingDown,
// } from "lucide-react";
// import { format } from "date-fns";
// import { displayMoney } from "../../../lib/currency";
// import { useCurrencyView } from "../../../hooks/useCurrencyView";
// import CurrencyViewToggle from "../../../components/CurrencyViewToggle";

// const cats = [
//   "software",
//   "office",
//   "salary",
//   "marketing",
//   "internet",
//   "equipment",
//   "tax",
//   "travel",
//   "other",
// ];
// const monthNow = new Date().toISOString().slice(0, 7);
// const MONTH_NAMES = [
//   "Jan",
//   "Feb",
//   "Mar",
//   "Apr",
//   "May",
//   "Jun",
//   "Jul",
//   "Aug",
//   "Sep",
//   "Oct",
//   "Nov",
//   "Dec",
// ];

// function Money({ value, currency, rate, view, className = "" }) {
//   return (
//     <span className={`font-mono ${className}`}>
//       {displayMoney(value, currency || "PKR", rate || 280, view)}
//     </span>
//   );
// }
// function Field({ label, children, className = "" }) {
//   return (
//     <div className={className}>
//       <label className="label">{label}</label>
//       {children}
//     </div>
//   );
// }

// function AddExpense({ onDone }) {
//   const [open, setOpen] = useState(false);
//   const [form, setForm] = useState({
//     title: "",
//     category: "software",
//     amount: "",
//     date: new Date().toISOString().slice(0, 10),
//     vendor: "",
//     paymentMethod: "Bank Transfer",
//     status: "paid",
//     note: "",
//   });
//   const [saving, setSaving] = useState(false);
//   const submit = async (e) => {
//     e.preventDefault();
//     setSaving(true);
//     try {
//       await expensesAPI.create(form);
//       toast.success("Expense added");
//       setOpen(false);
//       setForm({ ...form, title: "", amount: "", vendor: "", note: "" });
//       onDone();
//     } catch {
//       toast.error("Could not add expense");
//     } finally {
//       setSaving(false);
//     }
//   };
//   if (!open)
//     return (
//       <button
//         onClick={() => setOpen(true)}
//         className="btn-primary flex items-center gap-2 text-sm"
//       >
//         <Plus size={16} /> Add Expense
//       </button>
//     );
//   return (
//     <div className="form-panel mb-5 border-blue-200">
//       <div className="mb-5">
//         <h3 className="section-title">Add business expense</h3>
//       </div>
//       <form
//         onSubmit={submit}
//         className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
//       >
//         <Field label="Expense title" className="xl:col-span-2">
//           <input
//             className="input-base"
//             placeholder="e.g. Upwork Connects / Office rent"
//             value={form.title}
//             onChange={(e) => setForm({ ...form, title: e.target.value })}
//             required
//           />
//         </Field>
//         <Field label="Category">
//           <select
//             className="input-base capitalize"
//             value={form.category}
//             onChange={(e) => setForm({ ...form, category: e.target.value })}
//           >
//             {cats.map((c) => (
//               <option key={c} value={c}>
//                 {c}
//               </option>
//             ))}
//           </select>
//         </Field>
//         <Field label="Amount">
//           <input
//             className="input-base"
//             type="number"
//             step="0.01"
//             placeholder="0.00"
//             value={form.amount}
//             onChange={(e) => setForm({ ...form, amount: e.target.value })}
//             required
//           />
//         </Field>
//         <Field label="Date">
//           <input
//             className="input-base"
//             type="date"
//             value={form.date}
//             onChange={(e) => setForm({ ...form, date: e.target.value })}
//           />
//         </Field>
//         <Field label="Vendor / supplier">
//           <input
//             className="input-base"
//             placeholder="Vendor name"
//             value={form.vendor}
//             onChange={(e) => setForm({ ...form, vendor: e.target.value })}
//           />
//         </Field>
//         <Field label="Payment method">
//           <input
//             className="input-base"
//             placeholder="Bank Transfer"
//             value={form.paymentMethod}
//             onChange={(e) =>
//               setForm({ ...form, paymentMethod: e.target.value })
//             }
//           />
//         </Field>
//         <Field label="Status">
//           <select
//             className="input-base"
//             value={form.status}
//             onChange={(e) => setForm({ ...form, status: e.target.value })}
//           >
//             <option value="paid">Paid</option>
//             <option value="pending">Pending</option>
//           </select>
//         </Field>
//         <Field label="Note" className="xl:col-span-3">
//           <input
//             className="input-base"
//             placeholder="Optional note"
//             value={form.note}
//             onChange={(e) => setForm({ ...form, note: e.target.value })}
//           />
//         </Field>
//         <div className="flex gap-2 items-end">
//           <button
//             type="button"
//             onClick={() => setOpen(false)}
//             className="btn-ghost flex-1"
//           >
//             Cancel
//           </button>
//           <button className="btn-primary flex-1" disabled={saving}>
//             {saving ? "Saving…" : "Save"}
//           </button>
//         </div>
//       </form>
//     </div>
//   );
// }

// function AddPayroll({ onDone }) {
//   const [open, setOpen] = useState(false);
//   const [form, setForm] = useState({
//     employeeName: "",
//     role: "",
//     month: monthNow,
//     baseSalary: "",
//     bonus: 0,
//     deductions: 0,
//     status: "pending",
//     paymentMethod: "Bank Transfer",
//     note: "",
//   });
//   const [saving, setSaving] = useState(false);
//   const submit = async (e) => {
//     e.preventDefault();
//     setSaving(true);
//     try {
//       await payrollsAPI.create(form);
//       toast.success("Payroll added");
//       setOpen(false);
//       setForm({
//         ...form,
//         employeeName: "",
//         role: "",
//         baseSalary: "",
//         bonus: 0,
//         deductions: 0,
//         note: "",
//       });
//       onDone();
//     } catch {
//       toast.error("Could not add payroll");
//     } finally {
//       setSaving(false);
//     }
//   };
//   if (!open)
//     return (
//       <button
//         onClick={() => setOpen(true)}
//         className="btn-ghost flex items-center gap-2 text-sm"
//       >
//         <Users size={16} /> Add Payroll
//       </button>
//     );
//   return (
//     <div className="form-panel mb-5 border-indigo-200">
//       <div className="mb-5">
//         <h3 className="section-title">Add employee payroll</h3>
//       </div>
//       <form
//         onSubmit={submit}
//         className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4"
//       >
//         <Field label="Employee name">
//           <input
//             className="input-base"
//             placeholder="Employee name"
//             value={form.employeeName}
//             onChange={(e) => setForm({ ...form, employeeName: e.target.value })}
//             required
//           />
//         </Field>
//         <Field label="Role">
//           <input
//             className="input-base"
//             placeholder="Designation"
//             value={form.role}
//             onChange={(e) => setForm({ ...form, role: e.target.value })}
//           />
//         </Field>
//         <Field label="Payroll month">
//           <input
//             className="input-base"
//             type="month"
//             value={form.month}
//             onChange={(e) => setForm({ ...form, month: e.target.value })}
//             required
//           />
//         </Field>
//         <Field label="Base salary">
//           <input
//             className="input-base"
//             type="number"
//             step="0.01"
//             placeholder="0.00"
//             value={form.baseSalary}
//             onChange={(e) => setForm({ ...form, baseSalary: e.target.value })}
//             required
//           />
//         </Field>
//         <Field label="Bonus">
//           <input
//             className="input-base"
//             type="number"
//             step="0.01"
//             placeholder="0.00"
//             value={form.bonus}
//             onChange={(e) => setForm({ ...form, bonus: e.target.value })}
//           />
//         </Field>
//         <Field label="Deductions">
//           <input
//             className="input-base"
//             type="number"
//             step="0.01"
//             placeholder="0.00"
//             value={form.deductions}
//             onChange={(e) => setForm({ ...form, deductions: e.target.value })}
//           />
//         </Field>
//         <Field label="Status">
//           <select
//             className="input-base"
//             value={form.status}
//             onChange={(e) => setForm({ ...form, status: e.target.value })}
//           >
//             <option value="pending">Pending</option>
//             <option value="paid">Paid</option>
//           </select>
//         </Field>
//         <Field label="Payment method">
//           <input
//             className="input-base"
//             placeholder="Bank Transfer"
//             value={form.paymentMethod}
//             onChange={(e) =>
//               setForm({ ...form, paymentMethod: e.target.value })
//             }
//           />
//         </Field>
//         <Field label="Note" className="xl:col-span-3">
//           <input
//             className="input-base"
//             placeholder="Optional note"
//             value={form.note}
//             onChange={(e) => setForm({ ...form, note: e.target.value })}
//           />
//         </Field>
//         <div className="flex gap-2 items-end">
//           <button
//             type="button"
//             onClick={() => setOpen(false)}
//             className="btn-ghost flex-1"
//           >
//             Cancel
//           </button>
//           <button className="btn-primary flex-1" disabled={saving}>
//             {saving ? "Saving…" : "Save"}
//           </button>
//         </div>
//       </form>
//     </div>
//   );
// }

// export default function ExpensesPage() {
//   const { user } = useAuth();
//   const { currencyView } = useCurrencyView();
//   const [expenses, setExpenses] = useState([]);
//   const [payrolls, setPayrolls] = useState([]);
//   const [stats, setStats] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const rate = stats?.exchangeRate || 280;
//   const load = async () => {
//     setLoading(true);
//     try {
//       const [e, p, s] = await Promise.all([
//         expensesAPI.list(),
//         payrollsAPI.list(),
//         expensesAPI.stats(),
//       ]);
//       setExpenses(e.data.data);
//       setPayrolls(p.data.data);
//       setStats(s.data.data);
//     } catch {
//       toast.error("Failed to load expense module");
//     } finally {
//       setLoading(false);
//     }
//   };
//   useEffect(() => {
//     load();
//   }, []);
//   const chart = useMemo(
//     () =>
//       (stats?.monthlyExpenses || []).map((x) => {
//         const [y, m] = x.month.split("-");
//         return {
//           name: `${MONTH_NAMES[+m - 1]} ${y.slice(2)}`,
//           amount: x.amount,
//         };
//       }),
//     [stats],
//   );
//   const delExpense = async (id) => {
//     if (!confirm("Delete this expense?")) return;
//     await expensesAPI.delete(id);
//     toast.success("Expense deleted");
//     load();
//   };
//   const delPayroll = async (id) => {
//     if (!confirm("Delete this payroll record?")) return;
//     await payrollsAPI.delete(id);
//     toast.success("Payroll deleted");
//     load();
//   };
//   return (
//     <div className="space-y-6">
//       <section className="hero-card p-6 md:p-8 flex items-end justify-between gap-4 flex-wrap">
//         <div>
//           <p className="page-kicker">Finance</p>
//           <h1 className="page-title premium-text mt-2">Expenses & Payroll</h1>
//         </div>
//         <div className="flex gap-2 flex-wrap">
//           <CurrencyViewToggle />
//           <AddPayroll onDone={load} />
//           <AddExpense onDone={load} />
//         </div>
//       </section>
//       {loading ? (
//         <div className="flex justify-center py-20">
//           <div className="w-8 h-8 border-2 border-blue-100 border-t-blue-600 rounded-full animate-spin" />
//         </div>
//       ) : (
//         <>
//           <div className="grid md:grid-cols-4 gap-4">
//             <div className="stat-card">
//               <Receipt className="text-blue-600" />
//               <p className="text-2xl font-bold text-slate-950">
//                 <Money
//                   currency="PKR"
//                   rate={rate}
//                   view={currencyView}
//                   value={stats?.totalExpenses}
//                 />
//               </p>
//               <p className="text-sm text-slate-500">Paid Expenses</p>
//             </div>
//             <div className="stat-card">
//               <Users className="text-indigo-600" />
//               <p className="text-2xl font-bold text-slate-950">
//                 <Money
//                   currency="PKR"
//                   rate={rate}
//                   view={currencyView}
//                   value={stats?.totalPayroll}
//                 />
//               </p>
//               <p className="text-sm text-slate-500">Paid Payroll</p>
//             </div>
//             <div className="stat-card">
//               <Wallet className="text-amber-500" />
//               <p className="text-2xl font-bold text-slate-950">
//                 <Money
//                   currency="PKR"
//                   rate={rate}
//                   view={currencyView}
//                   value={
//                     (stats?.pendingExpenses || 0) + (stats?.pendingPayroll || 0)
//                   }
//                 />
//               </p>
//               <p className="text-sm text-slate-500">Pending Outflow</p>
//             </div>
//             <div className="stat-card">
//               <TrendingDown className="text-rose-600" />
//               <p className="text-2xl font-bold text-slate-950">
//                 {expenses.length + payrolls.length}
//               </p>
//               <p className="text-sm text-slate-500">Total Records</p>
//             </div>
//           </div>
//           <div className="grid lg:grid-cols-3 gap-6">
//             <div className="card p-6 lg:col-span-2">
//               <h2 className="font-bold text-slate-950 mb-5">Monthly Trend</h2>
//               {chart.length ? (
//                 <ResponsiveContainer width="100%" height={240}>
//                   <AreaChart data={chart}>
//                     <defs>
//                       <linearGradient
//                         id="expenseGrad"
//                         x1="0"
//                         y1="0"
//                         x2="0"
//                         y2="1"
//                       >
//                         <stop
//                           offset="5%"
//                           stopColor="#2563eb"
//                           stopOpacity={0.18}
//                         />
//                         <stop
//                           offset="95%"
//                           stopColor="#2563eb"
//                           stopOpacity={0}
//                         />
//                       </linearGradient>
//                     </defs>
//                     <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
//                     <XAxis
//                       dataKey="name"
//                       tick={{ fill: "#64748b", fontSize: 12 }}
//                       axisLine={false}
//                       tickLine={false}
//                     />
//                     <YAxis
//                       tick={{ fill: "#64748b", fontSize: 12 }}
//                       axisLine={false}
//                       tickLine={false}
//                     />
//                     <Tooltip
//                       contentStyle={{
//                         background: "#ffffff",
//                         border: "1px solid #e2e8f0",
//                         borderRadius: "14px",
//                         color: "#0f172a",
//                       }}
//                     />
//                     <Area
//                       type="monotone"
//                       dataKey="amount"
//                       stroke="#2563eb"
//                       strokeWidth={2}
//                       fill="url(#expenseGrad)"
//                     />
//                   </AreaChart>
//                 </ResponsiveContainer>
//               ) : (
//                 <p className="text-slate-400 text-sm py-20 text-center">
//                   No expense data yet.
//                 </p>
//               )}
//             </div>
//             <div className="card p-6">
//               <h2 className="font-bold text-slate-950 mb-5">Categories</h2>
//               {stats?.categoryBreakdown?.length ? (
//                 <ResponsiveContainer width="100%" height={240}>
//                   <BarChart data={stats.categoryBreakdown}>
//                     <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
//                     <XAxis
//                       dataKey="category"
//                       tick={{ fill: "#64748b", fontSize: 11 }}
//                       axisLine={false}
//                       tickLine={false}
//                     />
//                     <YAxis hide />
//                     <Tooltip
//                       contentStyle={{
//                         background: "#ffffff",
//                         border: "1px solid #e2e8f0",
//                         borderRadius: "14px",
//                         color: "#0f172a",
//                       }}
//                     />
//                     <Bar
//                       dataKey="amount"
//                       fill="#2563eb"
//                       radius={[8, 8, 0, 0]}
//                     />
//                   </BarChart>
//                 </ResponsiveContainer>
//               ) : (
//                 <p className="text-slate-400 text-sm py-20 text-center">
//                   No categories yet.
//                 </p>
//               )}
//             </div>
//           </div>
//           <div className="grid xl:grid-cols-2 gap-6">
//             <div className="card overflow-hidden">
//               <div className="p-5 border-b border-slate-200">
//                 <h2 className="font-bold text-slate-950">Expenses</h2>
//               </div>
//               <div className="overflow-x-auto">
//                 <table className="w-full text-sm">
//                   <thead>
//                     <tr className="border-b border-slate-200">
//                       <th className="th">Title</th>
//                       <th className="th">Category</th>
//                       <th className="th">Date</th>
//                       <th className="th text-right">Amount</th>
//                       <th className="th"></th>
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {expenses.map((e) => (
//                       <tr key={e._id} className="border-b border-slate-100">
//                         <td className="td">
//                           <p className="font-medium text-slate-900">
//                             {e.title}
//                           </p>
//                           <p className="text-xs text-slate-400">
//                             {e.vendor || e.paymentMethod || "—"}
//                           </p>
//                         </td>
//                         <td className="td capitalize">
//                           <span className="badge bg-blue-50 text-blue-700">
//                             {e.category}
//                           </span>
//                         </td>
//                         <td className="td text-slate-500">
//                           {format(new Date(e.date), "MMM d, yyyy")}
//                         </td>
//                         <td className="td text-right">
//                           <Money
//                             currency={e.currency || "PKR"}
//                             rate={rate}
//                             view={currencyView}
//                             value={e.amount}
//                             className="text-rose-600"
//                           />
//                         </td>
//                         <td className="td text-right">
//                           <button
//                             onClick={() => delExpense(e._id)}
//                             className="btn-danger px-2 py-1"
//                           >
//                             <Trash2 size={13} />
//                           </button>
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             </div>
//             <div className="card overflow-hidden">
//               <div className="p-5 border-b border-slate-200">
//                 <h2 className="font-bold text-slate-950">Payroll</h2>
//               </div>
//               <div className="overflow-x-auto">
//                 <table className="w-full text-sm">
//                   <thead>
//                     <tr className="border-b border-slate-200">
//                       <th className="th">Employee</th>
//                       <th className="th">Month</th>
//                       <th className="th">Status</th>
//                       <th className="th text-right">Net Salary</th>
//                       <th className="th"></th>
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {payrolls.map((p) => (
//                       <tr key={p._id} className="border-b border-slate-100">
//                         <td className="td">
//                           <p className="font-medium text-slate-900">
//                             {p.employeeName}
//                           </p>
//                           <p className="text-xs text-slate-400">
//                             {p.role || "Team member"}
//                           </p>
//                         </td>
//                         <td className="td text-slate-500">{p.month}</td>
//                         <td className="td">
//                           <span
//                             className={`badge ${p.status === "paid" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}
//                           >
//                             {p.status}
//                           </span>
//                         </td>
//                         <td className="td text-right">
//                           <Money
//                             currency={p.currency || "PKR"}
//                             rate={rate}
//                             view={currencyView}
//                             value={p.netSalary}
//                             className="text-blue-700"
//                           />
//                         </td>
//                         <td className="td text-right">
//                           <button
//                             onClick={() => delPayroll(p._id)}
//                             className="btn-danger px-2 py-1"
//                           >
//                             <Trash2 size={13} />
//                           </button>
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             </div>
//           </div>
//         </>
//       )}
//     </div>
//   );
// }
