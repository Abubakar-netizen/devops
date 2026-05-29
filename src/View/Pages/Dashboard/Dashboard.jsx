import React, { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import CountdownTimer from "../../Components/CountdownTimer";
import axios from "axios";
import {
  FaComments,
  FaTimes,
  FaPlay,
  FaStop,
  FaInfoCircle,
  FaLink,
  FaTasks,
  FaPlus,
  FaTrash
} from "react-icons/fa";
import AdminDashboard from "./AdminDashboard";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import DashTimer from "../../../component/Dashboard/DashTimer";
import TaskComments from "../../Components/TaskComments";
import UniversalComments from "../../Components/UniversalComments";
import NamazModal from "../../../component/Dashboard/NamazModal";
import { socket } from "../../../socket";

const Dashboard = ({ employeeId }) => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    todayProgress: 0,
    weekProgress: 0,
    totalSecondsWeek: 0,
    totalSecondsToday: 0,
    cumulativeBreakSeconds: 0,
    cumulativeShortage: 0,
    todayRequiredSeconds: 28800, // Default 8h
  });
  const [tasks, setTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [activeTask, setActiveTask] = useState(null); // The task currently being timed
  const [isSelfAssignModalOpen, setIsSelfAssignModalOpen] = useState(false);
  const [selfAssignTitle, setSelfAssignTitle] = useState("");
  const [selfAssignDesc, setSelfAssignDesc] = useState("");
  const [selfAssignProject, setSelfAssignProject] = useState("");
  const [selfAssignMilestone, setSelfAssignMilestone] = useState("");
  const [selfAssignWeightage, setSelfAssignWeightage] = useState(0);
  const [selfAssignChecklist, setSelfAssignChecklist] = useState([]);
  const [selfAssignDate, setSelfAssignDate] = useState("");
  const [newChecklistItem, setNewChecklistItem] = useState("");
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [selfAssignClient, setSelfAssignClient] = useState("");
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const currentEmployeeId = user?._id;
  const [taskTimerIcon, setTaskTimerIcon] = useState(0); // Live seconds for the round timer
  const [mainTimerStatus, setMainTimerStatus] = useState("none");
  const activeTaskRef = useRef(null);
  const [previouslyActiveTaskId, setPreviouslyActiveTaskId] = useState(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submissionLink, setSubmissionLink] = useState("");
  const [submissionComment, setSubmissionComment] = useState("");
  const [taskQueue, setTaskQueue] = useState([]); // List of new tasks to show modals for
  const [adminStats, setAdminStats] = useState({
    totalEnrollments: 0,
    active: 0,
    idle: 0,
    offline: 0,
    tasksUnderReview: 0,
    totalIdleHours: 0,
    totalProductiveHours: 0,
  });
  const [reviewQueue, setReviewQueue] = useState([]);
  const [pendingTaskApprovals, setPendingTaskApprovals] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [pendingIdleRequests, setPendingIdleRequests] = useState([]);
  const [loadingIdle, setLoadingIdle] = useState(false);
  const [isAwaitingAssignment, setIsAwaitingAssignment] = useState(false);
  const [availabilityModalOpen, setAvailabilityModalOpen] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [isNamazModalOpen, setIsNamazModalOpen] = useState(false);
  const [namazDuration, setNamazDuration] = useState(900);
  const [namazSettings, setNamazSettings] = useState([]);
  const [lastNamazTriggerMinute, setLastNamazTriggerMinute] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const tasksPerPage = 20;
  const [editingApprovalTask, setEditingApprovalTask] = useState(null);
  const [approvalChecklistInput, setApprovalChecklistInput] = useState("");

  const isRealAdmin = user?.role === "admin" || user?.role === "superadmin";

  const hasAdminFeatures =
    user?.role === "admin" ||
    user?.role === "superadmin" ||
    (user?.designation?.toLowerCase() || "").includes("admin") ||
    (user?.designation?.toLowerCase() || "").includes("team lead") ||
    (user?.permissions || []).includes("view_admin_dashboard") ||
    (user?.permissions || []).includes("manage_tasks") ||
    (user?.permissions || []).includes("manage_projects");

  // Removed redirection to AdminDashboard to allow admins to use their personal timer/dashboard


  // Check if user has manage_attendance permission
  const hasAttendancePermission =
    user?.role === "admin" ||
    user?.role === "superadmin" ||
    (user?.permissions || []).includes("manage_attendance");

  // Fetch Admin Stats
  const fetchAdminStats = async () => {
    if (!hasAdminFeatures) return;
    try {
      const [statsRes, reviewRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/admin/stats${user?._id ? `?userId=${user._id}` : ''}`),
        axios.get(`${API_BASE_URL}/admin/pending-reviews${user?._id ? `?userId=${user._id}` : ''}`)
      ]);
      setAdminStats(statsRes.data);
      setReviewQueue(Array.isArray(reviewRes.data) ? reviewRes.data : []);
    } catch (err) {
      console.error("Error fetching admin stats or reviews:", err);
    }
  };

  // Fetch Task Approvals
  const fetchTaskApprovals = async () => {
    if (!hasAdminFeatures) return;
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

  // Fetch Pending Idle Requests (for users with manage_attendance permission)
  const fetchPendingIdleRequests = async () => {
    if (!hasAttendancePermission) return;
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

  // Handle Idle Approval (for users with manage_attendance permission)
  const handleIdleApproval = async (idleId, approved) => {
    try {
      const userId = localStorage.getItem("userId");
      await axios.post(`${API_BASE_URL}/admin/idle/approve/${idleId}`, {
        approved,
        adminId: userId,
      });
      // Refresh the list
      await fetchPendingIdleRequests();
    } catch (err) {
      console.error("Error handling idle approval:", err);
      showToast(err.response?.data?.message || "Failed to process request", "error");
    }
  };

  const handleApproveTask = async (taskId) => {
    try {
      await axios.patch(`${API_BASE_URL}/admin/approve/tasks/${taskId}`, {
        approvedBy: user._id
      });
      showToast("Task assignment approved successfully!", "success");
      fetchTaskApprovals();
      fetchAdminStats(); // Refresh stats too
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
        projectId: editingApprovalTask.projectId || editingApprovalTask.project?._id || editingApprovalTask.project,
        milestoneId: editingApprovalTask.milestoneId,
        client: editingApprovalTask.client?._id || editingApprovalTask.client,
        checklist: editingApprovalTask.checklist,
      });
      
      showToast("Task updated successfully!", "success");
      setEditingApprovalTask(null);
      // Refresh
      fetchTaskApprovals();
    } catch (err) {
      console.error("Error updating task:", err);
      showToast("Failed to update task", "error");
    }
  };

  const addApprovalChecklistItem = () => {
    if (!approvalChecklistInput.trim()) return;
    setEditingApprovalTask({
      ...editingApprovalTask,
      checklist: [...(editingApprovalTask.checklist || []), { text: approvalChecklistInput.trim(), completed: false }]
    });
    setApprovalChecklistInput("");
  };

  const removeApprovalChecklistItem = (index) => {
    setEditingApprovalTask({
      ...editingApprovalTask,
      checklist: editingApprovalTask.checklist.filter((_, i) => i !== index)
    });
  };

  const handleRejectTask = async (taskId) => {
    if (!window.confirm("Are you sure you want to reject this task request?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/admin/approve/tasks/${taskId}`);
      showToast("Task assignment request rejected.", "info");
      fetchTaskApprovals();
      fetchAdminStats();
    } catch (err) {
      console.error("Error rejecting task:", err);
      showToast("Failed to reject task", "error");
    }
  };

  // Fetch Stats
  const fetchStats = async () => {
    if (!user?._id) return; // Ensure user ID is available
    try {
      const [todayRes, weekRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/stats/today/${user._id}`),
        axios.get(`${API_BASE_URL}/stats/week/${user._id}`),
      ]);

      const todayProg =
        Math.min((todayRes.data.totalWorkSeconds / (8 * 3600)) * 100, 100) || 0;
      const weekProg =
        Math.min((weekRes.data.totalWorkSeconds / (40 * 3600)) * 100, 100) || 0;

      setStats({
        todayProgress: todayProg,
        weekProgress: weekProg,
        totalSecondsWeek: weekRes.data.totalWorkSeconds,
        totalSecondsToday: todayRes.data.totalWorkSeconds,
        cumulativeBreakSeconds: todayRes.data.cumulativeBreakSeconds,
        cumulativeShortage: todayRes.data.prevCumulativeShortage,
        todayRequiredSeconds: todayRes.data.todayRequiredSeconds,
      });
      setIsAwaitingAssignment(!!todayRes.data.isAwaitingAssignment);

      // Namaz Persistence: Check if Namaz was active on refresh
      if (todayRes.data.isNamazActive && todayRes.data.namazStartTime) {
        const startTime = new Date(todayRes.data.namazStartTime).getTime();
        const duration = todayRes.data.namazDuration || 900;
        const elapsed = Math.floor((Date.now() - startTime) / 1000);

        if (elapsed < duration) {
          setNamazDuration(duration - elapsed);
          setIsNamazModalOpen(true);
        }
      }
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  };

  // Fetch Tasks
  const fetchTasks = async () => {
    if (!user?._id) return; // Ensure user ID is available
    try {
      const res = await axios.get(`${API_BASE_URL}/tasks/${user._id}`);
      const taskList = Array.isArray(res.data) ? res.data : [];
      setTasks(taskList);
      // Check if any task is actually running for this user
      const runningTask = taskList.find((t) => {
        if (t.status !== "In Progress") return false;
        if (t.poolType === 'collaborative') {
          const myC = t.contributions?.find(c => (c.employee?._id || c.employee)?.toString() === user._id.toString());
          return myC && myC.activeSessionStart != null;
        }
        return t.activeSessionStart != null;
      });
      setActiveTask(runningTask || null);
      activeTaskRef.current = runningTask || null;
    } catch (err) {
      console.error("Error fetching tasks:", err);
    }
  };
  const handleSignalAvailability = () => {
    setConfirmModalOpen(true);
  };

  const onConfirmAvailability = async () => {
    try {
      setConfirmModalOpen(false);
      await axios.post(`${API_BASE_URL}/timer/assignment/request`, {
        employeeId: user._id
      });
      setIsAwaitingAssignment(true);
      fetchStats();
      setAvailabilityModalOpen(true);
    } catch (err) {
      console.error("Error signaling availability:", err);
      showToast(err.response?.data?.message || "Failed to signal availability", "error");
    }
  };

  const handleRevertAvailability = async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/idle/resume`, {
        employeeId: user._id,
        reason: "Accidental availability signal",
      });
      setIsAwaitingAssignment(false);
      setAvailabilityModalOpen(false);
      fetchStats();
    } catch (err) {
      console.error("Error reverting availability:", err);
      showToast(err.response?.data?.message || "Failed to revert availability", "error");
    }
  };

  const startTaskTimer = async (task) => {
    try {
      await axios.post(`${API_BASE_URL}/tasks/${task._id}/start`, {
        employeeId: user._id
      });
      fetchTasks();
    } catch (err) {
      console.error("Error starting task:", err);
    }
  };

  const stopTaskTimer = async (taskId, action, link, comment) => {
    try {
      const payload = {
        action,
        employeeId: user._id
      };
      if (link) payload.submissionLink = link;
      if (comment) payload.submissionComment = comment;

      await axios.post(`${API_BASE_URL}/tasks/${taskId}/stop`, payload);
      fetchTasks();
      setActiveTask(null);
      setSubmitModalOpen(false);
      setSubmissionLink("");
      setSubmissionComment("");
    } catch (err) {
      console.error("Error stopping task:", err);
    }
  };

  const handleOpenSubmitModal = (task) => {
    setSubmissionLink(task.submissionLink || "");
    setSubmitModalOpen(true);
  };

  const updateTaskStatus = async (
    taskId,
    newStatus,
    newProgress,
    submissionLink,
    submissionComment
  ) => {
    try {
      const updateData = {};
      if (newStatus !== undefined) updateData.status = newStatus;
      if (newProgress !== undefined) updateData.progress = newProgress;
      if (submissionLink !== undefined)
        updateData.submissionLink = submissionLink;
      if (submissionComment !== undefined)
        updateData.submissionComment = submissionComment;

      const res = await axios.patch(
        `${API_BASE_URL}/tasks/${taskId}`,
        updateData
      );
      // Removed redundant fetchTasks() call to prevent race conditions during slider movements

      if (selectedTask && selectedTask._id === taskId) {
        setSelectedTask(res.data);
      }
      if (activeTask && activeTask._id === taskId) {
        setActiveTask(res.data);
      }
    } catch (err) {
      console.error("Error updating task status/progress:", err);
    }
  };

  const toggleChecklistItem = async (taskId, index) => {
    if (!activeTask || activeTask._id !== taskId) return;

    const newChecklist = [...activeTask.checklist];
    newChecklist[index].completed = !newChecklist[index].completed;

    const updatedTask = { ...activeTask, checklist: newChecklist };
    setActiveTask(updatedTask);

    // Sync with backend
    try {
      await axios.patch(`${API_BASE_URL}/tasks/${taskId}`, {
        checklist: newChecklist,
      });
    } catch (err) {
      console.error("Error toggling checklist item:", err);
    }
  };

  const handleSelfAssign = async (e) => {
    e.preventDefault();
    if (!selfAssignTitle) {
      showToast("Please enter a task title.", "warning");
      return;
    }
    if (selfAssignProject && !selfAssignMilestone) {
      showToast("Please select a milestone for the selected project.", "warning");
      return;
    }
    try {
      const selectedProj = projects.find(p => p._id === selfAssignProject);
      // Clean checklist: remove empty items
      const cleanedChecklist = selfAssignChecklist
        .filter(text => text.trim() !== "")
        .map(text => ({ text: text.trim(), completed: false }));

      await axios.post(`${API_BASE_URL}/tasks/self-assign`, {
        employeeId: user._id,
        title: selfAssignTitle,
        description: selfAssignDesc,
        projectId: selfAssignProject,
        client: selfAssignClient,
        milestoneId: selfAssignMilestone,
        weightage: selfAssignWeightage,
        date: selfAssignDate,
        checklist: cleanedChecklist,
        department: user.department?._id || user.department
      });
      setIsSelfAssignModalOpen(false);
      setSelfAssignTitle("");
      setSelfAssignDesc("");
      setSelfAssignProject("");
      setSelfAssignClient("");
      setSelfAssignMilestone("");
      setSelfAssignWeightage(0);
      setSelfAssignDate("");
      setSelfAssignChecklist([]);
      showToast("Task request sent for approval.", "success");
    } catch (err) {
      console.error("Self assignment error:", err);
      showToast(err.response?.data?.message || "Failed to send request", "error");
    }
  };

  // Request notification permission for browser
  useEffect(() => {
    if (!window.electron && "Notification" in window) {
      if (Notification.permission !== "granted" && Notification.permission !== "denied") {
        Notification.requestPermission();
      }
    }
  }, []);

  useEffect(() => {
    const fetchAll = () => {
      fetchStats();
      fetchTasks();
      if (hasAdminFeatures) fetchAdminStats();
      if (hasAttendancePermission) fetchPendingIdleRequests();

      const fetchProjects = async () => {
        try {
          const res = await axios.get(`${API_BASE_URL}/projects`);
          setProjects(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
          console.error("Error fetching projects:", err);
        }
      };
      const fetchClients = async () => {
        try {
          const res = await axios.get(`${API_BASE_URL}/clients`);
          setClients(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
          console.error("Error fetching clients:", err);
        }
      };
      const fetchNamazSettings = async () => {
        try {
          const res = await axios.get(`${API_BASE_URL}/system/settings`);
          setNamazSettings(res.data.namazSettings || []);
        } catch (err) {
          console.error("Error fetching namaz settings:", err);
        }
      };
      fetchProjects();
      fetchClients();
      fetchNamazSettings();
    };

    fetchAll();

    // Socket Listener
    const onAttendanceUpdate = (data) => {
      if (user && String(data.employeeId) === String(user._id)) {
        fetchStats();
      }
      if (hasAdminFeatures) fetchAdminStats();
    };
    const onNotification = (data) => {
      if (user && String(data.employeeId) === String(user._id)) {
        fetchTasks();
      }
      if (hasAdminFeatures) fetchAdminStats();
    };
    const onTaskUpdate = (data) => {
      if (user && String(data.employeeId) === String(user._id)) {
        fetchTasks();
        fetchStats();
      }
      if (hasAdminFeatures) fetchAdminStats();
    };
    const onNewTask = (data) => {
      if (user && String(data.employeeId) === String(user._id)) {
        setTaskQueue((prev) => [...prev, data.task]);
        fetchTasks();

        const title = "New Task Assigned";
        // Notification handled globally in Layout.jsx

      }
      if (hasAdminFeatures) fetchAdminStats();
    };

    // Idle request socket listeners
    const onIdleRequestCreated = (data) => {
      console.log("[Dashboard] New idle request:", data);
      if (hasAttendancePermission) fetchPendingIdleRequests();
    };

    const onIdleApprovalUpdate = (data) => {
      console.log("[Dashboard] Idle approval update:", data);
      if (hasAttendancePermission) fetchPendingIdleRequests();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchAll();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    if (hasAdminFeatures) {
      fetchAdminStats();
      fetchTaskApprovals();
    }
    if (hasAttendancePermission) fetchPendingIdleRequests();

    // Socket listeners for admin features
    const handleAdminUpdate = () => {
      if (hasAdminFeatures) {
        fetchAdminStats();
        fetchTaskApprovals();
      }
      if (hasAttendancePermission) fetchPendingIdleRequests();
    };

    socket.on("attendance_update", onAttendanceUpdate);
    socket.on("task_notification", onNotification);
    socket.on("task_update", onTaskUpdate);
    socket.on("new_task", onNewTask);
    socket.on("notification_update", onAttendanceUpdate);
    socket.on("idle_request_created", onIdleRequestCreated);
    socket.on("idle_approval_update", onIdleApprovalUpdate);

    // Dynamic listeners for admin features
    socket.on("task_notification", handleAdminUpdate);
    socket.on("notification_update", handleAdminUpdate);
    socket.on("idle_request_created", handleAdminUpdate);
    socket.on("idle_approval_update", handleAdminUpdate);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      socket.off("attendance_update", onAttendanceUpdate);
      socket.off("task_notification", onNotification);
      socket.off("task_update", onTaskUpdate);
      socket.off("new_task", onNewTask);
      socket.off("notification_update", onAttendanceUpdate);
      socket.off("idle_request_created", onIdleRequestCreated);
      socket.off("idle_approval_update", onIdleApprovalUpdate);

      socket.off("task_notification", handleAdminUpdate);
      socket.off("notification_update", handleAdminUpdate);
      socket.off("idle_request_created", handleAdminUpdate);
      socket.off("idle_approval_update", handleAdminUpdate);
    };
  }, [currentEmployeeId, user, hasAdminFeatures, hasAttendancePermission]);

  const triggerNamaz = useCallback(async (duration) => {
    // Guard: Only show if NOT checked out and IS working
    if (mainTimerStatus !== "working") {
      console.log("[Namaz] Ignored: user is not in 'working' status (Current:", mainTimerStatus, ")");
      return;
    }

    console.log("[Namaz] Local Trigger Started. Duration:", duration);
    setNamazDuration(duration || 900);
    setIsNamazModalOpen(true);

    // Notifications
    showToast("Namaz Time Started", "info");
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Namaz Time Started", {
        body: `It's time for prayer. A ${Math.round((duration || 900) / 60)} minute spiritual break has started.`,
        icon: "/favicon.ico"
      });
    }

    // Tell backend we are starting Namaz
    try {
      await axios.post(`${API_BASE_URL}/timer/namaz/start`, {
        employeeId: user._id
      });
    } catch (err) {
      console.error("Error starting namaz timer on backend:", err);
    }

    // Auto-pause active task if any
    if (activeTaskRef.current) {
      console.log("[Namaz] Auto-pausing active task:", activeTaskRef.current._id);
      const taskId = activeTaskRef.current._id;
      setPreviouslyActiveTaskId(taskId);
      stopTaskTimer(taskId, "Namaz Pause");
    }
  }, [mainTimerStatus, user?._id]);

  // Local Time Trigger for Namaz (Replaces global socket madness)
  useEffect(() => {
    if (!user || namazSettings.length === 0) return;

    const checkNamazTime = () => {
      const now = new Date();
      const currentMinuteStr = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
      
      // Prevent multiple triggers in the same minute
      if (currentMinuteStr === lastNamazTriggerMinute) return;

      const match = namazSettings.find(s => s.time === currentMinuteStr);
      if (match) {
        console.log(`[Namaz] Local Time Match Found: ${currentMinuteStr}`);
        setLastNamazTriggerMinute(currentMinuteStr);
        triggerNamaz(match.duration);
      }
    };

    const interval = setInterval(checkNamazTime, 10000); // Check every 10 seconds
    checkNamazTime(); // Initial check

    return () => clearInterval(interval);
  }, [namazSettings, lastNamazTriggerMinute, triggerNamaz, user]);

  const handleResumeFromNamaz = useCallback(async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/namaz/stop`, {
        employeeId: user._id,
        isTimeout: false
      });

      setIsNamazModalOpen(false);
      // If we had a previously active task, resume it
      if (previouslyActiveTaskId) {
        const taskToResume = tasks.find(t => t._id === previouslyActiveTaskId);
        if (taskToResume) {
          await startTaskTimer(taskToResume);
        }
        setPreviouslyActiveTaskId(null);
      }
      fetchStats();
    } catch (err) {
      console.error("Error resuming from Namaz:", err);
    }
  }, [user?._id, previouslyActiveTaskId, tasks]);

  const handleNamazTimeout = useCallback(async () => {
    try {
      await axios.post(`${API_BASE_URL}/timer/namaz/stop`, {
        employeeId: user._id,
        isTimeout: true
      });

      setIsNamazModalOpen(false);
      setActiveTask(null);
      setPreviouslyActiveTaskId(null);
      fetchTasks();
      fetchStats();
    } catch (err) {
      console.error("Error handling Namaz timeout:", err);
    }
  }, [user?._id]);

  const handleTimerUpdate = (data) => {
    // Optionally update stats based on real-time data from DashTimer
    // But fetchStats already covers the core stats.
    fetchStats();
    fetchTasks();
  };

  useEffect(() => {
    let interval;
    let sessionStart = null;
    let accumulatedSeconds = 0;

    if (activeTask) {
      if (activeTask.poolType === 'collaborative' && activeTask.contributions) {
        const myC = activeTask.contributions.find(c => (c.employee?._id || c.employee)?.toString() === user?._id?.toString());
        if (myC) {
          sessionStart = myC.activeSessionStart;
          accumulatedSeconds = myC.timeContributed || 0;
        }
      } else {
        sessionStart = activeTask.activeSessionStart;
        accumulatedSeconds = activeTask.totalWorkedSeconds || 0;
      }
    }

    if (sessionStart) {
      const start = new Date(sessionStart);
      const updateIcon = () => {
        const now = new Date();
        const sessionElapsed = Math.max(0, Math.floor((now - start) / 1000));
        setTaskTimerIcon(accumulatedSeconds + sessionElapsed);
      };
      updateIcon();
      interval = setInterval(updateIcon, 1000);
    } else if (activeTask) {
      setTaskTimerIcon(accumulatedSeconds);
    } else {
      setTaskTimerIcon(0);
    }

    return () => clearInterval(interval);
  }, [activeTask, user?._id]);

  // Auto-stop and resume task timer based on main timer status
  useEffect(() => {
    const inactiveStatuses = ["stopped", "break", "checked-out", "idle"];

    if (activeTask && activeTask.activeSessionStart && inactiveStatuses.includes(mainTimerStatus)) {
      console.log(`[Dashboard] Main timer status is ${mainTimerStatus}, auto-pausing task...`);
      setPreviouslyActiveTaskId(activeTask._id);
      stopTaskTimer(activeTask._id, "Pause");
    } else if (!activeTask && mainTimerStatus === "working" && previouslyActiveTaskId) {
      console.log(`[Dashboard] Main timer resumed to working, auto-resuming task ${previouslyActiveTaskId}...`);
      const taskToResume = tasks.find(t => t._id === previouslyActiveTaskId);
      if (taskToResume) {
        startTaskTimer(taskToResume);
      }
      setPreviouslyActiveTaskId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mainTimerStatus]); // Only trigger on status change, not when tasks change

  const formatTaskTime = (totalSeconds) => {
    const s = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    return `${String(h).padStart(2, "0")}:${String(m % 60).padStart(
      2,
      "0"
    )}:${String(s % 60).padStart(2, "0")}`;
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      {/* Namaz Modal */}
      <NamazModal
        isOpen={isNamazModalOpen}
        duration={namazDuration}
        onComplete={handleNamazTimeout}
        onResumeEarly={handleResumeFromNamaz}
        isDarkMode={isDarkMode}
      />

      <div className="flex-1">
        {hasAdminFeatures && (
          <div className="px-4 pt-8">
            <h3 className={`text-[10px] font-black uppercase tracking-[0.2em] mb-4 flex items-center gap-2 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
              <span className="w-8 h-[1px] bg-current opacity-20"></span>
              Company-wide Overview
              <span className="flex-1 h-[1px] bg-current opacity-20"></span>
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-3 xl:grid-cols-6 gap-2 mb-2">
              <div className={`flex justify-between items-center rounded-xl py-4 px-3 border transition-all duration-500 transform hover:-translate-y-1 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-md"}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-blue-500 mb-0.5">Reviews</p>
                  <div className="mt-0.5 text-[7px] font-bold text-gray-400">Company Total</div>
                </div>
                <h2 className={`text-sm font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{adminStats.tasksUnderReview}</h2>
              </div>
              <div className={`flex justify-between items-center rounded-xl py-4 px-3 border transition-all duration-500 transform hover:-translate-y-1 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-md"}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-0.5">Active</p>
                  <div className="mt-0.5 text-[7px] font-bold text-gray-400">Team Active</div>
                </div>
                <h2 className={`text-sm font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{adminStats.active}</h2>
              </div>
              <div className={`flex justify-between items-center rounded-xl py-4 px-3 border transition-all duration-500 transform hover:-translate-y-1 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-md"}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-0.5">Idle</p>
                  <div className="mt-0.5 text-[7px] font-bold text-gray-400">Team Idle</div>
                </div>
                <h2 className={`text-sm font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{adminStats.idle}</h2>
              </div>
              <div className={`flex justify-between items-center rounded-xl py-4 px-3 border transition-all duration-500 transform hover:-translate-y-1 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-md"}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-rose-500 mb-0.5">Offline</p>
                  <div className="mt-0.5 text-[7px] font-bold text-gray-400">Of {adminStats.totalEnrollments} Team</div>
                </div>
                <h2 className={`text-sm font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{adminStats.offline}</h2>
              </div>
              <div className={`flex justify-between items-center rounded-xl py-4 px-3 border transition-all duration-500 transform hover:-translate-y-1 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-md"}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500 mb-0.5">Clear Time</p>
                  <div className="mt-0.5 text-[7px] font-bold text-gray-400">Team Total</div>
                </div>
                <h2 className={`text-sm font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{(adminStats.totalClearedIdleHours || 0)}h</h2>
              </div>
              <div className={`flex justify-between items-center rounded-xl py-4 px-3 border transition-all duration-500 transform hover:-translate-y-1 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-md"}`}>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 mb-0.5">Dose Off</p>
                  <div className="mt-0.5 text-[7px] font-bold text-gray-400">Team Total</div>
                </div>
                <h2 className={`text-sm font-black tracking-tighter ${isDarkMode ? "text-white" : "text-slate-900"}`}>{(adminStats.totalDoseOffIdleHours || 0)}h</h2>
              </div>
            </div>

          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 p-4 pb-0">
          <DashTimer
            employeeId={employeeId}
            onStatsUpdate={handleTimerUpdate}
            onStatusChange={setMainTimerStatus}
            isNamaz={isNamazModalOpen}
          />

          {activeTask ? (
            <div className={`rounded-xl p-4 border transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-2xl"
              } flex flex-col items-center justify-center text-center relative overflow-hidden`}>
              {/* Active Pulse Background */}
              <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-full blur-3xl -mr-12 -mt-12"></div>

              <div className="relative w-40 h-40 flex items-center justify-center mb-6 transform transition-transform duration-700 hover:scale-105">
                <div className={`absolute inset-0 rounded-full border-8 shadow-inner ${isDarkMode ? 'border-slate-800' : 'border-blue-50/50'}`}></div>
                <div className="z-10 text-center px-4">
                  <span className={`text-base font-mono font-black block tracking-tighter ${isDarkMode ? 'text-white' : 'text-blue-600'}`}>
                    {formatTaskTime(taskTimerIcon)}
                  </span>
                  <p className={`text-[9px] font-black mt-2 tracking-tighter leading-tight ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
                    {activeTask.title.split(' ').length > 3
                      ? activeTask.title.split(' ').slice(0, 3).join(' ') + '...'
                      : activeTask.title}
                  </p>
                </div>
                <svg className="absolute inset-0 w-full h-full -rotate-90">
                  <circle
                    cx="50%" cy="50%" r="74"
                    stroke={isDarkMode ? "#1e293b" : "#f1f5f9"}
                    strokeWidth="8" fill="none"
                  />
                  <circle
                    cx="50%" cy="50%" r="74" stroke="url(#timerGradient)" strokeWidth="8" fill="none"
                    strokeDasharray="465" strokeDashoffset="465" strokeLinecap="round"
                    className={
                      activeTask.activeSessionStart || 
                      (activeTask.poolType === 'collaborative' && 
                       activeTask.contributions?.find(c => (c.employee?._id || c.employee)?.toString() === currentEmployeeId?.toString())?.activeSessionStart)
                      ? "animate-[timerProgress_60s_linear_infinite]" : ""
                    }
                  />
                  <defs>
                    <linearGradient id="timerGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>

              {/* Task Checklist */}
              {activeTask.checklist && activeTask.checklist.length > 0 && (() => {
                const myChecklist = activeTask.poolType === 'collaborative'
                  ? activeTask.checklist.filter(item => {
                    const aId = item.assignedTo?._id || item.assignedTo;
                    return aId && aId.toString() === user._id.toString();
                  }) : activeTask.checklist;

                if (activeTask.poolType === 'collaborative' && myChecklist.length === 0) return null;

                return (
                  <div className={`w-full p-4 rounded-xl border mb-2 text-left ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-gray-100 shadow-inner'}`}>
                    <div className={`grid grid-cols-3 gap-x-4 gap-y-3 ${myChecklist.length > 9 ? 'max-h-[60px] overflow-y-auto custom-scrollbar pr-2' : ''}`}>
                      {myChecklist.map((item) => {
                        const originalIdx = activeTask.checklist.indexOf(item);
                        return (
                          <div
                            key={originalIdx}
                            onClick={() => toggleChecklistItem(activeTask._id, originalIdx)}
                            className={`flex items-center gap-2 cursor-pointer group/item transition-all ${item.completed ? 'opacity-60' : 'opacity-100'}`}
                          >
                            <div className={`w-3 h-3 rounded-md border-2 flex items-center justify-center transition-all ${item.completed
                              ? 'bg-blue-600 border-blue-600'
                              : (isDarkMode ? 'border-slate-700 bg-slate-900 group-hover/item:border-blue-500' : 'border-gray-300 bg-white group-hover/item:border-blue-400')
                              }`}>
                              {item.completed && <FaStop size={4} className="text-white" />}
                            </div>
                            <span className={`text-[8px] font-bold transition-all ${item.completed
                              ? 'line-through text-slate-500'
                              : (isDarkMode ? 'text-slate-300' : 'text-slate-700')
                              }`}>
                              {item.text}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className={`w-full p-2 rounded-xl border mb-2 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-gray-100 shadow-inner'}`}>
                <div className="flex items-center gap-4">
                  <span className="text-[7px] font-black text-gray-500 uppercase tracking-widest whitespace-nowrap">
                    Progress
                  </span>
                  <input
                    type="range" min="0" max="100"
                    value={activeTask.progress || 0}
                    onChange={(e) => setActiveTask({ ...activeTask, progress: parseInt(e.target.value) })}
                    onMouseUp={(e) => updateTaskStatus(activeTask._id, undefined, parseInt(e.target.value))}
                    className="flex-1 h-0.5 bg-blue-100/40 rounded-full appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex items-center gap-0.5 min-w-[36px] justify-end">
                    <span className="text-[10px] font-black text-blue-600">
                      {activeTask.progress || 0}
                    </span>
                    <span className="text-[9px] font-bold text-blue-400">%</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 w-full">
                {(() => {
                  const myChecklist = activeTask.poolType === 'collaborative' && activeTask.checklist
                    ? activeTask.checklist.filter(i => {
                      const a = i.assignedTo?._id || i.assignedTo;
                      return a && a.toString() === user._id.toString();
                    }) : (activeTask.checklist || []);

                  const isSubmitDisabled = myChecklist.length > 0 && !myChecklist.every(item => item.completed);

                  return (
                    <button
                      onClick={() => handleOpenSubmitModal(activeTask)}
                      disabled={isSubmitDisabled}
                      className={`flex-1 py-1 rounded-xl transition-all font-black uppercase text-[7px] tracking-[0.2em] shadow-xl active:scale-95 border-none flex items-center justify-center gap-1.5 ${isSubmitDisabled
                        ? (isDarkMode ? 'bg-slate-800 text-slate-600 cursor-not-allowed' : 'bg-gray-200 text-gray-400 cursor-not-allowed')
                        : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-900/20 cursor-pointer'
                        }`}
                    >
                      <span className="text-[8px]">🚀</span> {isSubmitDisabled ? 'CHECKLIST' : 'SUBMIT'}
                    </button>
                  );
                })()}
                <button
                  onClick={() => stopTaskTimer(activeTask._id, "Pause")}
                  className={`px-3 py-1.5 rounded-xl border transition-all font-black uppercase text-[8px] tracking-[0.1em] cursor-pointer active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-amber-400 hover:border-amber-900' : 'bg-white border-gray-200 text-gray-400 hover:text-amber-500 hover:bg-amber-50'
                    }`}
                >
                  PAUSE
                </button>
                <button
                  onClick={() => stopTaskTimer(activeTask._id, "Drop")}
                  className={`px-3 py-1.5 rounded-xl border transition-all font-black uppercase text-[8px] tracking-[0.1em] cursor-pointer active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-900' : 'bg-white border-gray-200 text-gray-400 hover:text-red-500 hover:bg-red-50'
                    }`}
                >
                  DROP
                </button>
              </div>
            </div>
          ) : (
            <div className={`rounded-xl p-3 border transition-all duration-300 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-2xl"
              } flex flex-col items-center justify-center text-center h-full min-h-[400px]`}>
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-6 border-2 transition-all duration-500 hover:rotate-6 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-blue-900' : 'bg-blue-50 border-blue-100'}`}>
                <span className="text-xs drop-shadow-sm">📋</span>
              </div>
              <h2 className={`text-xs font-black mb-3 tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>No Active Tasks</h2>
              <p className={`max-w-[250px] text-[10px] font-medium leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Start the task from Below
              </p>

              {!tasks.some(t => ["Pending", "In Progress", "Revision Required", "Late Submission"].includes(t.status)) && (
                <button
                  onClick={handleSignalAvailability}
                  disabled={mainTimerStatus !== "working" || isAwaitingAssignment}
                  className={`mt-6 px-3 py-3 rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] transition-all active:scale-95 shadow-2xl border-none cursor-pointer flex items-center gap-3 ${isAwaitingAssignment
                    ? (isDarkMode ? 'bg-orange-950/40 text-orange-400 border border-orange-800/40' : 'bg-orange-50 text-orange-600 border border-orange-100')
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-900/20'
                    } ${mainTimerStatus !== "working" ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
                >
                  {isAwaitingAssignment ? (
                    <>
                      <span className="w-2 h-2 bg-orange-500 rounded-full animate-ping"></span>
                      Awaiting Task...
                    </>
                  ) : (
                    <>
                      <span>🚀</span> I am Available for Work
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        <div className={`mx-4 my-6 rounded-2xl p-4 border transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/40" : "bg-white border-gray-100 shadow-blue-900/10 shadow-2xl"
          }`}>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-blue-500 border-2 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 border-slate-800 shadow-xl' : 'bg-blue-50 border-blue-100 shadow-lg shadow-blue-900/5'}`}>
                <FaTasks size={16} />
              </div>
              <div>
                <h2 className={`text-lg font-black tracking-tighter leading-none ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Tasks</h2>
                <p className="text-[8px] font-black text-gray-500 uppercase tracking-[0.25em] mt-2">List of active tasks</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-[6px] font-black uppercase tracking-[0.3em] px-2 py-2 rounded-2xl border transition-all duration-500 ${isDarkMode ? 'bg-blue-600 text-white shadow-blue-900/40 border-none' : 'bg-blue-600 text-white shadow-blue-900/20 border-none'
                }`}>
                {tasks.filter(t => {
                  if (t.status === "Completed" || t.status === "Late Submission") return false;
                  if (t.isPool && t.poolType === 'collaborative') {
                    const myChunks = t.checklist?.filter(c => (c.assignedTo?._id || c.assignedTo)?.toString() === user._id.toString()) || [];
                    const isEnrolled = t.employees?.some(e => (e._id || e).toString() === user._id.toString());
                    // Hide if already finished chunks, or if not enrolled anymore (reset happened)
                    if (!isEnrolled && myChunks.length === 0) return false;
                    if (myChunks.length > 0 && myChunks.every(c => c.completed)) return false;
                  }
                  return true;
                }).length} Active Tasks
              </span>
              <button
                onClick={() => setIsSelfAssignModalOpen(true)}
                disabled={mainTimerStatus !== "working"}
                className={`px-4 py-2 rounded-2xl font-black text-[9px] uppercase tracking-[0.2em] transition-all active:scale-95 shadow-xl border-none cursor-pointer flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-blue-900/20 ${mainTimerStatus !== "working" ? 'opacity-50 cursor-not-allowed grayscale' : ''}`}
              >
                <span>📝</span> Self-Assign Task
              </button>
            </div>
          </div>

          <div className="overflow-hidden">
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className={`text-left text-[7.5px] font-black uppercase tracking-[0.3em] text-gray-400 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                    <th className="py-4 px-3">Tasks</th>
                    <th className="py-4 px-3">Progress</th>
                    <th className="py-4 px-3">Status</th>
                    <th className="py-4 px-3">Due Date</th>
                    <th className="py-4 px-3 font-mono">Time Spent</th>
                    <th className="py-4 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50/50'}`}>
                  {(() => {
                    const filteredTasks = tasks.filter((t) => {
                      if (t.status === "Completed" || t.status === "Late Submission") return false;
                      if (t.isPool && t.poolType === 'collaborative') {
                        const myChunks = t.checklist?.filter(c => (c.assignedTo?._id || c.assignedTo)?.toString() === user._id.toString()) || [];
                        const isEnrolled = t.employees?.some(e => (e._id || e).toString() === user._id.toString());
                        if (!isEnrolled && myChunks.length === 0) return false;
                        if (myChunks.length > 0 && myChunks.every(c => c.completed)) return false;
                      }
                      return true;
                    });

                    return filteredTasks
                      .slice((currentPage - 1) * tasksPerPage, currentPage * tasksPerPage)
                      .map((t, i) => (
                        <tr key={i} className={`group transition-all duration-300 ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/30'}`}>
                          <td className="py-4 px-3">
                            <div className="flex items-center gap-4">
                              <div className="flex flex-col">
                                <span className={`font-black group-hover:text-blue-500 transition-colors text-[11px] tracking-tight leading-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                                  {t.title}
                                </span>
                              </div>
                              {t.unreadEmployee && (
                                <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse shadow-lg shadow-blue-500/50 border-2 border-white"></span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-4 min-w-[100px]">
                            <div className="flex items-center gap-3">
                              <div className={`flex-1 h-1 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-950 shadow-inner' : 'bg-gray-100 shadow-inner'}`}>
                                <div
                                  className="h-full bg-blue-600 rounded-full transition-all duration-700 shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                                  style={{ width: `${t.progress || 0}%` }}
                                ></div>
                              </div>
                              <span className="text-[9px] font-black text-blue-600 w-8">
                                {t.progress || 0}%
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-4">
                            <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase border tracking-tight transition-colors duration-300 ${t.status === "Completed" ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40" : "bg-emerald-50 text-emerald-600 border-emerald-100") :
                              t.status === "Under Review" ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800/40" : "bg-purple-50 text-purple-600 border-purple-100") :
                                t.status === "Revision Required" ? (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-800/40" : "bg-rose-50 text-rose-600 border-rose-100") :
                                  t.status === "In Progress" ? (isDarkMode ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-900/20" : "bg-blue-50 text-blue-600 border-blue-100") :
                                    (isDarkMode ? "bg-slate-800 text-slate-500 border-slate-700" : "bg-gray-50 text-gray-400 border-gray-100")
                              }`}>
                              {t.status}
                            </span>
                          </td>
                          <td className="px-3 py-4 min-w-[120px]">
                            <div className="flex flex-col gap-0.5">
                              <span className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-400' : 'text-gray-700'}`}>
                                {t.date ? new Date(t.date).toLocaleDateString() : "-"}
                              </span>
                              {t.status !== "Completed" && t.status !== "Under Review" && t.status !== "Late Submission" && (
                                <CountdownTimer targetDate={t.date} />
                              )}
                            </div>
                          </td>
                          <td className={`px-3 py-4 font-mono font-black text-[9px] ${isDarkMode ? 'text-slate-400' : 'text-gray-700'}`}>{t.time || "0h 0m 0s"}</td>
                          <td className="px-3 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  setSelectedTask(t);
                                  setChatModalOpen(true);
                                  if (t.unreadEmployee) {
                                    try {
                                      await axios.patch(`${API_BASE_URL}/tasks/${t._id}/read-comments`, { side: "employee" });
                                      fetchTasks();
                                    } catch (err) { console.error("Error marking task as read:", err); }
                                  }
                                }}
                                className={`p-1.5 rounded-md border transition-all relative group/chat cursor-pointer ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-400 hover:text-blue-400' : 'bg-gray-50 hover:bg-blue-50 text-gray-400 hover:text-blue-500 border-gray-100 hover:border-blue-100'
                                  }`}
                              >
                                <FaComments size={10} />
                                {t.unreadEmployee && (
                                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-blue-500 rounded-full animate-pulse border-2 border-white shadow-lg shadow-blue-500/50"></span>
                                )}
                              </button>

                              <button
                                onClick={() => { setSelectedTask(t); setDetailsModalOpen(true); }}
                                className={`p-1.5 rounded-md border transition-all cursor-pointer ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-400 hover:text-white' : 'bg-gray-50 hover:bg-gray-100 text-gray-400 hover:text-gray-900 border-gray-100'
                                  }`}
                              >
                                <FaInfoCircle size={10} />
                              </button>

                              {activeTask && activeTask._id === t._id ? (
                                <button
                                  onClick={() => stopTaskTimer(t._id, "Pause")}
                                  className="w-[70px] py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 cursor-pointer transition-all font-black text-[8px] uppercase tracking-wider shadow-xl active:scale-95 flex items-center justify-center gap-1.5 border border-slate-700"
                                >
                                  <FaStop size={7} /> STOP
                                </button>
                              ) : (
                                t.status !== "Completed" && t.status !== "Under Review" && t.status !== "Late Submission" && (
                                  <button
                                    disabled={activeTask !== null || mainTimerStatus !== "working"}
                                    onClick={() => startTaskTimer(t)}
                                    className={`w-[70px] py-1.5 rounded-lg font-black text-[8px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95 border-none ${activeTask || mainTimerStatus !== "working"
                                      ? "bg-slate-800 text-slate-600 cursor-not-allowed"
                                      : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-950/20 cursor-pointer"
                                      }`}
                                    title={mainTimerStatus !== "working" ? "Start main timer first" : activeTask ? "Stop existing task first" : ""}
                                  >
                                    <FaPlay size={7} /> {(t.status === "In Progress" || t.status === "Revision Required") ? "RES" : "START"}
                                  </button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      ));
                  })()
                  }
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4">
              {(() => {
                const filteredTasks = tasks.filter((t) => {
                  if (t.status === "Completed" || t.status === "Late Submission") return false;
                  if (t.isPool && t.poolType === 'collaborative') {
                    const myChunks = t.checklist?.filter(c => (c.assignedTo?._id || c.assignedTo)?.toString() === user._id.toString()) || [];
                    const isEnrolled = t.employees?.some(e => (e._id || e).toString() === user._id.toString());
                    if (!isEnrolled && myChunks.length === 0) return false;
                    if (myChunks.length > 0 && myChunks.every(c => c.completed)) return false;
                  }
                  return true;
                });

                return filteredTasks
                  .slice((currentPage - 1) * tasksPerPage, currentPage * tasksPerPage)
                  .map((t, i) => (
                    <div key={i} className={`rounded-xl p-4 border ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-gray-100 shadow-sm'}`}>
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <span className={`font-black text-xs leading-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                            {t.title}
                          </span>
                          {t.unreadEmployee && (
                            <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse shadow-lg shadow-blue-500/50 border-2 border-white"></span>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[7px] font-black uppercase border tracking-tight ${t.status === "In Progress" ? (isDarkMode ? "bg-blue-600 text-white border-blue-600" : "bg-blue-50 text-blue-600 border-blue-100") : (isDarkMode ? "bg-slate-800 text-slate-500 border-slate-700" : "bg-gray-50 text-gray-400 border-gray-100")}`}>
                          {t.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mb-4">
                        <div className={`flex-1 h-1 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-900 shadow-inner' : 'bg-gray-200 shadow-inner'}`}>
                          <div
                            className="h-full bg-blue-600 rounded-full transition-all duration-700 shadow-[0_0_10px_rgba(59,130,246,0.3)]"
                            style={{ width: `${t.progress || 0}%` }}
                          ></div>
                        </div>
                        <span className="text-[8px] font-black text-blue-600">
                          {t.progress || 0}%
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-[9px]">
                        <div className="flex flex-col gap-1">
                          <span className="font-bold text-gray-500 uppercase tracking-widest text-[7px]">Due Date</span>
                          <span className={`font-bold ${isDarkMode ? 'text-slate-400' : 'text-gray-700'}`}>
                            {t.date ? new Date(t.date).toLocaleDateString() : "-"}
                          </span>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                          <span className="font-bold text-gray-500 uppercase tracking-widest text-[7px]">Time Spent</span>
                          <span className={`font-mono font-black ${isDarkMode ? 'text-slate-400' : 'text-gray-700'}`}>{t.time || "0h 0m 0s"}</span>
                        </div>
                      </div>

                      <div className={`mt-4 pt-4 border-t border-dashed flex justify-end gap-2 ${isDarkMode ? 'border-slate-800' : 'border-gray-200'}`}>
                        <button
                          onClick={() => { setSelectedTask(t); setChatModalOpen(true); }}
                          className={`p-2 rounded-lg border flex items-center gap-1.5 transition-all text-[8px] font-black uppercase tracking-widest ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-white border-gray-100 text-gray-500'}`}
                        >
                          <FaComments size={10} /> Chat
                        </button>
                        <button
                          onClick={() => { setSelectedTask(t); setDetailsModalOpen(true); }}
                          className={`p-2 rounded-lg border flex items-center gap-1.5 transition-all text-[8px] font-black uppercase tracking-widest ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-white border-gray-100 text-gray-500'}`}
                        >
                          <FaInfoCircle size={10} /> Info
                        </button>

                        {activeTask && activeTask._id === t._id ? (
                          <button
                            onClick={() => stopTaskTimer(t._id, "Pause")}
                            className="px-3 py-2 rounded-lg bg-slate-800 text-slate-400 font-black text-[8px] uppercase tracking-widest border border-slate-700 active:scale-95"
                          >
                            Stop
                          </button>
                        ) : (
                          t.status !== "Completed" && t.status !== "Under Review" && t.status !== "Late Submission" && (
                            <button
                              disabled={activeTask !== null || mainTimerStatus !== "working"}
                              onClick={() => startTaskTimer(t)}
                              className={`px-4 py-2 rounded-lg font-black text-[8px] uppercase tracking-widest active:scale-95 ${activeTask || mainTimerStatus !== "working"
                                ? "bg-slate-800 text-slate-600"
                                : "bg-emerald-600 text-white shadow-lg shadow-emerald-950/20"
                                }`}
                            >
                              {(t.status === "In Progress" || t.status === "Revision Required") ? "Resume" : "Start"}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ));
              })()}
            </div>
          </div>


          {/* Pagination */}
          {(() => {
            const filteredTasksCount = tasks.filter((t) => {
              if (t.status === "Completed" || t.status === "Late Submission") return false;
              if (t.isPool && t.poolType === 'collaborative') {
                const myChunks = t.checklist?.filter(c => (c.assignedTo?._id || c.assignedTo)?.toString() === user._id.toString()) || [];
                const isEnrolled = t.employees?.some(e => (e._id || e).toString() === user._id.toString());
                if (!isEnrolled && myChunks.length === 0) return false;
                if (myChunks.length > 0 && myChunks.every(c => c.completed)) return false;
              }
              return true;
            }).length;

            if (filteredTasksCount > tasksPerPage) {
              const totalPages = Math.ceil(filteredTasksCount / tasksPerPage);
              return (
                <div className={`px-4 py-3 flex items-center justify-between border-t ${isDarkMode ? 'border-slate-800 bg-slate-900/50' : 'border-gray-100 bg-gray-50/30'}`}>
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      className={`relative inline-flex items-center px-4 py-2 border text-xs font-black rounded-xl transition-all ${isDarkMode ? 'border-slate-700 text-slate-400 bg-slate-800' : 'border-gray-100 text-gray-500 bg-white'} disabled:opacity-50`}
                    >
                      Previous
                    </button>
                    <button
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      className={`relative ml-3 inline-flex items-center px-4 py-2 border text-xs font-black rounded-xl transition-all ${isDarkMode ? 'border-slate-700 text-slate-400 bg-slate-800' : 'border-gray-100 text-gray-500 bg-white'} disabled:opacity-50`}
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                    <div>
                      <p className={`text-[9px] font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                        Showing <span className="text-blue-500">{(currentPage - 1) * tasksPerPage + 1}</span> to <span className="text-blue-500">{Math.min(currentPage * tasksPerPage, filteredTasksCount)}</span> of <span className="text-blue-500">{filteredTasksCount}</span> results
                      </p>
                    </div>
                    <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm gap-2" aria-label="Pagination">
                      <button
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        className={`relative inline-flex items-center px-2 py-1 rounded-xl border transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'} disabled:opacity-50`}
                      >
                        <span className="sr-only">Previous</span>
                        <div className="font-black text-[9px] tracking-widest px-1">PREV</div>
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
                        <button
                          key={number}
                          onClick={() => setCurrentPage(number)}
                          className={`relative inline-flex items-center px-2.5 py-0.5 text-[9px] font-black rounded-xl transition-all active:scale-95 border ${currentPage === number
                            ? 'z-10 bg-blue-600 border-blue-500 text-white shadow-lg'
                            : isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'
                            }`}
                        >
                          {number}
                        </button>
                      ))}
                      <button
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        className={`relative inline-flex items-center px-2 py-1 rounded-xl border transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'} disabled:opacity-50`}
                      >
                        <span className="sr-only">Next</span>
                        <div className="font-black text-[9px] tracking-widest px-1">NEXT</div>
                      </button>
                    </nav>
                  </div>
                </div>
              );
            }
            return null;
          })()}
        </div>

        {hasAdminFeatures && reviewQueue.length > 0 && (
          <div className={`mx-4 mb-4 rounded-2xl p-4 border transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/20" : "bg-white border-gray-100 shadow-blue-900/5 shadow-2xl"}`}>
            <div className="flex items-center gap-4 mb-6">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-blue-500 border-2 ${isDarkMode ? 'bg-slate-950 border-slate-800 shadow-xl' : 'bg-blue-50 border-blue-100 shadow-lg shadow-blue-900/5'}`}>
                <FaTasks size={20} />
              </div>
              <div>
                <h2 className={`text-base font-black tracking-tighter leading-none ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Review & Approvals</h2>
                <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest mt-1 italic">Tasks currently awaiting your decision</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[10.5px]">
                <thead>
                  <tr className={`text-left text-[8px] font-black uppercase tracking-[0.2em] text-gray-400 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                    <th className="py-5 px-4">Category</th>
                    <th className="py-5 px-4">Task Title</th>
                    <th className="py-5 px-4">Assigned To</th>
                    <th className="py-5 px-4">Last Updated</th>
                    <th className="py-5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50/50'}`}>
                  {reviewQueue.slice(0, 5).map((item, i) => (
                    <tr key={i} className={`group transition-all duration-300 ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/30'}`}>
                      <td className="py-5 px-4">
                        <span className={`px-4 py-0.5 rounded-full text-[8px] font-black uppercase border tracking-tighter ${item.type === 'milestone' ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800/40" : "bg-purple-50 text-purple-600 border-purple-100") : (isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-800/40" : "bg-blue-50 text-blue-600 border-blue-100")}`}>
                          {item.type}
                        </span>
                      </td>
                      <td className="py-5 px-4 font-black tracking-tight">{item.title}</td>
                      <td className="py-5 px-4 text-slate-500 font-bold">{item.employeeName || item.fullName || "---"}</td>
                      <td className="py-5 px-4 text-gray-400 font-mono italic">{new Date(item.updatedAt || item.createdAt).toLocaleDateString()}</td>
                      <td className="py-5 px-4 text-right">
                        <button
                          onClick={() => {
                            if (item.type === 'milestone') {
                              navigate('/project');
                            } else {
                              navigate('/admintask', { state: { taskId: item._id } });
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg font-black text-[9px] uppercase tracking-widest transition-all active:scale-95 shadow-lg border-none cursor-pointer ${isDarkMode ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-950/20' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-900/10'}`}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {reviewQueue.length > 5 && (
                <div className="mt-4 pt-4 border-t border-slate-800/50 text-center">
                  <button
                    onClick={() => navigate("/admintask")}
                    className="text-[9px] font-black uppercase tracking-widest text-blue-500 hover:text-blue-400 transition-colors cursor-pointer bg-transparent border-none"
                  >
                    View All {reviewQueue.length} Reviews →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Idle Requests Section - For users with manage_attendance permission */}
        {hasAttendancePermission && (
          <div className="w-full transition-all p-4 duration-700 animate-in fade-in slide-in-from-bottom-8">
            <div className={`rounded-3xl p-4 border relative overflow-hidden shadow-xl transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/40" : "bg-white border-gray-100 shadow-blue-900/10"}`}>
              {/* Dynamic Background Accents */}
              <div className={`absolute top-0 right-0 w-60 h-60 rounded-full blur-[80px] opacity-15 -mr-30 -mt-30 transition-colors duration-500 ${isDarkMode ? 'bg-blue-500' : 'bg-orange-400'}`}></div>

              <div className="relative z-10">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center text-white text-xs shadow-lg shadow-orange-500/20">
                      ⏳
                    </div>
                    <div>
                      <h2 className={`text-base font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                        Idle Requests
                      </h2>
                      <p className={`text-[9px] font-bold uppercase tracking-wider mt-0.5 ${isDarkMode ? 'text-orange-400' : 'text-orange-600'}`}>
                        {pendingIdleRequests.length > 0 ? 'Action Required' : 'All Clear'}
                      </p>
                    </div>
                  </div>

                  <span className={`px-4 py-1.5 rounded-xl text-[10px] font-black shadow-lg tracking-wider uppercase transition-all duration-300 ${pendingIdleRequests.length > 0
                    ? (isDarkMode ? 'bg-orange-600 text-white shadow-orange-900/40 animate-pulse' : 'bg-orange-500 text-white shadow-orange-900/20 animate-pulse')
                    : (isDarkMode ? 'bg-emerald-600 text-white shadow-emerald-900/40' : 'bg-emerald-500 text-white shadow-emerald-900/20')
                    }`}>
                    {pendingIdleRequests.length} Pending
                  </span>
                </div>

                <div className={`overflow-hidden rounded-2xl border shadow-lg backdrop-blur-xl transition-all duration-500 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-gray-50/60 border-white shadow-blue-900/5'}`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className={`${isDarkMode ? 'bg-slate-900/80' : 'bg-white/80'} text-gray-500 text-[10px] font-bold uppercase tracking-wider border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                          <th className="py-5 px-2 text-left">Employee</th>
                          <th className="py-5 px-2 text-left">Time</th>
                          <th className="py-5 px-2 text-left">Reason</th>
                          <th className="py-5 px-2 text-center">Duration</th>
                          <th className="py-5 px-2 text-center">Action</th>
                        </tr>
                      </thead>

                      <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800' : 'divide-gray-100'}`}>
                        {loadingIdle ? (
                          <tr>
                            <td colSpan={5} className="p-6 text-center">
                              <div className="flex flex-col items-center gap-4">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                                <p className="text-gray-500 font-bold uppercase tracking-wider text-[10px]">Loading...</p>
                              </div>
                            </td>
                          </tr>
                        ) : pendingIdleRequests.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-6 text-center">
                              <div className="flex flex-col items-center gap-3">
                                <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                  <span className="text-xs">✓</span>
                                </div>
                                <p className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>No Pending Requests</p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          pendingIdleRequests.map((request) => (
                            <tr key={request._id} className={`transition-all duration-300 group ${isDarkMode ? 'hover:bg-blue-950/20' : 'hover:bg-orange-50/40'}`}>
                              <td className="py-4 px-2">
                                <div className="flex items-center gap-4">
                                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base border shadow-md transition-all duration-300 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-gradient-to-tr from-blue-50 to-white border-gray-200 text-blue-600'}`}>
                                    {request.employeeName?.charAt(0)}
                                  </div>
                                  <div>
                                    <div className={`font-bold text-xs tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{request.employeeName}</div>
                                    <div className="text-[10px] uppercase font-bold text-blue-500 tracking-wide mt-0.5">
                                      {request.department || "Employee"}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-4 px-2">
                                <div className={`inline-block px-4 py-4 rounded-xl shadow-sm border text-[10px] font-bold font-mono ${isDarkMode ? 'bg-slate-900 border-slate-800 text-blue-400' : 'bg-white border-gray-200 text-gray-700'}`}>
                                  {new Date(request.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </td>
                              <td className="py-4 px-2">
                                <div className={`p-4 rounded-2xl border text-[10px] font-medium shadow-sm leading-relaxed max-w-md ${isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300' : 'bg-white/80 border-gray-200 text-gray-700'}`}>
                                  {request.reason}
                                </div>
                              </td>
                              <td className="py-4 px-2 text-center">
                                <div className="flex flex-col items-center">
                                  <span className="font-black text-base text-orange-500 tracking-tight">
                                    {Math.floor((request.duration || 0) / 60)}
                                  </span>
                                  <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wide mt-1">Min</span>
                                </div>
                              </td>
                              <td className="py-6 px-4">
                                <div className="flex gap-3 justify-center">
                                  <button
                                    onClick={() => handleIdleApproval(request._id, true)}
                                    className="px-5 py-4.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[11px] font-black shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer border-none uppercase tracking-wide"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => handleIdleApproval(request._id, false)}
                                    className={`px-5 py-4.5 rounded-xl text-[11px] font-black active:scale-95 transition-all cursor-pointer border uppercase tracking-wide ${isDarkMode ? 'bg-slate-900 border-slate-800 text-rose-400 hover:bg-rose-950 shadow-lg' : 'bg-white hover:bg-rose-50 text-rose-500 border-gray-200 shadow-lg'}`}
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
                </div>
              </div>
            </div>
          </div>
        )}


        {/* Task Approval Requests Section - Added for managers in personal dashboard */}
        {hasAdminFeatures && (
          <div className="w-full transition-all duration-700 animate-in fade-in slide-in-from-bottom-8 px-4 mb-8">
            <div className={`rounded-[32px] p-6 border relative overflow-hidden shadow-2xl transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-blue-950/40" : "bg-white border-gray-100 shadow-blue-900/10"
              }`}>
              <div className="relative z-10">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-2xl shadow-xl shadow-blue-500/30">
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
                    <span className={`px-6 py-2 rounded-xl text-[10px] font-black shadow-lg tracking-[0.2em] uppercase transition-all duration-300 ${pendingTaskApprovals.length > 0
                      ? (isDarkMode ? 'bg-blue-600 text-white shadow-blue-900/40 animate-pulse' : 'bg-blue-500 text-white shadow-blue-900/20 animate-pulse')
                      : (isDarkMode ? 'bg-emerald-600 text-white shadow-emerald-900/40' : 'bg-emerald-500 text-white shadow-emerald-900/20')
                      }`}>
                      {pendingTaskApprovals.length} Requests
                    </span>
                  </div>
                </div>

                <div className={`overflow-hidden rounded-[24px] border shadow-xl backdrop-blur-xl transition-all duration-500 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-gray-50/60 border-white shadow-blue-900/5'
                  }`}>
                  <div className="overflow-x-auto">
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
                            <tr key={task._id} className={`transition-all duration-500 group ${isDarkMode ? 'hover:bg-blue-950/20' : 'hover:bg-blue-50/40'}`}>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-4">
                                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg border-2 shadow-sm ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-white border-gray-100 text-blue-600'}`}>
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
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Approval Task Modal */}
        {editingApprovalTask && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[130] p-4 animate-fadeIn" onClick={() => setEditingApprovalTask(null)}>
            <div className={`w-full max-w-4xl max-h-[95vh] rounded-3xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={e => e.stopPropagation()}>
              <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
                <div className="pl-2">
                  <h2 className="text-xl font-black tracking-tighter">Edit Task Request</h2>
                  <p className={`text-[7px] font-black uppercase tracking-[0.3em] ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>MODIFY DETAILS BEFORE APPROVAL</p>
                </div>
                <button
                  onClick={() => setEditingApprovalTask(null)}
                  className={`p-2.5 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Section - Primary Details */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">TASK TITLE</label>
                      <input
                        type="text"
                        placeholder="What needs to be done?"
                        className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={editingApprovalTask.title}
                        onChange={(e) => setEditingApprovalTask({ ...editingApprovalTask, title: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">WEIGHTAGE (%)</label>
                        <input
                          type="number"
                          className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                          value={editingApprovalTask.weightage}
                          onChange={(e) => setEditingApprovalTask({ ...editingApprovalTask, weightage: e.target.value })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">CLIENT</label>
                        <select
                          className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                          value={editingApprovalTask.client?._id || editingApprovalTask.client || ""}
                          onChange={(e) => setEditingApprovalTask({ ...editingApprovalTask, client: e.target.value })}
                        >
                          <option value="">No Client</option>
                          {clients.map((c) => (
                            <option key={c._id} value={c._id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">DEADLINE</label>
                      <input
                        type="datetime-local"
                        className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={editingApprovalTask.date ? new Date(new Date(editingApprovalTask.date).getTime() - (new Date().getTimezoneOffset() * 60000)).toISOString().slice(0, 16) : ''}
                        onChange={(e) => setEditingApprovalTask({ ...editingApprovalTask, date: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">PROJECT</label>
                        <select
                          className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                          value={editingApprovalTask.projectId || editingApprovalTask.project?._id || editingApprovalTask.project || ""}
                          onChange={(e) => {
                            const selectedProj = projects.find(p => p._id === e.target.value);
                            setEditingApprovalTask({
                              ...editingApprovalTask,
                              projectId: e.target.value,
                              milestoneId: "",
                              client: selectedProj?.client?._id || selectedProj?.client || editingApprovalTask.client
                            });
                          }}
                        >
                          <option value="">Independent Task</option>
                          {projects.map((p) => (
                            <option key={p._id} value={p._id}>{p.name}</option>
                          ))}
                        </select>
                      </div>

                      {editingApprovalTask.projectId || editingApprovalTask.project ? (
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">PROJECT MILESTONE</label>
                          <select
                            className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                            value={editingApprovalTask.milestoneId || ""}
                            onChange={(e) => setEditingApprovalTask({ ...editingApprovalTask, milestoneId: e.target.value })}
                          >
                            <option value="">Select Milestone</option>
                            {(projects.find(p => p._id === (editingApprovalTask.projectId || editingApprovalTask.project?._id || editingApprovalTask.project))?.milestones || []).map((m) => (
                              <option key={m._id} value={m._id}>{m.title}</option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Right Section - Description & Checklist */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">DESCRIPTION</label>
                      <textarea
                        rows={3}
                        placeholder="Detailed instructions..."
                        className={`w-full px-4 py-3 rounded-xl border outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={editingApprovalTask.description}
                        onChange={(e) => setEditingApprovalTask({ ...editingApprovalTask, description: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1.5 flex-1 flex flex-col">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">CHECKLIST ITEMS</label>
                      <div className={`flex-1 border rounded-xl p-3 flex flex-col min-h-[150px] ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                        <div className="flex gap-2 mb-3">
                          <input
                            type="text"
                            placeholder="Add item..."
                            className={`flex-1 px-3 py-2 rounded-lg border outline-none text-[10px] font-bold ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-800'}`}
                            value={approvalChecklistInput}
                            onChange={(e) => setApprovalChecklistInput(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && addApprovalChecklistItem()}
                          />
                          <button
                            onClick={addApprovalChecklistItem}
                            className="p-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-all shadow-md active:scale-95"
                          >
                            <FaPlus size={10} />
                          </button>
                        </div>

                        <div className="space-y-2 overflow-y-auto max-h-[180px] custom-scrollbar pr-1">
                          {(editingApprovalTask.checklist || []).map((item, idx) => (
                            <div
                              key={idx}
                              className={`flex items-center justify-between p-2.5 rounded-lg border group animate-fadeIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}
                            >
                              <div className="flex items-center gap-2 overflow-hidden">
                                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></div>
                                <span className="text-[10px] font-bold truncate">{item.text}</span>
                              </div>
                              <button
                                onClick={() => removeApprovalChecklistItem(idx)}
                                className="text-rose-500 opacity-0 group-hover:opacity-100 p-1 hover:bg-rose-500/10 rounded-md transition-all"
                              >
                                <FaTrash size={10} />
                              </button>
                            </div>
                          ))}
                          {(!editingApprovalTask.checklist || editingApprovalTask.checklist.length === 0) && (
                            <div className="text-center py-6 opacity-40">
                              <p className="text-[8px] font-black uppercase tracking-widest">No items added</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`p-4 border-t flex justify-end gap-3 transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50'}`}>
                <button
                  onClick={() => setEditingApprovalTask(null)}
                  className={`px-6 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateApprovalTask}
                  className="px-8 py-2.5 rounded-xl bg-blue-600 text-white text-[9px] font-black uppercase tracking-widest shadow-lg shadow-blue-900/20 hover:bg-blue-700 transition-all active:scale-95"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Task Detail Modal */}
        {detailsModalOpen && selectedTask && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fadeIn">
            <div className={`rounded-2xl shadow-2xl max-w-lg w-full p-0 max-h-[90vh] flex flex-col overflow-hidden border transition-all duration-500 animate-zoomIn ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"
              }`}>
              <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50'}`}>
                <div>
                  <p className="text-[9px] font-black text-blue-500 uppercase tracking-[0.3em] mb-1.5">TASK DETAILS</p>
                  <h2 className={`text-base font-black tracking-tighter leading-none ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{selectedTask.title}</h2>
                </div>
                <button
                  onClick={() => { setDetailsModalOpen(false); setSelectedTask(null); }}
                  className={`p-6 rounded-xl shadow-lg border transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'
                    }`}
                >
                  <FaTimes size={16} />
                </button>
              </div>

              <div className="p-4 overflow-y-auto flex-1 space-y-6 custom-scrollbar">
                <div>
                  <p className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] mb-2">DESCRIPTION</p>
                  <p className={`font-medium leading-relaxed italic text-xs ${isDarkMode ? 'text-slate-300' : 'text-gray-600'}`}>
                    "{selectedTask.description || "No specific coordinates provided."}"
                  </p>
                </div>

                {selectedTask.checklist && selectedTask.checklist.length > 0 && (
                  <div>
                    <p className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] mb-2">CHECKLIST / SUB-TASKS</p>
                    <div className="space-y-2">
                      {selectedTask.checklist.map((item, idx) => (
                        <div key={idx} className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${item.completed ? (isDarkMode ? 'bg-emerald-900/10 border-emerald-900/30' : 'bg-emerald-50 border-emerald-100') : (isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-blue-50/50 border-blue-100')}`}>
                          <div className={`mt-0.5 w-4 h-4 rounded shadow-sm border flex items-center justify-center transition-all ${item.completed ? 'bg-emerald-500 border-emerald-500 text-white' : (isDarkMode ? 'border-slate-600' : 'border-gray-300')}`}>
                            {item.completed && <FaCheck size={8} />}
                          </div>
                          <span className={`text-[11px] font-black leading-relaxed ${item.completed ? (isDarkMode ? 'text-emerald-400/70 line-through' : 'text-emerald-700/70 line-through') : (isDarkMode ? 'text-slate-300' : 'text-blue-700')}`}>
                            {item.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <span className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-2 text-center">STATUS</span>
                    <div className="flex justify-center">
                      <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase border tracking-widest shadow-md transition-all duration-300 ${selectedTask.status === "Completed" ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40" : "bg-emerald-50 text-emerald-600 border-emerald-200") :
                        selectedTask.status === "Under Review" ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800/40" : "bg-purple-50 text-purple-600 border-purple-200") :
                          selectedTask.status === "Revision Required" ? (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-800/40" : "bg-rose-50 text-rose-600 border-rose-100") :
                            (isDarkMode ? "bg-blue-600 text-white border-none shadow-blue-900/40" : "bg-blue-50 text-blue-600 border-blue-200")
                        }`}>
                        {selectedTask.status}
                      </span>
                    </div>
                  </div>

                  <div className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <span className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-2 text-center">DUE DATE</span>
                    <p className={`text-xs font-black text-center tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                      {new Date(selectedTask.date).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {selectedTask.feedback && (
                  <div className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-rose-950/20 border-rose-900/30' : 'bg-rose-50 border-rose-100'}`}>
                    <div className="text-rose-500 font-black mb-2 uppercase text-[9px] tracking-[0.2em] flex items-center gap-4">
                      <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(239,68,68,0.4)] animate-pulse"></span> REVIEW FEEDBACK
                    </div>
                    <p className={`font-bold italic text-xs leading-relaxed ${isDarkMode ? 'text-rose-200' : 'text-rose-700'}`}>
                      "{selectedTask.feedback}"
                    </p>
                  </div>
                )}

                {selectedTask.submissionLink && (
                  <div className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-emerald-950/20 border-emerald-900/30' : 'bg-emerald-50 border-emerald-100'}`}>
                    <div className="text-emerald-500 font-black mb-2 uppercase text-[9px] tracking-[0.2em] flex items-center gap-4">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]"></span> DELIVERABLE LINK
                    </div>
                    <a href={selectedTask.submissionLink} target="_blank" rel="noreferrer" className={`group flex items-center gap-3 text-xs font-black transition-all ${isDarkMode ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-700 hover:text-emerald-600'}`}>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all group-hover:scale-110 ${isDarkMode ? 'bg-slate-800 text-emerald-400' : 'bg-white text-emerald-600 border border-emerald-100'}`}>
                        <FaLink size={12} />
                      </div>
                      <span className="border-b-2 border-current pb-0.5">View Deliverable</span>
                    </a>
                    {selectedTask.submissionComment && (
                      <div className={`mt-3 p-6 rounded-xl border ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-emerald-100'}`}>
                        <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">SUBMISSION NOTES</p>
                        <p className={`text-[10px] leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-300' : 'text-emerald-900'}`}>{selectedTask.submissionComment}</p>
                      </div>
                    )}
                  </div>
                )}

                {selectedTask.status !== "Completed" && (
                  <div className={`space-y-4 pt-6 border-t transition-colors ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                    <div className={`flex justify-between items-center p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                      <div>
                        <span className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] block mb-0.5">UPDATE</span>
                        <span className={`text-xs font-black tracking-tighter transition-colors ${isDarkMode ? 'text-white' : 'text-blue-600'}`}>Task Progress</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="number" min="0" max="100"
                          value={selectedTask.progress || 0}
                          onChange={(e) => {
                            const val = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                            updateTaskStatus(selectedTask._id, undefined, val);
                          }}
                          className={`w-14 rounded-xl px-3 py-4.5 text-center text-xs font-black cursor-pointer outline-none transition-all shadow-lg ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-blue-900' : 'bg-white border-blue-100 text-blue-600 focus:ring-4 focus:ring-blue-50'
                            }`}
                        />
                        <span className="font-black text-blue-600 text-xs">%</span>
                      </div>
                    </div>
                    <input
                      type="range" min="0" max="100"
                      value={selectedTask.progress || 0}
                      onChange={(e) => updateTaskStatus(selectedTask._id, undefined, parseInt(e.target.value))}
                      className="w-full h-1 bg-blue-100/40 rounded-full appearance-none cursor-pointer accent-blue-600"
                    />
                  </div>
                )}

                {selectedTask.status !== "Completed" && selectedTask.status !== "Under Review" && (
                  <div className="space-y-5">
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-[0.3em] ml-2">
                      DELIVERABLE LINK (URL)
                    </label>
                    <input
                      type="text" placeholder="https://link-to-work.com/..."
                      value={selectedTask.submissionLink || ""}
                      onChange={(e) => setSelectedTask({ ...selectedTask, submissionLink: e.target.value })}
                      className={`w-full border rounded-xl px-3 py-4.5 text-xs font-black outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:bg-slate-900 focus:border-blue-900 placeholder:text-slate-700' : 'bg-white border-gray-100 text-gray-800 focus:ring-4 focus:ring-blue-50'
                        }`}
                    />
                  </div>
                )}
              </div>

              <div className={`p-4 flex flex-col gap-3 border-t transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                {selectedTask.status === "Under Review" ? (
                  <div className={`w-full py-3 rounded-xl text-center text-[9px] font-black uppercase tracking-[0.4em] text-gray-500 border shadow-lg animate-pulse transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                    UNDER REVIEW...
                  </div>
                ) : (
                  selectedTask.status !== "Completed" && (
                    <button
                      onClick={() => updateTaskStatus(selectedTask._id, "Under Review", 100, selectedTask.submissionLink, selectedTask.submissionComment)}
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 transition-all font-black text-[9px] uppercase tracking-[0.4em] text-white shadow-lg shadow-blue-900/40 active:scale-95 cursor-pointer border-none"
                    >
                      SUBMIT FOR REVIEW
                    </button>
                  )
                )}

                {/* Removed START TASK button as per request */}
                <button
                  onClick={() => {
                    setDetailsModalOpen(false);
                    setSelectedTask(null);
                  }}
                  className={`w-full py-3 rounded-xl transition-all font-black text-[9px] uppercase tracking-[0.4em] cursor-pointer active:scale-95 border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300 hover:bg-slate-800' : 'bg-white border-gray-200 text-gray-400 hover:text-gray-900 hover:bg-gray-100 shadow-sm'}`}
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Chat Modal */}
        {chatModalOpen && selectedTask && (
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-fadeIn">
            <div className={`w-full max-w-lg rounded-2xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className={`p-6 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/80'}`}>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 ${isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-900/30' : 'bg-blue-600'}`}>
                    <FaComments size={20} />
                  </div>
                  <div>
                    <h3 className={`text-base font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Task Chat</h3>
                    <p className={`text-[10px] uppercase tracking-widest font-black mt-0.5 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                      {selectedTask.title}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setChatModalOpen(false);
                    setSelectedTask(null);
                  }}
                  className={`p-6 rounded-2xl shadow-lg border transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
                >
                  <FaTimes size={18} />
                </button>
              </div>
              <div className={`p-4 min-h-[450px] transition-colors ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
                <UniversalComments
                  type="task"
                  id={selectedTask._id}
                  user={user}
                />
              </div>
            </div>
          </div>
        )}
        {/* Submission Link Modal */}
        {submitModalOpen && activeTask && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-fadeIn">
            <div className={`rounded-2xl shadow-2xl max-w-xl w-full p-6 animate-zoomIn border transition-all duration-500 overflow-hidden flex flex-col max-h-[90vh] ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className="text-center overflow-y-auto custom-scrollbar flex-1">
                <h2 className={`text-base font-black tracking-tighter mb-2 leading-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}><span className="text-base drop-shadow-sm">🚀</span>Submit Task for Review?</h2>
                <p className={`mb-6 text-xs font-medium leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  Provide a link to your work for review.
                </p>

                <div className="space-y-4 text-left">
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-gray-500 uppercase tracking-[0.3em] ml-2 block">
                      DELIVERABLE LINK (URL)
                    </label>
                    <input
                      type="text"
                      placeholder="https://link-to-work.com/..."
                      value={submissionLink}
                      onChange={(e) => setSubmissionLink(e.target.value)}
                      className={`w-full border rounded-xl px-4 py-3 text-xs font-black outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:bg-slate-950 focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-gray-500 uppercase tracking-[0.3em] ml-2 block">
                      SUBMISSION NOTES (OPTIONAL)
                    </label>
                    <textarea
                      placeholder="Provide any additional context..."
                      value={submissionComment}
                      onChange={(e) => setSubmissionComment(e.target.value)}
                      rows="4"
                      className={`w-full border rounded-xl px-4 py-3 text-xs font-black outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:bg-slate-950 focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-100'}`}
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100 dark:border-slate-800">
                <button
                  onClick={() => stopTaskTimer(activeTask._id, "Complete", submissionLink, submissionComment)}
                  className="flex-1 py-3 rounded-[16px] bg-blue-600 hover:bg-blue-700 transition-all font-black text-[9px] uppercase tracking-[0.2em] text-white shadow-2xl shadow-blue-900/40 active:scale-95 cursor-pointer border-none"
                >
                  SUBMIT FOR REVIEW
                </button>
                <button
                  onClick={() => setSubmitModalOpen(false)}
                  className={`flex-1 py-3 rounded-[16px] transition-all font-black text-[9px] uppercase tracking-[0.2em] cursor-pointer active:scale-95 border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300 shadow-lg' : 'bg-white border-gray-200 text-gray-400 hover:text-gray-900 hover:bg-gray-100 shadow-sm'}`}
                >
                  BACK
                </button>
              </div>
            </div>
          </div>
        )}

        {/* New Task Notification Modal (Queue Based) */}
        {taskQueue.length > 0 && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
            <div className={`rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-zoomIn border transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}>
              <div className="text-center">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-8 border-2 transition-all duration-500 hover:scale-110 active:rotate-12 ${isDarkMode ? 'bg-blue-900/20 border-blue-900/30' : 'bg-blue-50 border-blue-100 shadow-xl shadow-blue-900/5'}`}>
                  <span className="text-base animate-bounce">🎯</span>
                </div>
                <h2 className={`text-[10px] font-black text-blue-500 uppercase tracking-[0.4em] mb-4`}>New Objective Assigned</h2>
                <h3 className={`text-xs font-black tracking-tighter mb-6 leading-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                  {taskQueue[0].title}
                </h3>
                <p className={`mb-10 text-xs font-medium leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  {taskQueue[0].description ? `"${taskQueue[0].description.substring(0, 100)}${taskQueue[0].description.length > 100 ? '...' : ''}"` : "A new task has been assigned to you. Prepare to execute."}
                </p>
                <div className="flex flex-col gap-4">
                  <button
                    onClick={() => {
                      const firstTask = taskQueue[0];
                      setTaskQueue((prev) => prev.slice(1));
                      setSelectedTask(firstTask);
                      setDetailsModalOpen(true);
                    }}
                    className="w-full py-4.5.5 rounded-xl bg-blue-600 hover:bg-blue-700 transition-all font-black text-[10px] uppercase tracking-[0.4em] text-white shadow-2xl shadow-blue-900/40 active:scale-95 cursor-pointer border-none"
                  >
                    VIEW DETAILS
                  </button>
                  <button
                    onClick={() => setTaskQueue((prev) => prev.slice(1))}
                    className={`w-full py-4.5.5 rounded-xl transition-all font-black text-[10px] uppercase tracking-[0.4em] cursor-pointer active:scale-95 border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300' : 'bg-white border-gray-200 text-gray-400 hover:text-gray-900 shadow-sm'}`}
                  >
                    DISMISS {taskQueue.length > 1 ? `(${taskQueue.length - 1} MORE)` : ''}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Availability Request Status Modal */}
        {availabilityModalOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
            <div className={`rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center border transition-all duration-500 animate-zoomIn ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}>
              <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-blue-500/20 rotate-6 transform transition-hover hover:rotate-0 duration-500">
                <span className="text-base">🎯</span>
              </div>
              <h2 className={`text-xs font-black mb-4 tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                Availability Signal Sent
              </h2>
              <div className={`p-4 rounded-3xl border mb-6 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-gray-100 shadow-inner'}`}>
                <p className={`text-[10px] font-bold leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  "I dont have Task to do so i am waiting for my new Assignment."
                </p>
              </div>
              <p className={`text-[10px] font-black uppercase tracking-[0.2em] mb-8 leading-relaxed ${isDarkMode ? 'text-emerald-400/80' : 'text-emerald-600/80'}`}>
                Your request has been auto-approved. <br /> Admins have been notified!
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => setAvailabilityModalOpen(false)}
                  className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-[10px] uppercase tracking-[0.3em] transition-all shadow-xl shadow-blue-900/20 active:scale-95 border-none cursor-pointer"
                >
                  GOT IT
                </button>
                <button
                  onClick={handleRevertAvailability}
                  className={`w-full py-3 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] transition-all active:scale-95 border cursor-pointer ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
                >
                  REVERT / CANCEL
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal */}
        {confirmModalOpen && (
          <div className="fixed inset-0 z-[160] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
            <div className={`rounded-2xl shadow-2xl max-w-sm w-full p-6 animate-zoomIn border transition-all duration-500 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"}`}>
              <div className="text-center">
                <div className="w-14 h-14 bg-amber-500/10 rounded-xl flex items-center justify-center mx-auto mb-6 border-2 border-amber-500/20">
                  <span className="text-xs animate-pulse">📢</span>
                </div>
                <h3 className={`text-base font-black tracking-tighter mb-4 leading-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                  Signal Availability?
                </h3>
                <p className={`mb-8 text-xs font-medium leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  "Are you really have no task right now you want to notify the head that you are not working currently?"
                </p>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={onConfirmAvailability}
                    className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 transition-all font-black text-[10px] uppercase tracking-[0.3em] text-white shadow-xl shadow-emerald-900/20 active:scale-95 cursor-pointer border-none"
                  >
                    YES, NOTIFY NOW
                  </button>
                  <button
                    onClick={() => setConfirmModalOpen(false)}
                    className={`w-full py-3 rounded-2xl transition-all font-black text-[10px] uppercase tracking-[0.3em] cursor-pointer active:scale-95 border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300' : 'bg-white border-gray-200 text-gray-400 hover:text-gray-900'}`}
                  >
                    NO, DISMISS
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Self-Assign Task Modal */}
        {isSelfAssignModalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className={`w-full max-w-2xl rounded-3xl shadow-2xl border flex flex-col overflow-hidden animate-in zoom-in-95 duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100'}`}>
              <div className={`p-6 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                <div>
                  <h3 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Self-Assign Task</h3>
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mt-0.5">Request Approval for Internal Directive</p>
                </div>
                <button onClick={() => setIsSelfAssignModalOpen(false)} className="text-gray-500 hover:text-rose-500 transition-colors bg-transparent border-none cursor-pointer p-2">
                  <FaTimes size={20} />
                </button>
              </div>

              <form onSubmit={handleSelfAssign} className="p-8 space-y-6 overflow-y-auto max-h-[80vh]">
                <div className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-blue-950/10 border-blue-900/30' : 'bg-blue-50/50 border-blue-100/50'}`}>
                  <label className="text-[9px] uppercase tracking-[0.2em] font-black text-blue-400 mb-1 block">Assigned To</label>
                  <p className={`font-black tracking-tight ${isDarkMode ? 'text-slate-100' : 'text-slate-800'}`}>{user?.fullName}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Task Title</label>
                    <input
                      type="text"
                      required
                      value={selfAssignTitle}
                      onChange={(e) => setSelfAssignTitle(e.target.value)}
                      className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                      placeholder="High-level objectives..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Due Date & Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={selfAssignDate}
                      onChange={(e) => setSelfAssignDate(e.target.value)}
                      className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Client</label>
                    <select
                      required
                      value={selfAssignClient}
                      onChange={(e) => {
                        setSelfAssignClient(e.target.value);
                        setSelfAssignProject("");
                        setSelfAssignMilestone("");
                      }}
                      className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    >
                      <option value="">Choose Client...</option>
                      {clients.map(c => (
                        <option key={c._id} value={c._id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Project</label>
                    <select
                      value={selfAssignProject}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setSelfAssignProject(pid);
                        if (pid) {
                          const proj = projects.find(p => p._id === pid);
                          if (proj && proj.client) {
                            setSelfAssignClient(proj.client._id || proj.client);
                          }
                        }
                      }}
                      className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    >
                      <option value="">General / Internal</option>
                      {selfAssignClient ?
                        projects.filter(p => (p.client?._id || p.client)?.toString() === selfAssignClient?.toString()).map(p => (
                          <option key={p._id} value={p._id}>{p.name}</option>
                        ))
                        : projects.map(p => (
                          <option key={p._id} value={p._id}>{p.name}</option>
                        ))
                      }
                    </select>
                  </div>
                </div>

                {selfAssignProject && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Milestone</label>
                      <select
                        required
                        value={selfAssignMilestone}
                        onChange={(e) => setSelfAssignMilestone(e.target.value)}
                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                      >
                        <option value="">Choose Milestone...</option>
                        {projects.find(p => p._id === selfAssignProject)?.milestones?.map(m => (
                          <option key={m._id} value={m._id}>{m.title}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Weightage (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={selfAssignWeightage}
                        onChange={(e) => setSelfAssignWeightage(Number(e.target.value))}
                        className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                        placeholder="0-100"
                      />
                    </div>
                  </div>
                )}

                {!selfAssignProject && (
                  <div className="space-y-1.5">
                    <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Weightage (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={selfAssignWeightage}
                      onChange={(e) => setSelfAssignWeightage(Number(e.target.value))}
                      className={`w-full px-4 py-3 rounded-xl border outline-none font-bold transition-all focus:ring-2 focus:ring-blue-500 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                      placeholder="0-100"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Description</label>
                  <textarea
                    value={selfAssignDesc}
                    onChange={(e) => setSelfAssignDesc(e.target.value)}
                    rows={2}
                    className={`w-full px-4 py-3 rounded-xl border outline-none text-sm transition-all focus:ring-2 focus:ring-blue-500 min-h-[80px] ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                    placeholder="Enter detailed directives..."
                  />
                </div>

                <div className="space-y-3 pt-2">
                  <label className={`text-sm font-semibold flex items-center justify-between ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                    Sub-Tasks (Bullet Points)
                    <button type="button" onClick={() => setSelfAssignChecklist([...selfAssignChecklist, ''])} className="text-blue-500 hover:text-blue-600 transition-colors">
                      <FaPlus size={14} />
                    </button>
                  </label>
                  {selfAssignChecklist.map((bullet, idx) => (
                    <div key={idx} className="flex gap-2 animate-in slide-in-from-left duration-300" style={{ animationDelay: `${idx * 50}ms` }}>
                      <input
                        type="text" placeholder={`Task detail ${idx + 1}...`}
                        className={`flex-grow px-4 py-2 rounded-xl border outline-none text-sm ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                        value={bullet} onChange={(e) => {
                          const newBullets = [...selfAssignChecklist];
                          newBullets[idx] = e.target.value;
                          setSelfAssignChecklist(newBullets);
                        }}
                      />
                      <button type="button" onClick={() => setSelfAssignChecklist(selfAssignChecklist.filter((_, i) => i !== idx))} className="text-red-400 hover:text-red-500 p-2">
                        <FaTrash size={14} />
                      </button>
                    </div>
                  ))}
                  {selfAssignChecklist.length === 0 && (
                    <p className={`text-[10px] italic ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>No sub-tasks added yet.</p>
                  )}
                </div>

                <div className="flex gap-4 pt-4">
                  <button type="button" onClick={() => setIsSelfAssignModalOpen(false)} className={`flex-1 px-6 py-3 font-bold rounded-2xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                    Cancel
                  </button>
                  <button type="submit" className="flex-1 px-6 py-3 bg-blue-600 text-white font-bold rounded-2xl hover:bg-blue-700 shadow-lg shadow-blue-900/20 active:scale-95 transition-all">
                    Send Request
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
