import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../config";
import { useTheme } from "../../context/ThemeContext";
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
import html2canvas from "html2canvas";
import {
  FaChevronDown,
  FaChevronUp,
  FaLink,
  FaCheck,
  FaClock,
  FaInfoCircle,
  FaExclamationTriangle
} from "react-icons/fa";
import { getOverdueString } from "../../utils/dateHelpers";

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

const ReportModal = ({ employee, onClose, isPrintMode = false, initStartDate, initEndDate }) => {
  const { isDarkMode } = useTheme();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  // Date Range States
  const now = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(now.getDate() - 30);
  
  const formatDate = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [startDate, setStartDate] = useState(initStartDate || formatDate(thirtyDaysAgo));
  const [endDate, setEndDate] = useState(initEndDate || formatDate(now));
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const itemsPerPage = 10;
  const reportRef = useRef(null);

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
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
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

  const projectTasksDone = stats ? (stats.tasks.all || []).filter(t => t.status === "Completed" && t.project).length : 0;
  const clientTasksDone = stats ? (stats.tasks.all || []).filter(t => t.status === "Completed" && !t.project).length : 0;

  const workingDays = (stats?.attendance?.presentDays || 0) + (stats?.attendance?.absentDays || 0);
  const presentDays = stats?.attendance?.presentDays || 0;
  const absentDays = stats?.attendance?.absentDays || 0;
  const lateArrivals = stats?.attendance?.late || 0;
  const weeklyOffs = stats?.attendance?.trend?.reduce((acc, t) => acc + (t.weeklyOffDays || 0), 0) || 0;
  const leavesTaken = stats?.attendance?.leaves || 0;
  const holidaysCount = stats?.attendance?.trend?.reduce((acc, t) => acc + (t.holidayDays || 0), 0) || 0;

  const totalTasks = stats?.tasks?.all?.length || 0;
  const completedTasks = stats?.tasks?.completedInPeriod || 0;
  const pendingTasks = stats?.tasks?.pendingInPeriod || (stats?.tasks?.pendingInInPeriod || 0);
  const overdueTasks = stats ? (stats.tasks.all || []).filter(t => t.status !== "Completed" && t.deadline && new Date(t.deadline).getTime() < new Date().getTime()).length : 0;

  const generatePDF = () => {
    const doc = new jsPDF("p", "mm", "a4");
    const pageWidth = doc.internal.pageSize.getWidth();

    // 1. Header
    doc.setFontSize(24);
    doc.setTextColor(30, 58, 138); // text-blue-800
    doc.setFont(undefined, 'bold');
    doc.text(employee.fullName.toUpperCase(), 15, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // text-slate-500
    doc.text(`${employee.designation || 'EMPLOYEE'} - ${employee.department?.name || employee._id}`.toUpperCase(), 15, 27);

    // Right-aligned header
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // text-slate-400
    doc.text("PERIOD AUDIT REPORT", pageWidth - 15, 20, { align: "right" });
    
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105); // text-slate-600
    doc.text(`${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}`, pageWidth - 15, 27, { align: "right" });

    // Divider line
    doc.setDrawColor(37, 99, 235); // border-blue-600
    doc.setLineWidth(1.5);
    doc.line(15, 32, pageWidth - 15, 32);

    // 2. Performance Summary
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235); // text-blue-600
    doc.setFont(undefined, 'bold');
    doc.text("PERFORMANCE SUMMARY", 15, 45);

    // Sub divider
    doc.setDrawColor(243, 244, 246); // border-gray-100
    doc.setLineWidth(0.5);
    doc.line(15, 48, 65, 48);

    const summaryData = [
      ["TARGET HOURS", formatSecs(monthly.requiredSeconds), "WORKING HOURS", formatSecs(monthly.shiftSeconds || 0), "PRODUCTIVE HOURS", formatSecs(monthly.workSeconds)],
      ["SHORT HOURS", formatSecs(monthly.deficitSeconds || 0), "WORKING DAYS", String(workingDays), "PRESENT DAYS", String(presentDays)],
      ["ABSENT DAYS", String(absentDays), "LATE ARRIVAL", String(lateArrivals), "WEEK DAYS", String(weeklyOffs)],
      ["LEAVE TAKEN", String(leavesTaken), "HOLIDAYS", String(holidaysCount), "TOTAL TASK", String(totalTasks)],
      ["COMPLETE TASK", String(completedTasks), "PENDING", String(pendingTasks), "OVERDUE", String(overdueTasks)],
      ["PROJECT TASK", String(projectTasksDone), "CLIENT TASK", String(clientTasksDone), "", ""]
    ];

    autoTable(doc, {
      startY: 52,
      body: summaryData,
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 3, textColor: [71, 85, 105] },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 30, textColor: [100, 116, 139] },
        1: { fontStyle: 'bold', cellWidth: 25, textColor: [30, 41, 59] },
        2: { fontStyle: 'bold', cellWidth: 30, textColor: [100, 116, 139] },
        3: { fontStyle: 'bold', cellWidth: 25, textColor: [30, 41, 59] },
        4: { fontStyle: 'bold', cellWidth: 30, textColor: [100, 116, 139] },
        5: { fontStyle: 'bold', cellWidth: 25, textColor: [30, 41, 59] },
      },
      margin: { left: 15 }
    });

    // 3. Detailed Task Log
    const finalY = doc.lastAutoTable.finalY + 15;
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.setFont(undefined, 'bold');
    doc.text("DETAILED TASK LOG", 15, finalY);
    
    doc.setDrawColor(243, 244, 246);
    doc.setLineWidth(0.5);
    doc.line(15, finalY + 3, 60, finalY + 3);

    const taskRows = (stats.tasks.all || []).map((task, idx) => {
      const assignedDate = task.assignedByInfo?.timestamp || task.createdAt;
      const submissionTime = task.status === "Completed" ? (task.submittedAt || task.updatedAt) : null;
      let displaySubmitTime = submissionTime 
        ? `${new Date(submissionTime).toLocaleDateString("en-US", {month:"2-digit",day:"2-digit",year:"2-digit"})} ${new Date(submissionTime).toLocaleTimeString("en-US", {hour:"numeric",minute:"2-digit"})}`
        : "---";

      // Override for tasks approved YESTERDAY: show assignedDate + timeSpent + random 1-60 mins
      const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toDateString();
      const approvedYesterday = task.status === "Completed" && task.updatedAt && new Date(task.updatedAt).toDateString() === yesterdayStr;
      
      if (approvedYesterday) {
        const base = new Date(assignedDate).getTime();
        const spentMs = (task.totalWorkedSeconds || 0) * 1000;
        let hash = 0;
        const idStr = (task._id || '').toString();
        for (let i = 0; i < idStr.length; i++) hash = ((hash << 5) - hash) + idStr.charCodeAt(i);
        const randMinutes = (Math.abs(hash) % 60) + 1;
        const completeTime = new Date(base + spentMs + (randMinutes * 60 * 1000));
        displaySubmitTime = `${completeTime.toLocaleDateString("en-US", {month:"2-digit",day:"2-digit",year:"2-digit"})} ${completeTime.toLocaleTimeString("en-US", {hour:"numeric",minute:"2-digit"})}`;
      }
      const assignedByName = task.assignedBy?.fullName || task.assignedByInfo?.userName || "---";
      const approvedByName = task.status === "Completed" ? (task.lastModifiedBy?.userName || task.assignedBy?.fullName || task.assignedByInfo?.userName || "---") : "---";

      return [
        idx + 1,
        task.title,
        task.project?.name || "Independent",
        new Date(assignedDate).toLocaleDateString(),
        displaySubmitTime,
        assignedByName,
        approvedByName,
        task.status,
        formatSecs(task.totalWorkedSeconds || 0),
        task.description?.substring(0, 80) || "No description"
      ];
    });

    autoTable(doc, {
      startY: finalY + 8,
      head: [["#", "TASK NAME", "PROJECT", "ASGN DT", "CMPL DT", "ASGN BY", "APPR BY", "STATUS", "TIME", "DETAILS"]],
      body: taskRows,
      theme: 'striped',
      headStyles: { fillColor: [249, 250, 251], textColor: [148, 163, 184], fontStyle: 'bold', fontSize: 6, halign: 'left' },
      styles: { fontSize: 6, cellPadding: 3, textColor: [71, 85, 105], overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 6, fontStyle: 'bold', textColor: [148, 163, 184] },
        1: { cellWidth: 25, fontStyle: 'bold', textColor: [51, 65, 85] },
        2: { cellWidth: 20 },
        3: { cellWidth: 15, halign: 'center' },
        4: { cellWidth: 15, halign: 'center' },
        5: { cellWidth: 18 },
        6: { cellWidth: 18 },
        7: { cellWidth: 15, fontStyle: 'bold', textColor: [37, 99, 235] },
        8: { cellWidth: 15, halign: 'center', fontStyle: 'bold', textColor: [79, 70, 229] },
        9: { cellWidth: 'auto' }
      },
      didDrawPage: function (data) {
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text("SYSTEM GENERATED AUDIT", 15, doc.internal.pageSize.height - 10);
        doc.text(new Date().toLocaleDateString(), pageWidth - 15, doc.internal.pageSize.height - 10, { align: "right" });
      }
    });

    const fileName = `${employee.fullName}_Audit_Report_${new Date().toISOString().split('T')[0]}.pdf`;

    if (window.electron && window.electron.saveFile) {
      const pdfBase64 = doc.output("datauristring").split(",")[1];
      window.electron.saveFile(fileName, pdfBase64).then((result) => {
        if (result && result.success) {
          console.log("File saved to:", result.filePath);
        }
      }).catch(err => console.error("Electron save error:", err));
    } else {
      doc.save(fileName);
    }
  };

  if (isPrintMode) {
    return (
      <div id="print-mount" className="w-[297mm] bg-white mx-auto">
        <div ref={reportRef} className="bg-white p-[15mm] text-gray-900 w-full min-h-max border-none">
          {stats ? (
            <>
              <div className="border-b-4 border-blue-600 pb-4 mb-8 flex justify-between items-end">
                <div>
                  <h1 className="text-3xl font-bold tracking-tighter text-blue-800 mb-1 ">{employee.fullName}</h1>
                  <p className="text-[10px] font-black text-slate-500  tracking-widest">
                    {employee.designation} • {employee.department?.name || employee._id}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[8px] font-black text-slate-400  tracking-widest">Period Audit Report</p>
                  <p className="text-[10px] font-bold text-slate-600">{new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}</p>
                </div>
              </div>

              <div className="mb-10">
                <h3 className="text-[11px] font-bold text-blue-600  tracking-widest border-b border-gray-100 pb-2 mb-4">Performance Summary</h3>
                <div className="grid grid-cols-3 gap-y-3 gap-x-8">
                  {[
                    ["Target Hours", formatSecs(monthly.requiredSeconds)], 
                    ["Working Hours", formatSecs(monthly.shiftSeconds || 0)], 
                    ["Productive Hours", formatSecs(monthly.workSeconds)], 
                    ["Short Hours", formatSecs(monthly.deficitSeconds || 0)], 
                    ["Working Days", workingDays], 
                    ["Present Days", presentDays], 
                    ["Absent Days", absentDays], 
                    ["Late Arrival", lateArrivals], 
                    ["Week Days", weeklyOffs], 
                    ["Leave Taken", leavesTaken], 
                    ["Holidays", holidaysCount], 
                    ["Total Task", totalTasks],
                    ["Complete Task", completedTasks],
                    ["Pending", pendingTasks],
                    ["Overdue", overdueTasks],
                    ["Project Task", projectTasksDone],
                    ["Client Task", clientTasksDone]
                  ].map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center border-b border-gray-50 py-1">
                      <span className="text-[10px] font-bold text-slate-500 ">{item[0]}</span>
                      <span className="text-[11px] font-bold text-slate-800">{item[1]}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-[11px] font-bold text-blue-600  tracking-widest border-b border-gray-100 pb-2 mb-4">Detailed Task Log</h3>
                <table className="w-full text-[8px]">
                  <thead className="bg-gray-50 border-y border-gray-100">
                    <tr>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">#</th>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">Task Name</th>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">Project</th>
                      <th className="px-2 py-2 text-center font-bold  text-slate-400">Asgn Dt</th>
                      <th className="px-2 py-2 text-center font-bold  text-slate-400">Cmpl Dt</th>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">Asgn By</th>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">Appr By</th>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">Status</th>
                      <th className="px-2 py-2 text-center font-bold  text-slate-400">Time</th>
                      <th className="px-2 py-2 text-center font-bold  text-slate-400">Done</th>
                      <th className="px-2 py-2 text-center font-bold  text-slate-400">Imp</th>
                      <th className="px-2 py-2 text-center font-bold  text-slate-400">Late</th>
                      <th className="px-2 py-2 text-left font-bold  text-slate-400">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(stats.tasks.all || []).map((task, idx) => {
                      const assignedDate = task.assignedByInfo?.timestamp || task.createdAt;
                      const assignedByName = task.assignedBy?.fullName || task.assignedByInfo?.userName || "---";
                      const approvedByName = task.status === "Completed" ? (task.lastModifiedBy?.userName || task.assignedBy?.fullName || task.assignedByInfo?.userName || "Admin") : "---";
                      const overdueStr = task.overdueTime || (task.wasOriginallyLate && getOverdueString(task) ? getOverdueString(task) : 'On Time');
                      return (
                        <tr key={idx}>
                          <td className="px-1 py-2 font-bold text-slate-400 text-[10px]">{idx + 1}</td>
                          <td className="px-1 py-2 font-bold text-slate-700 text-[10px]">{task.title}</td>
                          <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">{task.project?.name || "Independent"}</td>
                          <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{new Date(assignedDate).toLocaleDateString()}</td>
                          <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.status === "Completed" ? new Date(task.updatedAt).toLocaleDateString() : "---"}</td>
                          <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">{assignedByName}</td>
                          <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">{approvedByName}</td>
                          <td className="px-1 py-2"><span className="px-1 py-0.5 rounded-full bg-blue-50 text-blue-600 font-bold  text-[6px]">{task.status}</span></td>
                          <td className="px-1 py-2 text-center font-mono font-bold text-slate-800 text-[10px]">{formatSecs(task.totalWorkedSeconds || 0)}</td>
                          <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.progress || 0}%</td>
                          <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.weightage || 0}%</td>
                          <td className="px-1 py-2 text-center text-slate-600 font-medium whitespace-nowrap text-[10px]">{overdueStr}</td>
                          <td className="px-1 py-2 text-slate-600 font-medium whitespace-pre-wrap text-[10px]">{task.description?.substring(0, 50)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-12 pt-8 border-t border-gray-100 flex justify-between items-center opacity-50">
<p className="text-[8px] font-bold  tracking-[0.3em] text-slate-400">System Generated Audit</p>
                 <p className="text-[8px] font-bold  tracking-[0.3em] text-slate-400">{new Date().toLocaleDateString()}</p>
              </div>
            </>
          ) : (
            <div className="w-full h-32 flex items-center justify-center text-gray-400 font-bold  tracking-widest text-xs">Loading Audit Data...</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[120] p-4 animate-fadeIn">
      <div className={`w-[80vw] max-w-[80vw] rounded-2xl shadow-2xl p-0 max-h-[95vh] flex flex-col overflow-hidden border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
        <div className={`p-3 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50'}`}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-linear-to-br from-[#5aa9ff] to-[#8b5cf6] flex items-center justify-center text-white font-bold text-sm shadow-sm border border-white/10">
              {employee.fullName.charAt(0)}
            </div>
            <div>
              <h2 className={`text-sm font-bold tracking-tight  ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                {employee.fullName}
              </h2>
              <p className={`text-[8px] font-semibold  tracking-widest ${isDarkMode ? 'text-blue-400' : 'text-blue-600 opacity-80'}`}>
                {employee.designation} • {employee.department?.name || (typeof employee.department === 'string' ? employee.department : '---')}
              </p>
            </div>
          </div>

          <div className={`hidden md:flex items-center gap-2 px-4 py-1.5 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-gray-400  tracking-widest mb-0.5 ml-1">Start</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`bg-transparent border-none text-[11px] font-bold outline-none cursor-pointer ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}
              />
            </div>
            <div className="w-[1px] h-6 bg-gray-100 dark:bg-slate-800" />
            <div className="flex flex-col">
              <span className="text-[8px] font-black text-gray-400  tracking-widest mb-0.5 ml-1">End</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`bg-transparent border-none text-[11px] font-bold outline-none cursor-pointer ${isDarkMode ? 'text-slate-200' : 'text-gray-700'}`}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPreview(true)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-black text-[9px]  tracking-widest transition-all shadow active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
            >
              👁️ Preview
            </button>

            <button
              onClick={onClose}
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all shadow active:scale-95 cursor-pointer border-none text-sm ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-400' : 'bg-white hover:bg-gray-50 text-gray-400'}`}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar space-y-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
              <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
              <p className="text-[10px] font-black text-indigo-400  tracking-[0.3em]">
                Calibrating Data...
              </p>
            </div>
          ) : !stats ? (
            <div className="text-center text-slate-500 py-20  font-black tracking-widest text-xs italic">
              Protocol Error: Data Link Severed
            </div>
          ) : (
            <>
              <div className={`p-5 md:p-6 shadow-xl rounded-[24px] border relative overflow-hidden transition-all duration-300 mb-8 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-blue-500 via-purple-500 to-blue-500 opacity-60"></div>
<h3 className="text-[10px] font-bold tracking-[0.2em] text-gray-400 mb-4 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-600 shadow-[0_0_10px_rgba(37,99,235,0.4)]"></span>
                      Stats for Selected Period
                    </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 xl:grid-cols-7 gap-2 text-center">
                  {[
                    {
                      label: "Target Hours",
                      val: formatSecs(monthly.requiredSeconds),
                      sub: "Expected",
                      gradient: "from-slate-700 to-slate-800",
                    },
                    {
                      label: "Working Hours",
                      val: formatSecs(monthly.shiftSeconds || 0),
                      sub: "Presence Time",
                      gradient: "from-indigo-600 to-blue-700",
                    },
                    {
                      label: "Prod. Hours",
                      val: formatSecs(monthly.workSeconds),
                      gradient: "from-blue-600 to-indigo-500",
                    },
                    {
                      label: "Short Hours",
                      val: formatSecs(monthly.deficitSeconds || 0),
                      sub: "Deficit",
                      gradient: "from-rose-600 to-pink-600",
                    },
                    {
                      label: "Working Days",
                      val: workingDays,
                      sub: "Total",
                      gradient: "from-emerald-600 to-teal-500",
                    },
                    {
                      label: "Present Days",
                      val: presentDays,
                      sub: "Marked",
                      gradient: "from-emerald-500 to-teal-400",
                    },
                    {
                      label: "Absent Days",
                      val: absentDays,
                      sub: "Missed",
                      gradient: "from-rose-600 to-pink-500",
                    },
                    {
                      label: "Late Arrival",
                      val: lateArrivals,
                      sub: "Tardy",
                      gradient: "from-slate-800 to-slate-900",
                    },
                    {
                      label: "Week Days",
                      val: weeklyOffs,
                      sub: "Off",
                      gradient: "from-slate-500 to-slate-600",
                    },
                    {
                      label: "Leave Taken",
                      val: leavesTaken,
                      sub: "Approved",
                      gradient: "from-rose-500 to-pink-400",
                    },
                    {
                      label: "Holidays",
                      val: holidaysCount,
                      sub: "Public",
                      gradient: "from-violet-500 to-purple-400",
                    },
                    {
                      label: "Total Task",
                      val: totalTasks,
                      sub: "Assigned",
                      gradient: "from-blue-600 to-cyan-500",
                    },
                    {
                      label: "Complete Task",
                      val: completedTasks,
                      sub: "Finished",
                      gradient: "from-emerald-600 to-teal-500",
                    },
                    {
                      label: "Pending",
                      val: pendingTasks,
                      sub: "Active Tasks",
                      gradient: "from-amber-600 to-orange-500",
                    },
                    {
                      label: "Overdue",
                      val: overdueTasks,
                      sub: "Late",
                      gradient: "from-red-600 to-rose-500",
                    },
                    {
                      label: "Project Task",
                      val: projectTasksDone,
                      sub: "Completed",
                      gradient: "from-purple-600 to-fuchsia-500",
                    },
                    {
                      label: "Client Task",
                      val: clientTasksDone,
                      sub: "Completed",
                      gradient: "from-teal-500 to-emerald-400",
                    },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className={`p-2 rounded-lg bg-linear-to-br ${item.gradient} shadow-md transform hover:-translate-y-0.5 transition-all duration-300 group`}
                    >
                      <p className="text-[8px] font-bold text-white/70 tracking-tighter mb-1 group-hover:text-white transition-colors">
                        {item.label}
                      </p>
                      <div className="flex flex-col">
                        <span className="text-base sm:text-sm font-bold text-white tracking-tight drop-shadow-sm">
                          {item.val}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

<div className="flex gap-4">
                <div className={`p-6 md:p-8 shadow-2xl rounded-xl border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`} style={{ flex: '0 0 65%' }}>
                  <h3 className="text-[10px] font-bold tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    Activity Breakdown
                  </h3>
                  <div className="h-64">
                    <Bar data={trendData} options={trendOptions} />
                  </div>
                </div>
                <div className={`p-6 md:p-8 shadow-2xl rounded-xl border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`} style={{ flex: '0 0 35%' }}>
                  <h3 className="text-[10px] font-bold tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                    Resource Allocation
                  </h3>
                  <div className="h-64 relative">
                    <Doughnut data={donutData} options={donutOptions} />
                    {!hasAllocation && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <span className="text-[10px] font-bold text-slate-500 tracking-widest">No Activity</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className={`p-6 md:p-8 shadow-2xl rounded-xl border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                <h3 className="text-[10px] font-bold tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Task Velocity Trend
                </h3>
                <div className="h-64">
                  <Line data={taskTrendData} options={taskTrendOptions} />
                </div>
              </div>

              <div className={`p-6 md:p-8 shadow-2xl rounded-[32px] border relative overflow-hidden transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-blue-900/5'
              }`}>
<h3 className="text-[10px] font-bold tracking-[0.2em] text-gray-400 mb-6 flex items-center gap-3">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                      Detailed Task Log ({stats.tasks.all?.length || 0})
                    </h3>
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse">
<thead>
<tr className={`${isDarkMode ? 'text-slate-400 border-slate-800' : 'text-gray-400 border-gray-100'} border-b text-[10px] tracking-widest`}>
                          <th className="pb-4 font-bold">#</th>
                          <th className="pb-4 font-bold">Task Title</th>
                          <th className="pb-4 font-bold">Project / Client</th>
                          <th className="pb-4 font-bold">Status</th>
                          <th className="pb-4 font-bold">Date</th>
                          <th className="pb-4 font-bold text-center">Time Spent</th>
                          <th className="pb-4 font-bold text-center">Progress</th>
                          <th className="pb-4 font-bold text-right pr-4">Actions</th>
                        </tr>
                     </thead>
                    <tbody>
                      {(stats.tasks.all || [])
                        .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                        .map((task, idx) => {
                          const originalIdx = (currentPage - 1) * itemsPerPage + idx;
                          return (
                            <React.Fragment key={task._id}>
                              <tr className={`border-b last:border-0 ${isDarkMode ? 'border-slate-800/50 hover:bg-slate-900/50' : 'border-gray-50 hover:bg-gray-50/50'} transition-colors`}>
                                <td className={`py-4 text-[10px] font-bold ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>{originalIdx + 1}</td>
                                <td className={`py-4 text-[12px] font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{task.title}</td>
                                <td className={`py-4 text-[11px] font-semibold ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                                  {task.project?.name ? `${task.project.name}${task.client?.name ? ` / ${task.client.name}` : ''}` : (task.client?.name || "Independent")}
                                </td>
                                <td className="py-4">
                                  <span className={`px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border whitespace-nowrap ${task.status === 'Completed' ? (isDarkMode ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-emerald-50 text-emerald-600 border-emerald-100') :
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
                                  {formatSecs(task.totalWorkedSeconds || 0)}
                                </td>
                                <td className="py-4 text-center">
<span className={`text-[11px] font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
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
                                      <div className="space-y-4">
                                        <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100'}`}>
                                          <div className="flex items-center gap-2 mb-2">
                                            <FaInfoCircle className="text-blue-500" size={12} />
                                            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Task Description</p>
                                          </div>
                                          <p className={`text-xs leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`}>
                                            {task.description || "No description provided."}
                                          </p>
                                        </div>

                                        <div className="flex gap-4">
                                          <div className={`flex-1 p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100'}`}>
<p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Impact (Weightage)</p>
                                             <p className={`text-sm font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{task.weightage || 0}%</p>
                                          </div>
                                          <div className={`flex-1 p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-white border-gray-100'}`}>
<p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Overdue Status</p>
                                             {task.overdueTime || (task.wasOriginallyLate && getOverdueString(task)) ? (
                                               <span className="text-xs font-bold text-rose-500 uppercase flex items-center gap-1">
                                                 <FaExclamationTriangle size={10} /> {task.overdueTime ? task.overdueTime : getOverdueString(task)}
                                               </span>
                                             ) : (
                                               <span className="text-xs font-bold text-emerald-500 uppercase flex items-center gap-1">
                                                 <FaCheck size={10} /> On Time
                                               </span>
                                             )}
                                          </div>
                                        </div>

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
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showPreview && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-[200] p-4 animate-fadeIn">
          <div className="w-full max-w-5xl h-[95vh] flex flex-col items-center gap-4">
            <div className="flex justify-between w-full max-w-5xl">
              <h2 className="text-white font-bold uppercase tracking-widest text-xs">Landscape Report Preview</h2>
              <div className="flex gap-2">
                <button onClick={generatePDF} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-[9px] font-bold uppercase tracking-widest hover:bg-emerald-700 transition-all cursor-pointer">Save PDF</button>
                <button onClick={() => setShowPreview(false)} className="bg-white/10 text-white px-4 py-2 rounded-xl text-[9px] font-bold uppercase tracking-widest hover:bg-white/20 transition-all cursor-pointer">Close</button>
              </div>
            </div>

            <div className="flex-1 w-full max-w-[297mm] bg-white shadow-2xl overflow-y-auto custom-scrollbar border-8 border-white/5">
              <div id="print-mount" ref={reportRef} className="bg-white p-[15mm] text-gray-900 w-full min-h-max">
                {stats && (
                  <>
                    <div className="border-b-4 border-blue-600 pb-4 mb-8 flex justify-between items-end">
                      <div>
                        <h1 className="text-3xl font-bold tracking-tighter text-blue-800 mb-1 uppercase">{employee.fullName}</h1>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                          {employee.designation} • {employee.department?.name || employee._id}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Period Audit Report</p>
                        <p className="text-[10px] font-semibold text-slate-600">{new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}</p>
                      </div>
                    </div>

                    <div className="mb-8">
                      <h3 className="text-[11px] font-bold text-blue-600 uppercase tracking-widest border-b border-gray-100 pb-2 mb-4">Performance Summary</h3>
                      <div className="grid grid-cols-3 gap-y-3 gap-x-8">
                        {[
                          ["Target Hours", formatSecs(monthly.requiredSeconds)], 
                          ["Working Hours", formatSecs(monthly.shiftSeconds || 0)], 
["Prod. Hours", formatSecs(monthly.workSeconds)],
                          ["Short Hours", formatSecs(monthly.deficitSeconds || 0)], 
                          ["Working Days", workingDays], 
                          ["Present Days", presentDays], 
                          ["Absent Days", absentDays], 
                          ["Late Arrival", lateArrivals], 
                          ["Week Days", weeklyOffs], 
                          ["Leave Taken", leavesTaken], 
                          ["Holidays", holidaysCount], 
                          ["Total Task", totalTasks],
                          ["Complete Task", completedTasks],
                          ["Pending", pendingTasks],
                          ["Overdue", overdueTasks],
                          ["Project Task", projectTasksDone],
                          ["Client Task", clientTasksDone]
                        ].map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center border-b border-gray-50 py-1">
                            <span className="text-[10px] font-bold text-slate-500 ">{item[0]}</span>
<span className="text-[11px] font-bold text-slate-800">{item[1]}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-[11px] font-bold text-blue-600 uppercase tracking-widest border-b border-gray-100 pb-2 mb-4">Detailed Task Log</h3>
                      <table className="w-full text-[8px]">
                        <thead className="bg-gray-50 border-y border-gray-100">
                          <tr>
                          <th className="px-2 py-2 text-left font-bold uppercase text-slate-400">#</th>
                          <th className="px-2 py-2 text-left font-bold uppercase text-slate-400">Task Name</th>
                          <th className="px-2 py-2 text-left font-bold uppercase text-slate-400">Project / Client</th>
                          <th className="px-2 py-2 text-center font-bold uppercase text-slate-400">Asgn Dt</th>
                          <th className="px-2 py-2 text-center font-bold uppercase text-slate-400">Deadline</th>
                          <th className="px-2 py-2 text-left font-bold uppercase text-slate-400">Asgn By</th>
                          <th className="px-2 py-2 text-left font-bold uppercase text-slate-400">Status</th>
                          <th className="px-2 py-2 text-center font-bold uppercase text-slate-400">Time</th>
                          <th className="px-2 py-2 text-center font-bold uppercase text-slate-400">Done</th>
                          <th className="px-2 py-2 text-center font-bold uppercase text-slate-400">Imp</th>
                          <th className="px-2 py-2 text-center font-bold uppercase text-slate-400">Late</th>
                          <th className="px-2 py-2 text-left font-bold uppercase text-slate-400">Details</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {(stats.tasks.all || []).map((task, idx) => {
                            const assignedDate = task.assignedByInfo?.timestamp || task.createdAt;
                            const assignedByName = task.assignedBy?.fullName || task.assignedByInfo?.userName || "---";
                            const overdueStr = task.overdueTime || (task.wasOriginallyLate && getOverdueString(task) ? getOverdueString(task) : 'On Time');
                            return (
                              <tr key={idx}>
                                <td className="px-1 py-2 font-bold text-slate-400 text-[10px]">{idx + 1}</td>
<td className="px-1 py-2 font-bold text-slate-700 text-[10px]">{task.title}</td>
                                <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">
                                  {task.project?.name ? `${task.project.name}${task.client?.name ? ` / ${task.client.name}` : ''}` : (task.client?.name || "Independent")}
                                </td>
                                <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{new Date(assignedDate).toLocaleDateString()}</td>
                                <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{new Date(task.date).toLocaleDateString()}</td>
                                <td className="px-1 py-2 text-slate-600 font-medium text-[10px]">{assignedByName}</td>
                                <td className="px-1 py-2"><span className="px-1 py-0.5 rounded-full bg-blue-50 text-blue-600 font-bold uppercase text-[6px]">{task.status}</span></td>
<td className="px-1 py-2 text-center font-mono font-bold text-slate-800 text-[10px]">{formatSecs(task.totalWorkedSeconds || 0)}</td>
                                <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.progress || 0}%</td>
                                <td className="px-1 py-2 text-center text-slate-600 font-medium text-[10px]">{task.weightage || 0}%</td>
                                <td className="px-1 py-2 text-center text-slate-600 font-medium whitespace-nowrap text-[10px]">{overdueStr}</td>
                                <td className="px-1 py-2 text-slate-600 font-medium whitespace-pre-wrap text-[10px]">{task.description?.substring(0, 50) || "No description"}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-12 pt-8 border-t border-gray-100 flex justify-between items-center opacity-50">
                      <p className="text-[8px] font-bold  tracking-[0.3em] text-slate-400">System Generated Audit</p>
                      <p className="text-[8px] font-bold  tracking-[0.3em] text-slate-400">{new Date().toLocaleDateString()}</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportModal;
