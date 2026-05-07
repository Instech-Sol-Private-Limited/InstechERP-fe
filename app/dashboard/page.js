"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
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
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  FolderOpen,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
  Activity
} from "lucide-react";
import {
  projectsAPI,
  paymentsAPI,
  expensesAPI,
  payrollsAPI,
} from "../../lib/api";
import { useAuth } from "../../contexts/AuthContext";
import { displayFromUSD, dualFromUSD, formatMoney } from "../../lib/currency";
import { useCurrencyView } from "../../hooks/useCurrencyView";
import CurrencyViewToggle from "../../components/CurrencyViewToggle";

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

function money(value, rate, view) {
  return displayFromUSD(value, rate || 280, view);
}

function StatCard({ icon: Icon, label, value, sub, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    green: "bg-emerald-50 text-emerald-700 border-emerald-100",
    slate: "bg-slate-50 text-slate-700 border-slate-200",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    rose: "bg-rose-50 text-rose-700 border-rose-100",
  };
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-950 mt-2">{value}</p>
          {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
        </div>
        <div
          className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${tones[tone]}`}
        >
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 text-sm shadow-xl">
      <p className="text-slate-500 mb-1">{label}</p>
      {payload.map((item) => (
        <p
          key={item.dataKey}
          className="font-semibold font-mono capitalize"
          style={{ color: item.color }}
        >
          {item.dataKey}: {dualFromUSD(item.value, 280)}
        </p>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentPayments, setRecentPayments] = useState([]);
  const [recentProjects, setRecentProjects] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const { currencyView } = useCurrencyView();
  const currency = "USD";

  useEffect(() => {
    async function load() {
      try {
        const [s, p, pr, ex, py] = await Promise.all([
          projectsAPI.stats(),
          paymentsAPI.list({ limit: 6, sort: "-date" }),
          projectsAPI.list({ limit: 8, sort: "-updatedAt" }),
          expensesAPI
            .list({ limit: 8, sort: "-date" })
            .catch(() => ({ data: { data: [] } })),
          payrollsAPI.list({ limit: 8 }).catch(() => ({ data: { data: [] } })),
        ]);
        setStats(s.data.data || {});
        setRecentPayments(p.data.data || []);
        setRecentProjects(pr.data.data || []);
        setExpenses(ex.data.data || []);
        setPayrolls(py.data.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const chartData = useMemo(
    () =>
      (stats?.monthlyFinance || stats?.monthlyEarnings || []).map((row) => {
        const [year, m] = row.month.split("-");
        return {
          name: `${MONTH_NAMES[parseInt(m, 10) - 1]} ${year.slice(2)}`,
          income: row.income ?? row.amount ?? 0,
          expenses: row.expenses || 0,
          payroll: row.payroll || 0,
          profit: row.profit ?? row.amount ?? 0,
        };
      }),
    [stats],
  );

  const pipeline = [
    { label: "Active", value: stats?.activeProjects || 0 },
    { label: "Completed", value: stats?.completedProjects || 0 },
    { label: "Overdue", value: stats?.overdueProjects || 0 },
  ];

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-blue-100 border-t-blue-700 rounded-full animate-spin" />
      </div>
    );

  return (
    <div className="space-y-7">
      <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8">
  <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
    <div>
      <div className="flex items-center gap-2 text-gray-500 text-sm font-medium mb-1.5">
       
      </div>
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
        Command Center
      </h1>
      <p className="text-gray-500 text-sm mt-1.5 max-w-xl leading-relaxed">
        Clean visibility across money, people and delivery.
      </p>
    </div>
    <div className="flex flex-wrap gap-3">
      <Link
        href="/dashboard/projects/new"
        className="group relative inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl shadow-sm hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 transition-all duration-200"
      >
        <Plus size={16} className="group-hover:scale-110 transition-transform" />
        <span>New Project</span>
      </Link>
      <Link
        href="/dashboard/reports"
        className="group relative inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-xl shadow-sm hover:bg-gray-50 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-200 transition-all duration-200"
      >
        <BarChart3 size={16} className="group-hover:scale-105 transition-transform" />
        <span>Reports</span>
      </Link>
    </div>
  </div>
</section>

<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
  <div className="group bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 bg-gray-50 rounded-lg group-hover:scale-105 transition-transform">
        <Wallet size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Net</span>
    </div>
    <p className="text-xl font-bold text-gray-900 tracking-tight">
      {displayFromUSD(
        stats?.netEarnedUSD || stats?.netEarned || stats?.totalEarned,
        stats?.exchangeRate,
        currencyView,
      )}
    </p>
    <p className="text-xs text-gray-500 mt-1">
      Gross {displayFromUSD(stats?.totalEarnedUSD || stats?.totalEarned, stats?.exchangeRate, currencyView)}
    </p>
  </div>

  <div className="group bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 bg-gray-50 rounded-lg group-hover:scale-105 transition-transform">
        <Receipt size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Outflow</span>
    </div>
    <p className="text-xl font-bold text-gray-900 tracking-tight">
      {displayFromUSD(
        (stats?.totalExpensesUSD || stats?.totalExpenses || 0) +
          (stats?.totalPayrollUSD || stats?.totalPayroll || 0),
        stats?.exchangeRate,
        currencyView,
      )}
    </p>
    <p className="text-xs text-gray-500 mt-1">Expenses + payroll</p>
  </div>

  <div className="group bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 bg-gray-50 rounded-lg group-hover:scale-105 transition-transform">
        <TrendingUp size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Profit</span>
    </div>
    <p className="text-xl font-bold text-gray-900 tracking-tight">
      {displayFromUSD(
        stats?.businessProfitUSD || stats?.businessProfit,
        stats?.exchangeRate,
        currencyView,
      )}
    </p>
    <p className="text-xs text-gray-500 mt-1">Expense ratio {(stats?.expenseRatio || 0).toFixed(1)}%</p>
  </div>

  <div className="group bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 bg-gray-50 rounded-lg group-hover:scale-105 transition-transform">
        <Clock size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Hours</span>
    </div>
    <p className="text-xl font-bold text-gray-900 tracking-tight">
      {(stats?.totalHours || 0).toFixed(1)}h
    </p>
    <p className="text-xs text-gray-500 mt-1">
      Avg {displayFromUSD(stats?.avgHourlyRate, stats?.exchangeRate, currencyView)}/hr
    </p>
  </div>

  <div className="group bg-white rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
    <div className="flex items-center justify-between mb-3">
      <div className="p-2 bg-gray-50 rounded-lg group-hover:scale-105 transition-transform">
        <CalendarDays size={18} className="text-gray-700" />
      </div>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Pending</span>
    </div>
    <p className="text-xl font-bold text-gray-900 tracking-tight">
      {displayFromUSD(
        stats?.pendingAmountUSD || stats?.pendingAmount,
        stats?.exchangeRate,
        currencyView,
      )}
    </p>
    <p className="text-xs text-gray-500 mt-1">{stats?.overdueProjects || 0} overdue project(s)</p>
  </div>
</div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Performance</h2>
              <p className="text-sm text-slate-500">Income vs outflow</p>
            </div>
            <span className="badge bg-blue-50 text-blue-700 border-blue-100">
              Last 6 months
            </span>
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart
                data={chartData}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="incomeGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient
                    id="profitGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip currency={currency} />} />
                <Area
                  type="monotone"
                  dataKey="income"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#incomeGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  stroke="#dc2626"
                  strokeWidth={2}
                  fillOpacity={0}
                />
                <Area
                  type="monotone"
                  dataKey="payroll"
                  stroke="#9333ea"
                  strokeWidth={2}
                  fillOpacity={0}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#profitGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[280px] flex items-center justify-center text-sm text-slate-500">
              No financial entries yet.
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Pipeline</h2>
              <p className="text-sm text-slate-500">Delivery snapshot</p>
            </div>
            <Briefcase className="text-slate-400" />
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart
              data={pipeline}
              margin={{ top: 8, right: 0, left: -30, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              <Bar dataKey="value" fill="#1e293b" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Expected revenue</span>
              <span className="font-mono font-semibold">
                {money(
                  stats?.expectedRevenue,
                  stats?.exchangeRate,
                  currencyView,
                )}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Outstanding</span>
              <span className="font-mono font-semibold text-amber-700">
                {money(stats?.outstanding, stats?.exchangeRate, currencyView)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Platform fees</span>
              <span className="font-mono font-semibold text-slate-900">
                {money(stats?.totalFees, stats?.exchangeRate, currencyView)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid xl:grid-cols-3 gap-6">
        <div className="card p-6 xl:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-slate-950">
              Recent Projects
            </h2>
            <Link
              href="/dashboard/projects"
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {recentProjects.map((p) => (
              <Link
                key={p._id}
                href={`/dashboard/projects/${p._id}`}
                className="rounded-2xl border border-slate-200 p-4 hover:border-blue-200 hover:bg-blue-50/30 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-950 line-clamp-1">
                      {p.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 capitalize">
                      {p.platform} · {p.type}
                    </p>
                  </div>
                  <span
                    className={`badge ${p.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : p.status === "completed" ? "bg-slate-50 text-slate-600 border-slate-200" : "bg-amber-50 text-amber-700 border-amber-100"}`}
                  >
                    {p.status}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-slate-500">Net earned</span>
                  <span className="font-mono font-semibold text-slate-950">
                    {money(
                      p.netEarned || p.totalEarned,
                      stats?.exchangeRate,
                      currencyView,
                    )}
                  </span>
                </div>
              </Link>
            ))}
            {!recentProjects.length && (
              <div className="md:col-span-2 text-center text-sm text-slate-500 py-10">
                No projects found. Create your first project to start tracking.
              </div>
            )}
          </div>
        </div>

       <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
  <div className="px-6 py-4 border-b border-gray-100">
    <div className="flex items-center justify-between">
      <h2 className="text-base font-semibold text-gray-900">Recent Activity</h2>
      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider bg-gray-50 px-2 py-1 rounded-full">Live</span>
    </div>
  </div>
  <div className="divide-y divide-gray-50">
    {recentPayments.slice(0, 3).map((p) => (
      <div key={p._id} className="flex gap-3 px-6 py-3.5 hover:bg-gray-50/30 transition-colors">
        <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
          <CheckCircle2 size={14} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900">Payment received</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {p.project?.name || "Project"} ·{" "}
            {money(p.amount, stats?.exchangeRate, currencyView)}
          </p>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-medium text-gray-400">now</span>
        </div>
      </div>
    ))}
    {expenses.slice(0, 2).map((e) => (
      <div key={e._id} className="flex gap-3 px-6 py-3.5 hover:bg-gray-50/30 transition-colors">
        <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
          <Receipt size={14} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900">Expense logged</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {e.title} ·{" "}
            {money(e.amount, stats?.exchangeRate, currencyView)}
          </p>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-medium text-gray-400">recent</span>
        </div>
      </div>
    ))}
    {payrolls.slice(0, 2).map((p) => (
      <div key={p._id} className="flex gap-3 px-6 py-3.5 hover:bg-gray-50/30 transition-colors">
        <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
          <FolderOpen size={14} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900">
            Payroll {p.status}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            {p.employeeName} · {p.month}
          </p>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-medium text-gray-400">pending</span>
        </div>
      </div>
    ))}
    {!recentPayments.length && !expenses.length && !payrolls.length && (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="p-3 bg-gray-50 rounded-full mb-3">
          <Activity size={20} className="text-gray-300" />
        </div>
        <p className="text-gray-400 text-sm">No recent activity</p>
        <p className="text-gray-300 text-xs mt-1">Transactions will appear here</p>
      </div>
    )}
  </div>
</div>
      </div>
    </div>
  );
}






// "use client";
// import { useEffect, useMemo, useState } from "react";
// import Link from "next/link";
// import { format } from "date-fns";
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
//   ArrowRight,
//   BarChart3,
//   Briefcase,
//   CalendarDays,
//   CheckCircle2,
//   Clock,
//   FolderOpen,
//   Plus,
//   Receipt,
//   TrendingUp,
//   Wallet,
// } from "lucide-react";
// import {
//   projectsAPI,
//   paymentsAPI,
//   expensesAPI,
//   payrollsAPI,
// } from "../../lib/api";
// import { useAuth } from "../../contexts/AuthContext";
// import { displayFromUSD, dualFromUSD, formatMoney } from "../../lib/currency";
// import { useCurrencyView } from "../../hooks/useCurrencyView";
// import CurrencyViewToggle from "../../components/CurrencyViewToggle";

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

// function money(value, rate, view) {
//   return displayFromUSD(value, rate || 280, view);
// }

// function StatCard({ icon: Icon, label, value, sub, tone = "blue" }) {
//   const tones = {
//     blue: "bg-blue-50 text-blue-700 border-blue-100",
//     green: "bg-emerald-50 text-emerald-700 border-emerald-100",
//     slate: "bg-slate-50 text-slate-700 border-slate-200",
//     amber: "bg-amber-50 text-amber-700 border-amber-100",
//     rose: "bg-rose-50 text-rose-700 border-rose-100",
//   };
//   return (
//     <div className="stat-card">
//       <div className="flex items-start justify-between gap-4">
//         <div>
//           <p className="text-sm font-medium text-slate-500">{label}</p>
//           <p className="text-2xl font-bold text-slate-950 mt-2">{value}</p>
//           {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
//         </div>
//         <div
//           className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${tones[tone]}`}
//         >
//           <Icon size={20} />
//         </div>
//       </div>
//     </div>
//   );
// }

// function ChartTooltip({ active, payload, label, currency }) {
//   if (!active || !payload?.length) return null;
//   return (
//     <div className="bg-white border border-slate-200 rounded-xl p-3 text-sm shadow-xl">
//       <p className="text-slate-500 mb-1">{label}</p>
//       {payload.map((item) => (
//         <p
//           key={item.dataKey}
//           className="font-semibold font-mono capitalize"
//           style={{ color: item.color }}
//         >
//           {item.dataKey}: {dualFromUSD(item.value, 280)}
//         </p>
//       ))}
//     </div>
//   );
// }

// export default function DashboardPage() {
//   const { user } = useAuth();
//   const [stats, setStats] = useState(null);
//   const [recentPayments, setRecentPayments] = useState([]);
//   const [recentProjects, setRecentProjects] = useState([]);
//   const [expenses, setExpenses] = useState([]);
//   const [payrolls, setPayrolls] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const { currencyView } = useCurrencyView();
//   const currency = "USD";

//   useEffect(() => {
//     async function load() {
//       try {
//         const [s, p, pr, ex, py] = await Promise.all([
//           projectsAPI.stats(),
//           paymentsAPI.list({ limit: 6, sort: "-date" }),
//           projectsAPI.list({ limit: 8, sort: "-updatedAt" }),
//           expensesAPI
//             .list({ limit: 8, sort: "-date" })
//             .catch(() => ({ data: { data: [] } })),
//           payrollsAPI.list({ limit: 8 }).catch(() => ({ data: { data: [] } })),
//         ]);
//         setStats(s.data.data || {});
//         setRecentPayments(p.data.data || []);
//         setRecentProjects(pr.data.data || []);
//         setExpenses(ex.data.data || []);
//         setPayrolls(py.data.data || []);
//       } catch (e) {
//         console.error(e);
//       } finally {
//         setLoading(false);
//       }
//     }
//     load();
//   }, []);

//   const chartData = useMemo(
//     () =>
//       (stats?.monthlyFinance || stats?.monthlyEarnings || []).map((row) => {
//         const [year, m] = row.month.split("-");
//         return {
//           name: `${MONTH_NAMES[parseInt(m, 10) - 1]} ${year.slice(2)}`,
//           income: row.income ?? row.amount ?? 0,
//           expenses: row.expenses || 0,
//           payroll: row.payroll || 0,
//           profit: row.profit ?? row.amount ?? 0,
//         };
//       }),
//     [stats],
//   );

//   const pipeline = [
//     { label: "Active", value: stats?.activeProjects || 0 },
//     { label: "Completed", value: stats?.completedProjects || 0 },
//     { label: "Overdue", value: stats?.overdueProjects || 0 },
//   ];

//   if (loading)
//     return (
//       <div className="flex items-center justify-center h-64">
//         <div className="w-8 h-8 border-2 border-blue-100 border-t-blue-700 rounded-full animate-spin" />
//       </div>
//     );

//   return (
//     <div className="space-y-7">
//       <section className="hero-card p-6 md:p-8">
//         <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-6">
//           <div>
//             <p className="page-kicker">Instech ERP</p>
//             <h1 className="page-title premium-text mt-2">Command Center</h1>
//             <p className="page-subtitle">
//               Clean visibility across money, people and delivery.
//             </p>
//           </div>
//           <div className="flex flex-wrap gap-2">
//             <CurrencyViewToggle />
//             <Link
//               href="/dashboard/projects/new"
//               className="btn-primary inline-flex items-center gap-2"
//             >
//               <Plus size={16} /> New Project
//             </Link>
//             <Link
//               href="/dashboard/reports"
//               className="btn-ghost inline-flex items-center gap-2"
//             >
//               <BarChart3 size={16} /> Reports
//             </Link>
//           </div>
//         </div>
//       </section>

//       <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
//         <StatCard
//           icon={Wallet}
//           label="Net Income"
//           value={displayFromUSD(
//             stats?.netEarnedUSD || stats?.netEarned || stats?.totalEarned,
//             stats?.exchangeRate,
//             currencyView,
//           )}
//           sub={`Gross ${displayFromUSD(stats?.totalEarnedUSD || stats?.totalEarned, stats?.exchangeRate, currencyView)}`}
//           tone="blue"
//         />
//         <StatCard
//           icon={Receipt}
//           label="Outflow"
//           value={displayFromUSD(
//             (stats?.totalExpensesUSD || stats?.totalExpenses || 0) +
//               (stats?.totalPayrollUSD || stats?.totalPayroll || 0),
//             stats?.exchangeRate,
//             currencyView,
//           )}
//           sub={`Expenses + payroll`}
//           tone="rose"
//         />
//         <StatCard
//           icon={TrendingUp}
//           label="Net Profit"
//           value={displayFromUSD(
//             stats?.businessProfitUSD || stats?.businessProfit,
//             stats?.exchangeRate,
//             currencyView,
//           )}
//           sub={`Expense ratio ${(stats?.expenseRatio || 0).toFixed(1)}%`}
//           tone="green"
//         />
//         <StatCard
//           icon={Clock}
//           label="Hours"
//           value={`${(stats?.totalHours || 0).toFixed(1)}h`}
//           sub={`Avg ${displayFromUSD(stats?.avgHourlyRate, stats?.exchangeRate, currencyView)}/hr`}
//           tone="slate"
//         />
//         <StatCard
//           icon={CalendarDays}
//           label="Pending"
//           value={displayFromUSD(
//             stats?.pendingAmountUSD || stats?.pendingAmount,
//             stats?.exchangeRate,
//             currencyView,
//           )}
//           sub={`${stats?.overdueProjects || 0} overdue project(s)`}
//           tone="amber"
//         />
//       </div>

//       <div className="grid lg:grid-cols-3 gap-6">
//         <div className="card p-6 lg:col-span-2">
//           <div className="flex items-center justify-between mb-6">
//             <div>
//               <h2 className="text-lg font-bold text-slate-950">Performance</h2>
//               <p className="text-sm text-slate-500">Income vs outflow</p>
//             </div>
//             <span className="badge bg-blue-50 text-blue-700 border-blue-100">
//               Last 6 months
//             </span>
//           </div>
//           {chartData.length > 0 ? (
//             <ResponsiveContainer width="100%" height={280}>
//               <AreaChart
//                 data={chartData}
//                 margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
//               >
//                 <defs>
//                   <linearGradient
//                     id="incomeGradient"
//                     x1="0"
//                     y1="0"
//                     x2="0"
//                     y2="1"
//                   >
//                     <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
//                     <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
//                   </linearGradient>
//                   <linearGradient
//                     id="profitGradient"
//                     x1="0"
//                     y1="0"
//                     x2="0"
//                     y2="1"
//                   >
//                     <stop offset="5%" stopColor="#059669" stopOpacity={0.12} />
//                     <stop offset="95%" stopColor="#059669" stopOpacity={0} />
//                   </linearGradient>
//                 </defs>
//                 <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
//                 <XAxis
//                   dataKey="name"
//                   tick={{ fill: "#64748b", fontSize: 12 }}
//                   axisLine={false}
//                   tickLine={false}
//                 />
//                 <YAxis
//                   tick={{ fill: "#64748b", fontSize: 12 }}
//                   axisLine={false}
//                   tickLine={false}
//                 />
//                 <Tooltip content={<ChartTooltip currency={currency} />} />
//                 <Area
//                   type="monotone"
//                   dataKey="income"
//                   stroke="#2563eb"
//                   strokeWidth={2}
//                   fill="url(#incomeGradient)"
//                 />
//                 <Area
//                   type="monotone"
//                   dataKey="expenses"
//                   stroke="#dc2626"
//                   strokeWidth={2}
//                   fillOpacity={0}
//                 />
//                 <Area
//                   type="monotone"
//                   dataKey="payroll"
//                   stroke="#9333ea"
//                   strokeWidth={2}
//                   fillOpacity={0}
//                 />
//                 <Area
//                   type="monotone"
//                   dataKey="profit"
//                   stroke="#059669"
//                   strokeWidth={2}
//                   fill="url(#profitGradient)"
//                 />
//               </AreaChart>
//             </ResponsiveContainer>
//           ) : (
//             <div className="h-[280px] flex items-center justify-center text-sm text-slate-500">
//               No financial entries yet.
//             </div>
//           )}
//         </div>

//         <div className="card p-6">
//           <div className="flex items-center justify-between mb-5">
//             <div>
//               <h2 className="text-lg font-bold text-slate-950">Pipeline</h2>
//               <p className="text-sm text-slate-500">Delivery snapshot</p>
//             </div>
//             <Briefcase className="text-slate-400" />
//           </div>
//           <ResponsiveContainer width="100%" height={180}>
//             <BarChart
//               data={pipeline}
//               margin={{ top: 8, right: 0, left: -30, bottom: 0 }}
//             >
//               <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
//               <XAxis
//                 dataKey="label"
//                 tick={{ fill: "#64748b", fontSize: 12 }}
//                 axisLine={false}
//                 tickLine={false}
//               />
//               <YAxis
//                 allowDecimals={false}
//                 tick={{ fill: "#64748b", fontSize: 12 }}
//                 axisLine={false}
//                 tickLine={false}
//               />
//               <Tooltip />
//               <Bar dataKey="value" fill="#1e293b" radius={[8, 8, 0, 0]} />
//             </BarChart>
//           </ResponsiveContainer>
//           <div className="mt-4 space-y-3">
//             <div className="flex items-center justify-between text-sm">
//               <span className="text-slate-500">Expected revenue</span>
//               <span className="font-mono font-semibold">
//                 {money(
//                   stats?.expectedRevenue,
//                   stats?.exchangeRate,
//                   currencyView,
//                 )}
//               </span>
//             </div>
//             <div className="flex items-center justify-between text-sm">
//               <span className="text-slate-500">Outstanding</span>
//               <span className="font-mono font-semibold text-amber-700">
//                 {money(stats?.outstanding, stats?.exchangeRate, currencyView)}
//               </span>
//             </div>
//             <div className="flex items-center justify-between text-sm">
//               <span className="text-slate-500">Platform fees</span>
//               <span className="font-mono font-semibold text-slate-900">
//                 {money(stats?.totalFees, stats?.exchangeRate, currencyView)}
//               </span>
//             </div>
//           </div>
//         </div>
//       </div>

//       <div className="grid xl:grid-cols-3 gap-6">
//         <div className="card p-6 xl:col-span-2">
//           <div className="flex items-center justify-between mb-5">
//             <h2 className="text-lg font-semibold text-slate-950">
//               Recent Projects
//             </h2>
//             <Link
//               href="/dashboard/projects"
//               className="text-sm font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
//             >
//               View all <ArrowRight size={14} />
//             </Link>
//           </div>
//           <div className="grid md:grid-cols-2 gap-3">
//             {recentProjects.map((p) => (
//               <Link
//                 key={p._id}
//                 href={`/dashboard/projects/${p._id}`}
//                 className="rounded-2xl border border-slate-200 p-4 hover:border-blue-200 hover:bg-blue-50/30 transition-all"
//               >
//                 <div className="flex items-start justify-between gap-3">
//                   <div>
//                     <p className="font-semibold text-slate-950 line-clamp-1">
//                       {p.name}
//                     </p>
//                     <p className="text-xs text-slate-500 mt-1 capitalize">
//                       {p.platform} · {p.type}
//                     </p>
//                   </div>
//                   <span
//                     className={`badge ${p.status === "active" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : p.status === "completed" ? "bg-slate-50 text-slate-600 border-slate-200" : "bg-amber-50 text-amber-700 border-amber-100"}`}
//                   >
//                     {p.status}
//                   </span>
//                 </div>
//                 <div className="mt-4 flex items-center justify-between text-sm">
//                   <span className="text-slate-500">Net earned</span>
//                   <span className="font-mono font-semibold text-slate-950">
//                     {money(
//                       p.netEarned || p.totalEarned,
//                       stats?.exchangeRate,
//                       currencyView,
//                     )}
//                   </span>
//                 </div>
//               </Link>
//             ))}
//             {!recentProjects.length && (
//               <div className="md:col-span-2 text-center text-sm text-slate-500 py-10">
//                 No projects found. Create your first project to start tracking.
//               </div>
//             )}
//           </div>
//         </div>

//         <div className="card p-6">
//           <h2 className="text-lg font-bold text-slate-950 mb-5">Activity</h2>
//           <div className="space-y-3">
//             {recentPayments.slice(0, 3).map((p) => (
//               <div
//                 key={p._id}
//                 className="flex gap-3 rounded-2xl border border-slate-200 p-3"
//               >
//                 <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
//                   <CheckCircle2 size={16} />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="text-sm font-semibold text-slate-900 truncate">
//                     Payment received
//                   </p>
//                   <p className="text-xs text-slate-500 truncate">
//                     {p.project?.name || "Project"} ·{" "}
//                     {money(p.amount, stats?.exchangeRate, currencyView)}
//                   </p>
//                 </div>
//               </div>
//             ))}
//             {expenses.slice(0, 2).map((e) => (
//               <div
//                 key={e._id}
//                 className="flex gap-3 rounded-2xl border border-slate-200 p-3"
//               >
//                 <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
//                   <Receipt size={16} />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="text-sm font-semibold text-slate-900 truncate">
//                     Expense logged
//                   </p>
//                   <p className="text-xs text-slate-500 truncate">
//                     {e.title} ·{" "}
//                     {money(e.amount, stats?.exchangeRate, currencyView)}
//                   </p>
//                 </div>
//               </div>
//             ))}
//             {payrolls.slice(0, 2).map((p) => (
//               <div
//                 key={p._id}
//                 className="flex gap-3 rounded-2xl border border-slate-200 p-3"
//               >
//                 <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
//                   <FolderOpen size={16} />
//                 </div>
//                 <div className="flex-1 min-w-0">
//                   <p className="text-sm font-semibold text-slate-900 truncate">
//                     Payroll {p.status}
//                   </p>
//                   <p className="text-xs text-slate-500 truncate">
//                     {p.employeeName} · {p.month}
//                   </p>
//                 </div>
//               </div>
//             ))}
//             {!recentPayments.length && !expenses.length && !payrolls.length && (
//               <p className="text-sm text-slate-500 text-center py-8">
//                 No recent activity yet.
//               </p>
//             )}
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }
