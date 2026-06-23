import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { useConfirm } from "../../../context/ConfirmContext";
import {
  FaArrowLeft,
  FaTasks,
  FaUsers,
  FaPlus,
  FaLink,
  FaCalendarAlt,
  FaPaperPlane,
  FaComments,
  FaCheckCircle,
  FaTimes,
  FaTimesCircle,
  FaCalendarCheck,
  FaEdit,
  FaTrash,
  FaPercentage,
  FaRocket,
  FaProjectDiagram,
  FaBuilding,
  FaChartBar,
} from "react-icons/fa";
import { IoClose } from "react-icons/io5";
import UniversalComments from "../../Components/UniversalComments";
import SprintTimeline from "../../Components/SprintTimeline";
import DeliverablesView from "../../Components/DeliverablesView";
import { socket } from "../../../socket";
import { getOverdueString } from "../../../utils/dateHelpers";

const ProjectDetails = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const location = useLocation();
  const scrollOnceRef = useRef(null);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [isTaskEdit, setIsTaskEdit] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    employeeIds: [],
    dueDate: "",
    milestoneId: "",
    weightage: 0,
    checklist: [],
  });
  const [newChecklistItem, setNewChecklistItem] = useState("");

  const toggleTaskEmployee = (id) => {
    setNewTask(prev => ({
      ...prev,
      employeeIds: prev.employeeIds.includes(id)
        ? prev.employeeIds.filter(eid => eid !== id)
        : [...prev.employeeIds, id]
    }));
  };

  // Milestone Modal State (Submission)
  const [showMilestoneModal, setShowMilestoneModal] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [milestoneData, setMilestoneData] = useState({
    link: "",
    status: "Under Review",
  });

  // MANAGEMENT STATE (Admin/Lead)
  const { confirm } = useConfirm();
  const isAdmin =
    user?.role === "admin" ||
    (user?.designation?.toLowerCase() || "").includes("admin") ||
    (user?.designation?.toLowerCase() || "").includes("team lead") ||
    (user?.permissions || []).includes("view_admin_dashboard") ||
    (user?.permissions || []).includes("manage_tasks") ||
    (user?.permissions || []).includes("manage_projects");

  const [showManageMilestoneModal, setShowManageMilestoneModal] = useState(false);
  const [isMilestoneEdit, setIsMilestoneEdit] = useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = useState(null);
  const [milestoneForm, setMilestoneForm] = useState({
    title: "",
    description: "",
    weightage: 0,
    departmentId: "",
  });

  const [rejectionModal, setRejectionModal] = useState({
    isOpen: false,
    milestoneId: null,
    reason: "",
  });

  // Task Review Modal State
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    taskId: null,
    taskTitle: "",
    submissionLink: "",
    submissionComment: "",
  });

  const openReviewModal = (task) => {
    setReviewModal({
      isOpen: true,
      taskId: task._id,
      taskTitle: task.title,
      submissionLink: task.submissionLink,
      submissionComment: task.submissionComment,
    });
  };

  const closeReviewModal = () => {
    setReviewModal({
      isOpen: false,
      taskId: null,
      taskTitle: "",
      submissionLink: "",
      submissionComment: "",
    });
  };

  // Project Edit State
  const [showEditProjectModal, setShowEditProjectModal] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [clients, setClients] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [projectForm, setProjectForm] = useState({
    name: "",
    description: "",
    teamLead: "",
    members: [],
    startDate: "",
    endDate: "",
    status: "active",
    client: "",
    departments: [],
  });

  const [chatModalOpen, setChatModalOpen] = useState(false);

  useEffect(() => {
    fetchProjectDetails();

    socket.on("project_comment", (data) => {
      if (String(data.projectId) === String(projectId)) {
        fetchProjectDetails();
      }
    });

    return () => {
      socket.off("project_comment");
    };
  }, [projectId]);

  // Handle auto-scroll to milestone
  useEffect(() => {
    if (!loading && project && location.state?.milestoneId) {
      const milestoneId = location.state.milestoneId;

      if (scrollOnceRef.current === milestoneId) return;

      setTimeout(() => {
        const element = document.getElementById(milestoneId);
        if (element) {
          scrollOnceRef.current = milestoneId;
          element.scrollIntoView({ behavior: "smooth", block: "center" });
          element.classList.add(
            "ring-2",
            "ring-blue-500",
            "ring-offset-4",
            "ring-offset-slate-950"
          );
          setTimeout(() => {
            element.classList.remove(
              "ring-2",
              "ring-blue-500",
              "ring-offset-4",
              "ring-offset-slate-950"
            );
          }, 3000);
        }
        // Clear state
        window.history.replaceState({}, document.title);
      }, 500);
    }
  }, [loading, project, location.state]);

  const fetchProjectDetails = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/projects/${projectId}`);
      const projectData = res.data;
      setProject(projectData);

      // Check if user is Project Lead using the freshly fetched data
      // Note: project state update isn't immediate, so we must use projectData variable
      const projectLeadId = projectData.teamLead?._id || projectData.teamLead;
      const isLead = String(user?._id) === String(projectLeadId);

      if (isAdmin || isLead) {
        const empRes = await axios.get(`${API_BASE_URL}/employees`);
        const clientRes = await axios.get(`${API_BASE_URL}/clients`);
        const deptRes = await axios.get(`${API_BASE_URL}/departments`);
        setEmployees(Array.isArray(empRes.data) ? empRes.data : []);
        setClients(Array.isArray(clientRes.data) ? clientRes.data : []);
        setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);
      }
      setLoading(false);
    } catch (err) {
      console.error("Error fetching project details:", err);
      setLoading(false);
    }
  };

  const isProjectLead = String(user?._id) === String(project?.teamLead?._id || project?.teamLead);

  console.log("DEBUG PROJECT PERMISSIONS:");
  console.log("Project:", project);
  console.log("Departments:", project?.departments);
  console.log("User:", user?._id, user?.fullName);
  console.log("Team Lead:", project?.teamLead);

  // Determine roles based on department structure
  const leadingDeptIds = project?.departments
    ?.filter(d => String(d.teamLead?._id || d.teamLead) === String(user?._id))
    .map(d => d.department?._id || d.department) || [];

  const isExplicitMember = project?.members?.some(m => String(m._id || m) === String(user?._id));

  const isDeptLead = leadingDeptIds.length > 0;

  // For regular members, find which department they belong to in this project
  const memberRecord = project?.members?.find(m => m._id === user?._id);
  const userDeptId = memberRecord?.department?._id || memberRecord?.department;

  // DEBUGGING LOGS
  console.log("DEBUG PROJECT PERMISSIONS:");
  console.log("isProjectLead:", isProjectLead);
  console.log("isExplicitMember:", isExplicitMember);
  console.log("isAdmin (Global):", isAdmin);
  console.log("leadingDeptIds:", leadingDeptIds);


  const [activeDeptId, setActiveDeptId] = useState(null);

  const getVisibleDepartments = () => {
    if (!project?.departments) return [];

    // 1. Project Lead / Global Admin (Non-Member) sees ALL departments
    if (isProjectLead || (isAdmin && !isExplicitMember)) {
      return project.departments;
    }

    // 2. Dept Lead sees their leading departments
    if (isDeptLead) {
      return project.departments.filter(d => leadingDeptIds.includes(d.department?._id || d.department));
    }

    // 3. Regular Member sees their assigned department
    if (userDeptId) {
      return project.departments.filter(d => (d.department?._id || d.department) === userDeptId);
    }

    return [];
  };

  const visibleDepartments = getVisibleDepartments();

  const getVisibleMilestones = () => {
    if (!project?.milestones) return [];

    // If a Department is selected, strictly filter by that department
    if (activeDeptId) {
      return project.milestones.filter(m => String(m.departmentId) === String(activeDeptId));
    }

    // Fallback/Default (though usually we won't show milestones until dept selected)
    // We can return [] here if we want to force selection, 
    // OR return the role-based list for the "Overview" view if requested.
    // For now, let's keep the role-based logic but usually we'll hide this list if !activeDeptId

    // 1. Project Lead -> All
    if (isProjectLead) return project.milestones;
    // 2. Admin (Non-Member) -> All
    if (isAdmin && !isExplicitMember) return project.milestones;
    // 3. Dept Lead -> Own
    if (isDeptLead) return project.milestones.filter(m => leadingDeptIds.includes(m.departmentId));
    // 4. Member -> Own
    if (userDeptId) return project.milestones.filter(m => m.departmentId === userDeptId);

    return [];
  };

  const getVisibleTasks = () => {
    if (!project?.tasks) return [];

    // Filter tasks based on the Visible Milestones (which are already filtered by Active Dept or Role)
    const visibleMilestoneIds = getVisibleMilestones().map(m => m._id);

    return project.tasks.filter(t => visibleMilestoneIds.includes(t.milestoneId?._id || t.milestoneId));
  };

  const visibleMilestones = getVisibleMilestones();
  const visibleTasks = getVisibleTasks();

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (newTask.employeeIds.length === 0 || !newTask.milestoneId) {
      showToast(newTask.employeeIds.length === 0 ? "Please select at least one team member." : "Please select a milestone for this task.", "warning");
      return;
    }
    try {
      if (isTaskEdit) {
        await axios.patch(`${API_BASE_URL}/tasks/admin/${editingTaskId}`, {
          title: newTask.title,
          description: newTask.description,
          date: newTask.dueDate,
          milestoneId: newTask.milestoneId,
          weightage: newTask.weightage,
        });
        showToast("Task updated successfully!", "success");
      } else {
        await axios.post(`${API_BASE_URL}/tasks`, {
          ...newTask,
          date: newTask.dueDate, // Map dueDate to date expected by backend
          projectId: projectId,
          client: project.client?._id || project.client || undefined,
          assignedBy: user._id,
        });
        showToast("Tasks assigned successfully!", "success");
      }
      setShowTaskModal(false);
      setNewTask({ title: "", description: "", employeeIds: [], dueDate: "", milestoneId: "", weightage: 0, checklist: [] });
      setIsTaskEdit(false);
      setEditingTaskId(null);
      fetchProjectDetails(); // Refresh list
    } catch (err) {
      console.error("Error creating/updating task:", err);
      showToast(isTaskEdit ? "Failed to update task." : "Failed to assign tasks.", "error");
    }
  };

  const openEditTaskModal = (task) => {
    setNewTask({
      title: task.title,
      description: task.description || "",
      employeeIds: [task.employee?._id || task.employee].filter(Boolean),
      dueDate: task.date ? new Date(task.date).toISOString().slice(0, 16) : "",
      milestoneId: task.milestoneId?._id || task.milestoneId || "",
      weightage: task.weightage || 0,
      checklist: task.checklist || [],
    });
    setIsTaskEdit(true);
    setEditingTaskId(task._id);
    setShowTaskModal(true);
  };

  const handleDeleteTask = async (taskId) => {
    const isConfirmed = await confirm(
      "Are you sure you want to delete this task? This action cannot be undone.",
      "Delete Task"
    );
    if (isConfirmed) {
      try {
        await axios.delete(`${API_BASE_URL}/tasks/${taskId}`);
        showToast("Task deleted successfully!", "success");
        fetchProjectDetails();
      } catch (err) {
        console.error("Error deleting task:", err);
        showToast("Failed to delete task.", "error");
      }
    }
  };

  const openAddTaskModal = (milestoneId) => {
    setIsTaskEdit(false);
    setEditingTaskId(null);
    setNewTask({
      title: "",
      description: "",
      employeeIds: [],
      dueDate: "",
      milestoneId: milestoneId,
      weightage: 0,
      checklist: [],
    });
    setNewChecklistItem("");
    setShowTaskModal(true);
  };

  // Countdown Component
  const CountdownTimer = ({ targetDate }) => {
    const [timeLeft, setTimeLeft] = useState("");
    const [isOverdue, setIsOverdue] = useState(false);

    useEffect(() => {
      const calculateTime = () => {
        if (!targetDate) return;
        const now = new Date();
        const target = new Date(targetDate);
        const diff = target - now;

        if (diff <= 0) {
          setIsOverdue(true);
          setTimeLeft("Overdue");
          return;
        }

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
          (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
        );
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        if (days > 0) {
          setTimeLeft(`${days}d ${hours}h ${minutes}m`);
        } else {
          setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
        }
      };

      calculateTime();
      const timer = setInterval(calculateTime, 1000);
      return () => clearInterval(timer);
    }, [targetDate]);

    return (
      <span
        className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${isOverdue
          ? "bg-red-500/10 text-red-400 animate-pulse"
          : "bg-blue-500/10 text-blue-400"
          }`}
      >
        {timeLeft || "Calculating..."}
      </span>
    );
  };

  const handleTaskReview = async (taskId, action) => {
    try {
      await axios.post(`${API_BASE_URL}/tasks/${taskId}/review`, {
        action,
        feedback: action === "reject" ? "Revision Requested by Team Lead" : "",
        ...(action === "reject" && { userId: user._id }),
      });
      fetchProjectDetails();
    } catch (err) {
      console.error("Error reviewing task:", err);
      showToast("Failed to review task.", "error");
    }
  };

  const openMilestoneModal = (milestone) => {
    setSelectedMilestone(milestone);
    setMilestoneData({ link: milestone.link || "", status: "Under Review" });
    setShowMilestoneModal(true);
  };

  const handleMilestoneSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.patch(
        `${API_BASE_URL}/projects/${projectId}/milestones/${selectedMilestone._id}`,
        {
          link: milestoneData.link,
          status: "Under Review",
          progress: 100, // Assuming submission implies 100% completion for review
        }
      );
      setShowMilestoneModal(false);
      fetchProjectDetails();
      showToast("Milestone deliverable submitted for Admin review.", "success");
    } catch (err) {
      console.error("Error submitting milestone:", err);
      showToast("Failed to submit milestone.", "error");
    }
  };

  // ====================== MANAGEMENT HANDLERS (ADMIN) ======================

  const openAddMilestoneModal = () => {
    setMilestoneForm({ title: "", description: "", weightage: 0, departmentId: "" });
    setIsMilestoneEdit(false);
    setEditingMilestoneId(null);
    setShowManageMilestoneModal(true);
  };

  const openEditMilestoneModal = (milestone) => {
    setMilestoneForm({
      title: milestone.title,
      description: milestone.description,
      weightage: milestone.weightage || 0,
      departmentId: milestone.departmentId || "",
    });
    setIsMilestoneEdit(true);
    setEditingMilestoneId(milestone._id);
    setShowManageMilestoneModal(true);
  };

  const handleAddMilestone = async (e) => {
    e.preventDefault();
    try {
      if (isMilestoneEdit) {
        await axios.patch(
          `${API_BASE_URL}/projects/${projectId}/milestones/${editingMilestoneId}`,
          milestoneForm
        );
        showToast("Milestone updated.", "success");
      } else {
        await axios.post(
          `${API_BASE_URL}/projects/${projectId}/milestones`,
          milestoneForm
        );
        showToast("Milestone added to protocol.", "success");
      }
      fetchProjectDetails();
      setShowManageMilestoneModal(false);
      setMilestoneForm({ title: "", description: "", weightage: 0 });
      setIsMilestoneEdit(false);
      setEditingMilestoneId(null);
    } catch (err) {
      console.error("Error saving milestone:", err);
      showToast("Operation failed.", "error");
    }
  };

  const handleDeleteMilestone = async (milestoneId) => {
    const isConfirmed = await confirm(
      "Are you sure you want to delete this milestone? This action cannot be undone.",
      "Delete Milestone"
    );
    if (isConfirmed) {
      try {
        await axios.delete(
          `${API_BASE_URL}/projects/${projectId}/milestones/${milestoneId}`
        );
        showToast("Milestone deleted.", "success");
        fetchProjectDetails();
      } catch (err) {
        console.error(err);
        showToast("Error deleting milestone.", "error");
      }
    }
  };

  const handleApproveMilestone = async (milestoneId, action) => {
    try {
      if (action === "reject") {
        setRejectionModal({
          isOpen: true,
          milestoneId,
          reason: "",
        });
        return;
      }

      const status = "Completed";
      await axios.patch(
        `${API_BASE_URL}/projects/${projectId}/milestones/${milestoneId}`,
        { status, progress: 100 }
      );
      fetchProjectDetails();
      showToast("Milestone approved!", "success");
    } catch (err) {
      console.error("Error approving milestone:", err);
      showToast("Error updating milestone status.", "error");
    }
  };

  const handleConfirmRejection = async () => {
    try {
      if (!rejectionModal.reason.trim()) {
        showToast("Please provide a reason for rejection.", "error");
        return;
      }

      await axios.patch(
        `${API_BASE_URL}/projects/${projectId}/milestones/${rejectionModal.milestoneId}`,
        {
          status: "Rejected",
          feedback: rejectionModal.reason,
          progress: 90,
        }
      );
      fetchProjectDetails();
      setRejectionModal({
        isOpen: false,
        milestoneId: null,
        reason: "",
      });
      showToast("Milestone rejected with feedback.", "success");
    } catch (err) {
      console.error(err);
      showToast("Error rejecting milestone.", "error");
    }
  };

  // ====================== PROJECT EDIT HANDLERS ======================

  const openEditProjectModal = () => {
    setProjectForm({
      name: project.name,
      description: project.description,
      teamLead: project.teamLead?._id || project.teamLead,
      members: project.members?.map((m) => m._id || m),
      startDate: project.startDate ? new Date(project.startDate).toISOString().split("T")[0] : "",
      endDate: project.endDate ? new Date(project.endDate).toISOString().split("T")[0] : "",
      status: project.status,
      client: project.client?._id || project.client || "",
      departments: project.departments?.map((d) => {
        if (d.department) {
          return {
            department: d.department._id || d.department,
            teamLead: d.teamLead?._id || d.teamLead
          };
        }
        return { department: d._id || d, teamLead: null };
      }) || [],
    });
    setShowEditProjectModal(true);
  };
  const handleProjectChange = (e) => {
    const { name, value } = e.target;
    if (name === "teamLead") {
      setProjectForm({
        ...projectForm,
        [name]: value,
        members: projectForm.members.filter((id) => id !== value),
      });
    } else {
      setProjectForm({ ...projectForm, [name]: value });
    }
  };

  const toggleDepartment = (deptId) => {
    setProjectForm((prev) => {
      const exists = prev.departments.find(d => (d.department?._id || d.department) === deptId);
      let newDepartments;
      let newMembers = prev.members;

      if (exists) {
        newDepartments = prev.departments.filter(d => (d.department?._id || d.department) !== deptId);
        // Remove members belonging to this department
        const deptEmpIds = employees
          .filter(e => (e.department?._id || e.department) === deptId)
          .map(e => e._id);

        newMembers = prev.members.filter(mId => !deptEmpIds.includes(mId));
      } else {
        newDepartments = [...prev.departments, { department: deptId, teamLead: null }];
      }
      return { ...prev, departments: newDepartments, members: newMembers };
    });
  };

  const updateDepartmentLead = (deptId, leadId) => {
    setProjectForm((prev) => {
      const newDepartments = prev.departments.map(d => {
        if ((d.department?._id || d.department) === deptId) {
          return { ...d, teamLead: leadId };
        }
        return d;
      });

      // Also ensure the selected lead is added to the members list
      let newMembers = prev.members;
      if (leadId && !newMembers.includes(leadId)) {
        newMembers = [...newMembers, leadId];
      }

      return { ...prev, departments: newDepartments, members: newMembers };
    });
  };

  const toggleMember = (empId) => {
    setProjectForm((prev) => {
      const isSelected = prev.members.includes(empId);
      const newMembers = isSelected
        ? prev.members.filter((id) => id !== empId)
        : [...prev.members, empId];
      return { ...prev, members: newMembers };
    });
  };

  const handleEditProjectSubmit = async (e) => {
    e.preventDefault();
    try {
      const auditInfo = {
        userId: user._id,
        userName: user.fullName,
        timestamp: new Date(),
      };

      await axios.patch(
        `${API_BASE_URL}/projects/${projectId}`,
        { ...projectForm, lastModifiedBy: auditInfo }
      );
      showToast("Project directives updated successfully!", "success");
      setShowEditProjectModal(false);
      fetchProjectDetails();
    } catch (error) {
      console.error("Error updating project:", error);
      showToast("Error updating project.", "error");
    }
  };

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center text-blue-400 font-bold animate-pulse" >
        Loading Project Details...
      </div >
    );

  if (!project)
    return (
      <div className="flex h-screen items-center justify-center text-red-400 font-bold">
        Project Not Found or Access Denied.
      </div>
    );

  return (
    <div className={`employee-project-details min-h-screen transition-colors duration-300 p-4 pb-10 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
<div className="mb-6 flex flex-col gap-4">
         <button
           onClick={() => navigate(-1)}
           className={`w-max flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border shadow transition-all font-medium uppercase text-[8px] tracking-wider active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900 shadow-blue-900/5'}`}
         >
           <FaArrowLeft /> BACK TO PROJECTS
         </button>
         <div className={`flex flex-col lg:flex-row justify-between items-start lg:items-end border-b pb-6 gap-3 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
           <div className="max-w-full">
             <div className={`text-[7px] font-medium uppercase mb-1 ${isDarkMode ? 'text-blue-500' : 'text-blue-600'}`}>
               {project.client?.companyName ? `ENTITY: ${project.client.companyName}` : 'INTERNAL PROTOCOL'}
             </div>
             <h1 className={`text-xl sm:text-2xl font-bold tracking-tight leading-tight truncate ${isDarkMode ? 'text-white' : 'text-blue-700'}`}>{project.name}</h1>
           </div>
           <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
             <div className="flex items-center gap-2 flex-1 sm:flex-initial">
              {(isProjectLead || user?.role === "admin" || (user?.designation?.toLowerCase() || "").includes("admin")) && (
<button
               onClick={openEditProjectModal}
               className={`p-2 rounded-lg border shadow transition-all active:scale-95 cursor-pointer flex-1 sm:flex-initial flex items-center justify-center ${isDarkMode ? 'bg-slate-800 border-slate-700 text-blue-400 hover:text-white hover:bg-slate-700' : 'bg-white border-gray-100 text-slate-400 hover:text-blue-600'}`}
               title="Configure Protocol"
             >
               <FaEdit size={14} />
             </button>
           )}
           <span
             className={`flex-1 sm:flex-initial flex items-center justify-center px-3 py-2 rounded text-[7px] font-medium uppercase border transition-all whitespace-nowrap ${project.status === "active"
                   ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                   : (isDarkMode ? "bg-amber-900/20 text-amber-400 border-amber-800/40" : "bg-amber-50 text-amber-600 border-amber-100")
                   }`}
           >
             STATUS: {project.status}
           </span>
         </div>

         <button
            onClick={() => navigate(`/projects/${projectId}/strategic-report`)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium uppercase text-[8px] shadow-md shadow-blue-500/20 hover:bg-blue-700 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <FaChartBar size={10} /> REPORT
          </button>
        </div>
      </div>
    </div>

{/* Global Project Vitals */}
      <div className="grid grid-cols-6 gap-2 sm:gap-3 mb-6">
        {(() => {
          // Calculate stats based on VISIBLE data
          const totalVisibleMilestones = visibleMilestones.length;
          const totalVisibleTasks = visibleTasks.length;
          const totalProgress = totalVisibleMilestones > 0
            ? visibleMilestones.reduce((acc, m) => acc + (m.progress || 0), 0) / totalVisibleMilestones
            : 0;

          return [
            {
              label: "INTEGRITY",
              val: `${Math.round(totalProgress)}%`,
              sub: "Phase Maturity",
              icon: <FaChartBar />,
              color: "text-emerald-500",
              bg: "bg-emerald-500/10"
            },
            {
              label: "CAPACITY",
              val: totalVisibleMilestones,
              sub: "Protocols",
              icon: <FaProjectDiagram />,
              color: "text-purple-500",
              bg: "bg-purple-500/10"
            },
            {
              label: "DEADLINE",
              val: project.endDate ? new Date(project.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : "N/A",
              sub: "Expiry",
              icon: <FaCalendarAlt />,
              color: "text-rose-500",
              bg: "bg-rose-500/10"
            },
            {
              label: "TOTAL",
              val: project.milestones?.length || 0,
              sub: "Milestones",
              icon: <FaTasks />,
              color: "text-blue-500",
              bg: "bg-blue-500/10"
            },
            {
              label: "ARTIFACTS",
              val: project.tasks?.length || 0,
              sub: "Total Tasks",
              icon: <FaTasks />,
              color: "text-amber-500",
              bg: "bg-amber-500/10"
            },
            {
              label: "DEPARTMENTS",
              val: project.departments?.length || 0,
              sub: "Units",
              icon: <FaBuilding />,
              color: "text-indigo-500",
              bg: "bg-indigo-500/10"
            },
          ].map((stat, i) => (
            <div key={i} className={`p-3 rounded-lg border transition-all duration-300 hover:shadow ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded flex items-center justify-center text-[10px] ${stat.bg} ${stat.color}`}>
                  {stat.icon}
                </div>
                <div className="min-w-0">
<p className="text-[8px] font-medium uppercase text-slate-500 truncate">{stat.label}</p>
                   <p className={`text-[14px] font-medium truncate ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{stat.val}</p>
                   <p className="text-[8px] text-slate-500 truncate">{stat.sub}</p>
                </div>
              </div>
            </div>
          ));
        })()}
      </div>

{/* GLOBAL DELIVERABLES VIEW */}
      <DeliverablesView 
        project={project}
        user={user}
        isAdmin={isAdmin}
        isProjectLead={isProjectLead}
        isDeptLead={isDeptLead}
        leadingDeptIds={leadingDeptIds}
        activeDeptId={activeDeptId}
        visibleTasks={visibleTasks}
        fetchProjectDetails={fetchProjectDetails}
        openAddTaskModal={openAddTaskModal}
        openReviewModal={openReviewModal}
        openEditTaskModal={openEditTaskModal}
        handleDeleteTask={handleDeleteTask}
        employees={employees}
        departments={departments}
      />


      <SprintTimeline
        project={project}
        onUpdate={fetchProjectDetails}
        isAdmin={isAdmin || isProjectLead}
        employees={employees}
        departments={departments}
        clients={clients}
      />

      <div className="space-y-8">

        {/* DEPARTMENT SELECTION GRID */}
        {!activeDeptId ? (
          <div className="animate-fade-in mb-20">
<h3 className={`text-[9px] sm:text-[10px] font-medium uppercase tracking-widest mb-6 flex items-center gap-3 ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
               <FaBuilding className="opacity-50" /> SELECT INFRASTRUCTURE TO INITIALIZE
             </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
{visibleDepartments.length > 0 ? (
                 visibleDepartments.map((dept, idx) => {
                   const deptName = dept.department?.name || "Unknown Dept";
                   const deptLead = dept.teamLead?.fullName || "Unassigned";
                   const dId = dept.department?._id || dept.department;

                   // Calculate simple stats for card
                   const deptMilestones = project.milestones?.filter(m => String(m.departmentId) === String(dId)) || [];
                   const deptTasks = project.tasks?.filter(t =>
                     deptMilestones.some(dm => String(dm._id) === String(t.milestoneId?._id || t.milestoneId))
                   ) || [];

                   return (
                     <div
                       key={idx}
                       onClick={() => setActiveDeptId(dId)}
                       className={`group relative overflow-hidden p-5 sm:p-6 rounded-xl border cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:border-blue-500/50 hover:shadow-blue-900/20' : 'bg-white border-gray-100 hover:border-blue-200 shadow-blue-900/5'}`}
                     >
                       <div className={`absolute top-0 right-0 w-24 sm:w-32 h-24 sm:h-32 bg-gradient-to-br from-blue-500/10 to-transparent rounded-bl-[80px] sm:rounded-bl-[100px] transition-transform group-hover:scale-110`} />

                       <div className="relative z-10">
                         <div className="flex justify-between items-start mb-5 sm:mb-6">
                           <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center text-sm sm:text-lg font-bold shadow-lg ${isDarkMode ? 'bg-slate-950 text-blue-400 border border-slate-800' : 'bg-blue-50 text-blue-600'}`}>
                             {deptName.charAt(0)}
                           </div>
                           <div className={`px-2.5 py-1 rounded text-[8px] sm:text-[9px] font-bold uppercase tracking-wider ${isDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-gray-100 text-gray-500'}`}>
                             {deptTasks.length} Artifacts
                           </div>
                         </div>

                         <h4 className={`text-lg sm:text-xl font-bold tracking-tight mb-2 ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
                           {deptName}
                         </h4>
                         <p className="text-[8px] sm:text-[10px] font-medium uppercase tracking-widest text-slate-500">
                           Head: <span className={isDarkMode ? 'text-blue-400' : 'text-blue-600'}>{deptLead}</span>
                         </p>
                       </div>
                     </div>
                   );
                 })
               ) : (
                 <div className="col-span-1 sm:col-span-2 lg:col-span-3 text-center py-20 opacity-50 italic text-sm">
                   Operational clearance required.
                 </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-8 flex items-center gap-4 animate-fade-in">
              <button
                onClick={() => setActiveDeptId(null)}
                className={`p-3 rounded-xl border transition-all hover:scale-105 active:scale-95 ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white' : 'bg-white border-gray-200 text-slate-600 hover:text-blue-600'}`}
              >
                <FaArrowLeft />
              </button>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block">VIEWING DEPARTMENT</span>
                <h2 className={`text-2xl font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  {visibleDepartments.find(d => String(d.department?._id || d.department) === String(activeDeptId))?.department?.name || "Department"}
                </h2>
              </div>
            </div>

            {/* Top Info Grid: Multi-column layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {/* Column 1: Project Overview */}
              <div className={`p-8 rounded-2xl border shadow transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                <h3 className={`text-[10px] font-bold uppercase tracking-[0.3em] mb-6 flex items-center gap-2 ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
                  PROJECT OVERVIEW
                </h3>
                <p className={`text-sm leading-relaxed mb-8 italic font-medium ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  "{project.description}"
                </p>

                <div className="space-y-2">
                  <div className={`flex justify-between items-center py-4 border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">TEAM LEAD</span>
                    <span className={`font-bold px-3 py-1 rounded transition-colors ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border border-blue-900/30' : 'bg-blue-50 text-blue-600'}`}>
                      {project.teamLead?.fullName}
                    </span>
                  </div>
                  <div className={`flex justify-between items-center py-4 ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">TIMELINE</span>
                    <span className="font-medium text-[11px] font-mono">
                      {new Date(project.startDate).toLocaleDateString()} — {new Date(project.endDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Column 2: Communication & Quick Actions */}
              <div className="flex flex-col gap-6 sm:gap-8">
                <div className={`p-6 sm:p-8 rounded-xl border-2 border-dashed shadow transition-all duration-500 ${isDarkMode ? 'bg-slate-900/50 border-blue-900/40 shadow-blue-950/20' : 'bg-white border-blue-100 shadow-blue-900/5'}`}>
                  <h3 className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] sm:tracking-[0.3em] mb-4 sm:mb-6 ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
                    COMMUNICATION
                  </h3>
                  <button
                    onClick={() => {
                      setChatModalOpen(true);
                      const side = user.designation === "Admin" ? "admin" : "employee";
                      axios.patch(`${API_BASE_URL}/projects/${projectId}/read-comments`, { side });
                    }}
                    className="w-full py-4 sm:py-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium uppercase text-[9px] sm:text-[10px] tracking-wider shadow-lg shadow-blue-900/40 transition-all flex items-center justify-center gap-3 sm:gap-4 active:scale-95 cursor-pointer border-none"
                  >
                    <FaComments size={16} />
                    OPEN DISCUSSION
                    {((project.unreadAdmin && isAdmin) ||
                      (project.unreadEmployee && !isAdmin)) && (
                        <span className="w-2 h-2 bg-white rounded-full animate-pulse shadow-lg"></span>
                      )}
                  </button>
                </div>

{(isProjectLead || (isAdmin && !isExplicitMember) || isDeptLead) && (
                   <button
                     onClick={() => openAddTaskModal("")}
                     className="w-full py-4 sm:py-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium uppercase text-[9px] sm:text-[10px] tracking-wider shadow-lg shadow-emerald-900/40 transition-all flex items-center justify-center gap-3 sm:gap-4 active:scale-95 cursor-pointer border-none"
                   >
                     <FaPlus size={14} />
                     ASSIGN TASK
                   </button>
                 )}
               </div>

               {/* Column 3: Team Roster */}
               <div className={`sm:col-span-2 lg:col-span-1 p-6 sm:p-8 rounded-2xl border shadow transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                 <div className="flex justify-between items-center mb-5 sm:mb-6">
                   <h3 className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] sm:tracking-[0.3em] flex items-center gap-2 sm:gap-3 ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
                     <FaUsers className="opacity-50" /> UNIT ROSTER
                   </h3>
                   <span className={`text-[8px] sm:text-[10px] font-medium px-3 sm:px-4 py-1 sm:py-1.5 rounded ${isDarkMode ? 'bg-slate-950 text-blue-400 border border-slate-800' : 'bg-gray-50 text-gray-800 border-gray-100'}`}>
                     {project.members?.filter(m => String(m.department?._id || m.department) === String(activeDeptId))?.length || 0} UNITS
                   </span>
                 </div>
                 <div className="grid grid-cols-1 gap-3 max-h-[320px] overflow-y-auto custom-scrollbar pr-1 sm:pr-2">
                   {project.members
                     ?.filter(m => String(m.department?._id || m.department) === String(activeDeptId))
                     ?.length > 0 ? (
                     project.members
                       .filter(m => String(m.department?._id || m.department) === String(activeDeptId))
                       .map((m) => {
                         const memberTasks = visibleTasks.filter(t => (t.employee?._id || t.employee) === m._id) || [];
                         const completedTasks = memberTasks.filter(t => t.status === 'Completed').length;

                         return (
                           <div
                             key={m._id}
                             className={`flex items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg border transition-all group ${isDarkMode ? 'bg-slate-950/50 border-slate-800 hover:border-blue-900/50' : 'bg-gray-50 border-transparent hover:bg-white hover:border-blue-100 shadow-sm shadow-blue-900/5'}`}
                           >
                             <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex items-center justify-center text-[9px] sm:text-[10px] font-medium shadow transition-all duration-500 group-hover:scale-105 ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border border-blue-900/30' : 'bg-blue-50 text-blue-600'}`}>
                               {m.fullName.charAt(0)}
                             </div>
                             <div className="flex-1 min-w-0">
                               <div className={`text-xs sm:text-sm font-medium tracking-tight truncate ${isDarkMode ? 'text-slate-200' : 'text-gray-800'}`}>
                                 {m.fullName}
                               </div>
                               <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 sm:mt-1">
                                 <span className="text-[8px] sm:text-[9px] text-blue-500 font-medium uppercase tracking-[0.1em] opacity-70 truncate">
                                   {m.designation}
                                 </span>
                                 <span className="w-0.5 h-0.5 bg-slate-700 rounded-full flex-shrink-0"></span>
                                 <span className={`text-[8px] font-medium whitespace-nowrap ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                                   {memberTasks.length} OBJ
                                 </span>
                               </div>
                             </div>
                             {memberTasks.length > 0 && (
                               <div className="text-right flex-shrink-0">
                                 <p className="text-[9px] sm:text-[10px] font-medium text-blue-500">{Math.round((completedTasks / memberTasks.length) * 100)}%</p>
                                 <p className="text-[7px] font-medium text-slate-500 uppercase">LOAD</p>
                               </div>
                             )}
                           </div>
                         );
                       })
                   ) : (
                     <div className="text-center py-10 opacity-50 italic text-[10px]">
                       Personnel unassigned.
                     </div>
                   )}
                </div>
              </div>
            </div>

{/* BOTTOM: Milestones Section */}
             <div className="w-full">
               <div className={`p-6 sm:p-10 rounded-2xl border shadow transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
                 <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 pb-4 sm:pb-6 border-b gap-4 ${isDarkMode ? 'border-slate-800' : 'border-gray-50'}`}>
                   <h3 className={`text-[9px] sm:text-[10px] font-medium uppercase tracking-widest flex items-center gap-3 ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
                     <FaTasks className="opacity-50" /> PROJECT PROTOCOLS
                   </h3>
                   {(isProjectLead || (isAdmin && !isExplicitMember) || isDeptLead) && (
                     <button
                       onClick={openAddMilestoneModal}
                       className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-[8px] sm:text-[9px] font-medium uppercase tracking-wider border transition-all ${isDarkMode ? 'border-slate-800 text-slate-400 hover:text-white hover:border-blue-500' : 'border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200'}`}
                     >
                       <FaPlus size={10} /> Add Protocol
                     </button>
                   )}
                 </div>

                 <div className="space-y-6 max-h-[600px] overflow-y-auto custom-scrollbar pr-2">
                   {visibleMilestones.length === 0 ? (
                     <div className={`text-center py-20 rounded-xl border-2 border-dashed italic text-sm ${isDarkMode ? 'bg-slate-950/50 border-slate-800 text-slate-500' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                       No milestones visible for your role.
                     </div>
                   ) : (
                     visibleMilestones.map((m) => {
                       const isMyDeptMilestone = leadingDeptIds.includes(m.departmentId);
                       const canManageMilestone = isProjectLead || (isAdmin && !isExplicitMember) || isMyDeptMilestone;
                       const canReviewMilestone = isProjectLead || (isAdmin && !isExplicitMember);

                       return (
                         <div
                           key={m._id}
                           id={m._id}
                           className={`p-6 sm:p-10 rounded-xl border transition-all duration-500 group shadow ${isDarkMode ? 'bg-slate-950 border-slate-800 hover:border-blue-900/50 hover:bg-slate-900' : 'bg-white border-gray-50 hover:border-blue-100 hover:shadow-md'}`}
                         >
                           <div className="flex flex-col xl:flex-row justify-between items-start mb-6 gap-6">
                             <div className="flex-1 w-full">
                               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
                                 <h4 className={`text-xl sm:text-2xl font-bold transition-colors ${isDarkMode ? 'text-white group-hover:text-blue-400' : 'text-gray-800 group-hover:text-blue-600'}`}>
                                   {m.title}
                                 </h4>
                                 <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${isDarkMode ? 'bg-amber-900/10 text-amber-400 border-amber-900/30' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                                   <FaPercentage size={10} className="flex-shrink-0" />
                                   <span className="text-[9px] sm:text-[10px] font-medium uppercase tracking-wider whitespace-nowrap">{m.weightage || 0}% IMPACT</span>
                                 </div>
                               </div>
                               {canManageMilestone && (
                                 <div className="flex gap-4 mb-4">
                                   <button onClick={() => openEditMilestoneModal(m)} className="text-slate-400 hover:text-blue-500 transition-colors"><FaEdit size={14} /></button>
                                   <button onClick={() => handleDeleteMilestone(m._id)} className="text-slate-400 hover:text-red-500 transition-colors"><FaTrash size={14} /></button>
                                 </div>
                               )}
                               <p className={`text-[11px] sm:text-xs font-normal leading-relaxed max-w-2xl ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                                 {m.description}
                               </p>
                             </div>
                             <span
                               className={`px-4 py-2 rounded text-[8px] sm:text-[9px] font-medium uppercase tracking-wider border transition-all h-max whitespace-nowrap ${m.status === "Completed"
                                 ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                                 : m.status === "Under Review"
                                   ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800/40" : "bg-purple-50 text-purple-600 border-purple-100")
                                   : (isDarkMode ? "bg-slate-800 text-slate-500 border-slate-700" : "bg-gray-100 text-gray-400 border-gray-200")
                                 }`}
                             >
                               {m.status}
                             </span>
                           </div>

                           {m.feedback && m.status === "Rejected" && (
                             <div className="mb-6 p-5 bg-rose-500/10 border border-rose-500/20 rounded-lg text-[11px] text-rose-300 leading-relaxed">
                               <span className="font-medium text-rose-500 uppercase tracking-wider mr-3">REVISION REQUIRED:</span>
                               {m.feedback}
                             </div>
                           )}

                           <div className="mt-10">
                             <div className="flex justify-between items-center text-[11px] font-medium uppercase tracking-wider mb-4">
                               <span className={isDarkMode ? 'text-slate-500' : 'text-gray-400'}>COMPLETION RATE</span>
                               <div className="flex items-center gap-3">
                                 {m.progress > 100 && (
                                  <span className="text-[9px] bg-rose-500/10 text-rose-500 px-2 py-0.5 rounded-full border border-rose-500/20 animate-pulse">
                                    OVER-WEIGHTAGE (+{m.progress - 100}%)
                                  </span>
                                )}
                                <span className="text-blue-500 font-mono font-bold">{m.progress}%</span>
                              </div>
                            </div>
                            <div className={`h-3 rounded-full overflow-hidden mb-4 border shadow-inner transition-colors duration-500 ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                              <div
                                className={`h-full transition-all duration-1000 ease-out rounded-full shadow-[0_0_12px_rgba(59,130,246,0.5)] ${m.progress > 100 ? 'bg-rose-500' : 'bg-blue-600'}`}
                                style={{ width: `${Math.min(100, m.progress)}%` }}
                              ></div>
                            </div>
                            {m.totalWeightage > 0 && (
                              <p className={`text-[9px] font-black uppercase tracking-widest mb-8 ${isDarkMode ? 'text-slate-600' : 'text-slate-400'}`}>
                                Total Protocols Assigned: <span className={m.totalWeightage > 100 ? 'text-rose-500 font-black' : 'text-blue-500'}>{m.totalWeightage}% weightage</span>
                              </p>
                            )}

                            {canManageMilestone && m.status !== "Completed" && (
                              <button
                                onClick={() => openMilestoneModal(m)}
                                className={`w-full py-4 rounded-xl sm:rounded-2xl text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] sm:tracking-[0.3em] transition-all border shadow-lg active:scale-95 cursor-pointer hover:shadow-blue-500/10 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white hover:bg-blue-600 hover:border-blue-500' : 'bg-gray-50 border-gray-100 text-gray-500 hover:bg-blue-600 hover:text-white'}`}
                              >
                                <FaLink className="opacity-50" /> SUBMIT DELIVERABLE
                              </button>
                            )}

                            {m.link && (
                              <a
                                href={m.link} target="_blank" rel="noreferrer"
                                className="text-[9px] sm:text-[10px] text-blue-400 flex items-center gap-2 sm:gap-3 hover:text-blue-300 mt-4 font-black transition-colors bg-blue-900/10 p-2.5 sm:p-3 rounded-xl border border-blue-900/20 w-max"
                              >
                                <FaLink size={12} /> VIEW DELIVERABLES
                              </a>
                            )}

                            {canReviewMilestone && m.status === "Under Review" && (
                              <div className="flex flex-col sm:flex-row gap-3 mt-6 pt-6 border-t border-dashed border-slate-800">
                                <button
                                  onClick={() => handleApproveMilestone(m._id, "approve")}
                                  className="flex-1 py-3 bg-emerald-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-emerald-700 transition-all border-none"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleApproveMilestone(m._id, "reject")}
                                  className="flex-1 py-3 bg-rose-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-rose-700 transition-all border-none"
                                >
                                  Reject
                                </button>
                              </div>
                            )}

                            {/* Tasks for this Milestone */}
                            {(visibleTasks.filter(task => (task.milestoneId?._id || task.milestoneId) === m._id).length > 0 || canManageMilestone) && (
                              <div className="mt-8 pt-8 border-t border-dashed border-slate-800">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
<h5 className={`text-[9px] sm:text-[10px] font-medium uppercase tracking-wider ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`}>
                                       SUBORDINATE ARTIFACTS
                                     </h5>
                                     <div className="flex items-center gap-3 w-full sm:w-auto">
                                       <span className={`text-[8px] sm:text-[9px] font-medium px-3 py-1 rounded flex-1 sm:flex-initial text-center ${isDarkMode ? 'bg-slate-950 text-blue-400 border border-slate-800' : 'bg-gray-50 text-gray-800 border-gray-100'}`}>
                                         {visibleTasks.filter(task => (task.milestoneId?._id || task.milestoneId) === m._id).length} ACTIVE
                                       </span>
                                       {canManageMilestone && (
                                         <button
                                           onClick={() => openAddTaskModal(m._id)}
                                           className={`flex items-center gap-2 px-3 py-1 rounded text-[9px] font-medium uppercase tracking-wider transition-all ${isDarkMode ? 'bg-emerald-900/20 text-emerald-400 border border-emerald-800 hover:bg-emerald-900/40' : 'bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100'}`}
                                         >
                                           <FaPlus size={8} /> ADD
                                         </button>
                                       )}
                                     </div>
                                   </div>
                                   <div className="space-y-4 max-h-[400px] overflow-y-auto custom-scrollbar pr-1 sm:pr-2">
                                     {visibleTasks.filter(task => (task.milestoneId?._id || task.milestoneId) === m._id).map((task) => (
                                       <div
                                         key={task._id}
                                         className={`py-5 sm:py-6 px-4 sm:px-6 rounded-lg border transition-all duration-300 group shadow-sm hover:shadow ${isDarkMode ? 'bg-slate-950/50 border-slate-800 hover:border-blue-900/50' : 'bg-white border-gray-50 hover:border-blue-100 shadow-blue-900/5'}`}
                                       >
                                         <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-4">
                                           <h6 className={`text-xs sm:text-sm font-medium tracking-tight leading-tight ${isDarkMode ? 'text-slate-200' : 'text-gray-800'}`}>
                                             {task.title}
                                           </h6>
                                           <div className="flex items-center gap-2">
                                             <span
                                               className={`text-[7px] sm:text-[8px] font-medium px-2.5 py-1 rounded uppercase tracking-wider border shadow-xs ${task.status === "Completed"
                                                 ? (isDarkMode ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40" : "bg-emerald-50 text-emerald-600 border-emerald-100")
                                                 : task.status === "Under Review"
                                                   ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800/40" : "bg-purple-50 text-purple-600 border-purple-100")
                                                   : task.status === "Late Submission"
                                                     ? (isDarkMode ? "bg-rose-900/20 text-rose-400 border-rose-800/40 animate-pulse" : "bg-rose-50 text-rose-600 border-rose-100 animate-pulse")
                                                     : (isDarkMode ? "bg-slate-800 text-slate-500 border-slate-700" : "bg-gray-50 text-gray-500 border-gray-100")
                                                 }`}
                                             >
                                               {task.status}
                                             </span>
                                             {task.revisionCount > 0 && (
                                               <span className={`text-[7px] sm:text-[8px] font-medium px-2.5 py-1 rounded uppercase tracking-wider border shadow-xs ${isDarkMode ? 'bg-rose-900/20 text-rose-400 border-rose-800/40' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                                                 REV {task.revisionCount}
                                               </span>
                                             )}
                                           </div>
                                         </div>
                                         <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-4">
                                           <div className={`flex items-center gap-2 px-2 py-1 rounded border text-[7px] sm:text-[8px] font-medium uppercase ${isDarkMode ? 'bg-blue-900/10 text-blue-400 border-blue-900/30' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                                             {task.employee?.fullName || "Unassigned"}
                                           </div>
                                           <div className={`flex items-center gap-1.5 sm:gap-2 px-2 py-1 rounded border ${isDarkMode ? 'bg-amber-900/10 text-amber-400 border-amber-900/30' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                                             <FaPercentage size={8} />
                                             <span className="text-[7px] sm:text-[8px] font-medium uppercase whitespace-nowrap">{task.weightage || 0}% IMPACT</span>
                                           </div>
<span className={`text-[6px] uppercase flex items-center gap-1 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                                              <FaCalendarAlt size={10} className="opacity-50 text-blue-500" />
                                              {new Date(task.date).toLocaleDateString()}
                                           {task.wasOriginallyLate && (
                                             <span className="ml-1 text-[6px] text-rose-500 animate-pulse whitespace-nowrap">
                                               OVERDUE {getOverdueString(task) ? `BY ${getOverdueString(task)}` : ""}
                                             </span>
                                           )}
                                        </span>
                                        <CountdownTimer targetDate={task.date} />
                                      </div>
                                      <div className="flex justify-end gap-2">
                                        {(canManageMilestone) && (task.status === "Under Review" || task.status === "Late Submission") && (
                                          <button
                                            onClick={() => openReviewModal(task)}
                                            className={`px-2 py-1 rounded border transition-all shadow-xs active:scale-95 cursor-pointer flex items-center gap-1 text-[8px] font-medium uppercase ${isDarkMode ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-500' : 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'}`}
                                            title="Review Submission"
                                          >
                                            <FaLink size={10} /> REVIEW
                                          </button>
                                        )}
                                        {(canManageMilestone) && (
                                          <>
                                            <button
                                              onClick={() => openEditTaskModal(task)}
                                              className={`p-2 rounded-lg transition-all hover:scale-110 ${isDarkMode ? 'text-slate-400 hover:text-blue-400' : 'text-slate-400 hover:text-blue-600'}`}
                                              title="Edit Task"
                                            >
                                              <FaEdit size={12} />
                                            </button>
                                            <button
                                              onClick={() => handleDeleteTask(task._id)}
                                              className={`p-2 rounded-lg transition-all hover:scale-110 ${isDarkMode ? 'text-slate-400 hover:text-rose-500' : 'text-slate-400 hover:text-rose-600'}`}
                                              title="Delete Task"
                                            >
                                              <FaTrash size={12} />
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
{/* BOTTOM: Deliverables & Milestones Section */}
             <DeliverablesView 
               project={project}
               user={user}
               isAdmin={isAdmin}
               isProjectLead={isProjectLead}
               isDeptLead={isDeptLead}
               leadingDeptIds={leadingDeptIds}
               activeDeptId={activeDeptId}
               visibleTasks={visibleTasks}
               fetchProjectDetails={fetchProjectDetails}
               openAddTaskModal={openAddTaskModal}
               openReviewModal={openReviewModal}
               openEditTaskModal={openEditTaskModal}
               handleDeleteTask={handleDeleteTask}
               employees={employees}
               departments={departments}
             />
          </>
        )}
      </div>
      {
        showTaskModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-0 sm:p-4 animate-fadeIn">
            <div className={`w-full h-full sm:h-auto sm:max-w-5xl sm:max-h-[85vh] sm:rounded-3xl shadow-2xl border-none sm:border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className={`p-5 group sm:p-6 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-emerald-600 text-white'}`}>
                <div className="pl-2">
<h2 className="text-lg sm:text-xl font-medium tracking-tight">{isTaskEdit ? 'Edit Task' : 'Assign New Task'}</h2>
                   <p className={`text-[6px] uppercase ${isDarkMode ? 'text-emerald-500' : 'text-white/70'}`}>TASK {isTaskEdit ? 'PROTOCOLS' : 'INITIALIZATION'}</p>
                </div>
                <button
                  onClick={() => {
                    setShowTaskModal(false);
                    setIsTaskEdit(false);
                    setEditingTaskId(null);
                    setNewTask({ title: "", description: "", employeeIds: [], dueDate: "", milestoneId: "", weightage: 0, checklist: [] });
                    setNewChecklistItem("");
                  }}
                  className={`p-3 sm:p-3.5 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={18} />
                </button>
              </div>

<div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
                 <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 h-full">
                   {/* Left Column - Employee Selection */}
                   <div className="lg:w-1/3 flex flex-col space-y-3">
                     <div className="flex justify-between items-center">
                       <label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider">UNIT ASSIGNMENT</label>
                        {newTask.employeeIds.length > 0 && (
                          <span className="text-[7px] bg-emerald-600 text-white px-2 py-0.5 rounded animate-pulse">
                            {newTask.employeeIds.length} ACTIVE
                          </span>
                        )}
                     </div>
                     <div className={`border rounded-lg p-3 flex-1 min-h-[150px] overflow-y-auto custom-scrollbar transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                       <div className="grid grid-cols-1 gap-2">
                        {project.members
                          .filter((m) => m._id !== user._id)
                          .filter((m) => {
                            const memberDeptId = m.department?._id || m.department;
                            if (activeDeptId) {
                              return String(memberDeptId) === String(activeDeptId);
                            }
                            if (!newTask.milestoneId) {
                              if (isDeptLead) return leadingDeptIds.includes(memberDeptId);
                              if (isAdmin || isProjectLead) return true;
                            }
                            return true;
                          })
                          .map((m) => {
                            const isSelected = newTask.employeeIds.includes(m._id);
                            return (
                              <div
                                key={m._id}
                                onClick={() => toggleTaskEmployee(m._id)}
className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-all border ${isSelected
                                   ? (isDarkMode ? 'bg-emerald-900/20 border-emerald-600/50 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-700')
                                   : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-white border-white text-slate-500 hover:border-gray-200')
                                   }`}
                               >
                                 <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-emerald-600 border-emerald-600' : 'border-gray-400'}`}>
                                   {isSelected && <FaCheckCircle size={10} className="text-white" />}
                                 </div>
                                 <div className="flex flex-col min-w-0">
                                   <span className="text-[10px] font-medium uppercase truncate">{m.fullName}</span>
                                   <span className="text-[7px] opacity-70 uppercase truncate">{m.designation}</span>
                                 </div>
                               </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>

                  {/* Right Column - All Input Fields */}
                  <div className="lg:w-2/3 space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                      <div className="sm:col-span-2 space-y-2">
                        <label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider ml-2 block">ARTIFACT TITLE</label>
                        <input
                          type="text" required
                          className={`w-full px-5 py-4 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-400 focus:border-transparent'}`}
                          value={newTask.title}
                          onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                          placeholder="Identify protocol..."
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider ml-2 block">WEIGHTAGE (%)</label>
                        <input
                          type="number"
                          className={`w-full px-5 py-4 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-400 focus:border-transparent'}`}
                          value={newTask.weightage}
                          onChange={(e) => setNewTask({ ...newTask, weightage: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider ml-2 block">PARENT PROTOCOL</label>
                        <select
                          className={`w-full px-5 py-4 rounded-xl border outline-none transition-all appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-400 focus:border-transparent'}`}
                          value={newTask.milestoneId}
                          required
                          onChange={(e) => setNewTask({ ...newTask, milestoneId: e.target.value })}
                        >
                          <option value="">Link Milestone</option>
                          {visibleMilestones.map((m) => (
                            <option key={m._id} value={m._id}>{m.title}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider ml-2 block">DEADLINE</label>
                        <input
                          type="datetime-local" required
                          className={`w-full px-5 py-4 rounded-xl border outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-400 focus:border-transparent'}`}
                          value={newTask.dueDate}
                          onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
<label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider ml-2 block">PROTOCOL SPECIFICATIONS</label>
                       <textarea
                         required rows="3"
                         className={`w-full px-4 py-2.5 rounded-lg border outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-400 focus:border-transparent'}`}
                        value={newTask.description}
                        onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                        placeholder="Detailed operational requirements..."
                      />
                    </div>

                    <div className="space-y-2">
<label className="text-[8px] font-medium uppercase text-gray-500 tracking-wider ml-2 block">CRITICAL CHECKPOINTS</label>
                       <div className="space-y-2 mb-3">
                         {(newTask.checklist || []).map((item, idx) => (
                           <div key={idx} className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-gray-50 border-gray-100 text-gray-700'}`}>
                             <span className="text-emerald-500 text-[10px]">•</span>
                             <span className="text-[9px] flex-1">{item.text}</span>
                             <button type="button" onClick={() => setNewTask(prev => ({ ...prev, checklist: prev.checklist.filter((_, i) => i !== idx) }))} className="text-rose-400 hover:text-rose-500 text-[12px] flex-shrink-0 cursor-pointer bg-transparent border-none p-1 active:scale-90 transition-all">✕</button>
                           </div>
                         ))}
                       </div>
                       <div className="flex gap-2">
                         <input
                           type="text"
                           value={newChecklistItem}
                           onChange={e => setNewChecklistItem(e.target.value)}
                           onKeyDown={e => {
                             if (e.key === 'Enter') {
                               e.preventDefault();
                               const trimmed = newChecklistItem.trim();
                               if (trimmed) { setNewTask(prev => ({ ...prev, checklist: [...(prev.checklist || []), { text: trimmed, completed: false }] })); setNewChecklistItem(""); }
                             }
                           }}
                           placeholder="New checkpoint..."
                           className={`flex-1 px-4 py-2 rounded-lg border outline-none transition-all text-[10px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-700 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-emerald-400 focus:border-transparent'}`}
                         />
                         <button type="button" onClick={() => { const t = newChecklistItem.trim(); if (t) { setNewTask(prev => ({ ...prev, checklist: [...(prev.checklist || []), { text: t, completed: false }] })); setNewChecklistItem(""); } }} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] uppercase transition-all active:scale-95 cursor-pointer border-none flex-shrink-0">
                           Add
                         </button>
                       </div>
                    </div>
                  </div>
                </div>
              </div>

<div className="p-4 sm:p-6 border-t transition-colors duration-300">
                 {(() => {
                   const selectedMilestoneForTask = project.milestones?.find(m => m._id === newTask.milestoneId);
                   const targetDeptId = selectedMilestoneForTask?.departmentId;
                   const isAuthorized = !newTask.milestoneId || isAdmin || isProjectLead || leadingDeptIds.includes(targetDeptId);

                   return (
                     <>
                       {!isAuthorized && (
                         <div className="mb-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[7px] uppercase text-center">
                           ⚠️ AUTHENTICATION FAILED: ACCESS RESTRICTED
                         </div>
                       )}
                       <button
                         onClick={handleCreateTask}
                         type="submit"
                         disabled={!isAuthorized}
                         className={`w-full py-3 font-medium uppercase text-[9px] rounded-lg transition-all border-none ${isAuthorized
                           ? "bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 cursor-pointer"
                           : "bg-gray-300 text-gray-500 cursor-not-allowed"}`}
                       >
                         {isTaskEdit ? '✓ Save' : '🚀 Create'}
                       </button>
                     </>
                   );
                 })()}
               </div>
            </div>
          </div>
        )
      }

      {
        showMilestoneModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-0 sm:p-4 animate-fadeIn">
            <div className={`w-full h-full sm:h-auto sm:max-w-md sm:rounded-[32px] sm:rounded-[40px] shadow-2xl border-none sm:border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className={`p-6 sm:p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-purple-600 text-white'}`}>
                <div>
                  <p className={`text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] sm:tracking-[0.3em] mb-1 ${isDarkMode ? 'text-purple-400' : 'text-white/70'}`}>MILESTONE SUBMISSION</p>
                  <h2 className="text-xl sm:text-2xl font-black tracking-tighter">Submit Deliverable</h2>
                </div>
                <button
                  onClick={() => setShowMilestoneModal(false)}
                  className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={18} />
                </button>
              </div>
              <form onSubmit={handleMilestoneSubmit} className="p-6 sm:p-10 space-y-6 sm:space-y-8 flex-1 overflow-y-auto">
                <div className={`p-5 sm:p-6 rounded-[20px] sm:rounded-3xl border transition-colors ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <h3 className={`text-base sm:text-lg font-black tracking-tight mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    {selectedMilestone?.title}
                  </h3>
                  <p className={`text-[10px] sm:text-xs font-medium italic leading-relaxed ${isDarkMode ? 'text-slate-500' : 'text-gray-500'}`}>
                    {selectedMilestone?.description}
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] sm:text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">ARTIFACT REPOSITORY URL</label>
                  <div className="relative">
                    <FaLink className={`absolute left-5 sm:left-6 top-1/2 -translate-y-1/2 text-sm ${isDarkMode ? 'text-blue-500' : 'text-gray-400'}`} />
                    <input
                      type="text" required placeholder="https://cloud-storage.com/artifact..."
                      className={`w-full pl-12 sm:pl-14 pr-5 sm:pr-6 py-4 rounded-xl sm:rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-purple-50'}`}
                      value={milestoneData.link}
                      onChange={(e) => setMilestoneData({ ...milestoneData, link: e.target.value })}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-4 sm:py-5 bg-purple-600 text-white font-black uppercase text-[9px] sm:text-[10px] tracking-[0.3em] sm:tracking-[0.4em] rounded-xl sm:rounded-[24px] shadow-2xl shadow-purple-900/40 hover:bg-purple-700 active:scale-95 transition-all cursor-pointer border-none mt-2"
                >
                  ⚡ SUBMIT FOR REVIEW
                </button>
              </form>
            </div>
          </div>
        )
      }

      {
        chatModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-0 sm:p-4 animate-fadeIn">
            <div className={`w-full h-full sm:h-auto sm:max-w-3xl sm:rounded-[32px] sm:rounded-[40px] shadow-2xl border-none sm:border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className={`p-6 sm:p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/80'}`}>
                <div className="flex items-center gap-4 sm:gap-5">
                  <div className={`w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 ${isDarkMode ? 'bg-blue-900/40 text-blue-400 border border-blue-900/30' : 'bg-blue-600'}`}>
                    <FaComments size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className={`text-lg sm:text-2xl font-black tracking-tighter truncate ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Discussion</h3>
                    <p className={`text-[8px] sm:text-[10px] uppercase tracking-[0.2em] sm:tracking-[0.3em] font-black mt-1 opacity-50 truncate ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>
                      {project.name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setChatModalOpen(false)}
                  className={`p-3 sm:p-4 rounded-[16px] sm:rounded-[20px] shadow-lg border transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
                >
                  <FaTimes size={16} />
                </button>
              </div>
              <div className={`flex-1 overflow-hidden transition-colors ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
                <div className="h-full overflow-y-auto custom-scrollbar p-4 sm:p-8">
                  <UniversalComments type="project" id={projectId} user={user} />
                </div>
              </div>
            </div>
          </div>
        )
      }

      {/* Admin Management Modals */}
      {
        showManageMilestoneModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-0 sm:p-4 animate-fadeIn">
            <div className={`w-full h-full sm:h-auto sm:max-w-md sm:rounded-[32px] sm:rounded-[40px] shadow-2xl overflow-hidden border-none sm:border transition-all duration-500 animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className={`p-6 sm:p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/80'}`}>
                <div>
                  <p className="text-[8px] sm:text-[9px] font-black text-blue-500 uppercase tracking-[0.2em] sm:tracking-[0.3em] mb-1">PROJECT PROTOCOL</p>
                  <h2 className={`text-xl sm:text-2xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                    {isMilestoneEdit ? "Edit Protocol" : "New Protocol"}
                  </h2>
                </div>
                <button
                  onClick={() => setShowManageMilestoneModal(false)}
                  className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-white border text-gray-400 hover:text-gray-900'}`}
                >
                  <FaTimesCircle size={18} />
                </button>
              </div>
              <div className="p-6 sm:p-10 space-y-6 sm:space-y-8 flex-1 overflow-y-auto">
                <form onSubmit={handleAddMilestone} className="space-y-5 sm:space-y-6">
                  <div className="space-y-2">
                    <label className="text-[9px] sm:text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] ml-2 block">
                      ASSIGN DEPARTMENT
                    </label>
                    <select
                      value={milestoneForm.departmentId}
                      onChange={(e) => setMilestoneForm({ ...milestoneForm, departmentId: e.target.value })}
                      className={`w-full px-5 sm:px-6 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    >
                      <option value="">Select Department</option>
                      {project?.departments
                        ?.filter(d => {
                          if (isAdmin || isProjectLead) return true;
                          if (isDeptLead) {
                            const dId = d.department?._id || d.department;
                            return leadingDeptIds.includes(dId);
                          }
                          return false;
                        })
                        .map((dept) => (
                          <option key={dept.department?._id || dept.department} value={dept.department?._id || dept.department}>
                            {dept.department?.name || "Unknown Department"}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] sm:text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] ml-2 block">
                      PROTOCOL TITLE
                    </label>
                    <input
                      value={milestoneForm.title}
                      onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })}
                      placeholder="Identify milestone..."
                      className={`w-full px-5 sm:px-6 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] sm:text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] ml-2 block">
                      SPECIFICATIONS
                    </label>
                    <textarea
                      value={milestoneForm.description}
                      onChange={(e) => setMilestoneForm({ ...milestoneForm, description: e.target.value })}
                      placeholder="Describe protocols and expectations..."
                      rows="3"
                      className={`w-full px-5 sm:px-6 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl border font-bold outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] sm:text-[10px] font-black text-gray-500 uppercase tracking-[0.2em] ml-2 block">
                      IMPACT WEIGHTAGE (%)
                    </label>
                    <input
                      type="number" min="0" max="100"
                      value={milestoneForm.weightage}
                      onChange={(e) => setMilestoneForm({ ...milestoneForm, weightage: e.target.value })}
                      placeholder="E.g. 25"
                      className={`w-full px-5 sm:px-6 py-3.5 sm:py-4 rounded-xl sm:rounded-2xl border font-black outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-blue-500 focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-4 sm:py-5 bg-blue-600 text-white font-black uppercase text-[9px] sm:text-[10px] tracking-[0.3em] sm:tracking-[0.4em] rounded-xl sm:rounded-[24px] shadow-2xl shadow-blue-900/40 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
                  >
                    {isMilestoneEdit ? "Update Protocol" : "Initialize Protocol"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )
      }

      {
        showEditProjectModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-4 animate-fadeIn">
            <div className={`w-[70%] max-w-4xl rounded-[40px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col border transition-all duration-500 animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className={`p-8 flex justify-between items-center border-b transition-colors ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
                <div>
                  <p className={`text-[10px] font-black uppercase tracking-[0.3em] mb-1 ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>PROJECT SETTINGS</p>
                  <h2 className="text-3xl font-black tracking-tighter">Edit Project Details</h2>
                </div>
                <button
                  onClick={() => setShowEditProjectModal(false)}
                  className={`p-4 rounded-2xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimesCircle size={20} />
                </button>
              </div>
              <div className="p-10 overflow-y-auto space-y-8 custom-scrollbar">
                <form onSubmit={handleEditProjectSubmit} className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                        PROJECT NAME
                      </label>
                      <input
                        name="name" value={projectForm.name} onChange={handleProjectChange}
                        placeholder="Project name..."
                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                        CLIENT / PARTNER
                      </label>
                      <select
                        name="client" value={projectForm.client} onChange={handleProjectChange}
                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-white border-blue-100 text-gray-800 focus:ring-4 focus:ring-blue-50'}`}
                        required
                      >
                        <option value="">Select Client</option>
                        {clients.map((c) => (
                          <option key={c._id} value={c._id}>{c.companyName}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                      PROJECT DESCRIPTION
                    </label>
                    <textarea
                      name="description" value={projectForm.description} onChange={handleProjectChange}
                      placeholder="Detailed description..."
                      rows="4"
                      className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="space-y-2 col-span-1 md:col-span-3">
                      <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                        ASSIGN DEPARTMENTS & LEADS
                      </label>
                      <div className={`p-4 rounded-2xl border shadow-xl max-h-[300px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                        {departments.length === 0 ? (
                          <div className="text-center py-4">
                            <p className="text-xs text-gray-500 font-bold mb-1">No Departments Found</p>
                            <p className="text-[10px] text-gray-400">Loading departments...</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {departments.map((dept) => {
                              const existingLink = projectForm.departments.find(d => (d.department?._id || d.department) === dept._id);
                              const isSelected = !!existingLink;

                              const deptEmployees = employees.filter(emp =>
                                ((emp.department?._id || emp.department) === dept._id || (dept && String(dept.head?._id || dept.head) === String(emp._id)))
                              );

                              return (
                                <div
                                  key={dept._id}
                                  className={`p-3 rounded-xl border transition-all ${isSelected
                                    ? (isDarkMode ? "bg-purple-900/10 border-purple-600/50" : "bg-purple-50 border-purple-200")
                                    : (isDarkMode ? "border-slate-800 bg-slate-900/50" : "border-gray-200 bg-white")
                                    }`}
                                >
                                  <div onClick={() => toggleDepartment(dept._id)} className="flex items-center gap-3 cursor-pointer mb-2">
                                    <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${isSelected ? "bg-purple-600 border-purple-600" : "border-slate-400"}`}>
                                      {isSelected && <div className="w-2 h-2 bg-white rounded-sm" />}
                                    </div>
                                    <span className={`text-[10px] sm:text-xs font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{dept.name}</span>
                                  </div>

                                  {isSelected && (
                                    <div className="ml-7 animate-fadeIn">
                                      <select
                                        value={existingLink.teamLead?._id || existingLink.teamLead || ""}
                                        onChange={(e) => updateDepartmentLead(dept._id, e.target.value)}
                                        onClick={(e) => e.stopPropagation()}
                                        className={`w-full p-2 text-[10px] rounded-lg border outline-none font-bold ${isDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-gray-300 text-gray-700'}`}
                                        required
                                      >
                                        <option value="">Select Dept. Lead</option>
                                        {deptEmployees.map(emp => (
                                          <option key={emp._id} value={emp._id}>{emp.fullName} ({emp.designation})</option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                        TEAM LEAD
                      </label>
                      <select
                        name="teamLead" value={projectForm.teamLead} onChange={handleProjectChange}
                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                        required
                      >
                        <option value="">Select Team Lead</option>
                        {employees
                          .map((emp) => (
                            <option key={emp._id} value={emp._id}>{emp.fullName}</option>
                          ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                        START DATE
                      </label>
                      <input
                        type="date" name="startDate" value={projectForm.startDate} onChange={handleProjectChange}
                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                        DEADLINE
                      </label>
                      <input
                        type="date" name="endDate" value={projectForm.endDate} onChange={handleProjectChange}
                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 invert-calendar' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">
                      ASSIGN TEAM MEMBERS
                    </label>
                    <div className={`p-4 rounded-2xl border shadow-xl max-h-[300px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                      {projectForm.departments.length === 0 ? (
                        <p className="text-center text-xs text-gray-400 font-bold py-4">Please select departments to view available team members.</p>
                      ) : (
                        projectForm.departments.map(deptConfig => {
                          const deptId = deptConfig.department?._id || deptConfig.department;
                          const dept = departments.find(d => d._id === deptId);
                          const deptEmployees = employees.filter(emp =>
                            ((emp.department?._id || emp.department) === deptId || (dept && String(dept.head?._id || dept.head) === String(emp._id))) &&
                            emp._id !== projectForm.teamLead
                          );

                          if (!dept) return null;

                          return (
                            <div key={deptId} className="mb-6 last:mb-0">
                              <h4 className={`text-[10px] font-black uppercase tracking-widest mb-3 pl-2 border-b pb-1 ${isDarkMode ? 'text-blue-500 border-slate-800' : 'text-blue-600 border-gray-200'}`}>
                                {dept.name}
                              </h4>
                              {deptEmployees.length === 0 ? (
                                <p className="text-[9px] italic opacity-50 pl-2">No eligible members found.</p>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {deptEmployees.map((emp) => {
                                    const isSelected = projectForm.members.includes(emp._id);
                                    return (
                                      <div
                                        key={emp._id}
                                        onClick={() => toggleMember(emp._id)}
                                        className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all border ${isSelected
                                          ? (isDarkMode ? "bg-blue-900/20 border-blue-600/50" : "bg-blue-50 border-blue-200")
                                          : (isDarkMode ? "hover:bg-slate-900 border-transparent" : "hover:bg-white border-transparent")
                                          }`}
                                      >
                                        <div className={`w-4 h-4 rounded flex items-center justify-center border transition-all ${isSelected ? "bg-blue-600 border-blue-600" : "border-slate-400"}`}>
                                          {isSelected && <div className="w-2 h-2 bg-white rounded-sm" />}
                                        </div>
                                        <div className="flex flex-col">
                                          <span className={`text-xs font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>{emp.fullName}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="pt-8 border-t border-dashed border-slate-800">
                    <button
                      type="submit"
                      className="w-full py-5 bg-blue-600 text-white font-black uppercase text-[10px] tracking-[0.4em] rounded-[24px] shadow-2xl shadow-blue-900/40 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
                    >
                      ✓ DEPLOY UPDATED PROTOCOL
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )
      }

      {
        rejectionModal.isOpen && (
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-[150] p-0 sm:p-4 animate-fadeIn">
            <div className={`w-full h-full sm:h-auto sm:max-w-md sm:rounded-[32px] sm:rounded-[40px] shadow-2xl border-none sm:border overflow-hidden animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-rose-950/20' : 'bg-white border-gray-100 shadow-rose-900/5'}`}>
              <div className="p-6 sm:p-10 text-center flex flex-col justify-center h-full">
                <div className={`w-12 h-12 sm:w-16 sm:h-16 rounded-[16px] sm:rounded-[20px] flex items-center justify-center mx-auto mb-4 sm:mb-6 transition-all duration-500 hover:rotate-6 ${isDarkMode ? 'bg-rose-900/20 text-rose-500 border border-rose-900/30 shadow-lg' : 'bg-rose-50 text-rose-500 border border-rose-100'}`}>
                  <FaTimesCircle size={28} />
                </div>
                <h2 className={`text-xl sm:text-2xl font-black uppercase tracking-tighter mb-2 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                  REQUEST REVISION
                </h2>
                <p className={`text-[11px] sm:text-sm mb-6 sm:mb-8 font-medium leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                  Provide feedback on required changes.
                </p>

                <textarea
                  autoFocus
                  value={rejectionModal.reason}
                  onChange={(e) => setRejectionModal({ ...rejectionModal, reason: e.target.value })}
                  placeholder="Explain the required protocol updates..."
                  rows="4"
                  className={`w-full px-5 sm:px-6 py-4 sm:py-5 rounded-xl sm:rounded-[24px] text-xs sm:text-sm font-bold outline-none transition-all shadow-xl resize-none mb-6 sm:mb-8 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-rose-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-rose-50/50'}`}
                />

                <div className="flex flex-col gap-3 sm:gap-4">
                  <button
                    onClick={handleConfirmRejection}
                    className="w-full py-4 sm:py-5 rounded-xl sm:rounded-[24px] bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-[9px] sm:text-[10px] tracking-[0.3em] sm:tracking-[0.4em] shadow-2xl shadow-rose-900/40 active:scale-95 transition-all cursor-pointer border-none"
                  >
                    🚀 SUBMIT FEEDBACK
                  </button>
                  <button
                    onClick={() => setRejectionModal({ ...rejectionModal, isOpen: false })}
                    className={`w-full py-4 sm:py-5 rounded-xl sm:rounded-[24px] transition-all font-black text-[9px] sm:text-[10px] uppercase tracking-[0.3em] sm:tracking-[0.4em] active:scale-95 cursor-pointer border shadow-sm ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300' : 'bg-white border-gray-200 text-slate-400 hover:text-gray-900 hover:bg-gray-50'}`}
                  >
                    CANCEL
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      }
      {
        reviewModal.isOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[110] p-0 sm:p-4 animate-fadeIn">
            <div className={`w-full h-full sm:h-auto sm:max-w-lg sm:rounded-[32px] shadow-2xl border-none sm:border overflow-hidden animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'}`}>
              <div className={`p-6 sm:p-8 border-b flex justify-between items-center transition-colors ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600'}`}>
                <div>
                  <p className={`text-[8px] sm:text-[9px] font-black uppercase tracking-[0.2em] sm:tracking-[0.3em] mb-1 ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>ARTIFACT VERIFICATION</p>
                  <h2 className={`text-xl sm:text-2xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-white'}`}>
                    Review Submission
                  </h2>
                </div>
                <button
                  onClick={closeReviewModal}
                  className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                >
                  <FaTimes size={18} />
                </button>
              </div>

              <div className="p-6 sm:p-8 space-y-6 flex-1 overflow-y-auto">
                <div className={`p-4 sm:p-5 rounded-xl sm:rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                  <h3 className={`text-xs sm:text-sm font-black mb-1 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{reviewModal.taskTitle}</h3>
                  <p className="text-[8px] sm:text-[10px] uppercase tracking-widest text-gray-500 font-bold opacity-50">UNIT ARTIFACT</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] ml-2 block mb-2">SUBMISSION REPOSITORY</label>
                    {reviewModal.submissionLink ? (
                      <a
                        href={reviewModal.submissionLink}
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center gap-3 p-3 sm:p-4 rounded-xl border transition-all group ${isDarkMode ? 'bg-blue-900/10 border-blue-900/30 text-blue-400 hover:bg-blue-900/20' : 'bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-100'}`}
                      >
                        <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-blue-600 text-white' : 'bg-white text-blue-600 shadow-sm'}`}>
                          <FaLink size={12} />
                        </div>
                        <span className="text-[10px] sm:text-xs font-bold truncate flex-1">{reviewModal.submissionLink}</span>
                        <FaExternalLinkAlt size={10} className="opacity-50 group-hover:opacity-100 transition-opacity" />
                      </a>
                    ) : (
                      <div className={`p-4 rounded-xl border text-[10px] sm:text-xs font-bold italic text-center ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-600' : 'bg-gray-50 border-gray-100 text-gray-400'}`}>
                        No submission link provided.
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-[9px] font-black text-gray-500 uppercase tracking-[0.2em] ml-2 block mb-2">CONTRIBUTION LOG</label>
                    <div className={`p-4 sm:p-5 rounded-xl sm:rounded-2xl border min-h-[80px] sm:min-h-[100px] text-[11px] sm:text-sm leading-relaxed ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-gray-50 border-gray-100 text-gray-600'}`}>
                      {reviewModal.submissionComment || <span className="italic opacity-50">No additional logs provided.</span>}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-dashed border-slate-800/50">
                  <button
                    onClick={() => {
                      handleTaskReview(reviewModal.taskId, "approve");
                      closeReviewModal();
                    }}
                    className="py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[9px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.3em] shadow-lg shadow-emerald-900/20 transition-all active:scale-95 border-none cursor-pointer"
                  >
                    🚀 APPROVE & MERGE
                  </button>
                  <button
                    onClick={() => {
                      handleTaskReview(reviewModal.taskId, "reject");
                      closeReviewModal();
                    }}
                    className="py-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-[9px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.3em] shadow-lg shadow-rose-900/20 transition-all active:scale-95 border-none cursor-pointer"
                  >
                    ✕ REQUEST REVISION
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      }
    </div>

  );
};

export default ProjectDetails;
