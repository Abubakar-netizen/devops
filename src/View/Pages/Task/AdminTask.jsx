import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import PermissionGate from "../../../component/Auth/PermissionGate";
import {
  FaTasks,
  FaPlus,
  FaCalendarCheck,
  FaUser,
  FaProjectDiagram,
  FaComments,
  FaTimes,
  FaInfoCircle,
  FaLink,
  FaEdit,
  FaTrash,
  FaCheck,
  FaFileCsv,
} from "react-icons/fa";
import CountdownTimer from "../../Components/CountdownTimer";
import TaskComments from "../../Components/TaskComments";
import UniversalComments from "../../Components/UniversalComments";
import TaskCSVModal from "./TaskCSVModal";
import { socket } from "../../../socket";
import { getOverdueString, formatDateConsistent } from "../../../utils/dateHelpers";

const initialNewTaskState = {
  employeeIds: [],
  projectId: "",
  client: "",
  milestoneId: "",
  weightage: 0,
  title: "",
  dueDate: "",
  description: "",
  checklist: [],
};

const AdminTask = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const autoOpenRef = useRef(null);
  const selectedEmployeeIdRef = useRef(null);
  const selectedTaskIdRef = useRef(null);

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [reassignReason, setReassignReason] = useState("");
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  const [employees, setEmployees] = useState([]);
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const tasksPerPage = 20;

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedEmployee?.id]);
  const [manualTask, setManualTask] = useState({
    employeeIds: [],
    projectId: "",
    milestoneId: "",
    weightage: 0,
    title: "",
    description: "",
    date: new Date().toISOString().slice(0, 16),
    assignDate: new Date().toISOString().slice(0, 16),
    assignedBy: "", // Will be set in useEffect once user is available
    client: "",
    hours: 0,
    minutes: 0,
    checklist: []
  });

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkData, setBulkData] = useState({
    employeeIds: [],
    clientAssignments: [{ client: "", title: "" }],
    description: "",
    dueDate: new Date().toISOString().slice(0, 16),
    weightage: 0,
  });

  useEffect(() => {
    if (user?._id && !manualTask.assignedBy) {
      setManualTask(prev => ({ ...prev, assignedBy: user._id }));
    }
  }, [user]);
  const [checklistInput, setChecklistInput] = useState("");
  const [checklistDays, setChecklistDays] = useState(1);
  const [editChecklistInput, setEditChecklistInput] = useState("");
  const [editChecklistDays, setEditChecklistDays] = useState(1);
  const [manualChecklistInput, setManualChecklistInput] = useState("");

  // State for editing individual checklist items
  const [editingChecklistIndex, setEditingChecklistIndex] = useState(null);
  const [editingChecklistText, setEditingChecklistText] = useState("");
  const [editingChecklistType, setEditingChecklistType] = useState(null); // 'new' or 'edit'

  // Keep refs in sync with state
  useEffect(() => {
    selectedEmployeeIdRef.current = selectedEmployee?.id;
  }, [selectedEmployee]);

  useEffect(() => {
    selectedTaskIdRef.current = selectedTask?._id;
  }, [selectedTask]);



  const fetchData = React.useCallback(async () => {
    try {
      const [empRes, projRes, clientRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/employees?userId=${user._id}&module=tasks`),
        axios.get(`${API_BASE_URL}/projects?userId=${user._id}`),
        axios.get(`${API_BASE_URL}/clients`),
      ]);

      const employeesData = empRes.data.filter(emp =>
        emp.role !== 'admin' &&
        emp.role !== 'superadmin'
      );
      setProjects(projRes.data);
      setClients(clientRes.data);

      const allTasksRes = await axios.get(`${API_BASE_URL}/tasks/all/active?userId=${user._id}`);
      const allTasks = allTasksRes.data || [];

      const employeesWithTasks = employeesData.map((emp) => {
        const empTasks = allTasks.filter(t => 
          (t.employee?._id || t.employee) === emp._id || 
          (t.employees && t.employees.some(e => (e._id || e) === emp._id))
        ).sort((a, b) => {
          const dateA = a.date ? new Date(a.date).getTime() : new Date(a.createdAt).getTime();
          const dateB = b.date ? new Date(b.date).getTime() : new Date(b.createdAt).getTime();
          return dateB - dateA;
        });
        return {
          ...emp,
          id: emp._id,
          name: emp.fullName,
          tasks: empTasks.map((t) => ({
            ...t,
            dueDate: formatDateConsistent(t.date),
          })),
        };
      });

      setEmployees(employeesWithTasks);

      // Use Ref to get current selection without dependency
      if (selectedEmployeeIdRef.current) {
        const updatedEmp = employeesWithTasks.find(
          (e) => e.id === selectedEmployeeIdRef.current
        );
        // Only update if data actually changed
        if (updatedEmp) {
          setSelectedEmployee(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(updatedEmp)) {
              return updatedEmp;
            }
            return prev;
          });
        }
      }

      if (selectedTaskIdRef.current) {
        const allTasks = employeesWithTasks.flatMap((e) => e.tasks);
        const updatedTask = allTasks.find((t) => t._id === selectedTaskIdRef.current);

        if (updatedTask) {
          setSelectedTask(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(updatedTask)) {
              return updatedTask;
            }
            return prev;
          });
        }
      }

      setLoading(false);
    } catch (err) {
      console.error("Error fetching admin data:", err);
      setLoading(false);
    }
  }, []); // Dependencies removed to prevent loop

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Relaxed interval

    const onNotification = () => fetchData();
    const onTaskUpdate = () => fetchData();

    socket.on("task_notification", onNotification);
    socket.on("task_update", onTaskUpdate);

    return () => {
      clearInterval(interval);
      socket.off("task_notification", onNotification);
      socket.off("task_update", onTaskUpdate);
    };
  }, [fetchData]); // Run once on mount and when fetchData changes (which is now never)

  // Handle auto-open task from notification or query param
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const action = params.get("action");
    const clientId = params.get("clientId");

    if (action === "assign") {
      setAssignModalOpen(true);
      if (clientId) {
        setNewTask(prev => ({ ...prev, client: clientId }));
      }
      // Clear the param properly via navigate to update useLocation hook
      navigate(
        { pathname: location.pathname, search: '' },
        { replace: true, state: location.state }
      );
    }

    if (employees.length > 0 && location.state?.taskId) {
      const taskId = location.state.taskId;

      if (autoOpenRef.current === taskId) return;

      let foundEmp = null;
      let foundTask = null;

      employees.forEach((emp) => {
        const task = emp.tasks.find((t) => t._id === taskId);
        if (task) {
          foundEmp = emp;
          foundTask = task;
        }
      });

      if (foundEmp && foundTask) {
        autoOpenRef.current = taskId;
        setSelectedEmployee(foundEmp);
        setSelectedTask(foundTask);
        setAuditModalOpen(true);

        // Clear location state properly via navigate to avoid re-opening on state changes
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [employees, location.state, location.search, location.pathname, navigate]);

  const [newTask, setNewTask] = useState(initialNewTaskState);

  // Filter employee selection when milestone changes to ensure only valid employees remain selected
  useEffect(() => {
    if (newTask.projectId && newTask.milestoneId) {
      const selectedProject = projects.find(p => p._id === newTask.projectId);
      const selectedMilestone = selectedProject?.milestones?.find(m => m._id === newTask.milestoneId);
      const milestoneDeptId = selectedMilestone?.departmentId;

      if (milestoneDeptId) {
        setNewTask(prev => {
          const validEmployeeIds = prev.employeeIds.filter(empId => {
            const emp = employees.find(e => e.id === empId);
            const empDeptId = emp?.department?._id || emp?.department;
            // Allow if employee has no department (optional) or if it matches
            return !empDeptId || empDeptId.toString() === milestoneDeptId.toString();
          });

          if (validEmployeeIds.length !== prev.employeeIds.length) {
            return { ...prev, employeeIds: validEmployeeIds };
          }
          return prev;
        });
      }
    }
  }, [newTask.milestoneId, newTask.projectId, projects, employees]);

  // Reset form when modal closes
  useEffect(() => {
    if (!assignModalOpen) {
      setNewTask(initialNewTaskState);
      setChecklistInput("");
    }
  }, [assignModalOpen]);

  const toggleEmployee = (id) => {
    setNewTask(prev => ({
      ...prev,
      employeeIds: prev.employeeIds.includes(id)
        ? prev.employeeIds.filter(eid => eid !== id)
        : [...prev.employeeIds, id]
    }));
  };

  const toggleManualEmployee = (id) => {
    setManualTask(prev => ({
      ...prev,
      employeeIds: prev.employeeIds.includes(id)
        ? prev.employeeIds.filter(eid => eid !== id)
        : [...prev.employeeIds, id]
    }));
  };

  const getPendingTask = (tasks) => tasks.find((t) => t.status !== "Completed");
  const getPendingCount = (tasks) =>
    tasks.filter((t) => t.status !== "Completed").length;

  const getStatusStyle = (status) => {
    switch (status) {
      case "Completed":
        return isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-900/40" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
      case "In Progress":
        return isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-900/40" : "bg-blue-500/10 text-blue-400 border border-blue-500/20";
      case "Under Review":
        return isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-900/40" : "bg-purple-500/10 text-purple-400 border border-purple-500/20";
      case "Revision Required":
        return isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-900/40" : "bg-rose-500/10 text-rose-400 border border-rose-500/20";
      case "Late Submission":
        return isDarkMode ? "bg-orange-900/20 text-orange-400 border-orange-900/40" : "bg-orange-500/10 text-orange-400 border border-orange-500/20";
      default:
        return isDarkMode ? "bg-slate-800 text-slate-500 border-slate-700" : "bg-slate-500/10 text-slate-400 border border-slate-500/20";
    }
  };

  const handleAddTask = async () => {
    // Validation
    if (newTask.employeeIds.length === 0) {
      showToast("Please assign at least one employee.", "warning");
      return;
    }
    if (!newTask.title || !newTask.dueDate || !newTask.description) {
      showToast("Please fill all required fields (Title, Deadline, Description).", "warning");
      return;
    }
    if (!newTask.checklist || newTask.checklist.length === 0) {
      showToast("Please add at least one bullet point (checklist item) to the task.", "warning");
      return;
    }
    if (newTask.projectId && !newTask.milestoneId) {
      showToast("Please select a milestone for this project task.", "warning");
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/tasks`, {
        employeeIds: newTask.employeeIds,
        projectId: newTask.projectId,
        client: newTask.client || undefined,
        milestoneId: newTask.milestoneId || undefined,
        weightage: newTask.weightage || 0,
        assignedBy: user?._id,
        title: newTask.title,
        description: newTask.description,
        date: newTask.dueDate ? new Date(newTask.dueDate).toISOString() : undefined,
        checklist: newTask.checklist,
        isPool: newTask.isPool,
        poolType: newTask.poolType,
        isTemplate: newTask.isPool, // If it's a pool task, it's initially a template
      });

      await fetchData();
      setAssignModalOpen(false);
      // State reset handled by useEffect on assignModalOpen change
      showToast("Directive deployed to selected personnel!", "success");
    } catch (err) {
      console.error("Error adding task:", err.response?.data?.message || err.message);
      showToast(err.response?.data?.message || "Failed to deploy directive.", "error");
    }
  };

  const addBulkRow = () => {
    setBulkData(prev => ({
      ...prev,
      clientAssignments: [...prev.clientAssignments, { client: '', title: '' }]
    }));
  };

  const removeBulkRow = (index) => {
    setBulkData(prev => ({
      ...prev,
      clientAssignments: prev.clientAssignments.filter((_, i) => i !== index)
    }));
  };

  const updateBulkRow = (index, field, value) => {
    setBulkData(prev => {
      const newAssignments = [...prev.clientAssignments];
      newAssignments[index][field] = value;
      return { ...prev, clientAssignments: newAssignments };
    });
  };

  const toggleBulkEmployee = (id) => {
    setBulkData(prev => ({
      ...prev,
      employeeIds: prev.employeeIds.includes(id)
        ? prev.employeeIds.filter(eid => eid !== id)
        : [...prev.employeeIds, id]
    }));
  };

  const handleBulkSubmit = async () => {
    const validAssignments = bulkData.clientAssignments.filter(a => a.client && a.title);
    if (bulkData.employeeIds.length === 0 || validAssignments.length === 0) {
      showToast("Please select employees and provide valid client assignments.", "error");
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/tasks/bulk`, {
        ...bulkData,
        dueDate: bulkData.dueDate ? new Date(bulkData.dueDate).toISOString() : undefined,
        assignments: validAssignments,
        assignedBy: user._id,
        assignedByName: user.fullName
      });
      showToast("Bulk tasks deployed successfully!", "success");
      setBulkModalOpen(false);
      setBulkData({
        employeeIds: [],
        clientAssignments: [{ client: "", title: "" }],
        description: "",
        dueDate: new Date().toISOString().slice(0, 16),
        weightage: 0,
      });
      fetchData();
    } catch (err) {
      console.error("Error deploying bulk tasks:", err);
      showToast(err.response?.data?.message || "Failed to deploy bulk tasks.", "error");
    }
  };

  const handleManualSubmit = async () => {
    if (manualTask.employeeIds.length === 0 || !manualTask.title || (!manualTask.hours && !manualTask.minutes) || !manualTask.date) {
      showToast("Please fill all required fields including work duration and assign at least one employee.", "warning");
      return;
    }

    const totalSeconds = (parseInt(manualTask.hours || 0) * 3600) + (parseInt(manualTask.minutes || 0) * 60);

    // Find assignedByName if assignedBy is an employee
    const assignedEmp = employees.find(e => e.id === manualTask.assignedBy);
    const assignedByName = assignedEmp ? assignedEmp.name : (manualTask.assignedBy === user?._id ? user?.fullName : "Admin");

    try {
      await axios.post(`${API_BASE_URL}/tasks/manual`, {
        ...manualTask,
        date: manualTask.date ? new Date(manualTask.date).toISOString() : undefined,
        assignDate: manualTask.assignDate ? new Date(manualTask.assignDate).toISOString() : undefined,
        employeeId: manualTask.employeeIds, // send as array, backend handles it
        totalWorkedSeconds: totalSeconds,
        assignedBy: manualTask.assignedBy || user?._id,
        assignedByName: assignedByName
      });

      showToast("Manual task recorded and archived!", "success");
      setManualModalOpen(false);
      setManualTask({
        employeeIds: [],
        projectId: "",
        milestoneId: "",
        weightage: 0,
        title: "",
        description: "",
        date: new Date().toISOString().slice(0, 16),
        assignDate: new Date().toISOString().slice(0, 16),
        assignedBy: user?._id || "",
        hours: 0,
        minutes: 0,
        checklist: [],
        client: ""
      });
      fetchData();
    } catch (err) {
      console.error("Error adding manual task:", err);
      showToast(err.response?.data?.message || "Failed to record manual task.", "error");
    }
  };



  const handleReview = async (action) => {
    if (action === "reject" && !reviewFeedback) {
      showToast("Please provide feedback for changes.", "warning");
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/tasks/${selectedTask._id}/review`, {
        action,
        feedback: reviewFeedback,
        userId: user._id,
        userName: user.fullName,
      });

      await fetchData();
      setReviewFeedback("");
      if (action === "approve") setSelectedTask(null);
      showToast(
        `Task ${action === "approve" ? "approved" : "rejected"} successfully!`,
        "success"
      );
    } catch (err) {
      console.error("Error during review:", err);
      showToast("Failed to process review.", "error");
    }
  };

  const handleReassign = async () => {
    if (!reassignReason) {
      showToast("Please provide a reason for reassignment.", "warning");
      return;
    }

    try {
      await axios.post(`${API_BASE_URL}/tasks/${selectedTask._id}/review`, {
        action: "reassign",
        feedback: reassignReason,
        userId: user._id,
      });

      await fetchData();
      setReassignReason("");
      setReassignModalOpen(false);
      setAuditModalOpen(false);
      setSelectedTask(null);
      showToast("Directive reassigned to personnel for corrections.", "success");
    } catch (err) {
      console.error("Error reassigning task:", err);
      showToast("Failed to reassign task.", "error");
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/tasks/${taskId}`);
      showToast("Task deleted successfully", "success");
      fetchData();
    } catch (err) {
      console.error("Error deleting task:", err);
      showToast("Failed to delete task", "error");
    }
  };

  const handleEditTask = async () => {
    try {
      const totalSeconds = (parseInt(editingTask.hours || 0) * 3600) + (parseInt(editingTask.minutes || 0) * 60);
      await axios.patch(`${API_BASE_URL}/tasks/admin/${editingTask._id}`, {
        title: editingTask.title,
        description: editingTask.description,
        date: editingTask.date ? new Date(editingTask.date).toISOString() : undefined,
        projectId: editingTask.project,
        client: editingTask.client,
        milestoneId: editingTask.milestoneId || undefined,
        weightage: editingTask.weightage || 0,
        checklist: editingTask.checklist,
        employeeIds: editingTask.employees,
        totalWorkedSeconds: totalSeconds,
        isPool: editingTask.isPool,
        poolType: editingTask.poolType,
        isTemplate: editingTask.isTemplate,
      });
      showToast("Task updated successfully", "success");
      setEditModalOpen(false);
      setEditingTask(null);
      fetchData();
    } catch (err) {
      console.error("Error updating task:", err);
      showToast("Failed to update task", "error");
    }
  };

  const addChecklistItem = (type) => {
    if (type === 'new') {
      if (!checklistInput.trim()) return;
      setNewTask({
        ...newTask,
        checklist: [...newTask.checklist, {
          text: checklistInput.trim(),
          completed: false
        }]
      });
      setChecklistInput("");
      setChecklistDays(1);
    } else if (type === 'manual') {
      if (!manualChecklistInput.trim()) return;
      setManualTask({
        ...manualTask,
        checklist: [...(manualTask.checklist || []), { text: manualChecklistInput.trim(), completed: true }]
      });
      setManualChecklistInput("");
    } else {
      if (!editChecklistInput.trim()) return;
      setEditingTask({
        ...editingTask,
        checklist: [...(editingTask.checklist || []), {
          text: editChecklistInput.trim(),
          completed: false
        }]
      });
      setEditChecklistInput("");
      setEditChecklistDays(1);
    }
  };

  const removeChecklistItem = (index, type) => {
    if (type === 'new') {
      setNewTask({
        ...newTask,
        checklist: newTask.checklist.filter((_, i) => i !== index)
      });
    } else if (type === 'manual') {
      setManualTask({
        ...manualTask,
        checklist: manualTask.checklist.filter((_, i) => i !== index)
      });
    } else {
      setEditingTask({
        ...editingTask,
        checklist: editingTask.checklist.filter((_, i) => i !== index)
      });
    }
  };

  const startEditingChecklistItem = (index, type, text) => {
    setEditingChecklistIndex(index);
    setEditingChecklistType(type);
    setEditingChecklistText(text);
  };

  const saveEditingChecklistItem = () => {
    if (!editingChecklistText.trim()) return;

    if (editingChecklistType === 'new') {
      const updatedChecklist = [...newTask.checklist];
      updatedChecklist[editingChecklistIndex].text = editingChecklistText.trim();
      setNewTask({ ...newTask, checklist: updatedChecklist });
    } else {
      const updatedChecklist = [...editingTask.checklist];
      updatedChecklist[editingChecklistIndex].text = editingChecklistText.trim();
      setEditingTask({ ...editingTask, checklist: updatedChecklist });
    }

    cancelEditingChecklistItem();
  };

  const cancelEditingChecklistItem = () => {
    setEditingChecklistIndex(null);
    setEditingChecklistType(null);
    setEditingChecklistText("");
  };

  if (loading)
    return (
      <div className="p-6 text-center text-blue-600 font-bold">
        Loading Tasks...
      </div>
    );

  return (
    <div className={`p-4 min-h-screen transition-all duration-500 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      <div className={`mb-6 flex flex-col md:flex-row items-start md:items-center justify-between border-b pb-6 gap-6 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
        <div>
          <h1 className={`text-xl font-semibold tracking-tight mb-2 ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
            Task Management Center
          </h1>
          <p className={`font-normal italic ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
            Project Tasks & Performance
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 w-full md:w-auto md:flex md:gap-2.5 mt-4 md:mt-0">
          <PermissionGate permissions={["tasks:manual_entry"]}>
            <button
              onClick={() => setManualModalOpen(true)}
              className={`flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-3 px-2 md:px-5 py-3 rounded-xl font-semibold uppercase text-[9px] md:text-xs tracking-wide md:tracking-[0.15em] text-center transition-all active:scale-95 cursor-pointer shadow-2xl ${isDarkMode ? 'bg-slate-800 text-amber-500 border border-amber-900/30 hover:bg-slate-700' : 'bg-white text-amber-600 border border-amber-100 hover:bg-amber-50'}`}
            >
              <FaPlus size={10} className="md:w-3 md:h-3" /> 
              <span>Manual<span className="hidden md:inline"> Entry</span></span>
            </button>
          </PermissionGate>
          <PermissionGate permissions={["tasks:bulk_deploy"]}>
            <button
              onClick={() => setBulkModalOpen(true)}
              className={`flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-3 px-2 md:px-5 py-3 rounded-xl font-semibold uppercase text-[9px] md:text-xs tracking-wide md:tracking-[0.15em] text-center transition-all active:scale-95 cursor-pointer shadow-2xl ${isDarkMode ? 'bg-slate-800 text-purple-500 border border-purple-900/30 hover:bg-slate-700' : 'bg-white text-purple-600 border border-purple-100 hover:bg-purple-50'}`}
            >
              <FaPlus size={10} className="md:w-3 md:h-3" /> 
              <span>Bulk<span className="hidden md:inline"> Deploy</span></span>
            </button>
          </PermissionGate>
          {(user?.role === 'admin' || user?.role === 'superadmin' || user?.designation?.toLowerCase().includes('admin')) && (
            <button
              onClick={() => setCsvModalOpen(true)}
              className={`flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-3 px-2 md:px-5 py-3 rounded-xl font-semibold uppercase text-[9px] md:text-xs tracking-wide md:tracking-[0.15em] text-center transition-all active:scale-95 cursor-pointer shadow-2xl ${isDarkMode ? 'bg-slate-800 text-indigo-500 border border-indigo-900/30 hover:bg-slate-700' : 'bg-white text-indigo-600 border border-indigo-100 hover:bg-indigo-50'}`}
            >
              <FaFileCsv size={10} className="md:w-3 md:h-3" /> 
              <span>Import<span className="hidden md:inline"> CSV</span></span>
            </button>
          )}
          <PermissionGate permissions={["tasks:assign_task"]}>
            <button
              onClick={() => setAssignModalOpen(true)}
              className={`flex flex-col md:flex-row items-center justify-center gap-1.5 md:gap-3 px-2 md:px-5 py-3 rounded-xl font-semibold uppercase text-[9px] md:text-xs tracking-wide md:tracking-[0.15em] text-center transition-all active:scale-95 cursor-pointer shadow-2xl ${isDarkMode ? 'bg-blue-600 text-white shadow-blue-500/20 hover:bg-blue-500' : 'bg-blue-600 text-white shadow-blue-900/10 hover:bg-blue-700'}`}
            >
              <FaPlus size={10} className="md:w-3 md:h-3" /> 
              <span>Assign<span className="hidden md:inline"> Task</span></span>
            </button>
          </PermissionGate>
        </div>
      </div>

      <div className={`rounded-[22px] shadow-2xl border transition-all duration-500 overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-slate-50 text-slate-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} uppercase text-[9px] tracking-[0.2em] font-black`}>
              <tr>
                <th className="px-4 py-5 text-center">ID</th>
                <th className="px-4 py-5 text-left">EMPLOYEE NAME</th>
                <th className="px-4 py-5 text-center">DEPARTMENT</th>
                <th className="px-4 py-5 text-center">Due Date</th>
                <th className="px-4 py-5 text-center">TASKS</th>
                <th className="px-4 py-5 text-center">ACTIONS</th>
              </tr>
            </thead>

          <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
            {employees.map((emp, idx) => {
              const pendingTask = getPendingTask(emp.tasks);
              const pendingCount = getPendingCount(emp.tasks);

              return (
                <tr
                  key={emp.id}
                  onClick={() => setSelectedEmployee(emp)}
                  className={`cursor-pointer transition-all duration-300 ${isDarkMode ? 'hover:bg-blue-900/10' : 'hover:bg-blue-50/50'}`}
                >
                  <td className="px-4 py-5 text-center font-black text-blue-500 font-mono text-[10px]">
                    {(idx + 1).toString().padStart(2, '0')}
                  </td>
                  <td className="px-4 py-5">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[9px] font-black shadow-lg transition-transform group-hover:scale-110 ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border border-blue-900/30' : 'bg-blue-50 text-blue-600'}`}>
                        {emp.name.charAt(0)}
                      </div>
                      <div>
                        <div className={`font-black tracking-tight text-xs ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{emp.name}</div>
                        <div className="text-[8px] text-slate-400 font-black uppercase tracking-widest mt-0.5">
                          {emp.designation}
                        </div>
                      </div>
                      {emp.tasks.some((t) => t.unreadAdmin) && (
                        <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.6)] ml-2"></div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-5 text-center">
                    <span className={`px-2 py-0.5 rounded-lg text-[8px] font-black uppercase tracking-widest border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-gray-100 border-gray-200 text-gray-500'}`}>
                      {emp.department?.name || emp.department || "N/A"}
                    </span>
                  </td>
                  <td className="px-4 py-5 text-center font-bold text-slate-500 font-mono text-[10px]">
                    {pendingTask ? pendingTask.dueDate : "---"}
                  </td>
                  <td className="px-4 py-5 text-center">
                    {pendingCount > 0 ? (
                      <span className={`px-3 py-1 rounded-full text-[8.5px] font-black uppercase tracking-[0.1em] border shadow-sm ${isDarkMode ? 'bg-amber-900/20 text-amber-400 border-amber-800/40' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                        {pendingCount} ACTIVE {pendingCount === 1 ? 'TASK' : 'TASKS'}
                      </span>
                    ) : (
                      <span className={`px-3 py-1 rounded-full text-[8.5px] font-black uppercase tracking-[0.1em] border shadow-sm ${isDarkMode ? 'bg-emerald-900/20 text-emerald-400 border-emerald-800/40' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                        AVAILABLE
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEmployee(emp);
                        }}
                        className={`p-2 rounded-lg border transition-all active:scale-95 cursor-pointer shadow-lg ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400 hover:text-white hover:bg-blue-600' : 'bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white'}`}
                        title="Review Task"
                      >
                        <FaInfoCircle size={12} />
                      </button>
                      <PermissionGate permissions={["tasks:assign_task"]}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setNewTask({ ...newTask, employeeIds: [emp.id] });
                            setAssignModalOpen(true);
                          }}
                          className={`p-2 rounded-lg border transition-all active:scale-95 cursor-pointer shadow-lg ${isDarkMode ? 'bg-slate-800 border-slate-700 text-emerald-400 hover:text-white hover:bg-emerald-600' : 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-600 hover:text-white'}`}
                          title="Assign New Task"
                        >
                          <FaPlus size={12} />
                        </button>
                      </PermissionGate>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden p-4 space-y-4">
        {employees.map((emp) => {
          const pendingTask = getPendingTask(emp.tasks);
          const pendingCount = getPendingCount(emp.tasks);

          return (
            <div
              key={emp.id}
              onClick={() => setSelectedEmployee(emp)}
              className={`rounded-[20px] p-4 border transition-all duration-300 ${isDarkMode ? 'bg-slate-900/60 border-slate-800 shadow-lg shadow-blue-950/20' : 'bg-white border-gray-100 shadow-sm'}`}
            >
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black border-2 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-blue-50 border-white text-blue-600'}`}>
                  {emp.name.charAt(0)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                     <h3 className={`font-black text-sm tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>{emp.name}</h3>
                     {emp.tasks.some((t) => t.unreadAdmin) && (
                        <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse"></div>
                     )}
                  </div>
                  <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest">{emp.designation}</p>
                </div>
              </div>

              <div className="flex justify-between items-center mb-4">
                <span className={`px-2 py-0.5 rounded-lg text-[7px] font-black uppercase tracking-widest border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-500' : 'bg-gray-50 border-gray-100 text-gray-500'}`}>
                  {emp.department?.name || emp.department || "N/A"}
                </span>
                
                {pendingCount > 0 ? (
                  <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border ${isDarkMode ? 'bg-amber-900/20 text-amber-400 border-amber-800/40' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                    {pendingCount} ACTIVE
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border ${isDarkMode ? 'bg-emerald-900/20 text-emerald-400 border-emerald-800/40' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                    AVAILABLE
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEmployee(emp);
                  }}
                  className={`flex-1 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400' : 'bg-blue-50 border-blue-100 text-blue-600'}`}
                >
                  View Details
                </button>
                <PermissionGate permissions={["tasks:assign_task"]}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setNewTask({ ...newTask, employeeIds: [emp.id] });
                      setAssignModalOpen(true);
                    }}
                    className={`flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-[9px] font-black uppercase tracking-widest shadow-lg shadow-blue-900/20 active:scale-95 transition-all border-none`}
                  >
                    Assign Task
                  </button>
                </PermissionGate>
              </div>
            </div>
          );
        })}
      </div>
    </div>


      {selectedEmployee && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-fadeIn" onClick={() => setSelectedEmployee(null)}>
          <div className={`w-full max-w-6xl rounded-[20px] shadow-2xl border overflow-hidden flex flex-col max-h-[90vh] animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
            <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-black shadow-lg ${isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-900/30' : 'bg-white/20 text-white'}`}>
                  {selectedEmployee.name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-xl font-black tracking-tighter">{selectedEmployee.name}</h2>
                  <p className={`text-[9px] font-black uppercase tracking-[0.3em] mt-0.5 ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>
                    EMPLOYEE PERFORMANCE REVIEW • {selectedEmployee.department?.name || selectedEmployee.department || "General"} MANAGEMENT
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setNewTask({ ...newTask, employeeIds: [selectedEmployee.id] });
                    setAssignModalOpen(true);
                  }}
                  className={`px-4 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-[0.2em] transition-all shadow-lg active:scale-95 flex items-center gap-2 ${isDarkMode ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-emerald-500 text-white hover:bg-emerald-400'}`}
                >
                  <FaPlus size={10} /> ASSIGN NEW TASK
                </button>
                <button
                  onClick={() => setSelectedEmployee(null)}
                  className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={16} />
                </button>
              </div>
            </div>

            <div className={`flex-1 overflow-y-auto p-2 transition-colors duration-300 ${isDarkMode ? 'bg-slate-950' : 'bg-gray-50'}`}>
              <div className={`rounded-[22px] shadow-2xl border transition-all duration-500 overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-[10.5px]">
                    <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-slate-50 text-slate-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} uppercase text-[8px] font-black tracking-[0.2em]`}>
                      <tr>
                        <th className="py-5 text-center w-12">ID</th>
                        <th className="py-5 text-left px-4">TASK TITLE</th>
                        <th className="py-5 text-center">PROJECT</th>
                        <th className="py-5 text-center">CLIENT</th>
                        <th className="py-5 text-center">STATUS</th>
                        <th className="py-5 text-center">TOTAL TIME</th>
                        <th className="py-5 text-center">WEIGHTAGE</th>
                        <th className="py-5 text-center">DEADLINE</th>
                        <th className="py-5 text-center">ASSIGNED BY</th>
                        <th className="py-5 text-right px-6">ACTIONS</th>
                      </tr>
                    </thead>

                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
                      {selectedEmployee.tasks
                        .slice((currentPage - 1) * tasksPerPage, currentPage * tasksPerPage)
                        .map((task, index) => (
                          <tr
                            key={task._id}
                            onClick={() => {
                              setSelectedTask(task);
                              setAuditModalOpen(true);
                            }}
                            className={`cursor-pointer transition-all duration-300 ${isDarkMode ? 'hover:bg-blue-900/10' : 'hover:bg-blue-50/50'}`}
                          >
                            <td className="py-6 text-center font-black text-blue-500 font-mono text-[10px]">
                              {(index + 1).toString().padStart(2, "0")}
                            </td>
                            <td className="py-6 px-4 max-w-xs">
                              <div className="flex items-center gap-2">
                                <div className={`font-black tracking-tight truncate text-[11px] ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                                  {task.title}
                                </div>
                                {task.unreadAdmin && (
                                  <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.6)]"></span>
                                )}
                              </div>
                              <div className="text-[8.5px] text-slate-500 font-medium line-clamp-1 mt-0.5 uppercase tracking-wide">
                                {task.description}
                              </div>
                            </td>
                            <td className="py-6 text-center">
                              <span className={`px-2 py-0.5 rounded-lg text-[8.5px] font-black ${isDarkMode ? 'bg-slate-950 text-blue-400 border border-slate-800' : 'bg-blue-50 text-blue-600 border border-blue-100'}`}>
                                {projects.find((p) => p._id === task.project)?.name || "INDEPENDENT"}
                              </span>
                            </td>
                            <td className="py-6 text-center">
                              {task.client ? (
                                <span className={`px-2 py-0.5 rounded-lg text-[8.5px] font-black ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border border-blue-900/30' : 'bg-blue-50 text-blue-700 border border-blue-100'}`}>
                                  {task.client.companyName}
                                </span>
                              ) : (
                                <span className="text-[8.5px] text-slate-500 font-bold uppercase tracking-tighter opacity-50">Internal Task</span>
                              )}
                            </td>
                            <td className="py-6 text-center">
                              <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border transition-all duration-300 ${getStatusStyle(task.status)} shadow-sm`}>
                                {task.status}
                              </span>
                              {task.revisionCount > 0 && (
                                <span className={`block mt-1 text-[7px] font-black text-rose-500 uppercase tracking-tighter`}>
                                  {task.revisionCount} Revision Cycles
                                </span>
                              )}
                            </td>
                            <td className="py-6 text-center font-mono font-bold text-blue-500 text-[10px]">
                              {task.time || "0h 0m 0s"}
                            </td>
                            <td className="py-6 text-center font-black text-amber-500 text-[10px]">
                              {task.weightage || 0}%
                            </td>
                            <td className="py-6 text-center font-bold text-slate-500 font-mono text-[9px]">
                              {task.dueDate}
                            </td>
                            <td className="py-6 text-center">
                              <span className="text-[9px] font-black uppercase text-slate-400 tracking-tighter">
                                {task.assignedBy?.fullName || task.assignedByName || "System"}
                              </span>
                            </td>
                            <td className="py-6 text-right px-6">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTask(task);
                                    setChatModalOpen(true);
                                  }}
                                  className={`p-2 rounded-lg border transition-all active:scale-95 cursor-pointer hover:bg-blue-600 hover:text-white ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-500' : 'bg-blue-50 border-blue-100 text-blue-600'}`}
                                >
                                  <FaComments size={12} />
                                </button>
                                <PermissionGate permissions={["tasks:edit"]}>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingTask({
                                        ...task,
                                        employees: task.employees?.map(emp => emp._id) || [],
                                        hours: Math.floor((task.totalWorkedSeconds || 0) / 3600),
                                        minutes: Math.floor(((task.totalWorkedSeconds || 0) % 3600) / 60)
                                      });
                                      setEditModalOpen(true);
                                    }}
                                    className={`p-2 rounded-lg border transition-all active:scale-95 cursor-pointer hover:bg-amber-600 hover:text-white ${isDarkMode ? 'bg-slate-800 border-slate-700 text-amber-500' : 'bg-amber-50 border-amber-100 text-amber-600'}`}
                                  >
                                    <FaEdit size={12} />
                                  </button>
                                </PermissionGate>
                                <PermissionGate permissions={["tasks:delete"]}>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteTask(task._id);
                                    }}
                                    className={`p-2 rounded-lg border transition-all active:scale-95 cursor-pointer hover:bg-rose-600 hover:text-white ${isDarkMode ? 'bg-slate-800 border-slate-700 text-rose-500' : 'bg-rose-50 border-rose-100 text-rose-600'}`}
                                  >
                                    <FaTrash size={12} />
                                  </button>
                                </PermissionGate>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden p-4 space-y-4">
                  {selectedEmployee.tasks
                    .slice((currentPage - 1) * tasksPerPage, currentPage * tasksPerPage)
                    .map((task) => (
                      <div
                        key={task._id}
                        onClick={() => {
                          setSelectedTask(task);
                          setAuditModalOpen(true);
                        }}
                        className={`rounded-[20px] p-5 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800 shadow-blue-950/10' : 'bg-white border-gray-100 shadow-sm'}`}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className="space-y-1 pr-2">
                            <h4 className={`font-black text-sm tracking-tight leading-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                              {task.title}
                            </h4>
                            <p className="text-[8px] text-slate-500 font-medium line-clamp-2 uppercase tracking-wide">
                              {task.description}
                            </p>
                          </div>
                          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[7.5px] font-black uppercase tracking-widest border ${getStatusStyle(task.status)}`}>
                            {task.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mb-5">
                          <div className="space-y-1">
                            <p className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest">Project</p>
                            <p className={`text-[10px] font-bold ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                              {projects.find((p) => p._id === task.project)?.name || "Independent"}
                            </p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest">Client</p>
                            <p className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                              {task.client?.companyName || "Internal"}
                            </p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest">Worked</p>
                            <p className="text-[10px] font-mono font-bold text-blue-500">{task.time || "0h 0m"}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest">Impact</p>
                            <p className="text-[10px] font-black text-amber-500">{task.weightage || 0}%</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-dashed border-gray-100 dark:border-slate-800">
                          <div className="flex gap-2">
                            <button
                               onClick={(e) => {
                                 e.stopPropagation();
                                 setSelectedTask(task);
                                 setChatModalOpen(true);
                               }}
                               className={`p-2 rounded-lg border transition-all ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-500' : 'bg-blue-50 border-blue-100 text-blue-600'}`}
                            >
                              <FaComments size={10} />
                            </button>
                            <PermissionGate permissions={["tasks:edit"]}>
                              <button
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   setEditingTask({
                                     ...task,
                                     employees: task.employees?.map(emp => emp._id) || [],
                                     hours: Math.floor((task.totalWorkedSeconds || 0) / 3600),
                                     minutes: Math.floor(((task.totalWorkedSeconds || 0) % 3600) / 60)
                                   });
                                   setEditModalOpen(true);
                                 }}
                                 className={`p-2 rounded-lg border transition-all ${isDarkMode ? 'bg-slate-800 border-slate-700 text-amber-500' : 'bg-amber-50 border-amber-100 text-amber-600'}`}
                              >
                                <FaEdit size={10} />
                              </button>
                            </PermissionGate>
                            <PermissionGate permissions={["tasks:delete"]}>
                              <button
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   handleDeleteTask(task._id);
                                 }}
                                 className={`p-2 rounded-lg border transition-all ${isDarkMode ? 'bg-slate-800 border-slate-700 text-rose-500' : 'bg-rose-50 border-rose-100 text-rose-600'}`}
                              >
                                <FaTrash size={10} />
                              </button>
                            </PermissionGate>
                          </div>
                          <p className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">
                            By {task.assignedByName || "System"}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Pagination */}
              {selectedEmployee.tasks.length > tasksPerPage && (
                <div className={`px-4 py-2 flex items-center justify-between border-t ${isDarkMode ? 'border-slate-800 bg-slate-900/50' : 'border-gray-100 bg-gray-50/30'}`}>
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      className={`relative inline-flex items-center px-4 py-2 border text-xs font-black rounded-xl transition-all ${isDarkMode ? 'border-slate-700 text-slate-400 bg-slate-800' : 'border-gray-100 text-gray-500 bg-white'} disabled:opacity-50`}
                    >
                      Previous
                    </button>
                    <button
                      disabled={currentPage === Math.ceil(selectedEmployee.tasks.length / tasksPerPage)}
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(selectedEmployee.tasks.length / tasksPerPage)))}
                      className={`relative ml-3 inline-flex items-center px-4 py-2 border text-xs font-black rounded-xl transition-all ${isDarkMode ? 'border-slate-700 text-slate-400 bg-slate-800' : 'border-gray-100 text-gray-500 bg-white'} disabled:opacity-50`}
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                    <div>
                      <p className={`text-[9px] font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                        Showing <span className="text-blue-500">{(currentPage - 1) * tasksPerPage + 1}</span> to <span className="text-blue-500">{Math.min(currentPage * tasksPerPage, selectedEmployee.tasks.length)}</span> of <span className="text-blue-500">{selectedEmployee.tasks.length}</span> results
                      </p>
                    </div>
                    <div>
                      <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm gap-2" aria-label="Pagination">
                        <button
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          className={`relative inline-flex items-center px-2 py-1 rounded-xl border transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'} disabled:opacity-50`}
                        >
                          <span className="sr-only">Previous</span>
                          <div className="font-black text-[9px] tracking-widest px-1">PREV</div>
                        </button>
                        {Array.from({ length: Math.ceil(selectedEmployee.tasks.length / tasksPerPage) }, (_, i) => i + 1).map((number) => (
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
                          disabled={currentPage === Math.ceil(selectedEmployee.tasks.length / tasksPerPage)}
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(selectedEmployee.tasks.length / tasksPerPage)))}
                          className={`relative inline-flex items-center px-2 py-1 rounded-xl border transition-all active:scale-95 ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:bg-gray-50'} disabled:opacity-50`}
                        >
                          <span className="sr-only">Next</span>
                          <div className="font-black text-[9px] tracking-widest px-1">NEXT</div>
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {editModalOpen && editingTask && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-[120] p-4 animate-fadeIn" onClick={() => { setEditModalOpen(false); setEditingTask(null); }}>
          <div className={`w-full max-w-2xl rounded-[32px] shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 relative ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-white'}`} onClick={(e) => e.stopPropagation()}>

            {/* Background Decoration */}
            <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-[80px] opacity-20 pointer-events-none -mr-32 -mt-32 ${isDarkMode ? 'bg-amber-600' : 'bg-amber-400'}`}></div>
            <div className={`absolute bottom-0 left-0 w-64 h-64 rounded-full blur-[80px] opacity-20 pointer-events-none -ml-32 -mb-32 ${isDarkMode ? 'bg-blue-600' : 'bg-blue-400'}`}></div>

            <div className={`p-8 border-b flex justify-between items-center relative z-10 transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/80 border-gray-100'}`}>
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-lg ${isDarkMode ? 'bg-slate-800 text-amber-500 shadow-amber-900/20' : 'bg-white text-amber-500 shadow-amber-100'}`}>
                  <FaEdit />
                </div>
                <div>
                  <p className={`text-[10px] font-black uppercase tracking-[0.3em] mb-1 ${isDarkMode ? 'text-amber-500' : 'text-amber-600'}`}>ADMINISTRATION</p>
                  <h2 className={`text-2xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Modify Directive</h2>
                </div>
              </div>
              <button
                onClick={() => {
                  setEditModalOpen(false);
                  setEditingTask(null);
                }}
                className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer group ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700' : 'bg-white text-gray-400 hover:text-gray-900 hover:bg-gray-50 shadow-sm border border-gray-100'}`}
              >
                <FaTimes size={18} className="transition-transform group-hover:rotate-90" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar max-h-[70vh] relative z-10">
              {/* Read-only Stats Bar */}
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center gap-1 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-blue-50/50 border-blue-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Total Time Accumulated</p>
                  <p className={`text-sm font-black font-mono ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>{editingTask.time || "0h 0m 0s"}</p>
                </div>
                <div className={`p-4 rounded-2xl border flex flex-col items-center justify-center gap-1 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-blue-50/50 border-blue-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Current Status</p>
                  {(() => {
                    const overdueStr = getOverdueString(editingTask);
                    if (editingTask.overdueTime || overdueStr) {
                      return (
                        <span className="text-[10px] font-black text-rose-500 uppercase tracking-tighter bg-rose-500/10 px-3 py-1 rounded-lg border border-rose-500/20 animate-pulse">
                          Late by {editingTask.overdueTime || overdueStr}
                        </span>
                      );
                    }
                    return (
                      <span className="text-[10px] font-black text-emerald-500 uppercase tracking-tighter bg-emerald-500/10 px-3 py-1 rounded-lg border border-emerald-500/20">
                        In Progress
                      </span>
                    );
                  })()}
                </div>
              </div>

              <div className="space-y-6">

                {/* Title Input */}
                <div className="group">
                  <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Directive Identifier</label>
                  <div className="relative">
                    <input
                      type="text"
                      className={`w-full pl-5 pr-4 py-4 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 placeholder:text-slate-700' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'}`}
                      value={editingTask.title}
                      onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                      placeholder="Enter task title..."
                    />
                  </div>
                </div>

                {/* Assignment & Client Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Employee Multi-select for Editing */}
                  <div className="group">
                    <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Assigned To</label>
                    <div className={`border rounded-xl p-3 max-h-[150px] overflow-y-auto custom-scrollbar transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-200'}`}>
                      <div className="grid grid-cols-1 gap-1">
                        {employees.map((emp) => {
                          const isSelected = editingTask.employees?.includes(emp.id);
                          return (
                            <div
                              key={emp.id}
                              onClick={() => {
                                const newIds = isSelected
                                  ? editingTask.employees.filter(id => id !== emp.id)
                                  : [...(editingTask.employees || []), emp.id];
                                setEditingTask({ ...editingTask, employees: newIds });
                              }}
                              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-all ${isSelected
                                ? 'bg-blue-600/10 text-blue-500'
                                : isDarkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-gray-100 text-gray-600'}`}
                            >
                              <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-gray-400'}`}>
                                {isSelected && <FaCheck size={8} className="text-white" />}
                              </div>
                              <span className="text-[10px] font-bold">{emp.name}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Client Select */}
                  <div className="group">
                    <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Client Partner</label>
                    <div className="relative">
                      <select
                        className={`w-full pl-5 pr-10 py-4 rounded-xl border outline-none font-bold appearance-none transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500'}`}
                        value={editingTask.client || ""}
                        onChange={(e) => setEditingTask({ ...editingTask, client: e.target.value })}
                      >
                        <option value="">Select Client</option>
                        {clients.map((c) => (
                          <option key={c._id} value={c._id}>{c.companyName}</option>
                        ))}
                      </select>
                      <div className={`absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                        <FaProjectDiagram size={12} />
                      </div>
                    </div>

                    {/* Project/Scope Select */}
                    <div className="mt-6 group">
                      <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Project Scope</label>
                      <div className="relative">
                        <select
                          className={`w-full pl-5 pr-10 py-4 rounded-xl border outline-none font-bold appearance-none transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500'}`}
                          value={editingTask.project || ""}
                          onChange={(e) => setEditingTask({ ...editingTask, project: e.target.value })}
                        >
                          <option value="">Independent Directive</option>
                          {projects.map((p) => (
                            <option key={p._id} value={p._id}>{p.name}</option>
                          ))}
                        </select>
                        <div className={`absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                          <FaProjectDiagram size={12} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Milestone Select */}
                  {editingTask.project && (
                    <div className="group animate-fadeIn">
                      <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Milestone Target</label>
                      <div className="relative">
                        <select
                          className={`w-full pl-5 pr-10 py-4 rounded-xl border outline-none font-bold appearance-none transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500'}`}
                          value={editingTask.milestoneId || ""}
                          onChange={(e) => setEditingTask({ ...editingTask, milestoneId: e.target.value })}
                        >
                          <option value="">Select Milestone</option>
                          {projects.find(p => p._id === editingTask.project)?.milestones?.map((m) => (
                            <option key={m._id} value={m._id}>{m.title}</option>
                          ))}
                        </select>
                        <div className={`absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                          <FaTasks size={12} />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Weightage Input */}
                  <div className="group">
                    <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Impact (Weightage)</label>
                    <div className="relative">
                      <input
                        type="number"
                        className={`w-full pl-5 pr-4 py-4 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'}`}
                        value={editingTask.weightage || 0}
                        onChange={(e) => setEditingTask({ ...editingTask, weightage: e.target.value })}
                      />
                      <span className={`absolute right-5 top-1/2 -translate-y-1/2 text-xs font-black ${isDarkMode ? 'text-slate-600' : 'text-gray-400'}`}>%</span>
                    </div>
                  </div>

                  {/* Date Input */}
                  <div className="group">
                    <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Deadline</label>
                    <div className="relative">
                      <input
                        type="datetime-local"
                        className={`w-full pl-5 pr-4 py-4 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500 invert-calendar' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50/10'}`}
                        value={(() => {
                          if (!editingTask.date) return "";
                          const d = new Date(editingTask.date);
                          const offset = d.getTimezoneOffset() * 60000;
                          return new Date(d.getTime() - offset).toISOString().slice(0, 16);
                        })()}
                        onChange={(e) => setEditingTask({ ...editingTask, date: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Time Override (Manual adjustment) */}
                  <div className="group">
                    <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Accumulated Time Override</label>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="relative">
                        <input
                          type="number"
                          className={`w-full pl-5 pr-10 py-4 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500'}`}
                          value={editingTask.hours || 0}
                          onChange={(e) => setEditingTask({ ...editingTask, hours: e.target.value })}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-500">HRS</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          className={`w-full pl-5 pr-10 py-4 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500'}`}
                          value={editingTask.minutes || 0}
                          onChange={(e) => setEditingTask({ ...editingTask, minutes: e.target.value })}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-500">MIN</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Description Input */}
                <div className="group">
                  <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Context & Instructions</label>
                  <textarea
                    className={`w-full pl-5 pr-4 py-4 rounded-xl border outline-none font-medium transition-all resize-none ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 placeholder:text-slate-700' : 'bg-gray-50 border-gray-200 text-gray-900 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'}`}
                    rows="4"
                    value={editingTask.description}
                    onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
                    placeholder="Provide full context..."
                  />
                </div>

                {/* Edit Checklist */}
                <div className="group">
                  <label className={`text-[10px] font-black uppercase tracking-[0.2em] ml-1 block mb-2 transition-colors ${isDarkMode ? 'text-slate-500 group-focus-within:text-blue-500' : 'text-gray-400 group-focus-within:text-blue-600'}`}>Task Checklist</label>
                   <div className="flex bg-slate-100/30 p-1.5 rounded-2xl gap-2 items-end mb-4">
                    <div className="flex-1 space-y-1">
                      <span className="text-[7px] font-black text-slate-400 uppercase ml-2">Requirement</span>
                      <input
                        type="text"
                        className={`w-full px-4 py-2.5 rounded-xl border outline-none font-bold transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-500' : 'bg-white border-gray-200 text-gray-900 focus:border-blue-500'}`}
                        value={editChecklistInput}
                        onChange={(e) => setEditChecklistInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && addChecklistItem('edit')}
                        placeholder="Add requirement..."
                      />
                    </div>
                    <button
                      onClick={() => addChecklistItem('edit')}
                      className={`h-[42px] px-5 rounded-xl font-black text-[10px] transition-all ${isDarkMode ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                    >
                      ADD
                    </button>
                  </div>
                  <div className="space-y-2">
                    {editingTask.checklist?.map((item, index) => (
                      <div
                        key={index}
                        className={`flex items-center justify-between px-4 py-2 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-blue-50/50 border-blue-100'}`}
                      >
                        {editingChecklistIndex === index && editingChecklistType === 'edit' ? (
                          <div className="flex items-center gap-2 w-full">
                            <input
                              type="text"
                              className={`flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold outline-none ${isDarkMode ? 'bg-slate-900 text-white' : 'bg-white text-gray-800 border'}`}
                              value={editingChecklistText}
                              onChange={(e) => setEditingChecklistText(e.target.value)}
                              onKeyPress={(e) => e.key === 'Enter' && saveEditingChecklistItem()}
                              autoFocus
                            />
                            <button
                              onClick={saveEditingChecklistItem}
                              className="p-1.5 text-emerald-500 hover:bg-emerald-500/10 rounded-lg transition-all"
                            >
                              <FaCalendarCheck size={12} />
                            </button>
                            <button
                              onClick={cancelEditingChecklistItem}
                              className="p-1.5 text-slate-500 hover:bg-slate-500/10 rounded-lg transition-all"
                            >
                              <FaTimes size={12} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className={`text-[11px] font-black ${isDarkMode ? 'text-slate-300' : 'text-blue-700'}`}>{item.text}</span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => startEditingChecklistItem(index, 'edit', item.text)}
                                className="p-2 text-blue-500 hover:bg-blue-500/10 rounded-lg transition-all"
                              >
                                <FaEdit size={12} />
                              </button>
                              <button
                                onClick={() => removeChecklistItem(index, 'edit')}
                                className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                              >
                                <FaTrash size={12} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    onClick={handleEditTask}
                    className="group relative w-full py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-black uppercase text-[11px] tracking-[0.3em] rounded-2xl shadow-xl shadow-amber-900/20 hover:shadow-amber-900/40 active:scale-[0.98] transition-all cursor-pointer border-none overflow-hidden"
                  >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                      Save Changes <FaCalendarCheck />
                    </span>
                    <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {auditModalOpen && selectedTask && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[130] p-4 animate-fadeIn" onClick={() => { setAuditModalOpen(false); setSelectedTask(null); }}>
          <div className={`w-full max-w-2xl rounded-2xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
            <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
              <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                  <FaTasks className="text-blue-500 opacity-50" size={14} />
                  <p className={`text-[9px] font-black uppercase tracking-[0.3em] ${isDarkMode ? 'text-blue-500' : 'text-slate-400'}`}>TASK INFORMATION</p>
                </div>
                <h2 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{selectedTask.title}</h2>
              </div>
              <button
                onClick={() => { setAuditModalOpen(false); setSelectedTask(null); }}
                className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-gray-100 text-gray-400 hover:text-gray-900'}`}
              >
                <FaTimes size={16} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">DUE DATE</p>
                  <p className={`text-xs font-black font-mono ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                    {selectedTask.dueDate}
                  </p>
                </div>
                <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">TOTAL TIME</p>
                  <p className={`text-xs font-black font-mono ${isDarkMode ? 'text-blue-500' : 'text-blue-600'}`}>{selectedTask.time || "0h 0m 0s"}</p>
                </div>
                <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">OVERDUE STATUS</p>
                  {(selectedTask.overdueTime || (selectedTask.wasOriginallyLate && getOverdueString(selectedTask))) ? (
                    <span className="px-2 py-0.5 bg-rose-500/10 text-rose-500 text-[8px] font-black uppercase rounded-md animate-pulse block w-fit">
                      OVERDUE {selectedTask.overdueTime ? `BY ${selectedTask.overdueTime}` : `BY ${getOverdueString(selectedTask)}`}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-[8px] font-black uppercase rounded-md block w-fit">
                      ON TIME
                    </span>
                  )}
                </div>
              </div>

              <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                {(() => {
                  const completedBullets = selectedTask.checklist?.filter(c => c.completed).length || 0;
                  const totalBullets = selectedTask.checklist?.length || 0;
                  const calculatedProgress = totalBullets > 0 ? Math.round((completedBullets / totalBullets) * 100) : 0;
                  return (
                    <>
                      <div className="flex justify-between items-center mb-3">
                        <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">TASK PROGRESS</p>
                        <span className="text-[11px] font-black text-blue-500 font-mono">{calculatedProgress}%</span>
                      </div>
                      <div className={`h-2.5 rounded-full overflow-hidden shadow-inner ${isDarkMode ? 'bg-slate-900' : 'bg-gray-200'}`}>
                        <div
                          className="h-full bg-blue-600 shadow-[0_0_12px_rgba(59,130,246,0.5)] transition-all duration-1000"
                          style={{ width: `${calculatedProgress}%` }}
                        ></div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {selectedTask.checklist && selectedTask.checklist.length > 0 && (
                <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-3">TASK CHECKLIST</p>
                  <div className="space-y-2">
                    {selectedTask.checklist.map((item, index) => (
                      <div
                        key={index}
                        className={`flex items-start gap-3 p-2 rounded-lg border transition-all ${item.completed
                          ? (isDarkMode ? 'bg-emerald-900/10 border-emerald-900/30' : 'bg-emerald-50 border-emerald-100')
                          : (isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-blue-50/50 border-blue-100')
                          }`}
                      >
                        <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-all ${item.completed
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : (isDarkMode ? 'border-slate-600' : 'border-gray-300')
                          }`}>
                          {item.completed && <FaCheck size={8} />}
                        </div>
                        <span className={`text-[10px] font-black leading-relaxed transition-all ${item.completed
                          ? (isDarkMode ? 'text-emerald-400/70 line-through decoration-emerald-500/30' : 'text-emerald-700/70 line-through decoration-emerald-500/30')
                          : (isDarkMode ? 'text-slate-300' : 'text-blue-700')
                          }`}>
                          {item.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-blue-900/10 border-blue-900/20' : 'bg-blue-50/50 border-blue-100'}`}>
                <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-2">TASK DESCRIPTION</p>
                <p className={`text-sm leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>"{selectedTask.description}"</p>
              </div>

              {selectedTask.feedback && (
                <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl">
                  <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest mb-2">PREVIOUS FEEDBACK</p>
                  <p className="text-xs text-rose-300 italic font-medium">"{selectedTask.feedback}"</p>
                </div>
              )}

              {(selectedTask.submissionLink || selectedTask.submissionComment || selectedTask.status === "Under Review" || selectedTask.status === "Late Submission") && (
                <div className={`p-4 border rounded-xl ${isDarkMode ? 'bg-emerald-900/10 border-emerald-900/20' : 'bg-emerald-50 border-emerald-100'}`}>
                  <p className={`text-[9px] font-black uppercase tracking-widest mb-2 ${isDarkMode ? 'text-emerald-500' : 'text-emerald-600'}`}>SUBMITTED DELIVERABLE</p>

                  {selectedTask.submissionLink ? (
                    <a
                      href={selectedTask.submissionLink} target="_blank" rel="noreferrer"
                      className={`text-xs font-black break-all flex items-center gap-2 transition-colors ${isDarkMode ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-700 hover:text-emerald-800'}`}
                    >
                      <FaLink size={12} /> VIEW DELIVERABLE
                    </a>
                  ) : (
                    <div className={`text-xs font-bold italic flex items-center gap-2 mb-2 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                      <FaLink size={12} className="opacity-50" /> <span className="opacity-70">No deliverable link provided.</span>
                    </div>
                  )}

                  {selectedTask.submissionComment && (
                    <div className={`mt-3 p-3 rounded-lg border ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-emerald-100'}`}>
                      <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">SUBMISSION NOTES</p>
                      <p className={`text-xs leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-300' : 'text-emerald-900'}`}>{selectedTask.submissionComment}</p>
                    </div>
                  )}
                </div>
              )}

              {(selectedTask.status === "Under Review" || selectedTask.status === "Late Submission") && (
                <div className={`pt-6 border-t space-y-4 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                  <div className="space-y-2">
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] ml-2 block">REVIEW FEEDBACK</label>
                    <textarea
                      placeholder="Enter review notes and feedback for task approval..."
                      className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                      rows="3"
                      value={reviewFeedback}
                      onChange={(e) => setReviewFeedback(e.target.value)}
                    />
                  </div>
                  <PermissionGate permissions={["tasks:approve"]}>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => handleReview("approve")}
                        className="py-3 bg-emerald-600 text-white font-black uppercase text-[9px] tracking-[0.4em] rounded-xl shadow-lg shadow-emerald-900/40 hover:bg-emerald-700 active:scale-95 transition-all cursor-pointer border-none"
                      >
                        APPROVE TASK
                      </button>
                      <button
                        onClick={() => handleReview("reject")}
                        className="py-3 bg-rose-600 text-white font-black uppercase text-[9px] tracking-[0.4em] rounded-xl shadow-lg shadow-rose-900/40 hover:bg-rose-700 active:scale-95 transition-all cursor-pointer border-none"
                      >
                        REQUEST REVISION
                      </button>
                    </div>
                  </PermissionGate>
                </div>
              )}

              {selectedTask?.status === "Completed" && (
                <div className={`pt-6 border-t ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                  <PermissionGate permissions={["tasks:reassign"]}>
                    <button
                      onClick={() => setReassignModalOpen(true)}
                      className="w-full py-3 bg-amber-600 text-white font-black uppercase text-[9px] tracking-[0.4em] rounded-xl shadow-lg shadow-amber-900/40 hover:bg-amber-700 active:scale-95 transition-all cursor-pointer border-none"
                    >
                      REASSIGN TASK FOR CORRECTIONS
                    </button>
                  </PermissionGate>
                </div>
              )}
            </div>

            <div className={`p-6 border-t flex justify-center transition-colors ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50/50'}`}>
              <button
                onClick={() => { setAuditModalOpen(false); setSelectedTask(null); }}
                className={`text-[9px] font-black uppercase tracking-[0.4em] transition-colors py-3 px-6 rounded-xl ${isDarkMode ? 'text-slate-500 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-900 hover:bg-gray-200'}`}
              >
                ACKNOWLEDGE & CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {reassignModalOpen && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-[150] p-4 animate-fadeIn" onClick={() => setReassignModalOpen(false)}>
          <div className={`w-full max-w-md rounded-2xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
            <div className={`p-4 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-amber-600 text-white'}`}>
              <div>
                <h2 className="text-xl font-black tracking-tighter">Reassign Directive</h2>
                <p className={`text-[7px] font-black uppercase tracking-[0.3em] ${isDarkMode ? 'text-amber-500' : 'text-white/70'}`}>CLIENT DISSATISFACTION PROTOCOL</p>
              </div>
              <button onClick={() => setReassignModalOpen(false)} className="p-2 rounded-lg hover:bg-white/10 text-white transition-all"><FaTimes size={16} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">REASON FOR REASSIGNMENT</label>
                <textarea
                  placeholder="Explain exactly why the client was dissatisfied and what needs to be changed..."
                  className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all resize-none min-h-[120px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400'}`}
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                />
              </div>
              <button
                onClick={handleReassign}
                className="w-full py-4 bg-amber-600 text-white font-black uppercase text-[10px] tracking-[0.4em] rounded-xl shadow-xl shadow-amber-900/40 hover:bg-amber-700 active:scale-95 transition-all cursor-pointer border-none"
              >
                DEPLOY REASSIGNMENT
              </button>
            </div>
          </div>
        </div>
      )}

      {assignModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[130] p-4 animate-fadeIn">
          <div className={`w-full max-w-5xl max-h-[95vh] rounded-2xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
              <div className="pl-2">
                <h2 className="text-xl font-black tracking-tighter">Assign New Task</h2>
                <p className={`text-[7px] font-black uppercase tracking-[0.3em] ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>TASK MANAGEMENT</p>
              </div>
              <button
                onClick={() => setAssignModalOpen(false)}
                className={`p-2.5 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
              >
                <FaTimes size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden p-5">
              <div className="flex flex-col md:flex-row gap-4 h-full">
                {/* Left Column - Employee Selection (1/3 width) */}
                <div className="md:w-1/3 flex flex-col space-y-2">
                  <div className="flex justify-between items-center mb-1 px-2">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em]">ASSIGN TEAM MEMBERS</label>
                    {newTask.employeeIds.length > 0 && (
                      <span className="text-[9px] font-black bg-blue-600 text-white px-2 py-0.5 rounded-full animate-pulse">
                        {newTask.employeeIds.length} SELECTED
                      </span>
                    )}
                  </div>
                  <div className={`border rounded-xl p-3 flex-1 overflow-y-auto custom-scrollbar transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100 shadow-inner'}`}>
                    <div className="grid grid-cols-1 gap-2">
                      {(() => {
                        let filteredEmps = employees;
                        if (newTask.projectId && newTask.milestoneId) {
                          const selectedProject = projects.find(p => p._id === newTask.projectId);
                          const selectedMilestone = selectedProject?.milestones?.find(m => m._id === newTask.milestoneId);
                          const milestoneDeptId = selectedMilestone?.departmentId;

                          if (milestoneDeptId) {
                            filteredEmps = employees.filter(emp => {
                              const empDeptId = emp.department?._id || emp.department;
                              return empDeptId && empDeptId.toString() === milestoneDeptId.toString();
                            });
                          }
                        }
                        return filteredEmps;
                      })().map((emp) => {
                        const isSelected = newTask.employeeIds.includes(emp.id);
                        return (
                          <div
                            key={emp.id}
                            onClick={() => toggleEmployee(emp.id)}
                            className={`flex items-center gap-2.5 p-2.5 rounded-lg cursor-pointer transition-all border ${isSelected
                              ? (isDarkMode ? 'bg-blue-900/20 border-blue-600/50 text-blue-300' : 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm')
                              : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-white border-white text-slate-500 hover:border-gray-200 shadow-sm')
                              }`}
                          >
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-gray-400'}`}>
                              {isSelected && <FaCalendarCheck size={10} className="text-white" />}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] font-black uppercase tracking-tight">{emp.name}</span>
                              <span className="text-[8px] opacity-70 uppercase font-bold">{emp.designation}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column - All Input Fields (2/3 width) */}
                <div className="md:w-2/3 space-y-3 overflow-y-auto custom-scrollbar pr-2 pb-2">
                  {/* Task Title and Weightage in one row */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2 space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">TASK TITLE</label>
                      <input
                        type="text"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={newTask.title}
                        onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                        placeholder="Short title..."
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">WEIGHTAGE (%)</label>
                      <input
                        type="number"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={newTask.weightage}
                        onChange={(e) => setNewTask({ ...newTask, weightage: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Client and Deadline in one row */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">CLIENT</label>
                      <select
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={newTask.client}
                        onChange={(e) => setNewTask({ ...newTask, client: e.target.value })}
                      >
                        {clients.map((c) => (
                          <option key={c._id} value={c._id}>{c.companyName}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">DEADLINE</label>
                      <input
                        type="datetime-local"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={newTask.dueDate}
                        onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Project and Milestone in one row */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">PROJECT</label>
                      <select
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                        value={newTask.projectId}
                        onChange={(e) => {
                          const selectedProj = projects.find(p => p._id === e.target.value);
                          setNewTask({
                            ...newTask,
                            projectId: e.target.value,
                            milestoneId: "",
                            client: selectedProj?.client?._id || selectedProj?.client || newTask.client
                          });
                        }}
                      >
                        <option value="">Independent Task</option>
                        {projects.map((p) => (
                          <option key={p._id} value={p._id}>{p.name}</option>
                        ))}
                      </select>
                    </div>

                    {newTask.projectId ? (
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">PROJECT MILESTONE</label>
                        <select
                          className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                          value={newTask.milestoneId}
                          required
                          onChange={(e) => setNewTask({ ...newTask, milestoneId: e.target.value })}
                        >
                          <option value="">Select Milestone</option>
                          {projects.find(p => p._id === newTask.projectId)?.milestones?.map((m) => (
                            <option key={m._id} value={m._id}>{m.title}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div></div>
                    )}
                  </div>

                  {/* Overview - full width */}
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">OVERVIEW</label>
                    <textarea
                      className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                      rows="3"
                      value={newTask.description}
                      onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                      placeholder="Provide full description..."
                    />
                  </div>

                  {/* Checklist - Add Bullet Points */}
                   <div className="space-y-1.5 pt-2">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">TASK CHECKLIST (REQUIRED FOR EMPLOYEE)</label>
                    <div className="flex bg-slate-100/20 p-1.5 rounded-2xl gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <span className="text-[7px] font-black text-slate-500 uppercase ml-2">Requirement</span>
                        <input
                          type="text"
                          className={`w-full px-4 py-2.5 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-500 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent'}`}
                          value={checklistInput}
                          onChange={(e) => setChecklistInput(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && addChecklistItem('new')}
                          placeholder="Add a requirement..."
                        />
                      </div>
                      <button
                        onClick={() => addChecklistItem('new')}
                        className={`h-[40px] px-5 rounded-xl font-black text-[10px] transition-all ${isDarkMode ? 'bg-blue-900/40 text-blue-400 hover:bg-blue-900/60' : 'bg-blue-100 text-blue-600 hover:bg-blue-200'}`}
                      >
                        ADD
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 mt-3">
                      {newTask.checklist.map((item, index) => (
                        <div
                          key={index}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[9px] font-black transition-all ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-blue-50 border-blue-100 text-blue-700 shadow-sm'}`}
                        >
                          {editingChecklistIndex === index && editingChecklistType === 'new' ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                className={`w-32 px-2 py-1 rounded text-[10px] font-bold outline-none ${isDarkMode ? 'bg-slate-900 text-white' : 'bg-gray-50 text-gray-800 border'}`}
                                value={editingChecklistText}
                                onChange={(e) => setEditingChecklistText(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && saveEditingChecklistItem()}
                                autoFocus
                              />
                              <button
                                onClick={saveEditingChecklistItem}
                                className="text-emerald-500 hover:text-emerald-700 transition-colors"
                              >
                                <FaCalendarCheck size={10} />
                             </button>
                              <button
                                onClick={cancelEditingChecklistItem}
                                className="text-slate-500 hover:text-slate-700 transition-colors"
                              >
                                <FaTimes size={10} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <span>{item.text}</span>
                              <div className="flex items-center gap-1.5 ml-2 border-l pl-2 border-gray-300/30">
                                <button
                                  onClick={() => startEditingChecklistItem(index, 'new', item.text)}
                                  className="text-blue-500 hover:text-blue-700 transition-colors"
                                >
                                  <FaEdit size={10} />
                                </button>
                                <button
                                  onClick={() => removeChecklistItem(index, 'new')}
                                  className="text-rose-500 hover:text-rose-700 transition-colors"
                                >
                                  <FaTimes size={10} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 border-t flex justify-center transition-colors duration-300">
              <button
                onClick={handleAddTask}
                className="px-8 py-2 bg-blue-600 text-white font-black uppercase text-[9px] tracking-[0.4em] rounded-xl shadow-lg shadow-blue-900/40 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
              >
                🚀 Assign Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Task Modal */}
      {manualModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[150] p-4 animate-fadeIn">
          <div className={`w-full h-[95vh] max-w-5xl rounded-2xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-amber-600 text-white'}`}>
              <div>
                <p className={`text-lg font-black tracking-tighter mb-1 ${isDarkMode ? 'text-amber-500' : 'text-white/70'}`}>Manual Task Entry</p>
                <h2 className="text-[9px] font-black tracking-[0.3em] ">Record Completed Task</h2>
              </div>
              <button
                onClick={() => setManualModalOpen(false)}
                className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
              >
                <FaTimes size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden p-5">
              <div className="flex flex-col md:flex-row gap-4 h-full">
                {/* Left Column - Employee Selection (1/3 width) */}
                <div className="md:w-1/3 flex flex-col space-y-2">
                  <div className="flex justify-between items-center mb-1 px-2">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em]">ASSIGN TEAM MEMBERS</label>
                    {manualTask.employeeIds.length > 0 && (
                      <span className="text-[9px] font-black bg-amber-600 text-white px-2 py-0.5 rounded-full animate-pulse">
                        {manualTask.employeeIds.length} SELECTED
                      </span>
                    )}
                  </div>
                  <div className={`border rounded-xl p-3 flex-1 overflow-y-auto custom-scrollbar transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100 shadow-inner'}`}>
                    <div className="grid grid-cols-1 gap-2">
                      {employees.map((emp) => {
                        const isSelected = manualTask.employeeIds.includes(emp.id);
                        return (
                          <div
                            key={emp.id}
                            onClick={() => toggleManualEmployee(emp.id)}
                            className={`flex items-center gap-2.5 p-2.5 rounded-lg cursor-pointer transition-all border ${isSelected
                              ? (isDarkMode ? 'bg-amber-900/20 border-amber-600/50 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-700 shadow-sm')
                              : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-white border-white text-slate-500 hover:border-gray-200 shadow-sm')
                              }`}
                          >
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center transition-all ${isSelected ? 'bg-amber-600 border-amber-600' : 'border-gray-400'}`}>
                              {isSelected && <FaCalendarCheck size={10} className="text-white" />}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] font-black uppercase tracking-tight">{emp.name}</span>
                              <span className="text-[8px] opacity-70 uppercase font-bold">{emp.designation}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column - All Input Fields (2/3 width) */}
                <div className="md:w-2/3 space-y-3 overflow-y-auto custom-scrollbar pr-2 pb-2">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">ASSIGNED BY</label>
                      <select
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.assignedBy}
                        onChange={(e) => setManualTask({ ...manualTask, assignedBy: e.target.value })}
                      >
                        <option value={user?._id}>Me ({user?.fullName})</option>
                        {employees.map((e) => (
                          <option key={e.id} value={e.id}>{e.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">ASSIGN DATE & TIME</label>
                      <input
                        type="datetime-local"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.assignDate}
                        onChange={(e) => setManualTask({ ...manualTask, assignDate: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">CLIENT PARTNER</label>
                      <select
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.client || ""}
                        onChange={(e) => setManualTask({ ...manualTask, client: e.target.value })}
                      >
                        <option value="">Select Client</option>
                        {clients.map((c) => (
                          <option key={c._id} value={c._id}>{c.companyName}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">DEADLINE (WORK DATE & TIME)</label>
                      <input
                        type="datetime-local"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.date}
                        onChange={(e) => setManualTask({ ...manualTask, date: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">PROJECT (OPTIONAL)</label>
                      <select
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.projectId}
                        onChange={(e) => {
                          const projId = e.target.value;
                          setManualTask({ ...manualTask, projectId: projId, milestoneId: "" });
                        }}
                      >
                        <option value="">Independent Entry</option>
                        {projects.map((p) => (
                          <option key={p._id} value={p._id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    {manualTask.projectId && (
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">MILESTONE BIND</label>
                        <select
                          className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                          value={manualTask.milestoneId}
                          onChange={(e) => setManualTask({ ...manualTask, milestoneId: e.target.value })}
                        >
                          <option value="">Select Milestone</option>
                          {projects.find(p => p._id === manualTask.projectId)?.milestones?.map((m) => (
                            <option key={m._id} value={m._id}>{m.title}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2 space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">TASK TITLE</label>
                      <input
                        type="text"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.title}
                        onChange={(e) => setManualTask({ ...manualTask, title: e.target.value })}
                        placeholder="e.g. Completed API Integration"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">IMPACT (%)</label>
                      <input
                        type="number"
                        className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualTask.weightage}
                        onChange={(e) => setManualTask({ ...manualTask, weightage: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">TIME SPENT</label>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="relative">
                        <input
                          type="number"
                          placeholder="Hours"
                          className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                          value={manualTask.hours}
                          onChange={(e) => setManualTask({ ...manualTask, hours: e.target.value })}
                        />
                        <span className="absolute right-4 top-3 text-[9px] font-black text-slate-500">HRS</span>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          placeholder="Minutes"
                          className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                          value={manualTask.minutes}
                          onChange={(e) => setManualTask({ ...manualTask, minutes: e.target.value })}
                        />
                        <span className="absolute right-4 top-3 text-[9px] font-black text-slate-500">MIN</span>
                      </div>
                    </div>
                  </div>


                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">DESCRIPTION</label>
                    <textarea
                      className={`w-full px-3 py-2 rounded-lg text-xs border outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                      rows="3"
                      value={manualTask.description}
                      onChange={(e) => setManualTask({ ...manualTask, description: e.target.value })}
                      placeholder="Provide Full Description..."
                    />
                  </div>

                  <div className="space-y-1.5 pt-2">
                    <label className="text-[9px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">COMPLETED CHECKLIST ITEMS</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        className={`flex-1 px-3 py-2 rounded-lg text-xs border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-amber-400 focus:border-transparent'}`}
                        value={manualChecklistInput}
                        onChange={(e) => setManualChecklistInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && addChecklistItem('manual')}
                        placeholder="Add completed item..."
                      />
                      <button
                        onClick={() => addChecklistItem('manual')}
                        className={`px-4 rounded-xl font-black transition-all ${isDarkMode ? 'bg-amber-900/40 text-amber-500 hover:bg-amber-900/60' : 'bg-amber-100 text-amber-600 hover:bg-amber-200'}`}
                      >
                        ADD
                      </button>
                    </div>

                    <div className="flex flex-col gap-2 mt-2">
                      {manualTask.checklist?.map((item, index) => (
                        <div
                          key={index}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg border text-[10px] font-bold ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-white border-gray-200 text-gray-700 shadow-sm'}`}
                        >
                          <div className="flex items-center gap-2">
                            <FaCalendarCheck className="text-emerald-500" size={12} />
                            <span>{item.text}</span>
                          </div>
                          <button
                            onClick={() => removeChecklistItem(index, 'manual')}
                            className="text-rose-500 hover:text-rose-700 transition-colors"
                          >
                            <FaTimes size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t transition-colors duration-300">
              <button
                onClick={handleManualSubmit}
                className="w-full py-4 bg-amber-600 text-white font-black uppercase text-[10px] tracking-[0.4em] rounded-[24px] shadow-lg shadow-amber-900/40 hover:bg-amber-700 active:scale-95 transition-all cursor-pointer border-none"
              >
                💾 SAVE TASK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Task Deployment Modal */}
      {bulkModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
          <div className={`w-[90%] max-w-5xl rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col border animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
            <div className={`p-4 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-purple-600 text-white'}`}>
              <div>
                <p className={`text-[10px] font-semibold uppercase tracking-[0.2em] ${isDarkMode ? 'text-purple-500' : 'text-white/70'}`}>Bulk Operations</p>
                <h2 className={`text-2xl font-bold tracking-tighter ${isDarkMode ? 'text-white' : 'text-white'}`}>Strategic Deployment</h2>
              </div>
              <button
                onClick={() => setBulkModalOpen(false)}
                className={`p-2 rounded-lg transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
              >
                <FaTimes size={16} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto custom-scrollbar space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Left Side: Assignees */}
                <div className="space-y-3">
                  <label className="text-[10px] font-semibold uppercase text-gray-500 tracking-[0.2em] ml-2 block">SELECT PERSONNEL</label>
                  <div className={`p-3 rounded-lg border max-h-[400px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                    <div className="grid grid-cols-1 gap-2">
                      {employees.map(emp => {
                        const isSelected = bulkData.employeeIds.includes(emp.id);
                        return (
                          <div
                            key={emp.id}
                            onClick={() => toggleBulkEmployee(emp.id)}
                            className={`flex items-center gap-2.5 p-2.5 rounded-md cursor-pointer transition-all border ${isSelected
                              ? (isDarkMode ? 'bg-purple-900/20 border-purple-600/50' : 'bg-purple-50 border-purple-200 shadow-sm')
                              : (isDarkMode ? 'hover:bg-slate-900 border-transparent text-slate-400' : 'hover:bg-white border-transparent text-gray-600')}`}
                          >
                            <div className={`w-4 h-4 rounded-sm flex items-center justify-center border transition-all ${isSelected ? 'bg-purple-600 border-purple-600' : 'border-slate-500'}`}>
                              {isSelected && <FaCheck size={10} className="text-white" />}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-semibold text-xs">{emp.name}</span>
                              <span className="text-[9px] uppercase opacity-60 font-medium tracking-wider">{emp.designation || 'Specialist'}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Side: Client Assignments */}
                <div className="space-y-3">
                  <div className="flex justify-between items-center pr-2">
                    <label className="text-[10px] font-semibold uppercase text-gray-500 tracking-[0.2em] ml-2 block">CLIENT ASSIGNMENTS</label>
                    <button
                      onClick={addBulkRow}
                      className="text-[10px] font-semibold text-purple-600 flex items-center gap-1.5 hover:underline border-none bg-transparent cursor-pointer"
                    >
                      <FaPlus size={10} /> ADD ROW
                    </button>
                  </div>
                  <div className="space-y-3">
                    {bulkData.clientAssignments.map((row, index) => (
                      <div key={index} className={`p-4 rounded-lg border flex flex-col gap-3 relative animate-fadeIn ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                        {index > 0 && (
                          <button
                            onClick={() => removeBulkRow(index)}
                            className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-all cursor-pointer border-none"
                          >
                            <FaTimes size={10} />
                          </button>
                        )}
                        <select
                          className={`w-full px-4 py-3 rounded-md border font-medium text-sm outline-none transition-all appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-purple-600' : 'bg-gray-50 border-gray-200 text-gray-800'}`}
                          value={row.client}
                          onChange={(e) => updateBulkRow(index, 'client', e.target.value)}
                        >
                          <option value="">Select Partner Entity</option>
                          {clients.map(c => <option key={c._id} value={c._id}>{c.companyName}</option>)}
                        </select>
                        <input
                          placeholder="Unique Directive Title..."
                          className={`w-full px-4 py-3 rounded-md border font-medium text-sm outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-purple-600' : 'bg-gray-50 border-gray-200 text-gray-800'}`}
                          value={row.title}
                          onChange={(e) => updateBulkRow(index, 'title', e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Shared Metadata */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-800">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold uppercase text-gray-500 tracking-[0.2em] ml-2 block">TEMPORAL DEADLINE</label>
                  <input
                    type="datetime-local"
                    className={`w-full px-4 py-3 rounded-md border font-medium outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-purple-50'}`}
                    value={bulkData.dueDate}
                    onChange={(e) => setBulkData({ ...bulkData, dueDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-semibold uppercase text-gray-500 tracking-[0.2em] ml-2 block">STRATEGIC WEIGHTAGE</label>
                  <input
                    type="number"
                    className={`w-full px-4 py-3 rounded-md border font-medium outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-purple-50'}`}
                    value={bulkData.weightage}
                    onChange={(e) => setBulkData({ ...bulkData, weightage: e.target.value })}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1.5 col-span-full">
                  <label className="text-[10px] font-semibold uppercase text-gray-500 tracking-[0.2em] ml-2 block">OPERATIONAL DESCRIPTION (Common)</label>
                  <textarea
                    rows="3"
                    className={`w-full px-4 py-3 rounded-md border font-medium outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-purple-50'}`}
                    value={bulkData.description}
                    onChange={(e) => setBulkData({ ...bulkData, description: e.target.value })}
                    placeholder="Provide overarching task context..."
                  />
                </div>
              </div>

              <div className="pt-4">
                <button
                  onClick={handleBulkSubmit}
                  className="w-full py-4 bg-purple-600 text-white font-semibold uppercase text-[10px] tracking-[0.3em] rounded-lg shadow-lg shadow-purple-500/20 hover:bg-purple-700 active:scale-95 transition-all cursor-pointer border-none"
                >
                  DEPLOY BATCH DIRECTIVE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chat Modal */}
      {chatModalOpen && selectedTask && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[140] p-4 animate-fadeIn" onClick={() => { setChatModalOpen(false); setSelectedTask(null); }}>
          <div className={`w-full max-w-xl rounded-2xl shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
            <div className={`p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50'}`}>
              <div className="flex items-center gap-5">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 ${isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-900/30' : 'bg-blue-600'}`}>
                  <FaComments size={20} />
                </div>
                <div>
                  <h3 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Operational Comms</h3>
                  <p className={`text-[9px] uppercase tracking-[0.3em] font-black mt-1 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                    Directive: {selectedTask.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => { setChatModalOpen(false); setSelectedTask(null); }}
                className={`p-3 rounded-xl shadow-lg border transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
              >
                <FaTimes size={16} />
              </button>
            </div>
            <div className={`p-8 min-h-[500px] transition-colors ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
              <UniversalComments type="task" id={selectedTask._id} user={user} />
            </div>
          </div>
        </div>
      )}
      <TaskCSVModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        employees={employees}
        onSuccess={fetchData}
      />
    </div>
  );
};

export default AdminTask;
