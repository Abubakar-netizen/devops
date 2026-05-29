import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { socket } from "../../../socket";
import { useTheme } from "../../../context/ThemeContext";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import NamazModal from "../../../component/Dashboard/NamazModal";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isDarkMode } = useTheme();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [statsData, setStatsData] = useState({
    totalEnrollments: 0,
    active: 0,
    idle: 0,
    offline: 0,
    absent: 0,
    suspended: 0,
    totalTasks: 0,
    tasksUnderReview: 0,
    totalProductiveHours: 0,
    totalClearedIdleHours: 0,
    totalDoseOffIdleHours: 0,
  });
  const [loading, setLoading] = useState(true);
  const [pendingIdleRequests, setPendingIdleRequests] = useState([]);
  const [pendingTaskApprovals, setPendingTaskApprovals] = useState([]);
  const [loadingIdle, setLoadingIdle] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedIdleId, setSelectedIdleId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);
  const [isNamazModalOpen, setIsNamazModalOpen] = useState(false);
  const [namazDuration, setNamazDuration] = useState(900);
  const [editingApprovalTask, setEditingApprovalTask] = useState(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/admin/stats${user?._id ? `?userId=${user._id}` : ''}`);
        setStatsData(res.data || {});
        setLoading(false);
      } catch (err) {
        console.error("Error fetching admin stats:", err);
        setLoading(false);
      }
    };

    const fetchPendingIdleRequests = async () => {
      try {
        setLoadingIdle(true);
        const res = await axios.get(`${API_BASE_URL}/admin/idle/pending${user?._id ? `?userId=${user._id}` : ''}`);
        setPendingIdleRequests(Array.isArray(res.data) ? res.data : []);
        setLoadingIdle(false);
      } catch (err) {
        console.error("Error fetching pending idle requests:", err);
        setLoadingIdle(false);
      }
    };

    const fetchTaskApprovals = async () => {
      try {
        setLoadingTasks(true);
        const res = await axios.get(`${API_BASE_URL}/admin/approvals/tasks${user?._id ? `?userId=${user._id}` : ''}`);
        setPendingTaskApprovals(Array.isArray(res.data) ? res.data : []);
        setLoadingTasks(false);
      } catch (err) {
        console.error("Error fetching task approvals:", err);
        setLoadingTasks(false);
      }
    };

    const fetchPersonalStats = async () => {
      if (!user?._id) return;
      try {
        const res = await axios.get(`${API_BASE_URL}/stats/today/${user._id}`);
        if (res.data.isNamazActive && res.data.namazStartTime) {
          const startTime = new Date(res.data.namazStartTime).getTime();
          const duration = res.data.namazDuration || 900;
          const elapsed = Math.floor((Date.now() - startTime) / 1000);

          if (elapsed < duration) {
            setNamazDuration(duration - elapsed);
            setIsNamazModalOpen(true);
          }
        }
      } catch (err) {
        console.error("Error fetching personal stats for admin:", err);
      }
    };

    fetchStats();
    fetchPendingIdleRequests();
    fetchTaskApprovals();
    fetchPersonalStats();

    // Socket Listener for Real-time Updates
    const onAttendanceUpdate = (data) => {
      console.log("[Admin Dashboard] Socket update received:", data);
      fetchStats();
    };

    const onIdleRequestCreated = (data) => {
      console.log("[Admin Dashboard] New idle request:", data);
      fetchPendingIdleRequests();
    };

    const onIdleApprovalUpdate = (data) => {
      console.log("[Admin Dashboard] Idle approval update:", data);
      fetchPendingIdleRequests();
      fetchStats(); // Refresh stats after approval
    };

    socket.on("attendance_update", onAttendanceUpdate);
    socket.on("idle_request_created", onIdleRequestCreated);
    socket.on("idle_approval_update", onIdleApprovalUpdate);
    socket.on("task_notification", onAttendanceUpdate);
    socket.on("notification_update", onAttendanceUpdate);

    const onNamazStart = (data) => {
      setNamazDuration(data.duration || 900);
      setIsNamazModalOpen(true);
      // For admins, we just show the modal. 
      // Status update is optional depending on if admins track time.
    };
    socket.on("namaz_start", onNamazStart);

    const interval = setInterval(fetchStats, 30000); // 30s polling fallback
    return () => {
      clearInterval(interval);
      socket.off("attendance_update", onAttendanceUpdate);
      socket.off("idle_request_created", onIdleRequestCreated);
      socket.off("idle_approval_update", onIdleApprovalUpdate);
      socket.off("task_notification", onAttendanceUpdate);
      socket.off("notification_update", onAttendanceUpdate);
      socket.off("namaz_start", onNamazStart);
    };
  }, []);

  const handleIdleApproval = async (idleId, approved, reviewNote = "") => {
    try {
      if (!approved && !reviewNote) {
        setSelectedIdleId(idleId);
        setRejectReason("");
        setShowRejectModal(true);
        return;
      }

      if (!approved) setSubmittingReject(true);

      const adminId = localStorage.getItem("userId");
      await axios.post(`${API_BASE_URL}/admin/idle/approve/${idleId}`, {
        approved,
        adminId,
        reviewNote
      });

      if (!approved) {
        setShowRejectModal(false);
        setSubmittingReject(false);
      }

      // Refresh the list
      const res = await axios.get(`${API_BASE_URL}/admin/idle/pending${user?._id ? `?userId=${user._id}` : ''}`);
      setPendingIdleRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Error handling idle approval:", err);
      showToast(err.response?.data?.message || "Failed to process request", "error");
      setSubmittingReject(false);
    }
  };

  const handleApproveTask = async (taskId) => {
    try {
      await axios.patch(`${API_BASE_URL}/admin/approve/tasks/${taskId}`, {
        approvedBy: user._id
      });
      // Refresh
      const res = await axios.get(`${API_BASE_URL}/admin/approvals/tasks${user?._id ? `?userId=${user._id}` : ''}`);
      setPendingTaskApprovals(Array.isArray(res.data) ? res.data : []);
      const statsRes = await axios.get(`${API_BASE_URL}/admin/stats${user?._id ? `?userId=${user._id}` : ''}`);
      setStatsData(statsRes.data);
      showToast("Task assignment approved successfully!", "success");
    } catch (err) {
      console.error("Error approving task:", err);
      showToast("Failed to approve task", "error");
    }
  };

  const handleUpdateApprovalTask = async () => {
    if (!editingApprovalTask) return;
    try {
      await axios.patch(`${API_BASE_URL}/tasks/admin/${editingApprovalTask._id}`, {
        title: editingApprovalTask.title,
        description: editingApprovalTask.description,
        weightage: editingApprovalTask.weightage,
        date: editingApprovalTask.date,
      });
      
      showToast("Task updated successfully!", "success");
      setEditingApprovalTask(null);
      // Refresh
      const res = await axios.get(`${API_BASE_URL}/admin/approvals/tasks${user?._id ? `?userId=${user._id}` : ''}`);
      setPendingTaskApprovals(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Error updating task:", err);
      showToast("Failed to update task", "error");
    }
  };

  const handleRejectTask = async (taskId) => {
    if (!window.confirm("Are you sure you want to reject this task request?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/admin/approve/tasks/${taskId}`);
      // Refresh
      const res = await axios.get(`${API_BASE_URL}/admin/approvals/tasks${user?._id ? `?userId=${user._id}` : ''}`);
      setPendingTaskApprovals(Array.isArray(res.data) ? res.data : []);
      const statsRes = await axios.get(`${API_BASE_URL}/admin/stats${user?._id ? `?userId=${user._id}` : ''}`);
      setStatsData(statsRes.data);
      showToast("Task assignment request rejected.", "info");
    } catch (err) {
      console.error("Error rejecting task:", err);
      showToast("Failed to reject task", "error");
    }
  };

  const handleResumeFromNamaz = useCallback(() => {
    setIsNamazModalOpen(false);
  }, []);

  const handleNamazTimeout = useCallback(() => {
    setIsNamazModalOpen(false);
  }, []);

  const stats = [
    {
      title: "Total Employees",
      value: statsData.totalEnrollments,
      color: "from-blue-400 to-blue-600",
    },
    {
      title: "Active Employees",
      value: statsData.active,
      color: "from-emerald-400 to-emerald-600",
    },
    {
      title: "Currently Idle",
      value: statsData.idle,
      color: "from-yellow-400 to-yellow-600",
    },
    {
      title: "Currently Offline",
      value: statsData.offline,
      color: "from-rose-400 to-rose-600",
    },
    {
      title: "Total Clients",
      value: statsData.totalClients,
      color: "from-indigo-600 to-purple-500",
    },
    {
      title: "Total Tasks",
      value: statsData.totalTasks,
      color: "from-slate-600 to-slate-800",
    },
    {
      title: "Reviews Pending",
      value: statsData.tasksUnderReview,
      color: "from-amber-600 to-orange-500",
    },
    {
      title: "Prod. Hours (Today)",
      value: statsData.totalProductiveHours + "h",
      color: "from-blue-600 to-emerald-500",
    },
    {
      title: "Clear Time (Today)",
      value: (statsData.totalClearedIdleHours || 0) + "h",
      color: "from-emerald-500 to-teal-400",
    },
    {
      title: "Awaiting (Today)",
      value: (statsData.totalAwaitingAssignmentHours || 0) + "h",
      color: "from-orange-500 to-yellow-500",
    },
    {
      title: "Dose Off (Today)",
      value: (statsData.totalDoseOffIdleHours || 0) + "h",
      color: "from-amber-500 to-orange-400",
    },
  ];

  return (
    <div className={`p-4 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-gray-50 text-gray-800"}`}>
      <NamazModal
        isOpen={isNamazModalOpen}
        duration={namazDuration}
        onComplete={handleNamazTimeout}
        onResumeEarly={handleResumeFromNamaz}
        isDarkMode={isDarkMode}
      />
      {/* Title */}
      <h1 className={`text-4xl font-black tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
        Admin Dashboard
        <p className={`text-sm mb-2 font-medium italic mt-1 ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
          Project & System Summary        </p>
      </h1>

      {/* Quick Actions */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
        <div className={`p-4 rounded-2xl shadow-xl border transition-all flex items-center justify-between group ${isDarkMode ? "bg-slate-900 border-slate-800 hover:border-blue-900 shadow-blue-950/20" : "bg-white border-blue-50 hover:border-blue-200 shadow-blue-900/5"
          }`}>
          <div>
            <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
              Task Management
            </h3>
            <p className={`text-sm font-black mt-0.5 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Assign New Work</p>
          </div>
          <button
            onClick={() => navigate("/admintask?action=assign")}
            className="bg-blue-600 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-blue-700 active:scale-95 transition-all shadow-lg shadow-blue-500/20 cursor-pointer"
          >
            Assign Task
          </button>
        </div>
        <div className={`p-4 rounded-2xl shadow-xl border transition-all flex items-center justify-between group ${isDarkMode ? "bg-slate-900 border-slate-800 hover:border-emerald-900 shadow-blue-950/20" : "bg-white border-emerald-50 hover:border-emerald-200 shadow-blue-900/5"
          }`}>
          <div>
            <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
              System status            </h3>
            <p className={`text-sm font-black mt-0.5 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>All Tasks</p>
          </div>
          <button
            onClick={() => navigate("/admintask")}
            className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-emerald-700 active:scale-95 transition-all shadow-lg shadow-emerald-500/20 cursor-pointer"
          >
            Open Tasks
          </button>
        </div>
        <div className={`p-4 rounded-2xl shadow-xl border transition-all flex items-center justify-between group ${isDarkMode ? "bg-slate-900 border-slate-800 hover:border-amber-900 shadow-blue-950/20" : "bg-white border-amber-50 hover:border-amber-200 shadow-blue-900/5"
          }`}>
          <div>
            <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
              Active Employees
            </h3>
            <p className={`text-sm font-black mt-0.5 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Attendance Log</p>
          </div>
          <button
            onClick={() => navigate("/adminAttendence")}
            className="bg-amber-600 text-white px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-amber-700 active:scale-95 transition-all shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            Live Logs
          </button>
        </div>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4 mt-6 mb-8">
        {stats.map((item, index) => (
          <div
            key={index}
            className={`rounded-xl p-3 text-white bg-linear-to-br ${item.color} shadow-xl transition-all duration-500 transform hover:-translate-y-1 hover:scale-[1.02] flex flex-col justify-between h-20`}
          >
            <p className="text-[8px] font-black uppercase tracking-widest opacity-70 leading-tight">
              {item.title}
            </p>
            <h2 className="text-xl font-black tracking-tighter">{item.value}</h2>
          </div>
        ))}
      </div>

      {/* Activity Row - Snapshot & Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10">
        {/* Activity Snapshot */}
        <div className={`rounded-[32px] p-6 border transition-all duration-300 lg:col-span-4 flex flex-col justify-between ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-2xl shadow-blue-900/5"
          }`}>
          <h2 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] mb-4 text-center">
            Employee Activity Status
          </h2>

          <div className="flex justify-center items-center py-6">
            <div
              className={`relative w-48 h-48 rounded-full shadow-2xl flex items-center justify-center p-4 border-[8px] transition-colors duration-300 ${isDarkMode ? "border-slate-800 bg-slate-950" : "border-gray-50 bg-white"
                }`}
              style={{
                background: `conic-gradient(
                  #3b82f6 0% ${((statsData.active / (statsData.totalEnrollments || 1)) * 100).toFixed(1)}%, 
                  #eab308 ${((statsData.active / (statsData.totalEnrollments || 1)) * 100).toFixed(1)}% ${(((statsData.active + statsData.idle) / (statsData.totalEnrollments || 1)) * 100).toFixed(1)}%, 
                  ${isDarkMode ? '#1e293b' : '#f1f5f9'} ${(((statsData.active + statsData.idle) / (statsData.totalEnrollments || 1)) * 100).toFixed(1)}% 100%
                )`,
              }}
            >
              <div className={`w-full h-full rounded-full flex items-center justify-center shadow-inner transition-colors duration-300 ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
                <div className="text-center">
                  <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest">
                    Active Rate
                  </p>
                  <p className={`text-3xl font-black leading-none mt-2 ${isDarkMode ? 'text-white' : 'text-blue-600'}`}>
                    {((statsData.active / (statsData.totalEnrollments || 1)) * 100).toFixed(0)}%
                  </p>
                  <p className="text-[8px] font-bold text-blue-400 uppercase mt-2 tracking-tighter">Live Tracking</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3 text-[9px] font-black uppercase tracking-widest">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border border-blue-900/30' : 'bg-blue-50 text-blue-600 border border-blue-100'}`}>
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.5)]"></span> Active
            </div>
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${isDarkMode ? 'bg-yellow-900/20 text-yellow-500 border border-yellow-900/30' : 'bg-yellow-50 text-yellow-600 border border-yellow-100'}`}>
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]"></span> Idle
            </div>
            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-500 border border-slate-700' : 'bg-gray-100 text-gray-500 border border-gray-200'}`}>
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span> Off
            </div>
          </div>
        </div>

        {/* Activity Summary Table */}
        <div className={`rounded-[32px] p-6 border transition-all duration-300 lg:col-span-8 overflow-hidden ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-2xl shadow-blue-900/5"
          }`}>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-[10px] font-black text-gray-500 uppercase tracking-[0.2em]">
              Real-time Data
            </h2>
            <span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest animate-pulse ${isDarkMode ? 'bg-blue-600 text-white' : 'bg-blue-600 text-white'
              }`}>
              Server status
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-slate-50 text-gray-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} text-[9px] font-black uppercase tracking-[0.2em]`}>
                  <th className="px-4 py-3 text-left font-black">Dimension</th>
                  <th className="px-4 py-3 text-center font-black">Count</th>
                  <th className="px-4 py-3 text-center font-black">Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
                {[
                  ["Total employees", statsData.totalEnrollments, "Verified", isDarkMode ? "bg-purple-900/20 text-purple-400 border border-purple-900/30" : "bg-purple-50 text-purple-600 border border-purple-100"],
                  ["Active Now", statsData.active, "Productive", isDarkMode ? "bg-emerald-900/20 text-emerald-400 border border-emerald-900/30" : "bg-emerald-50 text-emerald-600 border border-emerald-100"],
                  ["Idle employees", statsData.idle, "Idle", isDarkMode ? "bg-yellow-900/20 text-yellow-500 border border-yellow-900/30" : "bg-yellow-50 text-yellow-600 border border-yellow-100"],
                  ["Offline employees", statsData.offline, "Offline", isDarkMode ? "bg-slate-800 text-slate-400 border border-slate-700" : "bg-gray-100 text-gray-500 border border-gray-200"],
                ].map((row, i) => (
                  <tr key={i} className={`group transition-all duration-300 ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/30'}`}>
                    <td className={`px-4 py-3 font-bold transition-colors ${isDarkMode ? 'text-slate-300 group-hover:text-blue-400' : 'text-gray-700 group-hover:text-blue-600'}`}>
                      {row[0]}
                    </td>
                    <td className={`px-4 py-3 text-center font-black text-xl tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                      {row[1]}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-sm ${row[3]}`}>
                        {row[2]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Full Width Idle Requests Section - Always Visible */}
      <div className="w-full transition-all duration-700 animate-in fade-in slide-in-from-bottom-8">
        <div className={`rounded-[40px] p-6 border relative overflow-hidden mb-8 shadow-2xl transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/40" : "bg-white border-gray-100 shadow-blue-900/10"
          }`}>
          {/* Dynamic Background Accents */}
          <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-[100px] opacity-20 -mr-32 -mt-32 transition-colors duration-500 ${isDarkMode ? 'bg-blue-500' : 'bg-orange-400'}`}></div>
          <div className={`absolute bottom-0 left-0 w-48 h-48 rounded-full blur-[100px] opacity-10 -ml-24 -mb-24 transition-colors duration-500 ${isDarkMode ? 'bg-indigo-500' : 'bg-blue-300'}`}></div>

          <div className="relative z-10">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-orange-400 to-rose-500 flex items-center justify-center text-white text-2xl shadow-2xl shadow-orange-500/30 animate-pulse">
                  ⏳
                </div>
                <div>
                  <h2 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    Idle Status
                  </h2>
                  <p className={`text-[9px] font-black uppercase tracking-[0.3em] mt-1 italic ${isDarkMode ? 'text-orange-400' : 'text-orange-600'}`}>
                    {pendingIdleRequests.length > 0 ? 'Admin Action Required' : 'All Clear'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center md:items-end gap-1">
                <span className={`px-6 py-2 rounded-xl text-[10px] font-black shadow-2xl tracking-[0.2em] uppercase transition-all duration-300 ${pendingIdleRequests.length > 0
                  ? (isDarkMode ? 'bg-orange-600 text-white shadow-orange-900/40 animate-pulse' : 'bg-orange-500 text-white shadow-orange-900/20 animate-pulse')
                  : (isDarkMode ? 'bg-emerald-600 text-white shadow-emerald-900/40' : 'bg-emerald-500 text-white shadow-emerald-900/20')
                  }`}>
                  {pendingIdleRequests.length} Pending Review
                </span>
                <p className="text-[8px] text-gray-500 font-black uppercase tracking-widest">System Status: Active</p>
              </div>
            </div>

            <div className={`overflow-hidden rounded-[24px] border shadow-2xl backdrop-blur-xl transition-all duration-500 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-gray-50/60 border-white shadow-blue-900/5'
              }`}>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className={`${isDarkMode ? 'bg-slate-900/80' : 'bg-white/80'} text-gray-500 text-[9px] font-black uppercase tracking-[0.25em] border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                      <th className="px-6 py-4 text-left">Employee</th>
                      <th className="px-6 py-4 text-left">Time</th>
                      <th className="px-6 py-4 text-left w-1/3">Reason</th>
                      <th className="px-6 py-4 text-center">Action</th>
                      <th className="px-6 py-4 text-center">Decision</th>
                    </tr>
                  </thead>

                  <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800' : 'divide-gray-100'}`}>
                    {loadingIdle ? (
                      <tr>
                        <td colSpan={5} className="p-10 text-center">
                          <div className="flex flex-col items-center gap-4">
                            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            <p className="text-gray-500 font-black uppercase tracking-[0.4em] text-[9px]">Establishing link...</p>
                          </div>
                        </td>
                      </tr>
                    ) : pendingIdleRequests.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-10 text-center">
                          <div className="flex flex-col items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
                              <span className="text-2xl">✓</span>
                            </div>
                            <p className={`text-base font-black uppercase tracking-[0.2em] ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>No Pending Requests</p>
                            <p className="text-[10px] text-gray-500">All idle requests have been reviewed</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      pendingIdleRequests.map((request) => (
                        <tr key={request._id} className={`transition-all duration-500 group ${isDarkMode ? 'hover:bg-blue-950/20' : 'hover:bg-orange-50/40'}`}>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg border-2 shadow-xl transition-all duration-500 group-hover:rotate-6 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-linear-to-tr from-blue-50 to-white border-white text-blue-600'
                                }`}>
                                {request.employeeName?.charAt(0)}
                              </div>
                              <div>
                                <div className={`font-black text-sm tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{request.employeeName}</div>
                                <div className="text-[8px] uppercase font-black text-blue-500 tracking-widest mt-0.5">
                                  {request.department?.name || request.department || "Base Operations"}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className={`inline-block px-3 py-1.5 rounded-xl shadow-lg border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 text-blue-400 group-hover:border-blue-900' : 'bg-white border-gray-100 text-gray-700 group-hover:border-blue-200'
                              }`}>
                              <span className={`text-[10px] font-black font-mono`}>
                                {new Date(request.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className={`p-3 rounded-2xl border text-xs font-bold relative transition-all duration-500 shadow-xl ${isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300 group-hover:border-blue-900' : 'bg-white/80 border-gray-100 text-gray-700 group-hover:border-orange-200'
                              }`}>
                              {request.reason}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex flex-col items-center">
                              <span className="font-black text-2xl text-orange-500 tracking-tighter drop-shadow-sm group-hover:scale-110 transition-transform">
                                {Math.floor((request.duration || 0) / 60)}
                              </span>
                              <span className="text-[8px] font-black text-gray-500 uppercase tracking-[0.2em]">Mins</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex gap-2 justify-center">
                              <button
                                onClick={() => handleIdleApproval(request._id, true)}
                                className="group/btn relative px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-[15px] text-[9px] font-black shadow-2xl shadow-emerald-500/30 active:scale-95 transition-all cursor-pointer flex items-center gap-2 overflow-hidden border-none"
                              >
                                <span className="relative z-10 uppercase tracking-[0.1em]">Approve</span>
                              </button>
                              <button
                                onClick={() => handleIdleApproval(request._id, false)}
                                className={`px-5 py-2.5 rounded-[15px] text-[9px] font-black active:scale-95 transition-all cursor-pointer border uppercase tracking-[0.1em] ${isDarkMode ? 'bg-slate-900 border-slate-800 text-rose-400 hover:bg-rose-950 hover:border-rose-900' : 'bg-white hover:bg-rose-50 text-rose-500 border-gray-100'
                                  }`}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden p-4 space-y-4">
                {loadingIdle ? (
                  <div className="flex flex-col items-center gap-4 py-10">
                    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-gray-500 font-black uppercase tracking-[0.4em] text-[8px]">Loading...</p>
                  </div>
                ) : pendingIdleRequests.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 py-6">
                    <span className="text-2xl">✓</span>
                    <p className={`text-xs font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>No Pending Requests</p>
                  </div>
                ) : (
                  pendingIdleRequests.map((request) => (
                    <div key={request._id} className={`rounded-3xl p-5 border transition-all duration-300 ${isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                      <div className="flex items-center gap-4 mb-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl border-2 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-blue-50 border-white text-blue-600'}`}>
                          {request.employeeName?.charAt(0)}
                        </div>
                        <div>
                          <div className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{request.employeeName}</div>
                          <div className="text-[8px] uppercase font-black text-blue-500 tracking-widest">{request.department?.name || request.department || "Base Operations"}</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className={`p-3 rounded-2xl border ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                          <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest mb-1">Time</p>
                          <p className={`text-xs font-black font-mono ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                            {new Date(request.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div className={`p-3 rounded-2xl border ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                          <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest mb-1">Duration</p>
                          <p className="text-xs font-black text-orange-500">
                            {Math.floor((request.duration || 0) / 60)} Mins
                          </p>
                        </div>
                      </div>

                      <div className={`p-4 rounded-2xl border text-[10px] font-bold mb-5 ${isDarkMode ? 'bg-slate-950/40 border-slate-800 text-slate-300' : 'bg-gray-50 border-gray-100 text-gray-700'}`}>
                        <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest mb-2">Reason</p>
                        {request.reason}
                      </div>

                      <div className="flex gap-3">
                        <button
                          onClick={() => handleIdleApproval(request._id, true)}
                          className="flex-1 py-3 bg-emerald-500 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 transition-all border-none"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleIdleApproval(request._id, false)}
                          className={`flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-95 transition-all border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-rose-400' : 'bg-white border-gray-100 text-rose-500'}`}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Task Approval Requests Section */}
      <div className="w-full transition-all duration-700 animate-in fade-in slide-in-from-bottom-8 p-4">
        <div className={`rounded-[40px] p-6 border relative overflow-hidden mb-8 shadow-2xl transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/40" : "bg-white border-gray-100 shadow-blue-900/10"
          }`}>
          <div className="relative z-10">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-2xl shadow-2xl shadow-blue-500/30">
                  📝
                </div>
                <div>
                  <h2 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    Task Approvals
                  </h2>
                  <p className={`text-[9px] font-black uppercase tracking-[0.3em] mt-1 italic ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                    {pendingTaskApprovals.length > 0 ? 'Review & Assign' : 'All Tasks Assigned'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center md:items-end gap-1">
                <span className={`px-6 py-2 rounded-xl text-[10px] font-black shadow-2xl tracking-[0.2em] uppercase transition-all duration-300 ${pendingTaskApprovals.length > 0
                  ? (isDarkMode ? 'bg-blue-600 text-white shadow-blue-900/40 animate-pulse' : 'bg-blue-500 text-white shadow-blue-900/20 animate-pulse')
                  : (isDarkMode ? 'bg-emerald-600 text-white shadow-emerald-900/40' : 'bg-emerald-500 text-white shadow-emerald-900/20')
                  }`}>
                  {pendingTaskApprovals.length} Requests
                </span>
              </div>
            </div>

            <div className={`overflow-hidden rounded-[24px] border shadow-2xl backdrop-blur-xl transition-all duration-500 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-gray-50/60 border-white shadow-blue-900/5'
              }`}>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className={`${isDarkMode ? 'bg-slate-900/80' : 'bg-white/80'} text-gray-500 text-[9px] font-black uppercase tracking-[0.25em] border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                      <th className="px-6 py-4 text-left">Employee</th>
                      <th className="px-6 py-4 text-left">Task Details</th>
                      <th className="px-6 py-4 text-center">Action</th>
                    </tr>
                  </thead>

                  <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800' : 'divide-gray-100'}`}>
                    {loadingTasks ? (
                      <tr>
                        <td colSpan={3} className="p-10 text-center">
                          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                        </td>
                      </tr>
                    ) : pendingTaskApprovals.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-10 text-center">
                           <div className="flex flex-col items-center gap-2 py-4">
                             <span className="text-xl">✅</span>
                             <p className="text-gray-500 font-bold tracking-widest uppercase text-[9px]">No pending task approvals</p>
                           </div>
                        </td>
                      </tr>
                    ) : (
                      pendingTaskApprovals.map((task) => (
                        <tr key={task._id} className={`transition-all duration-500 group ${isDarkMode ? 'hover:bg-blue-950/20' : 'hover:bg-orange-50/40'}`}>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg border-2 shadow-xl ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-white border-gray-100 text-blue-600'}`}>
                                {task.employee?.fullName?.charAt(0)}
                              </div>
                              <div>
                                <div className={`font-black text-sm tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{task.employee?.fullName}</div>
                                <div className="text-[8px] uppercase font-black text-blue-500 tracking-widest">{task.employee?.department?.name || "Member"}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className={`p-3 rounded-2xl border text-xs font-bold ${isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300' : 'bg-white/80 border-gray-100 text-gray-700'}`}>
                              <p className="font-black text-blue-500 mb-1">{task.title}</p>
                              <p className="text-[10px] opacity-70 mb-2 truncate max-w-xs">{task.description}</p>
                              <div className="flex items-center gap-2 mb-3">
                                <span className={`px-2 py-0.5 rounded-md text-[8px] uppercase font-black border ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-100 border-gray-200'}`}>
                                  Project: {task.project?.name || "Individual"}
                                </span>
                                {task.date && (
                                  <span className={`px-2 py-0.5 rounded-md text-[8px] uppercase font-black border ${isDarkMode ? 'bg-orange-950/30 border-orange-900/50 text-orange-400' : 'bg-orange-50 border-orange-100 text-orange-600'}`}>
                                    Due: {new Date(task.date).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                              </div>
                              {task.checklist && task.checklist.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {task.checklist.map((item, idx) => (
                                    <span key={idx} className={`px-2 py-1 rounded-md text-[8px] font-bold border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-white border-gray-200 text-gray-600'}`}>
                                      • {item.text}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex gap-2 justify-center">
                              <button
                                onClick={() => handleApproveTask(task._id)}
                                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[9px] uppercase tracking-widest shadow-lg shadow-emerald-900/20 transition-all active:scale-95 border-none cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => setEditingApprovalTask({...task})}
                                className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-[9px] uppercase tracking-widest shadow-lg shadow-amber-900/20 transition-all active:scale-95 border-none cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleRejectTask(task._id)}
                                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[9px] uppercase tracking-widest shadow-lg shadow-rose-900/20 transition-all active:scale-95 border-none cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View */}
              <div className="md:hidden p-4 space-y-4">
                {loadingTasks ? (
                  <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto my-8"></div>
                ) : pendingTaskApprovals.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-8">
                    <span className="text-xl">✅</span>
                    <p className="text-gray-500 font-bold tracking-widest uppercase text-[8px]">No pending task approvals</p>
                  </div>
                ) : (
                  pendingTaskApprovals.map((task) => (
                    <div key={task._id} className={`rounded-3xl p-5 border transition-all duration-300 ${isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                      <div className="flex items-center gap-4 mb-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl border-2 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-blue-50 border-white text-blue-600'}`}>
                          {task.employee?.fullName?.charAt(0)}
                        </div>
                        <div>
                          <div className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{task.employee?.fullName}</div>
                          <div className="text-[8px] uppercase font-black text-blue-500 tracking-widest">{task.employee?.department?.name || "Member"}</div>
                        </div>
                      </div>

                      <div className={`p-4 rounded-2xl border mb-5 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                        <p className="font-black text-blue-500 text-xs mb-1">{task.title}</p>
                        <p className="text-[10px] opacity-70 mb-3 leading-relaxed">{task.description}</p>
                        
                        <div className="space-y-2 mb-4">
                          <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-wider text-gray-500">
                            <span>Project</span>
                            <span className={isDarkMode ? 'text-white' : 'text-gray-900'}>{task.project?.name || "Individual"}</span>
                          </div>
                          {task.date && (
                            <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-wider text-orange-500">
                              <span>Due Date</span>
                              <span>{new Date(task.date).toLocaleDateString()}</span>
                            </div>
                          )}
                        </div>

                        {task.checklist && task.checklist.length > 0 && (
                          <div className="pt-3 border-t border-dashed border-gray-200 dark:border-slate-800">
                            <p className="text-[7px] font-black text-gray-500 uppercase tracking-widest mb-2">Checklist</p>
                            <div className="space-y-1">
                              {task.checklist.map((item, idx) => (
                                <div key={idx} className="flex items-start gap-2 text-[9px] font-bold text-gray-400">
                                  <span className="mt-1 w-1 h-1 rounded-full bg-blue-500 shrink-0"></span>
                                  {item.text}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApproveTask(task._id)}
                          className="flex-1 py-3 bg-emerald-600 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 transition-all border-none"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => setEditingApprovalTask({...task})}
                          className="flex-1 py-3 bg-amber-600 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-amber-500/20 active:scale-95 transition-all border-none"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRejectTask(task._id)}
                          className="flex-1 py-3 bg-rose-600 text-white rounded-xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-rose-500/20 active:scale-95 transition-all border-none"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Edit Approval Task Modal */}
      {editingApprovalTask && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in zoom-in duration-300" onClick={() => setEditingApprovalTask(null)}>
          <div className={`w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={e => e.stopPropagation()}>
            <div className={`p-6 border-b ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
              <h2 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Edit Task Request</h2>
              <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">Modify details before approval</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Title</label>
                <input 
                  type="text" 
                  value={editingApprovalTask.title} 
                  onChange={e => setEditingApprovalTask({...editingApprovalTask, title: e.target.value})}
                  className={`w-full p-3 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Description</label>
                <textarea 
                  value={editingApprovalTask.description} 
                  onChange={e => setEditingApprovalTask({...editingApprovalTask, description: e.target.value})}
                  className={`w-full p-3 rounded-xl border outline-none font-bold transition-all resize-none h-24 ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Weightage (%)</label>
                  <input 
                    type="number" 
                    value={editingApprovalTask.weightage || 0} 
                    onChange={e => setEditingApprovalTask({...editingApprovalTask, weightage: Number(e.target.value)})}
                    className={`w-full p-3 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Deadline</label>
                  <input 
                    type="datetime-local" 
                    value={editingApprovalTask.date ? new Date(new Date(editingApprovalTask.date).getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, 16) : ''} 
                    onChange={e => setEditingApprovalTask({...editingApprovalTask, date: e.target.value})}
                    className={`w-full p-3 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500 invert-calendar' : 'bg-gray-50 border-gray-200 focus:border-blue-500'}`}
                  />
                </div>
              </div>
            </div>
            <div className={`p-6 border-t flex justify-end gap-3 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
              <button 
                onClick={() => setEditingApprovalTask(null)}
                className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${isDarkMode ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-white border text-gray-700 hover:bg-gray-50'}`}
              >
                Cancel
              </button>
              <button 
                onClick={handleUpdateApprovalTask}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-blue-900/20"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className={`w-full max-w-md rounded-[32px] p-8 shadow-2xl transition-all duration-300 transform scale-100 ${isDarkMode ? 'bg-slate-900 border border-slate-800' : 'bg-white border border-gray-100'}`}>
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-500 text-2xl">
                ⚠️
              </div>
              <div>
                <h3 className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Reject Idle Request</h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Action Required</p>
              </div>
            </div>

            <p className={`text-sm mb-6 font-medium ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>
              Please provide a reason for rejecting this idle time request. This will be shown to the employee.
            </p>

            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter rejection reason (e.g. Invalid reason, Time already accounted for...)"
              className={`w-full h-32 p-5 rounded-2xl border text-sm font-medium transition-all focus:ring-4 outline-none resize-none ${isDarkMode
                ? 'bg-slate-950 border-slate-800 text-slate-200 focus:ring-blue-900/30'
                : 'bg-gray-50 border-gray-200 text-gray-800 focus:ring-blue-100'
                }`}
            />

            <div className="flex gap-4 mt-8">
              <button
                onClick={() => setShowRejectModal(false)}
                className={`flex-1 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all cursor-pointer ${isDarkMode
                  ? 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}
              >
                Cancel
              </button>
              <button
                disabled={!rejectReason.trim() || submittingReject}
                onClick={() => handleIdleApproval(selectedIdleId, false, rejectReason)}
                className={`flex-1 py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest text-white shadow-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${submittingReject ? 'bg-slate-500' : 'bg-rose-500 hover:bg-rose-600 shadow-rose-500/20'
                  }`}
              >
                {submittingReject ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
