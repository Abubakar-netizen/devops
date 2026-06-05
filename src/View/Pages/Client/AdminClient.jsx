import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { useConfirm } from "../../../context/ConfirmContext";
import PermissionGate from "../../../component/Auth/PermissionGate";
import {
    FaPlus,
    FaTrash,
    FaEdit,
    FaEye,
    FaUserTie,
    FaBuilding,
    FaEnvelope,
    FaPhone,
    FaInfoCircle,
    FaTimes,
    FaCheckCircle,
    FaRocket,
    FaCalendarCheck,
    FaLink,
    FaComments,
    FaSearch,
    FaUserAstronaut,
    FaProjectDiagram,
    FaTasks,
    FaCalendarAlt,
    FaClock
} from "react-icons/fa";

const AdminClient = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const { confirm } = useConfirm();

    const isSystemAdmin = user?.role === "superadmin" || user?.role === "admin" || (user?.designation?.toLowerCase() || "").replace(/\s+/g, "") === "superadmin";

    const hasPermission = (required) => {
        if (isSystemAdmin) return true;

        const userPermissions = user?.permissions || [];
        if (userPermissions.includes(required)) return true;

        if (required.includes(':')) {
            const parts = required.split(':');
            const module = parts[0];
            const action = parts[1];

            if (parts.length === 2) {
                if (userPermissions.includes(`${module}:${action}:own_dept`)) return true;
                if (userPermissions.includes(`${module}:${action}:all_dept`)) return true;
                if (userPermissions.includes(`${module}:full_access:all_dept`)) return true;
                if (userPermissions.includes(`${module}:full_access:own_dept`)) return true;
            }
        }
        return false;
    };

    const calculateProgress = (project) => {
        if (!project.milestones || project.milestones.length === 0) return 0;
        const total = project.milestones.reduce((acc, m) => acc + (m.progress || 0), 0);
        return Math.round(total / project.milestones.length);
    };

    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [isEdit, setIsEdit] = useState(false);
    const [currentClient, setCurrentClient] = useState(null);
    const [selectedClientDetails, setSelectedClientDetails] = useState(null);
    const [viewMode, setViewMode] = useState("list"); // 'list' or 'detail'

    const [formData, setFormData] = useState({
        name: "",
        companyName: "",
        email: "",
        contactNumber: "",
        address: "",
        status: "active",
        intelligence: "",
    });

    const [assignModalOpen, setAssignModalOpen] = useState(false);
    const [employees, setEmployees] = useState([]);
    const [allProjects, setAllProjects] = useState([]);
    const [newTask, setNewTask] = useState({
        employeeIds: [],
        projectId: "",
        milestoneId: "",
        weightage: 0,
        title: "",
        dueDate: "",
        description: "",
        checklist: [],
    });

    const [checklistInput, setChecklistInput] = useState("");
    const [editingChecklistIndex, setEditingChecklistIndex] = useState(null);
    const [editingChecklistText, setEditingChecklistText] = useState("");
    const [editingChecklistType, setEditingChecklistType] = useState(null);
    const [bulkModalOpen, setBulkModalOpen] = useState(false);
    const [bulkData, setBulkData] = useState({
        employeeIds: [],
        clientAssignments: [{ client: "", title: "" }],
        description: "",
        dueDate: new Date().toISOString().slice(0, 16),
        weightage: 0,
    });


    const [searchEmployee, setSearchEmployee] = useState("");
    const [auditModalOpen, setAuditModalOpen] = useState(false);
    const [taskToAudit, setTaskToAudit] = useState(null);
    const [reviewFeedback, setReviewFeedback] = useState("");

    // Task Edit State
    const [isTaskEdit, setIsTaskEdit] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState(null);

    useEffect(() => {
        fetchClients();
    }, []);

    const fetchClients = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/clients`);
            setClients(res.data);
            setLoading(false);
        } catch (err) {
            console.error("Error fetching clients:", err);
            showToast("Failed to load operational partners", "error");
            setLoading(false);
        }
    };

    const handleOpenModal = (client = null) => {
        if (client) {
            setIsEdit(true);
            setCurrentClient(client);
            setFormData({
                name: client.name,
                companyName: client.companyName,
                email: client.email || "",
                contactNumber: client.contactNumber || "",
                address: client.address || "",
                status: client.status,
                intelligence: client.intelligence || "",
            });
        } else {
            setIsEdit(false);
            setFormData({
                name: "",
                companyName: "",
                email: "",
                contactNumber: "",
                address: "",
                status: "active",
                intelligence: "",
            });
        }
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (isEdit) {
                await axios.patch(`${API_BASE_URL}/clients/${currentClient._id}`, formData);
                showToast("Client profile updated", "success");
            } else {
                await axios.post(`${API_BASE_URL}/clients`, { ...formData, createdBy: user._id });
                showToast("New client created successfully", "success");
            }
            setShowModal(false);
            fetchClients();
        } catch (err) {
            showToast(err.response?.data?.message || "Action failed", "error");
        }
    };

    const handleDelete = async (id) => {
        const isConfirmed = await confirm("Archive Client?", "Are you sure you want to remove this client? Data will be archived in the system.");
        if (!isConfirmed) return;

        try {
            await axios.delete(`${API_BASE_URL}/clients/${id}`);
            showToast("Client archived successfully", "success");
            fetchClients();
        } catch (err) {
            showToast("Failed to archive partner", "error");
        }
    };

    const fetchClientDetails = async (clientId) => {
        try {
            const res = await axios.get(`${API_BASE_URL}/clients/${clientId}`);
            setSelectedClientDetails(res.data);
            setViewMode("detail");
            fetchTaskDependencies();
        } catch (err) {
            showToast("Failed to retrieve client details", "error");
        }
    };

    const fetchTaskDependencies = async () => {
        try {
            const [empRes, projRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/employees`),
                axios.get(`${API_BASE_URL}/projects`),
            ]);

            const employeesData = empRes.data.filter(
                (e) =>
                    e.designation?.toLowerCase().trim() !== "admin" &&
                    e.designation?.toLowerCase().trim() !== "team lead"
            ).map(emp => ({ ...emp, id: emp._id, name: emp.fullName }));

            setEmployees(employeesData);
            setAllProjects(projRes.data);
        } catch (err) {
            console.error("Error fetching task dependencies:", err);
        }
    };

    const toggleEmployee = (id) => {
        setNewTask(prev => ({
            ...prev,
            employeeIds: prev.employeeIds.includes(id)
                ? prev.employeeIds.filter(eid => eid !== id)
                : [...prev.employeeIds, id]
        }));
    };

    const addChecklistItem = (type) => {
        if (!checklistInput.trim()) return;
        setNewTask({
            ...newTask,
            checklist: [...newTask.checklist, { text: checklistInput.trim(), completed: false }]
        });
        setChecklistInput("");
    };

    const removeChecklistItem = (index) => {
        setNewTask({
            ...newTask,
            checklist: newTask.checklist.filter((_, i) => i !== index)
        });
    };

    const startEditingChecklistItem = (index, text) => {
        setEditingChecklistIndex(index);
        setEditingChecklistText(text);
    };

    const saveEditingChecklistItem = () => {
        if (!editingChecklistText.trim()) return;
        const updatedChecklist = [...newTask.checklist];
        updatedChecklist[editingChecklistIndex].text = editingChecklistText.trim();
        setNewTask({ ...newTask, checklist: updatedChecklist });
        cancelEditingChecklistItem();
    };

    const cancelEditingChecklistItem = () => {
        setEditingChecklistIndex(null);
        setEditingChecklistText("");
    };

    const openEditTaskModal = (task) => {
        setNewTask({
            employeeIds: [task.employee?._id || task.employee].filter(Boolean),
            projectId: task.project?._id || task.project || "",
            milestoneId: task.milestoneId?._id || task.milestoneId || "",
            weightage: task.weightage || 0,
            title: task.title,
            dueDate: task.date ? new Date(task.date).toISOString().slice(0, 16) : "",
            description: task.description || "",
            checklist: task.checklist || [],
        });
        setIsTaskEdit(true);
        setEditingTaskId(task._id);
        setAssignModalOpen(true);
        fetchTaskDependencies();
    };

    const handleAssignTask = async () => {
        if (
            newTask.employeeIds.length === 0 ||
            !newTask.title ||
            !newTask.dueDate ||
            !newTask.description ||
            (newTask.projectId && !newTask.milestoneId)
        ) {
            showToast(newTask.projectId && !newTask.milestoneId ? "Please select a milestone for this project task." : "Please fill all required fields", "warning");
            return;
        }

        try {
            if (isTaskEdit) {
                // Update existing task
                // Since our backend might expect individual updates or a specific structure, 
                // we'll send the fields we want to update.
                // Assuming we can update 'admin' tasks via a specific route or general task update.
                // Checking previous implementation patterns... usually PATCH /tasks/admin/:id or /tasks/:id

                // Constructing update payload. Since multi-employee assignment creates multiple tasks, editing usually targets one task.
                // If user changes employees, it might be complex (creating new tasks vs moving). 
                // For simplicity in this context, we'll assume editing the properties of the *single* selected task `editingTaskId`.
                // If the user selects multiple employees in edit mode, we might warn or just update the one.
                // However, the modal allows multi-select. 
                // If it's a single task edit, we should probably restrict to single employee or just update current task's assignee.
                // Let's assume we update the current task's details.

                await axios.patch(`${API_BASE_URL}/tasks/admin/${editingTaskId}`, {
                    title: newTask.title,
                    description: newTask.description,
                    date: newTask.dueDate,
                    milestoneId: newTask.milestoneId || undefined,
                    weightage: newTask.weightage || 0,
                    employeeId: newTask.employeeIds[0], // Update assignee if changed
                    projectId: newTask.projectId || undefined,
                    checklist: newTask.checklist,
                });
                showToast("Directive updated successfully!", "success");

            } else {
                // Create new task(s)
                await axios.post(`${API_BASE_URL}/tasks`, {
                    employeeIds: newTask.employeeIds,
                    projectId: newTask.projectId || undefined,
                    client: selectedClientDetails.client._id,
                    milestoneId: newTask.milestoneId || undefined,
                    weightage: newTask.weightage || 0,
                    assignedBy: user?._id,
                    title: newTask.title,
                    description: newTask.description,
                    date: newTask.dueDate,
                    checklist: newTask.checklist,
                });
                showToast("Directive deployed to selected personnel!", "success");
            }

            setAssignModalOpen(false);
            setNewTask({
                employeeIds: [],
                projectId: "",
                milestoneId: "",
                weightage: 0,
                title: "",
                dueDate: "",
                description: "",
                checklist: [],
            });
            setChecklistInput("");
            setIsTaskEdit(false);
            setEditingTaskId(null);

            // Refresh details to show new/updated task
            const res = await axios.get(`${API_BASE_URL}/clients/${selectedClientDetails.client._id}`);
            setSelectedClientDetails(res.data);
        } catch (err) {
            console.error("Error adding/updating task:", err);
            showToast(isTaskEdit ? "Failed to update directive." : "Failed to deploy directive.", "error");
        }
    };

    const handleReview = async (action) => {
        try {
            await axios.patch(`${API_BASE_URL}/tasks/${taskToAudit._id}`, {
                status: action === "approve" ? "Completed" : "Revision Required",
                feedback: reviewFeedback,
            });
            showToast(action === "approve" ? "Protocol Finalized" : "Revision Request Deployed", "success");
            setAuditModalOpen(false);
            setTaskToAudit(null);
            setReviewFeedback("");
            // Refresh details
            fetchClientDetails(selectedClientDetails.client._id);
        } catch (err) {
            showToast("Review deployment failed", "error");
        }
    };

    const handleDeleteTask = async (taskId) => {
        const isConfirmed = await confirm("Delete Task?", "Are you sure you want to delete this task? This action cannot be undone.");
        if (!isConfirmed) return;

        try {
            await axios.delete(`${API_BASE_URL}/tasks/${taskId}`);
            showToast("Task deleted successfully", "success");
            // Refresh details
            fetchClientDetails(selectedClientDetails.client._id);
        } catch (err) {
            console.error("Error deleting task:", err);
            showToast("Failed to delete task", "error");
        }
    };

    const toggleBulkEmployee = (id) => {
        setBulkData(prev => ({
            ...prev,
            employeeIds: prev.employeeIds.includes(id)
                ? prev.employeeIds.filter(eid => eid !== id)
                : [...prev.employeeIds, id]
        }));
    };

    const addBulkRow = () => {
        setBulkData(prev => ({
            ...prev,
            clientAssignments: [...prev.clientAssignments, { client: "", title: "" }]
        }));
    };

    const updateBulkRow = (index, field, value) => {
        setBulkData(prev => {
            const newAssignments = [...prev.clientAssignments];
            newAssignments[index][field] = value;
            return { ...prev, clientAssignments: newAssignments };
        });
    };

    const removeBulkRow = (index) => {
        setBulkData(prev => {
            const newAssignments = prev.clientAssignments.filter((_, i) => i !== index);
            return { ...prev, clientAssignments: newAssignments };
        });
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
            // Refresh current client details if we are in detail view
            if (viewMode === "detail" && selectedClientDetails?.client?._id) {
                fetchClientDetails(selectedClientDetails.client._id);
            }
        } catch (err) {
            console.error("Error deploying bulk tasks:", err);
            showToast(err.response?.data?.message || "Failed to deploy bulk tasks.", "error");
        }
    };

    if (loading) return (
        <div className="flex-1 flex items-center justify-center min-h-[400px]">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
    );

    return (
        <div className={`p-4 min-h-screen transition-all duration-500 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gray-50 text-slate-900'}`}>
            <div className="max-w-full mx-auto space-y-5">
                {viewMode === "list" ? (
                    <>
                        {/* Header Section */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div>
                                <p className="text-blue-500 font-black text-[9px] tracking-[0.3em] uppercase mb-1">Client Operations</p>
                                <h1 className="text-2xl font-black tracking-tighter flex items-center gap-3">
                                    Client <span className="text-blue-600">Database</span>

                                </h1>
                            </div>
                            {(hasPermission("manage_clients") || hasPermission("clients:add") || hasPermission("clients:bulk_deploy")) && (
                                <div className="flex gap-2 flex-wrap">
                                    <PermissionGate permissions={["clients:add"]}>
                                        <button
                                            onClick={() => handleOpenModal()}
                                            className="group px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[9px] tracking-[0.3em] rounded-xl shadow-2xl shadow-blue-900/40 transition-all active:scale-95 flex items-center gap-4 border-none cursor-pointer"
                                        >
                                            <div className="w-6 h-6 bg-white/20 rounded-lg flex items-center justify-center group-hover:rotate-90 transition-transform">
                                                <FaPlus size={12} />
                                            </div>
                                            Add New Client
                                        </button>
                                    </PermissionGate>
                                    <PermissionGate permissions={["clients:bulk_deploy"]}>
                                        <button
                                            onClick={() => {
                                                setBulkModalOpen(true);
                                                fetchTaskDependencies();
                                            }}
                                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-black uppercase text-[9px] tracking-[0.3em] transition-all active:scale-95 cursor-pointer shadow-2xl ${isDarkMode ? 'bg-slate-800 text-purple-500 border border-purple-900/30 hover:bg-slate-700 shadow-purple-900/20' : 'bg-white text-purple-600 border border-purple-100 hover:bg-purple-50 shadow-purple-900/10'}`}
                                        >
                                            <div className="w-6 h-6 bg-purple-500/20 rounded-lg flex items-center justify-center">
                                                <FaPlus size={12} className="text-purple-500" />
                                            </div>
                                            BULK DEPLOY
                                        </button>
                                    </PermissionGate>
                                </div>
                            )}
                        </div>

                        {/* Client Portfolio Vitals */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            {[
                                { label: "Partners", val: clients.length, icon: <FaBuilding />, color: "text-blue-500", bg: "bg-blue-500/10" },
                                { label: "Active Channels", val: clients.filter(c => c.status === 'active').length, icon: <FaCheckCircle />, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                                { label: "Integrations", val: clients.filter(c => new Date(c.createdAt) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)).length || 0, icon: <FaPlus />, color: "text-purple-500", bg: "bg-purple-500/10" },
                                { label: "Portfolio Status", val: "Stable", icon: <FaRocket />, color: "text-amber-500", bg: "bg-amber-500/10" },
                            ].map((stat, i) => (
                                <div key={i} className={`p-3 rounded-xl border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                    <div className="flex items-center gap-4">
                                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${stat.bg} ${stat.color}`}>
                                            {stat.icon}
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{stat.label}</p>
                                            <h4 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{stat.val}</h4>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Client Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {clients.map((client) => (
                                <div
                                    key={client._id}
                                    onClick={() => fetchClientDetails(client._id)}
                                    className={`group relative rounded-2xl border p-4 transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl cursor-pointer ${isDarkMode
                                        ? 'bg-slate-900 border-slate-800 hover:border-blue-900/50 shadow-blue-950/20'
                                        : 'bg-white border-gray-100 hover:border-blue-100 shadow-blue-900/5'
                                        }`}
                                >
                                    <div className="flex justify-between items-start mb-6">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-inner ${isDarkMode ? 'bg-slate-950 text-blue-500' : 'bg-blue-50 text-blue-600'}`}>
                                            <FaBuilding size={24} />
                                        </div>
                                        {(hasPermission("manage_clients") || hasPermission("clients:edit") || hasPermission("clients:delete")) && (
                                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-300">
                                                <PermissionGate permissions={["clients:edit"]}>
                                                    <button onClick={(e) => { e.stopPropagation(); handleOpenModal(client); }} className={`p-3 rounded-xl transition-all shadow-lg ${isDarkMode ? 'bg-slate-800 text-emerald-400 hover:bg-emerald-600 hover:text-white' : 'bg-white text-emerald-600 hover:bg-emerald-600 hover:text-white border'}`}><FaEdit size={14} /></button>
                                                </PermissionGate>
                                                <PermissionGate permissions={["clients:delete"]}>
                                                    <button onClick={(e) => { e.stopPropagation(); handleDelete(client._id); }} className={`p-3 rounded-xl transition-all shadow-lg ${isDarkMode ? 'bg-slate-800 text-rose-500 hover:bg-rose-600 hover:text-white' : 'bg-white text-rose-600 hover:bg-rose-600 hover:text-white border'}`}><FaTrash size={14} /></button>
                                                </PermissionGate>
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <h3 className={`text-base font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{client.companyName}</h3>
                                            <p className="text-[10px] font-black uppercase text-blue-500 tracking-widest">{client.name}</p>
                                        </div>

                                        <div className="space-y-1.5 pt-3 border-t border-dashed border-slate-700/50">
                                            <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                                                <FaEnvelope size={12} className="text-blue-500" />
                                                <span className="truncate">{client.email || 'NO_IDENT_MAIL'}</span>
                                            </div>
                                            <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                                                <FaPhone size={12} className="text-blue-500" />
                                                <span>{client.contactNumber || 'NO_IDENT_COMM'}</span>
                                            </div>
                                            <div className="flex items-center gap-3 text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-1">
                                                <span>Added By: {client.createdBy?.fullName || "System"}</span>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-3">
                                            <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest ${client.status === 'active' ? 'bg-emerald-900/20 text-emerald-500 border border-emerald-900/50' : 'bg-rose-900/20 text-rose-600 border border-rose-900/50'}`}>
                                                {client.status}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <PermissionGate permissions={["clients:deploy_directive"]}>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setSelectedClientDetails({ client: client, projects: [], allTasks: [] });
                                                            setAssignModalOpen(true);
                                                            fetchTaskDependencies();
                                                        }}
                                                        className="px-3 py-1 rounded-lg flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white transition-all active:scale-95 shadow-lg shadow-emerald-900/20 border-none cursor-pointer"
                                                    >
                                                        <FaPlus size={10} />
                                                        <span className="text-[10px] font-black uppercase tracking-wider">Deploy</span>
                                                    </button>
                                                </PermissionGate>
                                                <div className={`px-3 py-1 rounded-lg flex items-center gap-2 ${isDarkMode ? 'bg-blue-900/20 border border-blue-900/30' : 'bg-blue-50 border border-blue-100'}`}>
                                                    <FaRocket className="text-blue-500" size={10} />
                                                    <span className={`text-[10px] font-black ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>{client.activeProjectCount || 0} ACTIVE</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="animate-fadeIn">
                        {/* Detail Page View */}
                        <div className="flex flex-col md:flex-row justify-between items-start mb-5 gap-4">
                            <div className="flex-1">
                                <button
                                    onClick={() => setViewMode("list")}
                                    className={`flex items-center gap-2 mb-3 font-black uppercase text-[9px] tracking-widest ${isDarkMode ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-700'} transition-all cursor-pointer`}
                                >
                                    <FaTimes /> Back to Directory
                                </button>
                                <p className="text-blue-500 font-black text-[9px] tracking-[0.3em] uppercase mb-1">Client Profile Analysis</p>
                                <h2 className="text-5xl font-black tracking-tighter">{selectedClientDetails.client.companyName}</h2>
                                <div className="flex items-center gap-3 mt-3 flex-wrap">
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                        Account Manager: <span className="text-blue-500">{selectedClientDetails.client.name}</span>
                                    </span>
                                    <span className="w-1 h-1 bg-slate-700 rounded-full"></span>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                                        Status: <span className={selectedClientDetails.client.status === 'active' ? 'text-emerald-500' : 'text-rose-500'}>{selectedClientDetails.client.status.toUpperCase()}</span>
                                    </span>
                                    <span className="w-1 h-1 bg-slate-700 rounded-full"></span>
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                                        Added By: <span className="text-blue-500">{selectedClientDetails.client.createdBy?.fullName || "System"}</span>
                                    </span>
                                </div>
                            </div>

                            <div className={`p-4 rounded-xl border flex flex-col gap-2 min-w-[220px] ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                <button
                                    onClick={() => navigate(`/adminClient/${selectedClientDetails.client._id}/report`)}
                                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[9px] tracking-[0.2em] rounded-xl shadow-lg shadow-blue-500/20 transition-all active:scale-95 flex items-center justify-center gap-3 border-none cursor-pointer mb-2"
                                >
                                    <FaRocket /> VIEW STRATEGIC REPORT
                                </button>
                                <button
                                    onClick={() => navigate(`/client/${selectedClientDetails.client._id}/kanban`)}
                                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[9px] tracking-[0.2em] rounded-xl shadow-lg shadow-emerald-500/20 transition-all active:scale-95 flex items-center justify-center gap-3 border-none cursor-pointer mb-2"
                                >
                                    <FaTasks /> VIEW WORK FLOW (KANBAN)
                                </button>
                                <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                                    <FaEnvelope size={12} className="text-blue-500" />
                                    <span>{selectedClientDetails.client.email || 'NO_EMAIL'}</span>
                                </div>
                                <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
                                    <FaPhone size={12} className="text-blue-500" />
                                    <span>{selectedClientDetails.client.contactNumber || 'NO_PHONE'}</span>
                                </div>
                            </div>
                        </div>

                        {/* Client Strategic Vitals */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                            {[
                                { label: "CONNECTED OPERATIONS", val: selectedClientDetails.projects.length, sub: "Active Projects", icon: <FaProjectDiagram />, color: "text-blue-500", bg: "bg-blue-500/10" },
                                { label: "TOTAL PROTOCOLS", val: selectedClientDetails.allTasks?.length || 0, sub: "Assignments", icon: <FaTasks />, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                                { label: "PROTOCOL EFFICIENCY", val: selectedClientDetails.projects.length > 0 ? `${Math.round(selectedClientDetails.projects.reduce((acc, p) => acc + calculateProgress(p), 0) / selectedClientDetails.projects.length)}%` : "0%", sub: "Avg. Progress", icon: <FaRocket />, color: "text-purple-500", bg: "bg-purple-500/10" },
                                { label: "RELATIONSHIP MATURITY", val: new Date(selectedClientDetails.client.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }), sub: "Partner Since", icon: <FaCalendarAlt />, color: "text-amber-500", bg: "bg-amber-500/10" },
                            ].map((stat, i) => (
                                <div key={i} className={`p-3 rounded-xl border transition-all duration-300 hover:shadow-lg ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 mb-1">{stat.label}</p>
                                            <h4 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{stat.val}</h4>
                                            <p className="text-[10px] font-bold text-slate-500 mt-1">{stat.sub}</p>
                                        </div>
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.bg} ${stat.color}`}>
                                            {stat.icon}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Associated Projects Section */}
                            <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                <div className="flex justify-between items-center mb-10">
                                    <h4 className="text-xs font-black uppercase tracking-[0.3em] flex items-center gap-3">
                                        <div className="w-2 h-6 bg-blue-600 rounded-full"></div>
                                        Active Projects
                                    </h4>
                                    <span className={`text-[10px] font-black px-4 py-1.5 rounded-xl ${isDarkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                                        {selectedClientDetails.projects.length} ONGOING
                                    </span>
                                </div>
                                <div className="space-y-4">
                                    {selectedClientDetails.projects.length > 0 ? selectedClientDetails.projects.map(proj => {
                                        const progress = calculateProgress(proj);
                                        return (
                                            <div
                                                key={proj._id}
                                                onClick={() => navigate(`/projects/${proj._id}`)}
                                                className={`p-3 rounded-xl border transition-all hover:scale-[1.01] cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 hover:border-blue-900' : 'bg-gray-50 border-gray-50 hover:bg-white hover:shadow-xl'}`}
                                            >
                                                <div className="flex justify-between items-center mb-4">
                                                    <p className="text-base font-black tracking-tight">{proj.name}</p>
                                                    <div className="flex items-center gap-3">
                                                        <span className={`text-[10px] font-black ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>{progress}%</span>
                                                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded ${isDarkMode ? 'bg-blue-900/20 text-blue-400' : 'bg-blue-100 text-blue-700'}`}>{proj.status.toUpperCase()}</span>
                                                    </div>
                                                </div>
                                                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="bg-blue-600 h-full transition-all duration-1000 shadow-[0_0_12px_rgba(37,99,235,0.6)]"
                                                        style={{ width: `${progress}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        );
                                    }) : (
                                        <div className="py-12 text-center text-slate-500 opacity-40">
                                            <FaInfoCircle className="mx-auto mb-4" size={32} />
                                            <p className="text-[10px] font-black uppercase tracking-widest">No active projects found.</p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Client Tasks Section */}
                            <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                <div className="flex justify-between items-center mb-10">
                                    <h4 className="text-xs font-black uppercase tracking-[0.3em] flex items-center gap-3">
                                        <div className="w-2 h-6 bg-emerald-600 rounded-full"></div>
                                        Client Assignments
                                    </h4>
                                    <div className="flex items-center gap-3">
                                        <PermissionGate permissions={["clients:deploy_directive"]}>
                                            <button
                                                onClick={() => setAssignModalOpen(true)}
                                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[9px] font-black uppercase tracking-widest rounded-xl shadow-lg shadow-emerald-900/20 active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                                            >
                                                <FaPlus size={10} />
                                                Deploy Directive
                                            </button>
                                        </PermissionGate>
                                        <span className={`text-[10px] font-black px-4 py-1.5 rounded-xl ${isDarkMode ? 'bg-emerald-900/30 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>
                                            {selectedClientDetails.allTasks?.length || 0} DEPLOYED
                                        </span>
                                    </div>
                                </div>
                                <div className="space-y-4 overflow-y-auto max-h-[400px] custom-scrollbar pr-2">
                                    {selectedClientDetails.allTasks && selectedClientDetails.allTasks.length > 0 ? selectedClientDetails.allTasks.map(task => (
                                        <div key={task._id} className={`p-3 rounded-xl border transition-all hover:scale-[1.01] ${isDarkMode ? 'bg-slate-950 border-slate-800 hover:border-emerald-900' : 'bg-gray-50 border-gray-50 hover:bg-white hover:shadow-xl'}`}>
                                            <div className="flex justify-between items-center">
                                                <div>
                                                    <p className="text-base font-black tracking-tight">{task.title}</p>
                                                    <p className="text-[9px] font-black text-blue-500 uppercase mt-1">Project: {task.project?.name || 'Special Assignment'}</p>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${task.status === 'Completed' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-amber-500/20 text-amber-500'}`}>{task.status}</span>
                                            </div>
                                            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-800/50">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-6 h-6 rounded bg-blue-500 flex items-center justify-center text-[10px] font-black text-white">
                                                        {task.employee?.fullName?.charAt(0)}
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">{task.employee?.fullName || 'N/A'}</p>
                                                </div>
                                                <div className="flex items-center gap-1 text-[10px] font-black text-slate-500">
                                                    <FaClock size={10} className="text-blue-500" />
                                                    {(task.totalWorkedSeconds / 3600).toFixed(1)}h
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {(task.status !== 'Completed') && (
                                                        <PermissionGate permissions={["clients:edit"]}>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    openEditTaskModal(task);
                                                                }}
                                                                className={`p-2 rounded-lg transition-all active:scale-95 cursor-pointer shadow-lg ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-blue-400 hover:bg-slate-700' : 'bg-white text-slate-400 hover:text-blue-600 hover:bg-blue-50 border'}`}
                                                                title="Edit Task"
                                                            >
                                                                <FaEdit size={12} />
                                                            </button>
                                                        </PermissionGate>
                                                    )}
                                                    <PermissionGate permissions={["clients:delete"]}>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDeleteTask(task._id);
                                                            }}
                                                            className={`p-2 rounded-lg transition-all active:scale-95 cursor-pointer shadow-lg ${isDarkMode ? 'bg-slate-800 text-rose-500 hover:text-rose-400 hover:bg-rose-900/30' : 'bg-white text-rose-500 hover:text-rose-600 hover:bg-rose-50 border'}`}
                                                            title="Delete Task"
                                                        >
                                                            <FaTrash size={12} />
                                                        </button>
                                                    </PermissionGate>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setTaskToAudit(task);
                                                            setAuditModalOpen(true);
                                                        }}
                                                        className={`px-4 py-1.5 rounded-xl font-black uppercase text-[8px] tracking-[0.2em] transition-all active:scale-95 cursor-pointer border flex items-center gap-2 ${(task.status === "Under Review" || task.status === "Late Submission")
                                                            ? (isDarkMode ? 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700 shadow-lg shadow-blue-900/40' : 'bg-blue-600 border-blue-500 text-white hover:bg-blue-700 shadow-lg')
                                                            : (isDarkMode ? 'bg-blue-900/20 border-blue-900/30 text-blue-400 hover:bg-blue-600 hover:text-white' : 'bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-600 hover:text-white')
                                                            }`}
                                                    >
                                                        {(task.status === "Under Review" || task.status === "Late Submission") && <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></div>}
                                                        {task.status === "Completed" ? "View Audit" : "Review Task"}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )) : (
                                        <div className="py-12 text-center text-slate-500 opacity-40">
                                            <FaInfoCircle className="mx-auto mb-4" size={32} />
                                            <p className="text-[10px] font-black uppercase tracking-widest">No assignments found.</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Analysis Notes Section */}
                        {selectedClientDetails.client.intelligence && (
                            <div className={`mt-4 p-5 rounded-2xl border relative overflow-hidden ${isDarkMode ? 'bg-blue-900/5 border-blue-900/20' : 'bg-blue-50/30 border-blue-100'}`}>
                                <h4 className="text-[9px] font-black uppercase tracking-[0.3em] text-blue-500 mb-3">Client Analysis & Strategy Notes</h4>
                                <p className={`text-sm font-medium leading-relaxed italic ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                                    "{selectedClientDetails.client.intelligence}"
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Client Setup Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[150] p-4 animate-fadeIn">
                    <div className={`w-full max-w-2xl rounded-[48px] shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                        <div className={`p-10 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-blue-600 text-white'}`}>
                            <div>
                                <p className={`text-[10px] font-black uppercase tracking-[0.4em] mb-2 ${isDarkMode ? 'text-blue-500' : 'text-white/70'}`}>Register New Client</p>
                                <h2 className="text-xl font-black tracking-tighter">{isEdit ? 'Update Profile' : 'Register New Client'}</h2>
                            </div>
                            <button
                                onClick={() => setShowModal(false)}
                                className={`p-4 rounded-2xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                            >
                                <FaTimes size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-10 overflow-y-auto custom-scrollbar max-h-[70vh]">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-[0.2em] ml-4">Name</label>
                                    <div className="relative group">
                                        <FaUserTie className="absolute left-6 top-5 text-slate-600 group-focus-within:text-blue-500 transition-colors" />
                                        <input
                                            type="text" required
                                            className={`w-full pl-14 pr-8 py-5 rounded-3xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            placeholder="Enter Full Name"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-[0.2em] ml-4">Company Name</label>
                                    <div className="relative group">
                                        <FaBuilding className="absolute left-6 top-5 text-slate-600 group-focus-within:text-blue-500 transition-colors" />
                                        <input
                                            type="text" required
                                            className={`w-full pl-14 pr-8 py-5 rounded-3xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={formData.companyName}
                                            onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                                            placeholder="Official Company Name"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-[0.2em] ml-4">Business Email</label>
                                    <div className="relative group">
                                        <FaEnvelope className="absolute left-6 top-5 text-slate-600 group-focus-within:text-blue-500 transition-colors" />
                                        <input
                                            type="email"
                                            className={`w-full pl-14 pr-8 py-5 rounded-3xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            placeholder="email@company.com"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-slate-500 tracking-[0.2em] ml-4">Contact Number</label>
                                    <div className="relative group">
                                        <FaPhone className="absolute left-6 top-5 text-slate-600 group-focus-within:text-blue-500 transition-colors" />
                                        <input
                                            type="text"
                                            className={`w-full pl-14 pr-8 py-5 rounded-3xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={formData.contactNumber}
                                            onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                                            placeholder="+0 000 000 000"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-500 tracking-[0.2em] ml-4">Description</label>
                                <div className="relative group">
                                    <textarea
                                        rows="3"
                                        className={`w-full px-8 py-5 rounded-[32px] border font-bold outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                        value={formData.intelligence}
                                        onChange={(e) => setFormData({ ...formData, intelligence: e.target.value })}
                                        placeholder="Enter full description..."
                                    />
                                </div>
                            </div>

                            <div className="mt-8 flex justify-between items-center px-4">
                                <div className="flex gap-6">
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <input type="radio" checked={formData.status === 'active'} onChange={() => setFormData({ ...formData, status: 'active' })} className="hidden" />
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${formData.status === 'active' ? 'border-emerald-500' : 'border-slate-700'}`}>
                                            {formData.status === 'active' && <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>}
                                        </div>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${formData.status === 'active' ? 'text-emerald-500' : 'text-slate-500'}`}>Active</span>
                                    </label>
                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <input type="radio" checked={formData.status === 'inactive'} onChange={() => setFormData({ ...formData, status: 'inactive' })} className="hidden" />
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${formData.status === 'inactive' ? 'border-rose-500' : 'border-slate-700'}`}>
                                            {formData.status === 'inactive' && <div className="w-2 h-2 bg-rose-500 rounded-full"></div>}
                                        </div>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${formData.status === 'inactive' ? 'text-rose-500' : 'text-slate-500'}`}>Inactive</span>
                                    </label>
                                </div>
                                <button
                                    type="submit"
                                    className="px-12 py-5 bg-blue-600 text-white font-black uppercase text-[9px] tracking-[0.3em] rounded-xl shadow-2xl shadow-blue-900/40 hover:bg-blue-700 active:scale-95 transition-all flex items-center gap-4 border-none cursor-pointer"
                                >
                                    {isEdit ? 'Save Changes' : 'Register'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Task Audit Modal */}
            {auditModalOpen && taskToAudit && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[250] p-4 animate-fadeIn" onClick={() => { setAuditModalOpen(false); setTaskToAudit(null); }}>
                    <div className={`w-full max-w-2xl rounded-[40px] shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-10 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
                            <div>
                                <div className="flex items-center gap-3 mb-2">
                                    <FaTasks className="text-blue-500 opacity-50" />
                                    <p className={`text-[10px] font-black uppercase tracking-[0.3em] ${isDarkMode ? 'text-blue-500' : 'text-slate-400'}`}>Task Information</p>
                                </div>
                                <h2 className={`text-2xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{taskToAudit.title}</h2>
                            </div>
                            <button
                                onClick={() => { setAuditModalOpen(false); setTaskToAudit(null); }}
                                className={`p-4 rounded-2xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-gray-100 text-gray-400 hover:text-gray-900'}`}
                            >
                                <FaTimes size={18} />
                            </button>
                        </div>

                        <div className="p-10 space-y-8 overflow-y-auto max-h-[70vh] custom-scrollbar">
                            <div className="grid grid-cols-2 gap-6">
                                <div className={`p-6 rounded-[24px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">Deadline</p>
                                    <p className={`text-xs font-black font-mono flex items-center gap-2 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                        {new Date(taskToAudit.date).toLocaleDateString()}
                                    </p>
                                </div>
                                <div className={`p-6 rounded-[24px] border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">Personnel</p>
                                    <p className={`text-xs font-black font-mono ${isDarkMode ? 'text-blue-500' : 'text-blue-600'}`}>{taskToAudit.employee?.fullName || "Unassigned"}</p>
                                </div>
                            </div>

                            <div className={`p-6 rounded-[24px] border transition-all ${isDarkMode ? 'bg-blue-900/10 border-blue-900/20' : 'bg-blue-50/50 border-blue-100'}`}>
                                <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-3">Task Briefing</p>
                                <p className={`text-sm leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>"{taskToAudit.description}"</p>
                            </div>

                            {(taskToAudit.submissionLink || taskToAudit.submissionComment || taskToAudit.status === "Under Review" || taskToAudit.status === "Late Submission") && (
                                <div className={`p-6 border rounded-[24px] ${isDarkMode ? 'bg-emerald-900/10 border-emerald-900/20' : 'bg-emerald-50 border-emerald-100'}`}>
                                    <p className={`text-[9px] font-black uppercase tracking-widest mb-3 ${isDarkMode ? 'text-emerald-500' : 'text-emerald-600'}`}>Submitted Deliverable</p>

                                    {taskToAudit.submissionLink ? (
                                        <a
                                            href={taskToAudit.submissionLink} target="_blank" rel="noreferrer"
                                            className={`text-xs font-black break-all flex items-center gap-3 transition-colors mb-4 ${isDarkMode ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-700 hover:text-emerald-800'}`}
                                        >
                                            <FaLink size={14} /> View Work Asset
                                        </a>
                                    ) : (
                                        <div className={`text-xs font-bold italic flex items-center gap-2 mb-4 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                                            <FaLink size={14} className="opacity-50" /> <span className="opacity-70">No deliverable link provided.</span>
                                        </div>
                                    )}

                                    {taskToAudit.submissionComment && (
                                        <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-emerald-100'}`}>
                                            <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Submission Notes</p>
                                            <p className={`text-xs leading-relaxed font-medium italic ${isDarkMode ? 'text-slate-300' : 'text-emerald-900'}`}>{taskToAudit.submissionComment}</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(taskToAudit.status === "Under Review" || taskToAudit.status === "Late Submission") && (
                                <div className={`pt-10 border-t space-y-8 ${isDarkMode ? 'border-slate-800' : 'border-gray-100'}`}>
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-2 block">Review Feedback</label>
                                        <textarea
                                            placeholder="Enter briefing notes for revision or approval..."
                                            className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            rows="3"
                                            value={reviewFeedback}
                                            onChange={(e) => setReviewFeedback(e.target.value)}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-6">
                                        <button
                                            onClick={() => handleReview("approve")}
                                            className="py-5 bg-emerald-600 text-white font-black uppercase text-[9px] tracking-[0.3em] rounded-xl shadow-2xl shadow-emerald-900/40 hover:bg-emerald-700 active:scale-95 transition-all cursor-pointer border-none"
                                        >
                                            Approve Protocol
                                        </button>
                                        <button
                                            onClick={() => handleReview("reject")}
                                            className="py-5 bg-rose-600 text-white font-black uppercase text-[9px] tracking-[0.3em] rounded-xl shadow-2xl shadow-rose-900/40 hover:bg-rose-700 active:scale-95 transition-all cursor-pointer border-none"
                                        >
                                            Request Revision
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className={`p-8 border-t flex justify-center transition-colors ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50/50'}`}>
                            <button
                                onClick={() => { setAuditModalOpen(false); setTaskToAudit(null); }}
                                className={`text-[9px] font-black uppercase tracking-[0.4em] transition-colors py-4 px-10 rounded-2xl ${isDarkMode ? 'text-slate-500 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-900 hover:bg-gray-200'}`}
                            >
                                Close Audit View
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Task Assignment Modal */}
            {assignModalOpen && (
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center z-[200] p-4 animate-fadeIn">
                    <div className={`w-full max-w-5xl h-[80vh] rounded-[32px] shadow-2xl border overflow-hidden flex flex-col md:flex-row animate-zoomIn transition-all duration-700 ${isDarkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-white border-gray-100'}`}>

                        {/* Left Sidebar: Team Selection */}
                        <div className={`w-full md:w-72 border-r p-6 flex flex-col gap-5 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50/50 border-gray-100'}`}>
                            <div>
                                <p className="text-[9px] font-black text-blue-500 uppercase tracking-[0.3em] mb-1">Operational Asset</p>
                                <h3 className="text-lg font-black tracking-tighter">Assign Team</h3>
                            </div>

                            <div className="relative group">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-500 transition-colors" size={10} />
                                <input
                                    type="text"
                                    placeholder="Search agents..."
                                    className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-[10px] font-bold outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white focus:border-blue-700' : 'bg-white border-gray-200 text-slate-900 focus:border-blue-400'}`}
                                    value={searchEmployee}
                                    onChange={(e) => setSearchEmployee(e.target.value)}
                                />
                            </div>

                            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-2">
                                {employees.filter(emp => emp.name.toLowerCase().includes(searchEmployee.toLowerCase())).map((emp) => {
                                    const isSelected = newTask.employeeIds.includes(emp.id);
                                    return (
                                        <div
                                            key={emp.id}
                                            onClick={() => toggleEmployee(emp.id)}
                                            className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-all border group ${isSelected
                                                ? (isDarkMode ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-900/40' : 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-200')
                                                : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:bg-slate-800/50' : 'bg-white border-gray-100 text-slate-600 hover:border-blue-200 hover:bg-blue-50/50')
                                                }`}
                                        >
                                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${isSelected ? 'bg-white/20' : (isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-slate-100 text-slate-400')}`}>
                                                <FaUserAstronaut size={12} />
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <span className={`text-[9px] font-black uppercase tracking-tight truncate ${isSelected ? 'text-white' : (isDarkMode ? 'text-slate-200' : 'text-slate-900')}`}>{emp.name}</span>
                                                <span className={`text-[8px] font-bold uppercase tracking-widest ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>{emp.designation}</span>
                                            </div>
                                            {isSelected && <FaCheckCircle className="ml-auto text-white scale-110" size={12} />}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="pt-3 border-t border-slate-800">
                                <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Selected Assets</p>
                                <div className="flex -space-x-2">
                                    {newTask.employeeIds.length > 0 ? newTask.employeeIds.slice(0, 5).map(id => (
                                        <div key={id} className="w-7 h-7 rounded-full bg-blue-600 border-2 border-slate-900 flex items-center justify-center text-[9px] font-bold text-white uppercase">
                                            {employees.find(e => e.id === id)?.name.charAt(0)}
                                        </div>
                                    )) : <span className="text-[9px] italic text-slate-600">No personnel selected</span>}
                                    {newTask.employeeIds.length > 5 && (
                                        <div className="w-7 h-7 rounded-full bg-slate-800 border-2 border-slate-900 flex items-center justify-center text-[9px] font-bold text-slate-400 uppercase">
                                            +{newTask.employeeIds.length - 5}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right Content: Task Details */}
                        <div className="flex-1 p-8 flex flex-col gap-6 overflow-y-auto custom-scrollbar">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-[9px] font-black text-emerald-500 uppercase tracking-[0.4em] mb-1">{isTaskEdit ? 'Update Mission' : 'Mission Parameters'}</p>
                                    <h2 className="text-2xl font-black tracking-tighter">{isTaskEdit ? 'Update Directive' : <>Construct New <span className="text-blue-600">Directive</span></>}</h2>
                                </div>
                                <button
                                    onClick={() => {
                                        setAssignModalOpen(false);
                                        setIsTaskEdit(false);
                                        setEditingTaskId(null);
                                        setNewTask({
                                            employeeIds: [],
                                            projectId: "",
                                            milestoneId: "",
                                            weightage: 0,
                                            title: "",
                                            dueDate: "",
                                            description: "",
                                            checklist: [],
                                        });
                                        setChecklistInput("");
                                    }}
                                    className={`p-3 rounded-2xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-gray-100 text-gray-500 hover:text-gray-900'}`}
                                >
                                    <FaTimes size={14} />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-5">
                                <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Linked Strategic Project</label>
                                    <div className="relative group">
                                        <select
                                            className={`w-full px-4 py-3 rounded-xl border text-xs font-bold outline-none transition-all shadow-md appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                            value={newTask.projectId}
                                            onChange={(e) => setNewTask({ ...newTask, projectId: e.target.value, milestoneId: "" })}
                                        >
                                            <option value="">Standalone Directive</option>
                                            {allProjects.filter(p => p.client?._id === selectedClientDetails.client._id || p.client === selectedClientDetails.client._id).map((p) => (
                                                <option key={p._id} value={p._id}>{p.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {newTask.projectId && (
                                    <div className="space-y-2 animate-fadeIn">
                                        <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Milestone Alignment</label>
                                        <select
                                            className={`w-full px-4 py-3 rounded-xl border text-xs font-bold outline-none transition-all shadow-md appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                            value={newTask.milestoneId}
                                            required
                                            onChange={(e) => setNewTask({ ...newTask, milestoneId: e.target.value })}
                                        >
                                            <option value="">Select Target Phase</option>
                                            {allProjects.find(p => p._id === newTask.projectId)?.milestones?.map((m) => (
                                                <option key={m._id} value={m._id}>{m.title}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Directive Identifier</label>
                                    <input
                                        type="text"
                                        className={`w-full px-4 py-3 rounded-xl border text-xs font-bold outline-none transition-all shadow-md ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                        value={newTask.title}
                                        onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                                        placeholder="E.g., System Integration Layer..."
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Execution Weight (%)</label>
                                    <input
                                        type="number"
                                        className={`w-full px-4 py-3 rounded-xl border text-xs font-black outline-none transition-all shadow-md ${isDarkMode ? 'bg-slate-950 border-slate-800 text-blue-500 focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                        value={newTask.weightage}
                                        onChange={(e) => setNewTask({ ...newTask, weightage: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Temporal Deadline</label>
                                    <div className="relative group">
                                        <FaCalendarAlt className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-blue-500 transition-colors" size={12} />
                                        <input
                                            type="datetime-local"
                                            className={`w-full pl-10 pr-4 py-3 rounded-xl border text-xs font-bold outline-none transition-all shadow-md ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                            value={newTask.dueDate}
                                            onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Intelligence Briefing</label>
                                <textarea
                                    className={`w-full px-5 py-4 rounded-2xl border text-xs font-bold outline-none transition-all shadow-md resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                    rows="3"
                                    value={newTask.description}
                                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                                    placeholder="Provide comprehensive details and objectives..."
                                />
                            </div>

                            <div className="space-y-2 pt-2">
                                <label className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-2 block">Protocol Checklist</label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        className={`flex-1 px-4 py-3 rounded-xl border text-xs font-bold outline-none transition-all shadow-md ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-2 focus:ring-blue-50'}`}
                                        value={checklistInput}
                                        onChange={(e) => setChecklistInput(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && addChecklistItem('new')}
                                        placeholder="Add operational step..."
                                    />
                                    <button
                                        onClick={() => addChecklistItem('new')}
                                        className={`px-4 rounded-xl font-black transition-all ${isDarkMode ? 'bg-blue-900/40 text-blue-400 hover:bg-blue-900/60' : 'bg-blue-100 text-blue-600 hover:bg-blue-200'}`}
                                    >
                                        ADD
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2 mt-2">
                                    {newTask.checklist.map((item, index) => (
                                        <div
                                            key={index}
                                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[10px] font-bold ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-white border-gray-200 text-gray-700 shadow-sm'}`}
                                        >
                                            {editingChecklistIndex === index ? (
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
                                                            onClick={() => startEditingChecklistItem(index, item.text)}
                                                            className="text-blue-500 hover:text-blue-700 transition-colors"
                                                        >
                                                            <FaEdit size={10} />
                                                        </button>
                                                        <button
                                                            onClick={() => removeChecklistItem(index)}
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

                            <button
                                onClick={handleAssignTask}
                                className="w-full py-4 bg-blue-600 text-white font-black uppercase text-[10px] tracking-[0.5em] rounded-2xl shadow-xl shadow-blue-900/60 hover:bg-blue-700 hover:shadow-blue-900/80 active:scale-[0.98] transition-all cursor-pointer border-none flex items-center justify-center gap-3 group"
                            >
                                <FaRocket className="group-hover:-translate-y-1 group-hover:translate-x-1 transition-transform" />
                                {isTaskEdit ? 'Update Directive' : 'Deploy Directive Alpha'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Task Deployment Modal */}
            {bulkModalOpen && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
                    <div className={`w-[90%] max-w-5xl rounded-[40px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col border animate-zoomIn ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                        <div className={`p-8 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-purple-600 text-white'}`}>
                            <div>
                                <p className={`text-[10px] font-black uppercase tracking-[0.3em] mb-1 ${isDarkMode ? 'text-purple-500' : 'text-white/70'}`}>Bulk Operations</p>
                                <h2 className={`text-xl font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-white'}`}>Strategic Deployment</h2>
                            </div>
                            <button
                                onClick={() => setBulkModalOpen(false)}
                                className={`p-4 rounded-2xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-white/20 text-white hover:bg-white/30'}`}
                            >
                                <FaTimes size={20} />
                            </button>
                        </div>

                        <div className="p-10 overflow-y-auto custom-scrollbar space-y-10">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                {/* Left Side: Assignees */}
                                <div className="space-y-4">
                                    <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">SELECT PERSONNEL</label>
                                    <div className={`p-4 rounded-3xl border max-h-[400px] overflow-y-auto custom-scrollbar ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                        <div className="grid grid-cols-1 gap-2">
                                            {employees.map(emp => {
                                                const isSelected = bulkData.employeeIds.includes(emp.id);
                                                return (
                                                    <div
                                                        key={emp.id}
                                                        onClick={() => toggleBulkEmployee(emp.id)}
                                                        className={`flex items-center gap-4 p-4 rounded-2xl cursor-pointer transition-all border ${isSelected
                                                            ? (isDarkMode ? 'bg-purple-900/20 border-purple-600/50 shadow-lg' : 'bg-purple-50 border-purple-200 shadow-sm')
                                                            : (isDarkMode ? 'hover:bg-slate-900 border-transparent text-slate-400' : 'hover:bg-white border-transparent text-gray-600')}`}
                                                    >
                                                        <div className={`w-5 h-5 rounded-lg flex items-center justify-center border transition-all ${isSelected ? 'bg-purple-600 border-purple-600' : 'border-slate-500'}`}>
                                                            {isSelected && <FaCheckCircle size={10} className="text-white" />}
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <span className="font-bold text-sm">{emp.name}</span>
                                                            <span className="text-[10px] uppercase opacity-60 font-black tracking-widest">{emp.designation || 'Specialist'}</span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>

                                {/* Right Side: Client Assignments */}
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center pr-2">
                                        <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">CLIENT ASSIGNMENTS</label>
                                        <button
                                            onClick={addBulkRow}
                                            className="text-[10px] font-black text-purple-600 flex items-center gap-2 hover:underline border-none bg-transparent cursor-pointer"
                                        >
                                            <FaPlus size={10} /> ADD ROW
                                        </button>
                                    </div>
                                    <div className="space-y-4">
                                        {bulkData.clientAssignments.map((row, index) => (
                                            <div key={index} className={`p-5 rounded-3xl border flex flex-col gap-4 relative animate-fadeIn ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                                {index > 0 && (
                                                    <button
                                                        onClick={() => removeBulkRow(index)}
                                                        className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-all cursor-pointer border-none"
                                                    >
                                                        <FaTimes size={10} />
                                                    </button>
                                                )}
                                                <select
                                                    className={`w-full px-4 py-3 rounded-xl border font-bold text-sm outline-none transition-all appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-purple-600' : 'bg-gray-50 border-gray-200 text-gray-800'}`}
                                                    value={row.client}
                                                    onChange={(e) => updateBulkRow(index, 'client', e.target.value)}
                                                >
                                                    <option value="">Select Partner Entity</option>
                                                    {clients.map(c => <option key={c._id} value={c._id}>{c.companyName}</option>)}
                                                </select>
                                                <input
                                                    placeholder="Unique Directive Title..."
                                                    className={`w-full px-4 py-3 rounded-xl border font-bold text-sm outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white focus:border-purple-600' : 'bg-gray-50 border-gray-200 text-gray-800'}`}
                                                    value={row.title}
                                                    onChange={(e) => updateBulkRow(index, 'title', e.target.value)}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Shared Metadata */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-slate-800">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">TEMPORAL DEADLINE</label>
                                    <input
                                        type="datetime-local"
                                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-purple-50'}`}
                                        value={bulkData.dueDate}
                                        onChange={(e) => setBulkData({ ...bulkData, dueDate: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">STRATEGIC WEIGHTAGE</label>
                                    <input
                                        type="number"
                                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-purple-50'}`}
                                        value={bulkData.weightage}
                                        onChange={(e) => setBulkData({ ...bulkData, weightage: e.target.value })}
                                        placeholder="0"
                                    />
                                </div>
                                <div className="space-y-2 col-span-full">
                                    <label className="text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] ml-2 block">OPERATIONAL DESCRIPTION (Common)</label>
                                    <textarea
                                        rows="3"
                                        className={`w-full px-6 py-4 rounded-2xl border font-bold outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-purple-900 placeholder:text-slate-700' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-purple-50'}`}
                                        value={bulkData.description}
                                        onChange={(e) => setBulkData({ ...bulkData, description: e.target.value })}
                                        placeholder="Provide overarching task context..."
                                    />
                                </div>
                            </div>

                            <div className="pt-8">
                                <button
                                    onClick={handleBulkSubmit}
                                    className="w-full py-6 bg-purple-600 text-white font-black uppercase text-xs tracking-[0.5em] rounded-[30px] shadow-2xl shadow-purple-500/30 hover:bg-purple-700 active:scale-95 transition-all cursor-pointer border-none"
                                >
                                    DEPLOY BATCH DIRECTIVE
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Styles */}
            <style dangerouslySetInnerHTML={{
                __html: `
        .animate-fadeIn { animation: fadeIn 0.3s ease-out forwards; }
        .animate-zoomIn { animation: zoomIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes zoomIn { from { opacity: 0; transform: scale(0.9) translateY(20px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { 
          background: ${isDarkMode ? '#1e293b' : '#e2e8f0'}; 
          border-radius: 10px; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #2563eb; }
      `}} />
        </div>
    );
};

export default AdminClient;
