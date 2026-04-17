import React, { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  FaChevronDown,
  FaChevronUp,
  FaLink,
  FaCheck,
  FaClock,
  FaInfoCircle,
  FaExclamationTriangle
} from "react-icons/fa";
import { getOverdueString } from "../../../utils/dateHelpers";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement
);

const Reports = () => {
  const { isDarkMode } = useTheme();
  const { user: employee } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  // Date Range States
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(lastDay);
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const itemsPerPage = 10;

  useEffect(() => {
    if (employee?._id) {
      setLoading(true);
      axios
        .get(`${API_BASE_URL}/stats/report/${employee._id}`, {
          params: { startDate, endDate }
        })
        .then((res) => {
          setStats(res.data);
          setLoading(false);
        })
        .catch((err) => {
          console.error(err);
          setLoading(false);
        });
    }
  }, [employee, startDate, endDate]);

  if (!employee) return null;

  const trendData = stats
    ? {
      labels: stats.attendance.trend.map((t) => t.label),
      datasets: [
        {
          label: "Productive",
          data: stats.attendance.trend.map((t) => Number((t.workHrs || 0).toFixed(1))),
          backgroundColor: "#3b82f6",
          borderRadius: 4,
          stack: "stack0",
        },
        {
          label: "Clear Time",
          data: stats.attendance.trend.map((t) => Number((t.clearedIdleHrs || 0).toFixed(1))),
          backgroundColor: "#10b981",
          borderRadius: 4,
          stack: "stack0",
        },
        {
          label: "Dose Off",
          data: stats.attendance.trend.map((t) => Number((t.idleHrs || 0).toFixed(1))),
          backgroundColor: "#f59e0b",
          borderRadius: 4,
          stack: "stack0",
        },
        {
          label: "Break",
          data: stats.attendance.trend.map((t) => Number((t.breakHrs || 0).toFixed(1))),
          backgroundColor: "#ec4899",
          borderRadius: 4,
          stack: "stack0",
        },
        {
          label: "Absent",
          data: stats.attendance.trend.map((t) => Number((t.absentHrs || 0).toFixed(1))),
          backgroundColor: isDarkMode ? "#ef444433" : "#ef444422", // Very muted red
          borderRadius: 4,
          stack: "stack0",
          borderWidth: 1,
          borderColor: "#ef444444"
        },
        {
          label: "Weekly Off",
          data: stats.attendance.trend.map((t) => Number((t.weeklyOffHrs || 0).toFixed(1))),
          backgroundColor: isDarkMode ? "#94a3b833" : "#94a3b822", // Very muted slate
          borderRadius: 4,
          stack: "stack0",
          borderWidth: 1,
          borderColor: "#94a3b844"
        },
        {
          label: "Holiday",
          data: stats.attendance.trend.map((t) => Number((t.holidayHrs || 0).toFixed(1))),
          backgroundColor: isDarkMode ? "#8b5cf633" : "#8b5cf622", // Very muted violet
          borderRadius: 4,
          stack: "stack0",
          borderWidth: 1,
          borderColor: "#8b5cf644"
        },
      ],
    }
    : null;

  const trendOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: "bottom",
        labels: {
          color: "#94a3b8",
          font: { size: 10, weight: "bold" },
          usePointStyle: true,
          pointStyle: "circle",
        },
      },
      tooltip: {
        callbacks: {
          label: function (context) {
            let label = context.dataset.label || "";
            let val = context.raw;
            if (!val) return null; // Hide 0 value tooltips

            if (label === "Absent" || label === "Weekly Off" || label === "Holiday") {
              const trendObj = stats.attendance.trend[context.dataIndex];
              let days = 1;
              if (trendObj) {
                if (label === "Absent") days = trendObj.absentDays;
                else if (label === "Weekly Off") days = trendObj.weeklyOffDays;
                else if (label === "Holiday") days = trendObj.holidayDays;
              }
              return `${label}: ${days}`; // Show accurate day count for any period
            }

            if (label) {
              label += ": ";
            }
            if (context.parsed.y !== null) {
              label += val + " hrs";
            }
            return label;
          },
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: { color: "#94a3b8", font: { size: 10, weight: "bold" } },
      },
      y: {
        stacked: true,
        grid: { color: "rgba(0,0,0,0.05)" },
        ticks: { color: "#94a3b8", font: { size: 10, weight: "bold" } },
      },
    },
  };

  const taskTrendData = stats
    ? {
      labels: stats.attendance.trend.map((t) => t.label),
      datasets: [
        {
          label: "Tasks Completed",
          data: stats.attendance.trend.map((t) => t.tasksCompleted),
          borderColor: "#10b981", // Emerald-500
          backgroundColor: "#10b981",
          tension: 0.4,
          borderWidth: 3,
          pointRadius: 4,
          pointBackgroundColor: "#10b981",
        },
        {
          label: "Active/Pending Tasks",
          data: stats.attendance.trend.map((t) => t.tasksActive),
          borderColor: "#f59e0b", // Amber-500
          backgroundColor: "#f59e0b",
          tension: 0.4,
          borderWidth: 3,
          pointRadius: 4,
          pointBackgroundColor: "#f59e0b",
        },
      ],
    }
    : null;

  const taskTrendOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: "bottom",
        labels: {
          color: "#94a3b8",
          font: { size: 10, weight: "bold" },
          usePointStyle: true,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: "#94a3b8", font: { size: 10, weight: "bold" } },
      },
      y: {
        grid: { color: "rgba(0,0,0,0.05)" },
        ticks: { color: "#94a3b8", font: { size: 10, weight: "bold" }, stepSize: 1 },
      },
    },
  };

  // Donut chart data with fallback
  const hasAllocation = stats?.tasks?.projectAllocation?.length > 0 && stats.tasks.projectAllocation.some(p => p.totalSeconds > 0);
  const donutData = stats
    ? {
      labels: hasAllocation ? stats.tasks.projectAllocation.map((p) => p.name) : ["No Data"],
      datasets: [
        {
          data: hasAllocation ? stats.tasks.projectAllocation.map((p) => p.totalSeconds) : [1],
          backgroundColor: hasAllocation ? [
            "#3b82f6", // Blue-600
            "#10b981", // Emerald-500
            "#f59e0b", // Amber-500
            "#ec4899", // Pink-500
            "#8b5cf6", // Violet-500
            "#64748b", // Slate-500
          ] : [isDarkMode ? "#1e293b" : "#f1f5f9"],
          borderWidth: 0,
          cutout: "75%",
        },
      ],
    }
    : null;

  const donutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "right",
        labels: {
          color: isDarkMode ? "#94a3b8" : "#64748b",
          font: { size: 10, weight: "black" },
          padding: 15,
        },
      },
      tooltip: {
        callbacks: {
          label: function (context) {
            if (!hasAllocation) return "No Data";
            const project = stats.tasks.projectAllocation[context.dataIndex];
            const p_h = Math.floor(project.totalSeconds / 3600);
            const p_m = Math.floor((project.totalSeconds % 3600) / 60);

            const lines = [`${project.name}: ${p_h}h ${p_m}m`];

            if (project.tasks && project.tasks.length > 0) {
              lines.push(`  • Total Tasks: ${project.tasks.length}`);
            }
            return lines;
          }
        }
      }
    },
  };

  const todayWorkHrs = stats
    ? (stats.attendance.todayWork / 3600).toFixed(1)
    : 0;
  const todayGoal = stats ? stats.attendance.todayRequired || 8 : 8;
  const goalPercentage = stats
    ? Math.min(100, Math.round((todayWorkHrs / todayGoal) * 100))
    : 0;

  const formatSecs = (secs) => {
    const s = Number(secs) || 0;
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const monthly = stats?.attendance?.monthly || {
    workSeconds: 0,
    breakSeconds: 0,
    idleSeconds: 0,
    requiredSeconds: 0,
    deficitSeconds: 0,
    shiftSeconds: 0,
  };

  const generatePDF = () => {
    const doc = new jsPDF("landscape");
    const pageWidth = doc.internal.pageSize.getWidth();

    // Title & Brand
    doc.setFontSize(24);
    doc.setTextColor(59, 130, 246); // Blue-600
    doc.text("PRODUCTIVE TIMER", pageWidth / 2, 20, { align: "center" });

    // Date Range Info
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Report Period: ${new Date(startDate).toLocaleDateString()} to ${new Date(endDate).toLocaleDateString()}`, pageWidth / 2, 33, { align: "center" });

    // Divider
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 38, pageWidth - 14, 38);

    // Employee Profiles
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42); // Slate-900
    doc.setFont(undefined, 'bold');
    doc.text("EMPLOYEE PROFILE", 14, 48);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(10);
    doc.text(`Full Name: ${employee.fullName}`, 14, 55);
    doc.text(`Employee ID: ${employee._id}`, 14, 61);
    doc.text(`Designation: ${employee.designation || '---'}`, 14, 67);
    doc.text(`Department: ${employee.department?.name || (typeof employee.department === 'string' ? employee.department : '---')}`, 14, 73);
    doc.text(`Email: ${employee.email || '---'}`, 14, 79);
    doc.text(`Join Date: ${employee.joiningDate ? new Date(employee.joiningDate).toLocaleDateString() : '---'}`, 14, 85);

    // Summary Metrics
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text("PERFORMANCE SUMMARY", 14, 98);

    const summaryData = [
      ["Metric Description", "Value / Duration"],
      ["Expected Hours (Target)", formatSecs(monthly.requiredSeconds)],
      ["Working Hours (Attendance)", formatSecs(monthly.shiftSeconds || 0)],
      ["Monthly Short Hours", formatSecs(monthly.deficitSeconds)],
      ["Productive Hours (Task)", formatSecs(monthly.productiveSeconds)],
      ["Efficiency Performance %", `${stats.attendance.percentage}%`],
      ["Total Present Days", stats.attendance.presentDays || 0],
      ["Total Absent Days", stats.attendance.absentDays || 0],
      ["Tasks Completed (Period)", stats.tasks.completedInPeriod],
      ["Tasks Pending (Period)", stats.tasks.pendingInInPeriod || stats.tasks.pendingInPeriod],
      ["Total Project Units", stats.tasks.projectAllocation?.filter(p => p.totalSeconds > 0).length || 0],
      ["Total Leaves Taken", stats.attendance.leaves],
      ["Days Late Arrival", stats.attendance.late],
    ];

    autoTable(doc, {
      startY: 103,
      head: [summaryData[0]],
      body: summaryData.slice(1),
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 80 } }
    });

    // Task Details
    const finalY = doc.lastAutoTable.finalY + 15;
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text("DETAILED TASK LOG", 14, finalY);

    const taskRows = (stats.tasks.all || []).map((task, idx) => {
      const myContribution = task.contributions?.find(c => String(c.employee) === String(employee._id));
      let myTimeSeconds = 0;
      if (myContribution) {
        myTimeSeconds = myContribution.timeContributed;
      } else if (String(task.employee?._id || task.employee) === String(employee._id)) {
        myTimeSeconds = task.totalWorkedSeconds || 0;
      }

      let descSubmit = task.description ? task.description.substring(0, 50) + (task.description.length > 50 ? "..." : "") : "N/A";
      if (task.submissionLink || task.submissionComment) {
        descSubmit += `\nSub: ${task.submissionComment ? task.submissionComment.substring(0, 30) + (task.submissionComment.length > 30 ? "..." : "") : 'Link attached'}`;
      }

      const assignedDate = task.assignedByInfo?.timestamp || task.createdAt;
      const assignedByName = task.assignedBy?.fullName || task.assignedByInfo?.userName || "---";

      return [
        idx + 1,
        task.title,
        task.project?.name
          ? `${task.project.name}${task.client?.name ? ` / ${task.client.name}` : ''}`
          : (task.client?.name || "Independent"),
        new Date(assignedDate).toLocaleDateString(),
        new Date(task.date).toLocaleDateString(),
        assignedByName,
        task.status,
        formatSecs(myTimeSeconds),
        `${task.progress || 0}%`,
        `${task.weightage || 0}%`,
        task.overdueTime || (task.wasOriginallyLate && getOverdueString(task) ? getOverdueString(task) : 'On Time'),
        descSubmit
      ];
    });

    autoTable(doc, {
      startY: finalY + 5,
      head: [["#", "Task Name", "Project", "Asgn Dt", "Deadline", "Asgn By", "Status", "Time", "Done", "Imp", "Late", "Details"]],
      body: taskRows,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], fontStyle: 'bold', fontSize: 7 },
      styles: { fontSize: 7, cellPadding: 2, textColor: [51, 65, 85] },
      columnStyles: {
        0: { cellWidth: 8 },
        1: { cellWidth: 35 },
        2: { cellWidth: 30 },
        3: { cellWidth: 18 },
        4: { cellWidth: 18 },
        5: { cellWidth: 22 },
        6: { fontStyle: 'bold', cellWidth: 18 },
        7: { cellWidth: 18 },
        8: { cellWidth: 12 },
        9: { cellWidth: 12 },
        10: { cellWidth: 20 },
        11: { cellWidth: 45 }
      }
    });

    // Footer
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(`Generated on ${new Date().toLocaleString()} - Page ${i} of ${pageCount}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: "center" });
    }

    const fileName = `${employee.fullName}_Audit_Report_${new Date().toISOString().split('T')[0]}.pdf`;

    if (window.electron && window.electron.saveFile) {
      // For Electron: Convert PDF to base64 and use native save dialog
      const pdfBase64 = doc.output("datauristring").split(",")[1];
      window.electron.saveFile(fileName, pdfBase64).then((result) => {
        if (result.success) {
          console.log("File saved to:", result.filePath);
        }
      });
    } else {
      // For Browser: Use standard jspdf download
      doc.save(fileName);
    }
  };

  return (
    <div className={`min-h-screen p-5 lg:p-7 space-y-6 animate-fadeIn transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      {/* Header */}
      <div className={`p-6 rounded-[32px] md:rounded-[40px] shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 transition-colors duration-300 border ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-linear-to-br from-[#5aa9ff] to-[#8b5cf6] flex items-center justify-center text-white font-black text-xl shadow-lg border border-white/10">
            {employee.fullName.charAt(0)}
          </div>
          <div>
            <h2 className={`text-2xl font-black tracking-tighter leading-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
              {employee.fullName}
            </h2>
            <p className={`text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] ${isDarkMode ? 'text-blue-400' : 'text-blue-600 opacity-80'}`}>
              {employee.designation} • {employee.department?.name || (typeof employee.department === 'string' ? employee.department : '---')}
            </p>
          </div>
        </div>

        {/* Date Range Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all justify-between sm:justify-start ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-gray-50 border-gray-100'}`}>
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5 ml-1">Start</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`bg-transparent border-none text-xs font-bold outline-none cursor-pointer ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}
              />
            </div>
            <div className="w-[1px] h-8 bg-gray-200 dark:bg-slate-700" />
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-0.5 ml-1">End</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`bg-transparent border-none text-xs font-bold outline-none cursor-pointer ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPreview(true)}
              className={`flex-1 sm:flex-none flex justify-center items-center gap-1.5 px-5 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
            >
              👁️ Preview
            </button>
            <button
              onClick={generatePDF}
              className={`flex-1 sm:flex-none flex justify-center items-center gap-1.5 px-5 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow active:scale-95 cursor-pointer border-none bg-emerald-600 hover:bg-emerald-700 text-white`}
            >
              📥 Save PDF
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center h-96 gap-4">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
          <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em]">
            Calibrating Data...
          </p>
        </div>
      ) : !stats ? (
        <div className="text-center text-slate-500 py-20 uppercase font-black tracking-widest text-xs italic">
          Protocol Error: Data Link Severed
        </div>
      ) : (
        <div className="space-y-8">
          {/* Period Insights */}
          <div className={`p-5 md:p-6 shadow-xl rounded-[24px] border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'
            }`}>
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 opacity-60"></div>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-600 shadow-[0_0_10px_rgba(37,99,235,0.4)]"></span>
              Stats for Selected Period
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 xl:grid-cols-7 gap-3 text-center">
              {[
                {
                  label: "Expected",
                  val: formatSecs(monthly.requiredSeconds),
                  sub: "Target Hours",
                  gradient: "from-slate-700 to-slate-800",
                },
                {
                  label: "Working Hours",
                  val: formatSecs(monthly.shiftSeconds || 0),
                  sub: "Attendance Time",
                  gradient: "from-blue-600 to-indigo-500",
                },
                {
                  label: "Short Hours",
                  val: formatSecs(monthly.deficitSeconds),
                  sub: "Work Deficit",
                  gradient: "from-amber-700 to-amber-800",
                },
                {
                  label: "Productive",
                  val: formatSecs(monthly.productiveSeconds),
                  sub: "Task Hours",
                  gradient: "from-blue-500 to-cyan-400",
                },
                {
                  label: "Present",
                  val: stats.attendance.presentDays || 0,
                  sub: "Days Marked",
                  gradient: "from-emerald-600 to-teal-500",
                },
                {
                  label: "Absent",
                  val: stats.attendance.absentDays || 0,
                  sub: "Days Missed",
                  gradient: "from-rose-600 to-pink-500",
                },
                {
                  label: "Performance %",
                  val: `${stats.attendance.percentage}%`,
                  sub: "Efficiency Score",
                  gradient: "from-emerald-600 to-teal-500",
                },
                {
                  label: "Completed",
                  val: stats.tasks.completedInPeriod,
                  sub: "Tasks Finished",
                  gradient: "from-blue-500 to-cyan-400",
                },
                {
                  label: "Pending",
                  val: stats.tasks.pendingInPeriod || 0,
                  sub: "Active Tasks",
                  gradient: "from-amber-600 to-orange-500",
                },
                {
                  label: "Projects",
                  val: stats.tasks.projectAllocation?.filter(p => p.totalSeconds > 0).length || 0,
                  sub: "Assigned Units",
                  gradient: "from-purple-600 to-pink-500",
                },
                {
                  label: "Leaves",
                  val: stats.attendance.leaves,
                  sub: "Off Days",
                  gradient: "from-rose-600 to-pink-500",
                },
                {
                  label: "Late Arrival",
                  val: stats.attendance.late,
                  sub: "Days Tardy",
                  gradient: "from-slate-800 to-slate-900",
                },
              ]
                .map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl bg-gradient-to-br ${item.gradient} shadow-md transform hover:-translate-y-0.5 transition-all duration-300 group`}
                  >
                    <p className="text-[8px] font-black text-white/70 uppercase tracking-[0.15em] mb-1 group-hover:text-white transition-colors">
                      {item.label}
                    </p>
                    <div className="flex flex-col">
                      <span className="text-base sm:text-sm font-black text-white tracking-tight drop-shadow-sm">
                        {item.val}
                      </span>
                      <span className="text-[7px] font-bold text-white/60 uppercase tracking-tighter mt-0.5 leading-none">
                        {item.sub}
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className={`lg:col-span-8 p-6 md:p-8 shadow-2xl rounded-[32px] border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                Activity Breakdown
              </h3>
              <div className="h-64 sm:h-72">
                <Bar data={trendData} options={trendOptions} />
              </div>
            </div>

            <div className={`lg:col-span-4 p-6 md:p-8 shadow-2xl rounded-[32px] border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
                <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                Resource Allocation
              </h3>
              <div className="h-64 sm:h-72 relative">
                <Doughnut data={donutData} options={donutOptions} />
                {!hasAllocation && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">No Activity</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Task Velocity Trend (Full Width) */}
          <div className={`p-6 md:p-8 shadow-2xl rounded-[32px] border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'
            }`}>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Task Velocity Trend
            </h3>
            <div className="h-64 sm:h-72">
              <Line data={taskTrendData} options={taskTrendOptions} />
            </div>
          </div>

          {/* Detailed Task Log */}
          <div className={`p-6 md:p-8 shadow-2xl rounded-[32px] border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'
            }`}>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              Detailed Task Log ({stats.tasks.all?.length || 0})
            </h3>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className={`${isDarkMode ? 'text-slate-400 border-slate-800' : 'text-gray-400 border-gray-100'} border-b text-[10px] uppercase tracking-widest`}>
                    <th className="pb-4 font-black">#</th>
                    <th className="pb-4 font-black">Task Title</th>
                    <th className="pb-4 font-black">Project / Client</th>
                    <th className="pb-4 font-black">Status</th>
                    <th className="pb-4 font-black">Date</th>
                    <th className="pb-4 font-black text-center">Time Spent</th>
                    <th className="pb-4 font-black text-center">Progress</th>
                    <th className="pb-4 font-black text-right pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats.tasks.all || [])
                    .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                    .map((task, idx) => {
                      const originalIdx = (currentPage - 1) * itemsPerPage + idx;
                      const myContribution = task.contributions?.find(c => String(c.employee) === String(employee._id));

                      let myTimeSeconds = 0;
                      if (myContribution) {
                        myTimeSeconds = myContribution.timeContributed;
                      } else if (
                        String(task.employee?._id || task.employee) === String(employee._id) ||
                        (task.employees && task.employees.some(e => String(e._id || e) === String(employee._id)))
                      ) {
                        myTimeSeconds = task.totalWorkedSeconds || 0;
                      }

                      return (
                        <React.Fragment key={task._id}>
                          <tr className={`border-b last:border-0 ${isDarkMode ? 'border-slate-800/50 hover:bg-slate-900/50' : 'border-gray-50 hover:bg-gray-50/50'} transition-colors`}>
                            <td className={`py-4 text-[10px] font-bold ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>{originalIdx + 1}</td>
                            <td className={`py-4 text-[12px] font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{task.title}</td>
                            <td className={`py-4 text-[11px] font-semibold ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                              {task.project?.name
                                ? `${task.project.name}${task.client?.name ? ` / ${task.client.name}` : ''}`
                                : (task.client?.name || "Independent")}
                            </td>
                            <td className="py-4">
                              <span className={`px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border whitespace-nowrap ${task.status === 'Completed' ? (isDarkMode ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-emerald-50 text-emerald-600 border-emerald-100') :
                                task.status === 'In Progress' ? (isDarkMode ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-600 border-blue-100') :
                                  (isDarkMode ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-amber-50 text-amber-600 border-amber-100')
                                }`}>
                                {task.status}
                              </span>
                            </td>
                            <td className={`py-4 text-[11px] font-mono whitespace-nowrap ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                              {new Date(task.date).toLocaleDateString()}
                            </td>
                            <td className={`py-4 text-center text-[12px] font-mono font-bold whitespace-nowrap ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`}>
                              {formatSecs(myTimeSeconds)}
                            </td>
                            <td className="py-4 text-center">
                              <span className={`text-[11px] font-black ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                                {task.progress || 0}%
                              </span>
                            </td>
                            <td className="py-4 text-right pr-2">
                              <button
                                onClick={() => setExpandedTaskId(expandedTaskId === task._id ? null : task._id)}
                                className={`p-2 rounded-lg transition-all ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-400' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'} cursor-pointer border-none`}
                                title="View Details"
                              >
                                {expandedTaskId === task._id ? <FaChevronUp size={12} /> : <FaChevronDown size={12} />}
                              </button>
                            </td>
                          </tr>
                          {expandedTaskId === task._id && (
                            <tr className={`${isDarkMode ? 'bg-slate-900/30' : 'bg-blue-50/30'}`}>
                              <td colSpan="8" className="p-6">
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fadeIn">
                                  {/* Left Side: Meta & Description */}
                                  <div className="space-y-4">
                                    <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100'}`}>
                                      <div className="flex items-center gap-2 mb-2">
                                        <FaInfoCircle className="text-blue-500" size={12} />
                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Task Description</p>
                                      </div>
                                      <p className={`text-xs leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`}>
                                        {task.description || "No description provided."}
                                      </p>
                                    </div>

                                    <div className="flex gap-4">
                                      <div className={`flex-1 p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100'}`}>
                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Impact (Weightage)</p>
                                        <p className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{task.weightage || 0}%</p>
                                      </div>
                                      <div className={`flex-1 p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100'}`}>
                                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Overdue Status</p>
                                        {task.overdueTime || (task.wasOriginallyLate && getOverdueString(task)) ? (
                                          <span className="text-xs font-black text-rose-500 uppercase flex items-center gap-1">
                                            <FaExclamationTriangle size={10} /> {task.overdueTime ? task.overdueTime : getOverdueString(task)}
                                          </span>
                                        ) : (
                                          <span className="text-xs font-black text-emerald-500 uppercase flex items-center gap-1">
                                            <FaCheck size={10} /> On Time
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Submission Info */}
                                    {(task.submissionLink || task.submissionComment) && (
                                      <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-emerald-900/10 border-emerald-900/20' : 'bg-emerald-50 border-emerald-100'}`}>
                                        <p className={`text-[9px] font-black uppercase tracking-widest mb-2 ${isDarkMode ? 'text-emerald-500' : 'text-emerald-600'}`}>Submitted Deliverable</p>
                                        {task.submissionLink && (
                                          <a href={task.submissionLink} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-black text-blue-500 hover:underline mb-2">
                                            <FaLink size={12} /> View Link
                                          </a>
                                        )}
                                        {task.submissionComment && (
                                          <div className={`p-3 rounded-lg ${isDarkMode ? 'bg-black/20 text-slate-400' : 'bg-white/50 text-gray-600'} text-xs italic`}>
                                            "{task.submissionComment}"
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {/* Right Side: Checklist */}
                                  <div className={`p-6 rounded-2xl border h-full ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-4">Task Checklist</p>
                                    {task.checklist && task.checklist.length > 0 ? (
                                      <div className="space-y-3">
                                        {task.checklist.map((item, idx) => (
                                          <div key={idx} className="flex items-start gap-3">
                                            <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-all flex-shrink-0 ${item.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-gray-300'}`}>
                                              {item.completed && <FaCheck size={8} />}
                                            </div>
                                            <span className={`text-[11px] font-medium ${item.completed ? 'opacity-50 line-through' : ''} ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                                              {item.text}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <p className="text-[10px] italic text-gray-400">No checklist items defined.</p>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  {(!stats.tasks.all || stats.tasks.all.length === 0) && (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">
                        No tasks found for this period
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {stats.tasks.all?.length > itemsPerPage && (
              <div className="flex justify-between items-center mt-6 pt-6 border-t border-gray-100 dark:border-slate-800">
                <p className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                  Showing {Math.min(stats.tasks.all.length, (currentPage - 1) * itemsPerPage + 1)} - {Math.min(stats.tasks.all.length, currentPage * itemsPerPage)} of {stats.tasks.all.length}
                </p>
                <div className="flex gap-2">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => prev - 1)}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${currentPage === 1
                      ? (isDarkMode ? 'bg-slate-800 text-slate-600' : 'bg-gray-50 text-gray-300')
                      : (isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')
                      } cursor-pointer border-none`}
                  >
                    Prev
                  </button>
                  <button
                    disabled={currentPage * itemsPerPage >= stats.tasks.all.length}
                    onClick={() => setCurrentPage(prev => prev + 1)}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${currentPage * itemsPerPage >= stats.tasks.all.length
                      ? (isDarkMode ? 'bg-slate-800 text-slate-600' : 'bg-gray-50 text-gray-300')
                      : (isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')
                      } cursor-pointer border-none`}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      {
        showPreview && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[200] p-4 animate-fadeIn">
            <div className="w-full max-w-5xl h-[95vh] flex flex-col items-center gap-4">
              <div className="flex justify-between w-full max-w-5xl">
                <h2 className="text-white font-black uppercase tracking-widest text-xs">Landscape Report Preview</h2>
                <div className="flex gap-2">
                  <button onClick={generatePDF} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all cursor-pointer">Save PDF</button>
                  <button onClick={() => setShowPreview(false)} className="bg-white/10 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/20 transition-all cursor-pointer">Close</button>
                </div>
              </div>

              <div className="flex-1 w-full max-w-[297mm] bg-white shadow-2xl overflow-y-auto p-[15mm] custom-scrollbar text-gray-900 border-8 border-white/5">
                {/* Paper Content */}
                <div className="border-b-4 border-blue-600 pb-4 mb-8 flex justify-between items-end">
                  <div>
                    <h1 className="text-3xl font-black tracking-tighter text-blue-800 mb-1 uppercase">{employee.fullName}</h1>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      {employee.designation} • {employee.department?.name || employee._id}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Period Audit Report</p>
                    <p className="text-[10px] font-bold text-slate-600">{new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}</p>
                  </div>
                </div>

                <div className="mb-10">
                  <h3 className="text-[11px] font-black text-blue-600 uppercase tracking-widest border-b border-gray-100 pb-2 mb-4">Performance Summary</h3>
                  <div className="grid grid-cols-2 gap-y-3 gap-x-8">
                    {[
                      ["Target Hours", formatSecs(monthly.requiredSeconds)],
                      ["Working Hours", formatSecs(monthly.workSeconds)],
                      ["Performance Index", `${stats.attendance.percentage}%`],
                      ["Present Days", stats.attendance.presentDays],
                      ["Absent Days", stats.attendance.absentDays],
                      ["Tasks Completed", stats.tasks.completedInPeriod],
                      ["Tasks Pending", stats.tasks.pendingInInPeriod || stats.tasks.pendingInPeriod],
                      ["Leaves Taken", stats.attendance.leaves],
                      ["Late Arrivals", stats.attendance.late],
                      ["Project Allocation", stats.tasks.projectAllocation?.filter(p => p.totalSeconds > 0).length || 0],
                      ["Monthly Short Hours", formatSecs(monthly.deficitSeconds)],
                      ["Working Hours", formatSecs(monthly.shiftSeconds || 0)],
                      ["Productive Hours", formatSecs(monthly.productiveSeconds)],
                    ].map(([label, val], idx) => (
                      <div key={idx} className="flex justify-between items-center border-b border-gray-50 py-1">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">{label}</span>
                        <span className="text-[11px] font-black text-slate-800">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-[11px] font-black text-blue-600 uppercase tracking-widest border-b border-gray-100 pb-2 mb-4">Detailed Task Log</h3>
                  <table className="w-full text-[8px]">
                    <thead className="bg-gray-50 border-y border-gray-100">
                      <tr>
                        <th className="px-2 py-2 text-left font-black uppercase text-slate-400">#</th>
                        <th className="px-2 py-2 text-left font-black uppercase text-slate-400">Task Name</th>
                        <th className="px-2 py-2 text-left font-black uppercase text-slate-400">Project</th>
                        <th className="px-2 py-2 text-center font-black uppercase text-slate-400">Asgn Dt</th>
                        <th className="px-2 py-2 text-center font-black uppercase text-slate-400">Deadline</th>
                        <th className="px-2 py-2 text-left font-black uppercase text-slate-400">Asgn By</th>
                        <th className="px-2 py-2 text-left font-black uppercase text-slate-400">Status</th>
                        <th className="px-2 py-2 text-center font-black uppercase text-slate-400">Time</th>
                        <th className="px-2 py-2 text-center font-black uppercase text-slate-400">Done</th>
                        <th className="px-2 py-2 text-center font-black uppercase text-slate-400">Imp</th>
                        <th className="px-2 py-2 text-center font-black uppercase text-slate-400">Late</th>
                        <th className="px-2 py-2 text-left font-black uppercase text-slate-400">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {(stats.tasks.all || []).map((task, idx) => {
                        const myContribution = task.contributions?.find(c => String(c.employee) === String(employee._id));
                        let myTime = 0;
                        if (myContribution) {
                          myTime = myContribution.timeContributed;
                        } else if (String(task.employee?._id || task.employee) === String(employee._id)) {
                          myTime = task.totalWorkedSeconds || 0;
                        }

                        let descSubmit = task.description ? task.description.substring(0, 50) + (task.description.length > 50 ? "..." : "") : "N/A";
                        if (task.submissionLink || task.submissionComment) {
                          descSubmit += `\nSub: ${task.submissionComment ? task.submissionComment.substring(0, 30) + (task.submissionComment.length > 30 ? "..." : "") : 'Link attached'}`;
                        }

                        const assignedDate = task.assignedByInfo?.timestamp || task.createdAt;
                        const assignedByName = task.assignedBy?.fullName || task.assignedByInfo?.userName || "---";

                        const overdueStr = task.overdueTime || (task.wasOriginallyLate && getOverdueString(task) ? getOverdueString(task) : 'On Time');
                        return (
                          <tr key={idx}>
                            <td className="px-1 py-2 font-bold text-slate-400 text-[10px]">{idx + 1}</td>
                            <td className="px-1 py-2 font-black text-slate-700 text-[10px]">{task.title}</td>
                            <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">
                              {task.project?.name ? `${task.project.name}${task.client?.name ? ` / ${task.client.name}` : ''}` : (task.client?.name || "Independent")}
                            </td>
                            <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{new Date(assignedDate).toLocaleDateString()}</td>
                            <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{new Date(task.date).toLocaleDateString()}</td>
                            <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">{assignedByName}</td>
                            <td className="px-1 py-2">
                              <span className="px-1 py-0.5 rounded-full bg-blue-50 text-blue-600 font-bold uppercase text-[6px]">{task.status}</span>
                            </td>
                            <td className="px-1 py-2 text-center font-mono font-black text-slate-800 text-[10px]">{formatSecs(myTime)}</td>
                            <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.progress || 0}%</td>
                            <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.weightage || 0}%</td>
                            <td className="px-1 py-2 text-center text-slate-600 font-medium whitespace-nowrap text-[10px]">{overdueStr}</td>
                            <td className="px-1 py-2 text-slate-600 font-medium whitespace-pre-wrap text-[10px]">{descSubmit}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-12 pt-8 border-t border-gray-100 flex justify-between items-center opacity-50">
                  <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-400">System Generated Audit</p>
                  <p className="text-[8px] font-black uppercase tracking-[0.3em] text-slate-400">{new Date().toLocaleDateString()}</p>
                </div>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
};

export default Reports;
