"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Download,
  Filter,
  FileBarChart,
  RefreshCw,
  TrendingUp,
  WalletCards,
  Receipt,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from "recharts";
import { payrollRunsAPI, reportsAPI } from "../../../lib/api";
import { useAuth } from "../../../contexts/AuthContext";
import { canSeeSalaries } from "../../../lib/roles";

const currentMonth = new Date().toISOString().slice(0, 7);
const currentYear = String(new Date().getFullYear());
const moneyPKR = (v) =>
  `PKR ${(Number(v) || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const moneyUSD = (v) =>
  `$${(Number(v) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

function Stat({ icon: Icon, label, main, sub }) {
  return (
    <div className="bg-erp-panel  card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
            {label}
          </p>
          <p className="text-2xl font-bold text-slate-950 mt-2">{main}</p>
          {sub && <p className="text-sm text-slate-500 mt-1">{sub}</p>}
        </div>
        <div className="w-11 h-11 rounded-2xl border flex items-center justify-center text-slate-700">
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function exportCSV(rows, filename) {
  const safe = rows.length ? rows : [{}];
  const header = Object.keys(safe[0]);
  const csv = [
    header.join(","),
    ...rows.map((row) =>
      header.map((h) => JSON.stringify(row[h] ?? "")).join(","),
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function EnterpriseReportsPage() {
  const { user } = useAuth();
  const showSalaries = canSeeSalaries(user);
  const canReview = user?.role === "superadmin";
  const [filters, setFilters] = useState({
    periodType: "monthly",
    month: currentMonth,
    year: currentYear,
    platform: "",
    projectStatus: "",
    payrollStatus: "",
    expenseCategory: "",
  });
  const [data, setData] = useState(null);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    try {
      const params = { ...filters };
      if (params.periodType === "weekly") {
        delete params.month;
        delete params.year;
      }
      if (params.periodType === "monthly") {
        delete params.year;
      }
      if (params.periodType === "annual") {
        delete params.month;
      }
      const [reportRes, runRes] = await Promise.all([
        reportsAPI.enterprise(params),
        showSalaries
          ? payrollRunsAPI.list({ year: filters.year })
          : { data: { data: [] } },
      ]);
      setData(reportRes.data.data);
      setRuns(runRes.data.data);
    } catch (e) {
      toast.error(
        e.response?.data?.message || "Could not load enterprise reports",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (user) load();
  }, [user?.role]);

  const chartRows = useMemo(
    () =>
      (data?.timeline || []).map((r) => ({
        period: r.period,
        Income: Math.round(r.incomePKR || 0),
        Expenses: Math.round(r.expensesPKR || 0),
        ...(showSalaries && { Payroll: Math.round(r.payrollPKR || 0) }),
        [showSalaries ? "Profit" : "Profit before salaries"]: Math.round(
          r.profitPKR || 0,
        ),
        Hours: r.hours || 0,
      })),
    [data, showSalaries],
  );
  const totals = data?.totals || {};
  const pendingRequests = (data?.pendingApprovals || []).length;

  const reviewRun = async (id, status) => {
    const comment =
      status === "amendment_requested" ? prompt("Amendment note for HR:") : "";
    if (status === "amendment_requested" && !comment) return;
    try {
      await payrollRunsAPI.review(id, { status, comment });
      toast.success("Payroll request updated");
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || "Review failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">Reporting Center</h1>
          <p className="text-gray-500 text-sm mt-2 max-w-2xl leading-relaxed">
            Weekly, monthly and annual intelligence.
          </p>
        </div>
        <button
          onClick={() =>
            exportCSV(chartRows, `instech-erp-report-${Date.now()}.csv`)
          }
          className="btn-primary bg-erp-button flex items-center gap-2"
        >
          <Download size={16} /> Export CSV
        </button>
      </div>

      <div className="bg-erp-panel border border-slate-300 card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={18} />
          <h2 className="font-semibold text-slate-950">Report Filters</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <select
            className="input-base bg-erp-panel border border-slate-300"
            value={filters.periodType}
            onChange={(e) =>
              setFilters({ ...filters, periodType: e.target.value })
            }
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </select>
          {filters.periodType === "monthly" && (
            <input
              className="input-base bg-erp-panel border border-slate-300"
              type="month"
              value={filters.month}
              onChange={(e) =>
                setFilters({ ...filters, month: e.target.value })
              }
            />
          )}
          {filters.periodType === "annual" && (
            <input
              className="input-base bg-erp-panel border border-slate-300"
              type="number"
              value={filters.year}
              onChange={(e) => setFilters({ ...filters, year: e.target.value })}
            />
          )}
          <select
            className="input-base bg-erp-panel border border-slate-300"
            value={filters.platform}
            onChange={(e) =>
              setFilters({ ...filters, platform: e.target.value })
            }
          >
            <option value="">All Platforms</option>
            <option value="upwork">Upwork</option>
            <option value="fiverr">Fiverr</option>
            <option value="direct">Direct / Pakistan</option>
            <option value="other">Other</option>
          </select>
          <select
            className="input-base bg-erp-panel border border-slate-300"
            value={filters.projectStatus}
            onChange={(e) =>
              setFilters({ ...filters, projectStatus: e.target.value })
            }
          >
            <option value="">All Projects</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="paused">Paused</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            className="input-base bg-erp-panel border border-slate-300"
            value={filters.expenseCategory}
            onChange={(e) =>
              setFilters({ ...filters, expenseCategory: e.target.value })
            }
          >
            <option value="">All Expenses</option>
            <option value="software">Software</option>
            <option value="office">Office</option>
            {showSalaries && <option value="salary">Salary</option>}
            <option value="marketing">Marketing</option>
            <option value="rent">Rent</option>
            <option value="other">Other</option>
          </select>
          <button
            onClick={load}
            className="btn-secondary bg-erp-button text-erp-panel flex items-center justify-center gap-2"
          >
            <RefreshCw size={16} /> Apply
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-slate-400">Loading reports…</div>
      ) : (
        <>
          <div className={`grid md:grid-cols-2 gap-4 ${showSalaries ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
            <Stat
              icon={TrendingUp}
              label="Income"
              main={moneyPKR(totals.incomePKR)}
              sub={moneyUSD(totals.incomeUSD)}
            />
            <Stat
              icon={Receipt}
              label="Expenses"
              main={moneyPKR(totals.expensesPKR)}
              sub={moneyUSD(totals.expensesUSD)}
            />
            {showSalaries && (
              <Stat
                icon={WalletCards}
                label="Payroll"
                main={moneyPKR(totals.payrollPKR)}
                sub={moneyUSD(totals.payrollUSD)}
              />
            )}
            <Stat
              icon={FileBarChart}
              label={showSalaries ? "Net Profit" : "Profit before salaries"}
              main={moneyPKR(totals.profitPKR)}
              sub={moneyUSD(totals.profitUSD)}
            />
            <Stat
              icon={Clock}
              label="Logged Hours"
              main={(totals.hours || 0).toFixed(1)}
              sub={`${totals.taskUpdates || 0} task updates`}
            />
          </div>

          <div className="grid xl:grid-cols-3 gap-6">
            <div className="bg-erp-panel border border-slate-300 card p-6 xl:col-span-2">
              <h2 className="font-semibold text-slate-950 mb-5">
                Financial Performance
              </h2>
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={chartRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="period"
                    tick={{ fill: "#64748b", fontSize: 12 }}
                  />
                  <YAxis tick={{ fill: "#64748b", fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="Income"
                    stroke="#0f172a"
                    fill="#e2e8f0"
                  />
                  <Area
                    type="monotone"
                    dataKey="Expenses"
                    stroke="#64748b"
                    fill="#f1f5f9"
                  />
                  {showSalaries && (
                  <Area
                    type="monotone"
                    dataKey="Payroll"
                    stroke="#334155"
                    fill="#e5e7eb"
                  />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-erp-panel border border-slate-300 card p-6">
              <h2 className="font-semibold text-slate-950 mb-5">
                Expense Categories
              </h2>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={data?.expenseByCategory || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="category"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <YAxis hide />
                  <Tooltip />
                  <Bar
                    dataKey="amountPKR"
                    fill="#0f172a"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {showSalaries && (
          <div className="grid xl:grid-cols-2 gap-6">
            <div className="bg-erp-panel border border-slate-300 card p-6">
              <h2 className="font-semibold text-slate-950 mb-5">
                Payroll by Department
              </h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data?.payrollByDepartment || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="department"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <YAxis hide />
                  <Tooltip />
                  <Bar
                    dataKey="amountPKR"
                    fill="#334155"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-erp-panel border border-slate-300 card p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-slate-950">
                  Salary Approval Queue
                </h2>
                <span className="badge bg-amber-50 text-amber-700 border-amber-200">
                  {pendingRequests} pending
                </span>
              </div>
              <div className="space-y-3 max-h-[310px] overflow-auto">
                {runs.length ? (
                  runs.map((r) => (
                    <div
                      key={r._id}
                      className="rounded-2xl border border-slate-200 p-4 bg-white"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-950">
                            {r.title || `Salary sheet ${r.month}`}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {r.month} • {r.employeeCount} employees •{" "}
                            {moneyPKR(r.netTotal)}
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            Raised by {r.createdBy?.name || "HR"}
                          </p>
                        </div>
                        <span
                          className={`badge ${r.status === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : r.status === "amendment_requested" ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}
                        >
                          {r.status.replaceAll("_", " ")}
                        </span>
                      </div>
                      {canReview && ["submitted", "under_review"].includes(r.status) && (
                        <div className="flex flex-wrap gap-2 mt-4">
                          <button
                            onClick={() => reviewRun(r._id, "under_review")}
                            className="btn-ghost py-2 text-xs"
                          >
                            <AlertTriangle size={13} /> Review
                          </button>
                          <button
                            onClick={() => reviewRun(r._id, "approved")}
                            className="btn-secondary py-2 text-xs"
                          >
                            <CheckCircle2 size={13} /> Approve
                          </button>
                          <button
                            onClick={() =>
                              reviewRun(r._id, "amendment_requested")
                            }
                            className="btn-danger py-2 text-xs"
                          >
                            Request Amendment
                          </button>
                        </div>
                      )}
                      {canReview && r.status === "approved" && (
                        <div className="flex flex-wrap gap-2 mt-4">
                          <button
                            onClick={() =>
                              confirm(
                                `Mark the ${r.month} salary sheet as paid? This cannot be undone.`,
                              ) && reviewRun(r._id, "paid")
                            }
                            className="btn-secondary py-2 text-xs"
                          >
                            <CheckCircle2 size={13} /> Mark Paid
                          </button>
                          <button
                            onClick={() =>
                              reviewRun(r._id, "amendment_requested")
                            }
                            className="btn-danger py-2 text-xs"
                          >
                            Request Amendment
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-400 text-center py-12">
                    No payroll requests found.
                  </p>
                )}
              </div>
            </div>
          </div>
          )}
        </>
      )}
    </div>
  );
}
