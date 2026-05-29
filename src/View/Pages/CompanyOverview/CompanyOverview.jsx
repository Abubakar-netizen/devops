import React, { useEffect, useState, useCallback, useMemo } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import {
  FaUsers, FaProjectDiagram, FaTasks, FaBuilding, FaSpinner,
  FaChevronRight, FaSearch, FaFilter, FaBriefcase, FaIdBadge,
  FaWifi, FaMoon, FaMugHot, FaCheckCircle, FaExclamationTriangle,
  FaCircle, FaFileDownload, FaChartLine, FaTimes
} from "react-icons/fa";
import { IoTrendingUp, IoCubeOutline, IoPersonOutline, IoBriefcaseOutline } from "react-icons/io5";
import ReportModal from "../../../component/Report/ReportModal";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Filler,
} from 'chart.js';
import { Doughnut, Bar, Line } from 'react-chartjs-2';

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Filler
);

// ─── Status Badge ──────────────────────────────────────────────────────────────
const StatusBadge = ({ status, type = "task" }) => {
  const taskMap = {
    "Pending": "bg-slate-500/10 text-slate-400 border-slate-500/20",
    "In Progress": "bg-blue-500/10 text-blue-400 border-blue-500/20",
    "Under Review": "bg-amber-500/10 text-amber-400 border-amber-500/20",
    "Completed": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "Revision Required": "bg-rose-500/10 text-rose-400 border-rose-500/20",
    "Late Submission": "bg-purple-500/10 text-purple-400 border-purple-500/20",
    "Waiting Approval": "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  };
  const empMap = {
    "active": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "inactive": "bg-rose-500/10 text-rose-400 border-rose-500/20",
  };
  const projMap = {
    "active": "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    "on hold": "bg-rose-500/10 text-rose-400 border-rose-500/20",
    "completed": "bg-blue-500/10 text-blue-400 border-blue-500/20",
  };

  const style = type === "task" ? taskMap[status] : type === "project" ? projMap[status] : empMap[status];

  return (
    <span className={`px-1.5 py-0 rounded-md text-[8px] font-black uppercase tracking-widest border transition-all duration-300 ${style || "bg-slate-500/10 text-slate-400 border-slate-500/20"}`}>
      {status}
    </span>
  );
};

// ─── Section Header ────────────────────────────────────────────────────────────
const SectionTitle = ({ children, count, isDarkMode }) => (
  <div className="flex items-center justify-between mb-4">
    <div className="flex items-center gap-3">
      <div className="w-1.5 h-6 rounded-full bg-blue-600 shadow-lg shadow-blue-500/20" />
      <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>
        {children}
      </h2>
    </div>
    {count !== undefined && (
      <div className={`px-2 py-1 rounded-xl border font-black text-[9px] tracking-widest ${isDarkMode ? "bg-slate-900 border-slate-800 text-slate-500" : "bg-white border-gray-100 text-gray-400 shadow-sm"}`}>
        {count} TOTAL
      </div>
    )}
  </div>
);

// ─── Stat Card (Glassmorphic) ──────────────────────────────────────────────────
const StatCard = ({ label, value, sub, icon: Icon, color, isDarkMode }) => (
  <div className={`relative overflow-hidden rounded-xl border p-3 transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl group
    ${isDarkMode
      ? "bg-slate-900/40 border-slate-800/50 shadow-black/40 backdrop-blur-xl"
      : "bg-white border-gray-100 shadow-lg shadow-slate-900/5"
    }`}>
    <div className={`absolute -right-6 -top-6 w-20 h-20 rounded-full blur-[30px] opacity-10 transition-all duration-700 group-hover:scale-150 group-hover:opacity-20 ${color}`} />
    <div className="relative z-10">
      <div className="flex items-center justify-between mb-1">
        <p className={`text-[8px] font-black uppercase tracking-[0.1em] ${isDarkMode ? "text-slate-500" : "text-gray-400"}`}>{label}</p>
        <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-transform duration-500 group-hover:rotate-12
          ${isDarkMode ? "bg-slate-800 border border-slate-700 text-blue-400" : "bg-blue-50 text-blue-500"}`}>
          <Icon size={12} />
        </div>
      </div>
      <h2 className={`text-base font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{value ?? "0"}</h2>
      {sub && <p className={`text-[8px] mt-0.5 font-bold tracking-wide ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>{sub}</p>}
    </div>
  </div>
);

// ─── Master Matrix Table Row ───────────────────────────────────────────────────
const MasterRow = ({ emp, task, isDarkMode, onReportClick }) => {
  const getInitials = (n) => n?.split(" ").map(x => x[0]).join("").toUpperCase().slice(0, 2);
  const fmtHrs = (s) => {
    if (s == null || isNaN(s)) return "0.0h";
    const hrs = s / 3600;
    return hrs.toFixed(1) + "h";
  };

  const stats = emp.todayStats;

  return (
    <tr
      onClick={() => onReportClick(emp)}
      className={`group border-b cursor-pointer transition-all duration-300
        ${isDarkMode ? "border-slate-800/20 hover:bg-slate-800/40" : "border-gray-50 hover:bg-blue-50/40"}`}
    >
      <td className="px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-black text-[9px] shadow-lg group-hover:scale-110 transition-transform">
            {getInitials(emp.fullName)}
          </div>
          <div>
            <p className={`text-[9px] font-black tracking-tight ${isDarkMode ? "text-white" : "text-slate-900"}`}>{emp.fullName}</p>
            <p className={`text-[7px] font-bold uppercase tracking-widest text-slate-500`}>{emp.designation || "Executive"}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-2">
        <span className={`px-2 py-0.5 rounded-full text-[7px] font-black uppercase tracking-widest border
          ${stats?.status === "working" ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
            stats?.status === "break" ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
              stats?.status === "idle" ? "bg-purple-500/10 text-purple-500 border-purple-500/20" :
                "bg-slate-500/10 text-slate-500 border-slate-500/20"}`}>
          {stats?.status || "Offline"}
        </span>
      </td>
      <td className="px-3 py-2">
        <span className={`text-[9px] font-black ${isDarkMode ? "text-blue-400" : "text-blue-600"}`}>{fmtHrs(stats?.production)}</span>
      </td>
      <td className="px-3 py-2">
        <span className={`text-[9px] font-black ${isDarkMode ? "text-rose-400" : "text-rose-600"}`}>{fmtHrs(stats?.doseOff)}</span>
      </td>
      <td className="px-3 py-2">
        <span className={`text-[9px] font-black ${isDarkMode ? "text-amber-400" : "text-amber-600"}`}>{fmtHrs(stats?.awaiting)}</span>
      </td>
      <td className="px-3 py-2">
        <span className={`text-[9px] font-black ${isDarkMode ? "text-purple-400" : "text-purple-600"}`}>{fmtHrs(stats?.break)}</span>
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-col gap-0.5">
          <span className={`text-[9px] font-black ${isDarkMode ? "text-white" : "text-slate-900"}`}>{fmtHrs(stats?.working)}</span>
          <div className={`h-0.5 rounded-full w-12 overflow-hidden ${isDarkMode ? "bg-slate-800" : "bg-gray-100"}`}>
            <div
              className="h-full bg-blue-500 transition-all duration-1000"
              style={{ width: stats?.working ? `${Math.min(100, (stats.working / (8 * 3600)) * 100)}%` : "0%" }}
            />
          </div>
        </div>
      </td>
      <td className="px-3 py-2">
        {task ? (
          <div className="max-w-[160px]">
            <p className={`text-[9px] font-black line-clamp-1 ${isDarkMode ? "text-slate-300" : "text-slate-700"}`}>{task.title}</p>
            <StatusBadge status={task.status} />
          </div>
        ) : (
          <span className="text-[8px] font-bold text-slate-500 italic">Floating / No Task</span>
        )}
      </td>
      <td className="px-3 py-2 text-right">
        <FaChevronRight size={6} className={`ml-auto opacity-40 group-hover:opacity-100 transition-all translate-x-[-3px] group-hover:translate-x-0 ${isDarkMode ? "text-blue-400" : "text-blue-600"}`} />
      </td>
    </tr>
  );
};





// ─── Main Component: Director's Intelligence Suite ────────────────────────────
const CompanyOverview = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [liveStats, setLiveStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState("all"); // all | active | idle | offline

  const fetchAll = useCallback(async () => {
    try {
      const [overviewRes, adminStatsRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/company-overview?userId=${user._id}`),
        axios.get(`${API_BASE_URL}/admin/stats?userId=${user._id}`),
      ]);
      if (overviewRes.data.success) setData(overviewRes.data.data);
      if (adminStatsRes.data) setLiveStats(adminStatsRes.data);
    } catch (err) {
      console.error("Network Error:", err);
      showToast("Could not refresh data.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const isAdmin = user?.role === "admin" || user?.role === "superadmin" || (user?.designation?.toLowerCase() || "").includes("admin") ||
    (user?.permissions || []).includes("company_overview:view") || (user?.permissions || []).includes("view_admin_dashboard");

  // ── Unified Intelligence Matrix Solver ──────────────────────────────────────────
  const matrix = useMemo(() => {
    if (!data) return [];

    return data.employees
      .filter(e => e.role !== "admin")
      .map(emp => {
        return { emp, activeTask: emp.activeTask };
      })
      .filter(m => {
        const matchesSearch = m.emp.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          m.activeTask?.title?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesSearch;
      });
  }, [data, searchTerm]);

  if (!isAdmin) return <div className="h-screen flex items-center justify-center text-rose-500 font-black tracking-[0.5em]">UNAUTHORIZED ACCESS</div>;

  if (loading || !data) return (
    <div className={`h-screen flex flex-col items-center justify-center gap-10 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="relative">
        <div className="w-24 h-24 rounded-full border-[6px] border-blue-500/10 border-t-blue-600 animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <IoCubeOutline className="text-blue-500 animate-pulse" size={32} />
        </div>
      </div>
      <div className="flex flex-col items-center gap-2">
        <p className={`text-[11px] font-black uppercase tracking-[0.6em] ${isDarkMode ? "text-slate-600" : "text-gray-400"}`}>Loading Dashboard Data...</p>
        <div className="h-0.5 w-40 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full bg-blue-600 animate-[loading_2s_ease-in-out_infinite]" style={{ width: "40%" }} />
        </div>
      </div>
    </div>
  );

  return (
    <div className={`py-6 px-2 lg:px-4 w-full transition-all duration-700 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>

      {selectedEmployee && (
        <ReportModal employee={selectedEmployee} onClose={() => setSelectedEmployee(null)} />
      )}

      {/* Header Area */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-8">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center text-white shadow-2xl shadow-blue-500/40 rotate-3">
              <FaChartLine size={20} />
            </div>
            <div>
              <h1 className={`text-xl font-black tracking-tight ${isDarkMode ? "text-white" : "text-slate-900"}`}>Team <span className="text-blue-600">Overview</span></h1>
              <p className={`text-[9px] font-black uppercase tracking-[0.2em] mt-0.5 ${isDarkMode ? "text-slate-500" : "text-gray-500"}`}>Strategic Command Dashboard</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className={`px-4 py-2 rounded-2xl border backdrop-blur-xl ${isDarkMode ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-100 shadow-xl shadow-slate-900/5"}`}>
            <div className="flex items-center gap-3">
              <div className="flex flex-col">
                <p className={`text-[8px] font-black uppercase tracking-widest opacity-40`}>Status</p>
                <div className="flex items-center gap-1.5 text-emerald-500 font-black text-[10px]">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  CONNECTED
                </div>
              </div>
              <div className={`w-[1px] h-6 ${isDarkMode ? "bg-slate-800" : "bg-gray-100"}`} />
              <div className="flex flex-col">
                <p className={`text-[8px] font-black uppercase tracking-widest opacity-40`}>Time</p>
                <span className="text-[10px] font-black">{new Date().toLocaleTimeString()}</span>
              </div>
            </div>
          </div>
          <button onClick={fetchAll} className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90 ${isDarkMode ? "bg-slate-800 text-white hover:bg-slate-700" : "bg-white border border-gray-200 text-slate-900 shadow-md"}`}>
            <FaSpinner className={loading ? "animate-spin" : ""} size={14} />
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <section className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <StatCard label="Employees: Active" value={liveStats?.active} sub="Currently Working" icon={FaWifi} color="bg-emerald-500" isDarkMode={isDarkMode} />
          <StatCard label="Employees: Idle" value={liveStats?.idle} sub="On Break / Idle" icon={FaMoon} color="bg-amber-500" isDarkMode={isDarkMode} />
          <StatCard label="Employees: Offline" value={liveStats?.offline} sub="Not Logged In" icon={FaCircle} color="bg-rose-500" isDarkMode={isDarkMode} />
          <StatCard label="Tasks for Review" value={liveStats?.tasksUnderReview} sub="Awaiting Admin Action" icon={FaExclamationTriangle} color="bg-purple-500" isDarkMode={isDarkMode} />
          <StatCard label="Total Projects" value={data.projects.length} sub="Active In System" icon={FaProjectDiagram} color="bg-cyan-500" isDarkMode={isDarkMode} />
          <StatCard label="Total Clients" value={data.clients.length} sub="External Partners" icon={FaBuilding} color="bg-blue-500" isDarkMode={isDarkMode} />
        </div>
      </section>

      {/* Analytics Pulse Section */}
      <section className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`p-4 rounded-2xl border ${isDarkMode ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-100 shadow-lg shadow-slate-900/5 text-slate-900"}`}>
          <h3 className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-4">Attendance Intelligence (30D)</h3>
          <div className="h-56">
            <Line
              data={{
                labels: data.stats?.pulseLabels || [],
                datasets: [
                  {
                    label: 'Present',
                    data: data.stats?.attendancePulse?.present || [],
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHitRadius: 50,
                    borderWidth: 2
                  },
                  {
                    label: 'Absent',
                    data: data.stats?.attendancePulse?.absent || [],
                    borderColor: '#ef4444',
                    backgroundColor: 'transparent',
                    fill: false,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHitRadius: 50,
                    borderWidth: 1,
                    borderDash: [5, 5]
                  },
                  {
                    label: 'Late',
                    data: data.stats?.attendancePulse?.late || [],
                    borderColor: '#f59e0b',
                    backgroundColor: 'transparent',
                    fill: false,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHitRadius: 50,
                    borderWidth: 2
                  },
                  {
                    label: 'On Leave',
                    data: data.stats?.attendancePulse?.onLeave || [],
                    borderColor: '#3b82f6',
                    backgroundColor: 'transparent',
                    fill: false,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHitRadius: 50,
                    borderWidth: 2
                  }
                ]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                  mode: 'index',
                  intersect: false,
                  axis: 'x'
                },
                layout: {
                  padding: {
                    right: 20,
                    left: 10,
                    top: 10,
                    bottom: 10
                  }
                },
                plugins: {
                  legend: {
                    display: true,
                    position: 'top',
                    align: 'end',
                    labels: {
                      boxWidth: 8,
                      usePointStyle: true,
                      pointStyle: 'circle',
                      font: { size: 9, weight: 'bold' },
                      color: isDarkMode ? '#94a3b8' : '#64748b'
                    }
                  },
                  tooltip: {
                    backgroundColor: isDarkMode ? '#0f172a' : '#fff',
                    titleColor: isDarkMode ? '#94a3b8' : '#64748b',
                    bodyColor: isDarkMode ? '#f1f5f9' : '#1e293b',
                    borderColor: isDarkMode ? '#1e293b' : '#e2e8f0',
                    borderWidth: 1,
                    padding: 10,
                    bodyFont: { weight: 'bold', size: 11 },
                  }
                },
                scales: {
                  y: {
                    display: true,
                    beginAtZero: true,
                    grid: { color: isDarkMode ? '#1e293b' : '#f1f5f9' },
                    ticks: {
                      color: isDarkMode ? '#64748b' : '#94a3b8',
                      font: { size: 8 }
                    }
                  },
                  x: {
                    grid: { display: false },
                    ticks: {
                      display: true,
                      color: isDarkMode ? '#64748b' : '#94a3b8',
                      font: { size: 8, weight: 'bold' },
                      maxRotation: 0,
                      autoSkip: true,
                      maxTicksLimit: 10,
                      padding: 10
                    }
                  }
                }
              }}
            />
          </div>
        </div>
        <div className={`p-4 rounded-2xl border ${isDarkMode ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-100 shadow-lg shadow-slate-900/5 text-slate-900"}`}>
          <h3 className="text-[9px] font-black uppercase tracking-[0.2em] opacity-40 mb-4">Task Distribution Breakdown</h3>
          <div className="h-40 flex items-center gap-6">
            <div className="w-1/2 h-full">
              <Doughnut
                data={{
                  labels: ['In Progress', 'Pending', 'Review', 'Completed'],
                  datasets: [{
                    data: [
                      data.tasks.filter(t => t.status === 'In Progress').length,
                      data.tasks.filter(t => t.status === 'Pending').length,
                      data.tasks.filter(t => t.status === 'Under Review').length,
                      data.tasks.filter(t => t.status === 'Completed').length,
                    ],
                    backgroundColor: ['#3b82f6', '#64748b', '#a855f7', '#10b981'],
                    borderWidth: 0,
                  }]
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  cutout: '70%'
                }}
              />
            </div>
            <div className="w-1/2 grid grid-cols-1 gap-2">
              {[
                { label: 'In Progress', color: 'bg-blue-500', count: data.tasks.filter(t => t.status === 'In Progress').length },
                { label: 'Pending', color: 'bg-slate-500', count: data.tasks.filter(t => t.status === 'Pending').length },
                { label: 'Review', color: 'bg-purple-500', count: data.tasks.filter(t => t.status === 'Under Review').length },
                { label: 'Completed', color: 'bg-emerald-500', count: data.tasks.filter(t => t.status === 'Completed').length },
              ].map(s => (
                <div key={s.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${s.color}`} />
                    <span className="text-[9px] font-bold opacity-60 uppercase tracking-widest">{s.label}</span>
                  </div>
                  <span className="text-[11px] font-black">{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Unified Strategic Matrix */}
      <section className="relative group">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-6 rounded-full bg-blue-600" />
            <h2 className={`text-[10px] font-black uppercase tracking-[0.3em] ${isDarkMode ? "text-slate-400" : "text-slate-600"}`}>Employee Management Matrix</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative group/search">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within/search:text-blue-500 transition-colors" size={10} />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className={`h-8 w-48 pl-8 pr-3 rounded-lg border outline-none transition-all duration-300 focus:ring-2 text-[10px]
                      ${isDarkMode ? "bg-slate-900/50 border-slate-800 text-white focus:ring-blue-500/10 focus:w-64" : "bg-white border-gray-100 focus:ring-blue-50"}`}
              />
            </div>
          </div>
        </div>

        <div className={`rounded-xl border overflow-hidden transition-all duration-700
           ${isDarkMode ? "bg-slate-900/30 border-slate-800 shadow-3xl shadow-black/50 backdrop-blur-3xl" : "bg-white border-gray-100 shadow-xl shadow-slate-900/5"}`}>

          <div className="overflow-x-auto custom-scrollbar max-h-[600px] overflow-y-auto">
            <table className="w-full text-left min-w-[800px]">
              <thead>
                <tr className={`text-[8px] font-black uppercase tracking-[0.2em] ${isDarkMode ? "text-slate-500 bg-slate-950/40" : "text-gray-400 bg-gray-50/50"}`}>
                  <th className="px-4 py-3.5">Employee Name</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Production</th>
                  <th className="px-4 py-3.5">Dose-Off</th>
                  <th className="px-4 py-3.5">Awaiting</th>
                  <th className="px-4 py-3.5">Break</th>
                  <th className="px-4 py-3.5">Working</th>
                  <th className="px-4 py-3.5">Today's Task</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {matrix.map((row, idx) => (
                  <MasterRow
                    key={row.emp._id}
                    emp={row.emp}
                    task={row.activeTask}
                    isDarkMode={isDarkMode}
                    onReportClick={setSelectedEmployee}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Matrix Footer */}
          <div className={`px-6 py-4 flex items-center justify-between border-t ${isDarkMode ? "border-slate-800 bg-slate-950/20" : "bg-gray-50/50 border-gray-50"}`}>
            <p className={`text-[9px] font-bold uppercase tracking-widest ${isDarkMode ? "text-slate-600" : "text-gray-400"}`}>
              Showing <span className="text-blue-500">{matrix.length}</span> employees
            </p>
            <button onClick={fetchAll} className="text-[9px] font-black uppercase tracking-widest text-blue-500 hover:text-blue-400 transition-colors">
              Refresh Dashboard Data
            </button>
          </div>
        </div>
      </section>

      {/* Detailed Project Grid (One view for directors) */}
      <section className="mt-8">
        <SectionTitle isDarkMode={isDarkMode} count={data.projects.length}>Active Projects</SectionTitle>

        {/* Project Intelligence Tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total Projects', count: data.projects.length, color: 'text-blue-500', bg: 'bg-blue-500/5' },
            { label: 'Active', count: data.projects.filter(p => p.status === 'active').length, color: 'text-emerald-500', bg: 'bg-emerald-500/5' },
            { label: 'On Hold', count: data.projects.filter(p => p.status === 'on hold').length, color: 'text-amber-500', bg: 'bg-amber-500/5' },
            { label: 'Completed', count: data.projects.filter(p => p.status === 'completed').length, color: 'text-purple-500', bg: 'bg-purple-500/5' },
          ].map((s, i) => (
            <div key={i} className={`p-3 rounded-xl border ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-gray-100 shadow-sm'} flex items-center justify-between`}>
              <div>
                <p className="text-[8px] font-black uppercase tracking-widest opacity-40 mb-1">{s.label}</p>
                <p className={`text-sm font-black ${s.color}`}>{s.count}</p>
              </div>
              <div className={`w-8 h-8 rounded-lg ${s.bg} flex items-center justify-center`}>
                <div className={`w-1.5 h-1.5 rounded-full ${s.color.replace('text-', 'bg-')} animate-pulse`} />
              </div>
            </div>
          ))}
        </div>

        <div className="max-h-[310px] overflow-y-auto custom-scrollbar pr-2">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {data.projects.map(proj => (
              <div key={proj._id} className={`p-4 rounded-xl border flex flex-col transition-all duration-500 hover:-translate-y-1
                     ${isDarkMode ? "bg-slate-900/40 border-slate-800 hover:border-blue-500/20 shadow-2xl shadow-black/40" : "bg-white border-gray-100 shadow-lg shadow-slate-900/5 group"}`}>
                <div className="flex justify-between items-start mb-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-500 group-hover:scale-110
                        ${isDarkMode ? "bg-slate-800 text-blue-500 border border-slate-700" : "bg-blue-50 text-blue-600"}`}>
                    <FaProjectDiagram size={12} />
                  </div>
                  <StatusBadge status={proj.status} type="project" />
                </div>
                <h4 className={`text-[11px] font-black tracking-tight mb-0.5 ${isDarkMode ? "text-white" : "text-slate-900"}`}>{proj.name}</h4>
                <p className={`text-[7px] font-black uppercase tracking-widest opacity-50 mb-3`}>
                  Partner: <span className={isDarkMode ? "text-amber-400" : "text-amber-600"}>{proj.client?.name || "In-House"}</span>
                </p>

                <div className="mt-auto space-y-2">
                  <div className="flex items-center justify-between text-[7px] font-black tracking-widest uppercase opacity-40">
                    <span>Team</span>
                    <span>{proj.members?.length || 0}</span>
                  </div>
                  <div className="flex -space-x-1.5">
                    {proj.members?.slice(0, 5).map((m, i) => (
                      <div key={i} className={`w-5 h-5 rounded-full border flex items-center justify-center text-[6px] font-black
                              ${isDarkMode ? "bg-slate-800 border-slate-950 text-white" : "bg-gray-200 border-white text-gray-800"}`}>
                        {m.fullName?.[0]}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Global Client Registry */}
      <section className="mt-8 pb-10">
        <SectionTitle isDarkMode={isDarkMode} count={data.clients.length}>Client List</SectionTitle>

        {/* Client Intelligence Tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total Clients', count: data.clients.length, color: 'text-blue-500', bg: 'bg-blue-500/5' },
            { label: 'Active Partners', count: new Set(data.projects.filter(p => p.client).map(p => (p.client._id || p.client).toString())).size, color: 'text-amber-500', bg: 'bg-amber-500/5' },
            { label: 'Engagement Volume', count: data.tasks.filter(t => t.client).length, color: 'text-emerald-500', bg: 'bg-emerald-500/5' },
            { label: 'Avg Tasks / Client', count: data.clients.length > 0 ? (data.tasks.filter(t => t.client).length / data.clients.length).toFixed(1) : 0, color: 'text-purple-500', bg: 'bg-purple-500/5' },
          ].map((s, i) => (
            <div key={i} className={`p-3 rounded-xl border ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-gray-100 shadow-sm'} flex items-center justify-between`}>
              <div>
                <p className="text-[8px] font-black uppercase tracking-widest opacity-40 mb-1">{s.label}</p>
                <p className={`text-sm font-black ${s.color}`}>{s.count}</p>
              </div>
              <div className={`w-8 h-8 rounded-lg ${s.bg} flex items-center justify-center`}>
                <div className={`w-1.5 h-1.5 rounded-full ${s.color.replace('text-', 'bg-')} animate-pulse`} />
              </div>
            </div>
          ))}
        </div>

        <div className="max-h-[220px] overflow-y-auto custom-scrollbar pr-2">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {data.clients.map(client => (
              <div key={client._id} className={`p-4 rounded-xl border flex flex-col transition-all duration-500 hover:-translate-y-1
                     ${isDarkMode ? "bg-slate-900/60 border-slate-800 hover:border-amber-500/20 shadow-2xl shadow-black/20" : "bg-white border-gray-100 shadow-lg shadow-slate-950/5 group"}`}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white text-xs font-black shadow-xl shadow-amber-500/20 group-hover:rotate-12 transition-transform">
                    {client.name?.[0]}
                  </div>
                  <div>
                    <h4 className={`text-[11px] font-black tracking-tight ${isDarkMode ? "text-white" : "text-slate-900"}`}>{client.name}</h4>
                    <div className="flex items-center gap-1 mt-0.5">
                      <div className="w-1 h-1 rounded-full bg-amber-500" />
                      <p className="text-[6px] font-black uppercase tracking-widest text-amber-500">Active</p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-auto">
                  <div className={`p-1.5 rounded-lg ${isDarkMode ? "bg-slate-950/50" : "bg-slate-50"}`}>
                    <p className="text-[6px] font-black uppercase tracking-[0.1em] opacity-40">Projects</p>
                    <p className="text-[10px] font-black">{data.projects.filter(p => (p.client?._id || p.client)?.toString() === client._id.toString()).length}</p>
                  </div>
                  <div className={`p-1.5 rounded-lg ${isDarkMode ? "bg-slate-950/50" : "bg-slate-50"}`}>
                    <p className="text-[6px] font-black uppercase tracking-[0.1em] opacity-40">Tasks</p>
                    <p className="text-[10px] font-black">{data.tasks.filter(t => (t.client?._id || t.client)?.toString() === client._id.toString()).length}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes loading {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(59, 130, 246, 0.4); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.6); }
      `}} />
    </div>
  );
};

export default CompanyOverview;
