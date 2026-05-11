"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Clock,
  FolderOpen,
  Plus,
  Search,
  UserCheck,
} from "lucide-react";
import { Briefcase, Activity, DollarSign } from "lucide-react";
import { projectsAPI } from "../../../lib/api";
import { displayMoney, displayFromUSD } from "../../../lib/currency";
import { useCurrencyView } from "../../../hooks/useCurrencyView";
import CurrencyViewToggle from "../../../components/CurrencyViewToggle";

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

function niceDate(value) {
  if (!value) return "No deadline";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function Stat({ label, value, sub }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-950">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [exchangeRate, setExchangeRate] = useState(280);
  const { currencyView } = useCurrencyView();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const { data } = await projectsAPI.list({
          limit: 100,
          sort: "-updatedAt",
        });
        setProjects(data.data || []);
        if (data.currencySettings?.usdToPkrRate)
          setExchangeRate(data.currencySettings.usdToPkrRate);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = useMemo(
    () =>
      projects.filter((p) => {
        const haystack =
          `${p.name} ${p.clientName || ""} ${p.platform} ${(p.tags || []).join(" ")}`.toLowerCase();
        return (
          (!query || haystack.includes(query.toLowerCase())) &&
          (!status || p.status === status)
        );
      }),
    [projects, query, status],
  );

  const stats = useMemo(
    () => ({
      total: projects.length,
      active: projects.filter((p) => p.status === "active").length,
      hours: projects.reduce(
        (s, p) => s + (Number(p.operationalHours) || 0),
        0,
      ),
      earned: projects.reduce(
        (s, p) => s + (Number(p.netEarned || p.totalEarned) || 0),
        0,
      ),
    }),
    [projects],
  );

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-950 rounded-full animate-spin" />
      </div>
    );

  return (
    <div className="space-y-7">
      <section className="bg-erp-panel rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-gray-500 text-sm font-medium mb-1.5"></div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-gray-900">
              Projects & Delivery Operations
            </h1>
            <p className="text-gray-500 text-sm mt-2 max-w-2xl leading-relaxed">
              Track financials, assigned project managers, resource allocations,
              operational hours and task updates from one connected project
              workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/projects/new"
              className="group relative inline-flex items-center gap-2 px-5 py-2.5 bg-erp-button text-white text-sm font-medium rounded-xl shadow-sm hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2 transition-all duration-200"
            >
              <Plus
                size={16}
                className="group-hover:scale-110 transition-transform"
              />
              <span>New Project</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-erp-panel rounded-lg group-hover:scale-105 transition-transform">
              <Briefcase size={18} className="text-gray-700" />
            </div>
            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
              Total
            </span>
          </div>
          <p className="text-2xl font-bold text-gray-900 tracking-tight">
            {stats.total}
          </p>
          <p className="text-xs text-gray-500 mt-1">Across all platforms</p>
        </div>

        <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-erp-panel rounded-lg group-hover:scale-105 transition-transform">
              <Activity size={18} className="text-gray-700" />
            </div>
            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
              Active
            </span>
          </div>
          <p className="text-2xl font-bold text-gray-900 tracking-tight">
            {stats.active}
          </p>
          <p className="text-xs text-gray-500 mt-1">Currently in progress</p>
        </div>

        <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-erp-panel rounded-lg group-hover:scale-105 transition-transform">
              <Clock size={18} className="text-gray-700" />
            </div>
            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
              Hours
            </span>
          </div>
          <p className="text-2xl font-bold text-gray-900 tracking-tight">
            {stats.hours.toFixed(1)}h
          </p>
          <p className="text-xs text-gray-500 mt-1">From PM time logs</p>
        </div>

        <div className="group bg-erp-panel rounded-xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-all duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-erp-panel rounded-lg group-hover:scale-105 transition-transform">
              <DollarSign size={18} className="text-gray-700" />
            </div>
            <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
              Earned
            </span>
          </div>
          <p className="text-2xl font-bold text-gray-900 tracking-tight">
            {displayFromUSD(stats.earned, exchangeRate, currencyView)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            View: {currencyView === "dual" ? "USD + PKR" : currencyView}
          </p>
        </div>
      </div>

      <div className=" bg-erp-panel card p-4 md:p-5">
        <div className=" flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="relative  flex-1 max-w-2xl">
            <Search
              size={16}
              className="absolute left-4 top-1/2 -translate-y-1/2  text-slate-400"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input-base pl-10 bg-erp-panel border-gray-600/10"
              placeholder="Search by project, client, platform or tag..."
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-base md:w-56 bg-erp-panel border-gray-600/10"
          >
            <option value="">All status</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="grid xl:grid-cols-3 md:grid-cols-2 gap-5 ">
        {filtered.map((p) => (
          <Link
            key={p._id}
            href={`/dashboard/projects/${p._id}`}
            className="card card-hover p-5 group bg-erp-panel"
          >
            <div className="flex items-start justify-between gap-4 ">
              <div className="min-w-0">
                <p className="font-semibold text-slate-950 text-lg truncate group-hover:text-blue-700 transition-colors">
                  {p.name}
                </p>
                <p className="text-sm text-slate-500 mt-1 truncate">
                  {p.clientName || "No client"} ·{" "}
                  <span className="capitalize">{p.platform}</span>
                </p>
              </div>
              <span
                className={`badge capitalize ${statusTone[p.status] || statusTone.active}`}
              >
                {p.status}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl  border border-slate-300 p-3">
                <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                  Progress
                </p>
                <p className="text-lg font-bold text-slate-950 mt-1">
                  {p.completionPercent || 0}%
                </p>
              </div>
              <div className="rounded-2xl  border border-slate-300 p-3">
                <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                  Hours
                </p>
                <p className="text-lg font-bold text-slate-950 mt-1">
                  {(p.operationalHours || 0).toFixed(1)}
                </p>
              </div>
              <div className="rounded-2xl   border border-slate-300 p-3">
                <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                  Updates
                </p>
                <p className="text-lg font-bold text-slate-950 mt-1">
                  {p.taskUpdateCount || 0}
                </p>
              </div>
            </div>

            <div className="mt-5 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-slate-950 rounded-full"
                style={{ width: `${Math.min(p.completionPercent || 0, 100)}%` }}
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <span
                className={`badge capitalize ${healthTone[p.healthStatus] || healthTone.on_track}`}
              >
                {String(p.healthStatus || "on_track").replace("_", " ")}
              </span>
              <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
                {String(p.deliveryStage || "development").replace("_", " ")}
              </span>
              <span className="badge bg-slate-50 text-slate-600 border-slate-200">
                <UserCheck size={12} /> {p.projectManagers?.length || 0} PM
              </span>
            </div>

            <div className="mt-4 rounded-2xl   border border-slate-300 bg-erp-panel p-3">
              <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
                Project Value
              </p>
              <p className="text-sm font-semibold text-slate-950 mt-1">
                {p.type === "fixed"
                  ? displayMoney(
                      p.fixedAmount,
                      p.currency || "USD",
                      exchangeRate,
                      currencyView,
                    )
                  : `${displayMoney(p.hourlyRate, p.currency || "USD", exchangeRate, currencyView)} / hr`}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Currency: {p.currency || "USD"} · rate {exchangeRate}
              </p>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4 space-y-2 text-sm text-slate-500">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={14} /> Deadline
                </span>
                <span className="font-medium text-slate-700">
                  {niceDate(p.deadline)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <FolderOpen size={14} /> Resources
                </span>
                <span className="font-medium text-slate-700">
                  {p.resourceCount || 0} assigned
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5">
                  <Clock size={14} /> Last task
                </span>
                <span className="font-medium text-slate-700 truncate max-w-[190px]">
                  {p.latestTimeLog?.taskTitle || "No updates yet"}
                </span>
              </div>
            </div>
          </Link>
        ))}
        {!filtered.length && (
          <div className="xl:col-span-3 md:col-span-2 card p-12 text-center">
            <FolderOpen className="mx-auto text-slate-300" size={42} />
            <p className="font-semibold text-slate-950 mt-4">No projects yet</p>
          </div>
        )}
      </div>
    </div>
  );
}

// "use client";
// import { useEffect, useMemo, useState } from "react";
// import Link from "next/link";
// import {
//   CalendarDays,
//   Clock,
//   FolderOpen,
//   Plus,
//   Search,
//   UserCheck,
// } from "lucide-react";
// import { projectsAPI } from "../../../lib/api";
// import { displayMoney, displayFromUSD } from "../../../lib/currency";
// import { useCurrencyView } from "../../../hooks/useCurrencyView";
// import CurrencyViewToggle from "../../../components/CurrencyViewToggle";

// const statusTone = {
//   active: "bg-emerald-50 text-emerald-700 border-emerald-100",
//   completed: "bg-slate-50 text-slate-600 border-slate-200",
//   paused: "bg-amber-50 text-amber-700 border-amber-100",
//   cancelled: "bg-red-50 text-red-700 border-red-100",
// };
// const healthTone = {
//   on_track: "bg-emerald-50 text-emerald-700 border-emerald-100",
//   at_risk: "bg-amber-50 text-amber-700 border-amber-100",
//   blocked: "bg-red-50 text-red-700 border-red-100",
//   needs_attention: "bg-blue-50 text-blue-700 border-blue-100",
// };

// function niceDate(value) {
//   if (!value) return "No deadline";
//   return new Date(value).toLocaleDateString(undefined, {
//     month: "short",
//     day: "numeric",
//     year: "numeric",
//   });
// }

// function Stat({ label, value, sub }) {
//   return (
//     <div className="card p-5">
//       <p className="text-sm text-slate-500">{label}</p>
//       <p className="mt-2 text-2xl font-bold text-slate-950">{value}</p>
//       {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
//     </div>
//   );
// }

// export default function ProjectsPage() {
//   const [projects, setProjects] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [query, setQuery] = useState("");
//   const [status, setStatus] = useState("");
//   const [exchangeRate, setExchangeRate] = useState(280);
//   const { currencyView } = useCurrencyView();

//   useEffect(() => {
//     async function load() {
//       setLoading(true);
//       try {
//         const { data } = await projectsAPI.list({
//           limit: 100,
//           sort: "-updatedAt",
//         });
//         setProjects(data.data || []);
//         if (data.currencySettings?.usdToPkrRate)
//           setExchangeRate(data.currencySettings.usdToPkrRate);
//       } finally {
//         setLoading(false);
//       }
//     }
//     load();
//   }, []);

//   const filtered = useMemo(
//     () =>
//       projects.filter((p) => {
//         const haystack =
//           `${p.name} ${p.clientName || ""} ${p.platform} ${(p.tags || []).join(" ")}`.toLowerCase();
//         return (
//           (!query || haystack.includes(query.toLowerCase())) &&
//           (!status || p.status === status)
//         );
//       }),
//     [projects, query, status],
//   );

//   const stats = useMemo(
//     () => ({
//       total: projects.length,
//       active: projects.filter((p) => p.status === "active").length,
//       hours: projects.reduce(
//         (s, p) => s + (Number(p.operationalHours) || 0),
//         0,
//       ),
//       earned: projects.reduce(
//         (s, p) => s + (Number(p.netEarned || p.totalEarned) || 0),
//         0,
//       ),
//     }),
//     [projects],
//   );

//   if (loading)
//     return (
//       <div className="flex items-center justify-center h-64">
//         <div className="w-8 h-8 border-2 border-slate-200 border-t-slate-950 rounded-full animate-spin" />
//       </div>
//     );

//   return (
//     <div className="space-y-7">
//       <section className="hero-card p-6 md:p-8">
//         <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
//           <div>
//             <p className="page-kicker">Delivery Command</p>
//             <h1 className="page-title mt-2">Projects & delivery operations</h1>
//             <p className="page-subtitle">
//               Track financials, assigned project managers, resource allocations,
//               operational hours and task updates from one connected project
//               workspace.
//             </p>
//           </div>
//           <div className="flex flex-wrap gap-2">
//             <CurrencyViewToggle />
//             <Link
//               href="/dashboard/projects/new"
//               className="btn-primary inline-flex items-center gap-2 w-fit"
//             >
//               <Plus size={16} /> New Project
//             </Link>
//           </div>
//         </div>
//       </section>

//       <div className="grid md:grid-cols-4 gap-4">
//         <Stat
//           label="Total projects"
//           value={stats.total}
//           sub="Across all platforms"
//         />
//         <Stat
//           label="Active delivery"
//           value={stats.active}
//           sub="Currently in progress"
//         />
//         <Stat
//           label="Operational hours"
//           value={`${stats.hours.toFixed(1)}h`}
//           sub="From PM time logs"
//         />
//         <Stat
//           label="Net earned"
//           value={displayFromUSD(stats.earned, exchangeRate, currencyView)}
//           sub={`View: ${currencyView === "dual" ? "USD + PKR" : currencyView}`}
//         />
//       </div>

//       <div className="card p-4 md:p-5">
//         <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
//           <div className="relative flex-1 max-w-2xl">
//             <Search
//               size={16}
//               className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
//             />
//             <input
//               value={query}
//               onChange={(e) => setQuery(e.target.value)}
//               className="input-base pl-10"
//               placeholder="Search by project, client, platform or tag..."
//             />
//           </div>
//           <select
//             value={status}
//             onChange={(e) => setStatus(e.target.value)}
//             className="input-base md:w-56"
//           >
//             <option value="">All status</option>
//             <option value="active">Active</option>
//             <option value="paused">Paused</option>
//             <option value="completed">Completed</option>
//             <option value="cancelled">Cancelled</option>
//           </select>
//         </div>
//       </div>

//       <div className="grid xl:grid-cols-3 md:grid-cols-2 gap-5">
//         {filtered.map((p) => (
//           <Link
//             key={p._id}
//             href={`/dashboard/projects/${p._id}`}
//             className="card card-hover p-5 group"
//           >
//             <div className="flex items-start justify-between gap-4">
//               <div className="min-w-0">
//                 <p className="font-semibold text-slate-950 text-lg truncate group-hover:text-blue-700 transition-colors">
//                   {p.name}
//                 </p>
//                 <p className="text-sm text-slate-500 mt-1 truncate">
//                   {p.clientName || "No client"} ·{" "}
//                   <span className="capitalize">{p.platform}</span>
//                 </p>
//               </div>
//               <span
//                 className={`badge capitalize ${statusTone[p.status] || statusTone.active}`}
//               >
//                 {p.status}
//               </span>
//             </div>

//             <div className="mt-5 grid grid-cols-3 gap-3">
//               <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
//                 <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
//                   Progress
//                 </p>
//                 <p className="text-lg font-bold text-slate-950 mt-1">
//                   {p.completionPercent || 0}%
//                 </p>
//               </div>
//               <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
//                 <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
//                   Hours
//                 </p>
//                 <p className="text-lg font-bold text-slate-950 mt-1">
//                   {(p.operationalHours || 0).toFixed(1)}
//                 </p>
//               </div>
//               <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
//                 <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
//                   Updates
//                 </p>
//                 <p className="text-lg font-bold text-slate-950 mt-1">
//                   {p.taskUpdateCount || 0}
//                 </p>
//               </div>
//             </div>

//             <div className="mt-5 h-2 rounded-full bg-slate-100 overflow-hidden">
//               <div
//                 className="h-full bg-slate-950 rounded-full"
//                 style={{ width: `${Math.min(p.completionPercent || 0, 100)}%` }}
//               />
//             </div>

//             <div className="mt-5 flex flex-wrap gap-2">
//               <span
//                 className={`badge capitalize ${healthTone[p.healthStatus] || healthTone.on_track}`}
//               >
//                 {String(p.healthStatus || "on_track").replace("_", " ")}
//               </span>
//               <span className="badge bg-slate-50 text-slate-600 border-slate-200 capitalize">
//                 {String(p.deliveryStage || "development").replace("_", " ")}
//               </span>
//               <span className="badge bg-slate-50 text-slate-600 border-slate-200">
//                 <UserCheck size={12} /> {p.projectManagers?.length || 0} PM
//               </span>
//             </div>

//             <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3">
//               <p className="text-[11px] font-bold tracking-wider uppercase text-slate-500">
//                 Project Value
//               </p>
//               <p className="text-sm font-semibold text-slate-950 mt-1">
//                 {p.type === "fixed"
//                   ? displayMoney(
//                       p.fixedAmount,
//                       p.currency || "USD",
//                       exchangeRate,
//                       currencyView,
//                     )
//                   : `${displayMoney(p.hourlyRate, p.currency || "USD", exchangeRate, currencyView)} / hr`}
//               </p>
//               <p className="text-xs text-slate-500 mt-1">
//                 Currency: {p.currency || "USD"} · rate {exchangeRate}
//               </p>
//             </div>

//             <div className="mt-5 border-t border-slate-100 pt-4 space-y-2 text-sm text-slate-500">
//               <div className="flex items-center justify-between gap-3">
//                 <span className="flex items-center gap-1.5">
//                   <CalendarDays size={14} /> Deadline
//                 </span>
//                 <span className="font-medium text-slate-700">
//                   {niceDate(p.deadline)}
//                 </span>
//               </div>
//               <div className="flex items-center justify-between gap-3">
//                 <span className="flex items-center gap-1.5">
//                   <FolderOpen size={14} /> Resources
//                 </span>
//                 <span className="font-medium text-slate-700">
//                   {p.resourceCount || 0} assigned
//                 </span>
//               </div>
//               <div className="flex items-center justify-between gap-3">
//                 <span className="flex items-center gap-1.5">
//                   <Clock size={14} /> Last task
//                 </span>
//                 <span className="font-medium text-slate-700 truncate max-w-[190px]">
//                   {p.latestTimeLog?.taskTitle || "No updates yet"}
//                 </span>
//               </div>
//             </div>
//           </Link>
//         ))}
//         {!filtered.length && (
//           <div className="xl:col-span-3 md:col-span-2 card p-12 text-center">
//             <FolderOpen className="mx-auto text-slate-300" size={42} />
//             <p className="font-semibold text-slate-950 mt-4">No projects yet</p>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// }
