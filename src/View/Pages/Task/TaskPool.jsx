import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import PermissionGate from "../../../component/Auth/PermissionGate";
import {
    FaProjectDiagram,
    FaTasks,
    FaCheck,
    FaEdit,
    FaTrash,
    FaPlus,
    FaTimes,
    FaCalendarCheck,
    FaLink,
} from "react-icons/fa";
import AttendenceCard from "../../../component/Attendence/AttendenceCard";

const TaskPool = ({ viewMode }) => {
    const { user } = useAuth();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const [poolTasks, setPoolTasks] = useState([]);
    const [loading, setLoading] = useState(true);

    const [subscriptionTaskToAdd, setSubscriptionTaskToAdd] = useState("");
    const [subscriptionDaysToAdd, setSubscriptionDaysToAdd] = useState(1);

    // Roadmap Stage States
    const [stageTitle, setStageTitle] = useState("");
    const [stageDescription, setStageDescription] = useState("");
    const [stageChecklist, setStageChecklist] = useState([]);
    const [stageChecklistInput, setStageChecklistInput] = useState("");
    const [stageChecklistDays, setStageChecklistDays] = useState(1);
    const [stageDays, setStageDays] = useState(1);

    // Admin Create States
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isInsightModalOpen, setIsInsightModalOpen] = useState(false);
    const [insightTask, setInsightTask] = useState(null);
    const [insightTab, setInsightTab] = useState('current'); // 'current' or 'history'
    const [employees, setEmployees] = useState([]);
    const [projects, setProjects] = useState([]);
    const [clients, setClients] = useState([]);
    const [newTask, setNewTask] = useState({
        title: "",
        description: "",
        weightage: 10,
        poolType: "individual",
        department: "",
        isResetable: false,
        projectId: "",
        milestoneId: "",
        client: "",
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + "T18:00",
        checklist: [],
        subscriptionTasks: [],
    });
    const [checklistInput, setChecklistInput] = useState("");
    const [checklistDays, setChecklistDays] = useState(1);
    const [isEditing, setIsEditing] = useState(false);
    const [editingTaskId, setEditingTaskId] = useState(null);
    // Per-task chunk selection map: { [taskId]: Set<chunkIndex> }
    const [selectedChunks, setSelectedChunks] = useState({});

    // Document States
    const [documents, setDocuments] = useState([]);
    const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
    const [isAddDocumentModalOpen, setIsAddDocumentModalOpen] = useState(false);
    const [newDocument, setNewDocument] = useState({ title: "", link: "", department: "" });

    const checkPermission = (p) => user?.permissions?.includes(p) || user?.role === "admin" || (user?.designation?.toLowerCase() || "").includes("admin");
    const isManager = viewMode === "admin";
    const canView = checkPermission("view_task_pool") || checkPermission("manage_task_pool") || (user?.designation?.toLowerCase() || "").includes("team lead");

    useEffect(() => {
        fetchPoolData();
        fetchDocuments();
        if (isManager) {
            fetchAdminSupportData();
        }
    }, [user?._id]);

    const fetchDocuments = async () => {
        try {
            const url = isManager
                ? `${API_BASE_URL}/documents`
                : `${API_BASE_URL}/documents?employeeId=${user._id}`;
            const res = await axios.get(url);
            setDocuments(res.data);
        } catch (err) {
            console.error("Error fetching documents:", err);
            showToast("Failed to fetch documents", "error");
        }
    };

    const fetchPoolData = async () => {
        try {
            setLoading(true);
            const url = isManager
                ? `${API_BASE_URL}/tasks/pool`
                : `${API_BASE_URL}/tasks/pool?employeeId=${user._id}`;

            const res = await axios.get(url);
            setPoolTasks(res.data);
            setLoading(false);
        } catch (err) {
            console.error("Error fetching pool data:", err);
            showToast("Failed to fetch task pool", "error");
            setLoading(false);
        }
    };

    const fetchAdminSupportData = async () => {
        try {
            const [empRes, projRes, clientRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/employees`),
                axios.get(`${API_BASE_URL}/projects`),
                axios.get(`${API_BASE_URL}/clients`),
            ]);
            setEmployees(empRes.data);
            setProjects(projRes.data);
            setClients(clientRes.data);
        } catch (err) {
            console.error("Error fetching support data:", err);
        }
    };

    const handleCreatePoolTask = async () => {
        if (!newTask.title || !newTask.description) {
            showToast("Title and Description are required", "warning");
            return;
        }
        try {
            if (isEditing) {
                await axios.patch(`${API_BASE_URL}/tasks/admin/${editingTaskId}`, {
                    ...newTask,
                    date: newTask.dueDate,
                    subscriptionTasks: newTask.subscriptionTasks || []
                });
                showToast("Pool Template Updated successfully!", "success");
            } else {
                await axios.post(`${API_BASE_URL}/tasks`, {
                    ...newTask,
                    isPool: true,
                    isTemplate: true,
                    date: newTask.dueDate,
                    subscriptionTasks: newTask.subscriptionTasks || []
                });
                showToast("Pool Template Created successfully!", "success");
            }
            setIsCreateModalOpen(false);
            resetForm();
            fetchPoolData();
        } catch (err) {
            showToast(isEditing ? "Failed to update template" : "Failed to create template", "error");
        }
    };

    const resetForm = () => {
        setNewTask({
            title: "",
            description: "",
            weightage: 10,
            poolType: "individual",
            department: "",
            isResetable: false,
            projectId: "",
            milestoneId: "",
            client: "",
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] + "T18:00",
            checklist: [],
            subscriptionTasks: [],
        });
        setIsEditing(false);
        setEditingTaskId(null);
        setSubscriptionTaskToAdd("");
        setSubscriptionDaysToAdd(1);
        // Reset roadmap stage states
        setStageTitle("");
        setStageDescription("");
        setStageChecklist([]);
        setStageChecklistInput("");
        setStageChecklistDays(1);
        setStageDays(1);
    };

    const handleEditClick = (task) => {
        setNewTask({
            title: task.title,
            description: task.description,
            weightage: task.weightage || 10,
            poolType: task.poolType || "individual",
            department: task.department?._id || task.department || "",
            isResetable: task.isResetable || false,
            projectId: task.project?._id || task.project || "",
            milestoneId: task.milestoneId || "",
            client: task.client?._id || task.client || "",
            dueDate: task.date ? new Date(task.date).toISOString().slice(0, 16) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
            checklist: task.checklist ? task.checklist.map(item => ({ ...item })) : [],
            subscriptionTasks: task.subscriptionTasks ? task.subscriptionTasks.map(item => ({ ...item })) : [],
        });
        setEditingTaskId(task._id);
        setIsEditing(true);
        setIsCreateModalOpen(true);
    };

    const addChecklistItem = () => {
        if (!checklistInput.trim()) return;
        setNewTask({
            ...newTask,
            checklist: [...newTask.checklist, {
                text: checklistInput.trim(),
                completed: false,
                days: Number(checklistDays) || 0
            }]
        });
        setChecklistInput("");
        setChecklistDays(1);
    };

    const removeChecklistItem = (index) => {
        const updated = newTask.checklist.filter((_, i) => i !== index);
        setNewTask({ ...newTask, checklist: updated });
    };



    const removeSubscriptionTask = (index) => {
        const updated = newTask.subscriptionTasks.filter((_, i) => i !== index);
        setNewTask({ ...newTask, subscriptionTasks: updated });
    };

    const addStageChecklistItem = () => {
        if (!stageChecklistInput.trim()) return;
        setStageChecklist([...stageChecklist, { text: stageChecklistInput, days: Number(stageChecklistDays) || 0 }]);
        setStageChecklistInput("");
        setStageChecklistDays(1);
    };

    const removeStageChecklistItem = (idx) => {
        setStageChecklist(stageChecklist.filter((_, i) => i !== idx));
    };

    const addFullRoadmapStage = () => {
        if (!stageTitle.trim()) {
            showToast("Stage Title is required", "warning");
            return;
        }
        const newStage = {
            title: stageTitle,
            description: stageDescription,
            checklist: stageChecklist,
            daysToComplete: Number(stageDays) || 1
        };
        setNewTask({
            ...newTask,
            subscriptionTasks: [...(newTask.subscriptionTasks || []), newStage]
        });
        // Reset stage form
        setStageTitle("");
        setStageDescription("");
        setStageChecklist([]);
        setStageDays(1);
    };

    const toggleChunk = (taskId, idx) => {
        setSelectedChunks(prev => {
            const current = new Set(prev[taskId] || []);
            if (current.has(idx)) current.delete(idx);
            else current.add(idx);
            return { ...prev, [taskId]: current };
        });
    };

    const handleClaimTask = async (taskId, chunkIndices = null) => {
        try {
            await axios.post(`${API_BASE_URL}/tasks/${taskId}/claim`, {
                employeeId: user._id,
                chunkIndices: chunkIndices
            });
            // Clear selection for this task
            setSelectedChunks(prev => ({ ...prev, [taskId]: new Set() }));
            showToast(chunkIndices?.length > 0 ? `${chunkIndices.length} chunk(s) claimed!` : "Task claimed!", "success");
            fetchPoolData();
        } catch (err) {
            showToast(err.response?.data?.message || "Failed to claim task", "error");
        }
    };

    const handleDeleteTemplate = async (taskId) => {
        if (window.confirm("Delete this pool template?")) {
            try {
                await axios.delete(`${API_BASE_URL}/tasks/${taskId}`);
                showToast("Template deleted", "success");
                fetchPoolData();
            } catch (err) {
                showToast("Failed to delete template", "error");
            }
        }
    };

    const handleCreateDocument = async () => {
        if (!newDocument.title || !newDocument.link) {
            showToast("Title and Link are required", "warning");
            return;
        }
        try {
            await axios.post(`${API_BASE_URL}/documents`, newDocument);
            showToast("Document added successfully!", "success");
            setIsAddDocumentModalOpen(false);
            setNewDocument({ title: "", link: "", department: "" });
            fetchDocuments();
        } catch (err) {
            showToast("Failed to add document", "error");
        }
    };

    const handleDeleteDocument = async (docId) => {
        if (window.confirm("Delete this document?")) {
            try {
                await axios.delete(`${API_BASE_URL}/documents/${docId}`);
                showToast("Document deleted", "success");
                fetchDocuments();
            } catch (err) {
                showToast("Failed to delete document", "error");
            }
        }
    };

    const poolStats = (() => {
        let totalChunks = 0;
        let claimedChunks = 0;
        let completedChunks = 0;

        poolTasks.forEach(task => {
            if (task.poolType === 'collaborative' && task.checklist) {
                totalChunks += task.checklist.length;
                task.checklist.forEach(item => {
                    if (item.assignedTo) claimedChunks++;
                    if (item.completed) completedChunks++;
                });
            } else {
                totalChunks += 1;
                if (task.employees?.length > 0) claimedChunks++;
                if (task.status === 'Completed') completedChunks++;
            }
        });

        return {
            totalTemplates: poolTasks.length,
            totalChunks,
            claimRate: totalChunks > 0 ? Math.round((claimedChunks / totalChunks) * 100) : 0,
            completionRate: totalChunks > 0 ? Math.round((completedChunks / totalChunks) * 100) : 0
        };
    })();

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
    );

    return (
        <div className={`min-h-screen p-3 transition-all duration-500 ${!isManager ? 'employee-task-pool-fonts' : ''} ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
            {/* Header & Stats */}
            <div className="mb-10 space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div>
                        <h1 className="text-2xl font-black tracking-tighter leading-none">{isManager ? 'Manage' : 'Task'} Pool <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-500">{isManager ? 'Dashboard' : 'Analytics'}</span></h1>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => setIsDocumentModalOpen(true)}
                            className={`group relative px-4 py-2 rounded-lg font-black uppercase text-[11px] tracking-[0.2em] shadow-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3 border-none cursor-pointer overflow-hidden ${isDarkMode ? 'bg-indigo-900/50 text-indigo-300' : 'bg-indigo-50 text-indigo-600'}`}
                        >
                            <FaLink size={10} className="relative z-10" />
                            <span className="relative z-10">{isManager ? "Manage Documents" : "View Documents"}</span>
                        </button>

                        {isManager && (
                            <PermissionGate permissions={["task_pool:add"]}>
                                <button
                                    onClick={() => {
                                        resetForm();
                                        setIsCreateModalOpen(true);
                                    }}
                                    className="group relative px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-950 rounded-lg font-black uppercase text-[11px] tracking-[0.2em] shadow-2xl hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-3 border-none cursor-pointer overflow-hidden"
                                >
                                    <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                    <FaPlus size={10} className="relative z-10" />
                                    <span className="relative z-10">Add New Task</span>
                                </button>
                            </PermissionGate>
                        )}
                    </div>
                </div>

                {isManager && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {[
                            { label: "Active Templates", value: poolStats.totalTemplates, icon: FaProjectDiagram, color: "text-blue-500" },
                            { label: "Market Load", value: poolStats.totalChunks, sub: "Chunks", icon: FaTasks, color: "text-indigo-500" },
                            { label: "Claim Rate", value: `${poolStats.claimRate}%`, icon: FaLink, color: "text-amber-500" },
                            { label: "Global Velocity", value: `${poolStats.completionRate}%`, icon: FaCheck, color: "text-emerald-500" },
                        ].map((s, idx) => (
                            <div key={idx} className={`p-5 rounded-[32px] border transition-all duration-500 ${isDarkMode ? 'bg-slate-900/40 border-slate-800/50 hover:bg-slate-900' : 'bg-white border-gray-100 shadow-sm hover:shadow-xl'}`}>
                                <div className="flex justify-between items-start mb-4">
                                    <div className={`p-3 rounded-2xl ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                                        <s.icon className={s.color} size={16} />
                                    </div>
                                    <div className={`w-1 h-1 rounded-full ${s.color.replace('text-', 'bg-')} shadow-[0_0_10px_rgba(0,0,0,0.5)]`}></div>
                                </div>
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{s.label}</p>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-xl font-black tracking-tighter">{s.value}</span>
                                    {s.sub && <span className="text-[7px] font-bold text-slate-400 uppercase">{s.sub}</span>}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {poolTasks.length === 0 ? (
                    <div className={`flex flex-col items-center justify-center p-20 rounded-[40px] border-2 border-dashed ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-gray-100'}`}>
                    <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mb-6 dark:bg-slate-800">
                        <FaTasks size={32} className="text-slate-300" />
                    </div>
                    <h2 className="text-xl font-black mb-2">No Tasks in Pool</h2>
                    <p className="text-slate-400 text-sm italic">New standardized tasks will appear here</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {poolTasks.map((task) => (
                        <div
                            key={task._id}
                            className={`group relative rounded-xl border p-3 transition-all duration-500 hover:scale-[1.01] hover:shadow-2xl flex flex-col ${isDarkMode
                                ? 'bg-slate-900/40 border-slate-800/60 hover:border-blue-500/30 shadow-2xl shadow-black/20'
                                : 'bg-white/70 backdrop-blur-md border-gray-100 hover:border-blue-200 shadow-xl shadow-slate-200/50'
                                }`}
                        >
                            <div className="flex justify-between items-start mb-6">
                                <div className="flex flex-col gap-2">
                                    <div className={`px-4 py-1.5 rounded-sm text-[9px] font-black uppercase tracking-[0.2em] border w-fit shadow-sm whitespace-nowrap ${task.poolType === 'collaborative' ? 'bg-indigo-600 text-white border-indigo-700' : task.poolType === 'subscription' ? 'bg-amber-500 text-white border-amber-600' : 'bg-blue-600 text-white border-blue-700'
                                        }`}>
                                        {task.poolType === 'collaborative' ? 'Collaborative' : task.poolType === 'subscription' ? 'Subscription' : 'Individual'}
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {task.department && (
                                            <div className={`px-2 py-0.5 rounded-sm text-[8px] font-black uppercase tracking-widest border whitespace-nowrap ${isDarkMode ? 'bg-slate-800 text-slate-400 border-slate-700' : 'bg-slate-100 text-slate-500 border-slate-200'
                                                }`}>
                                                {task.department.name || task.department}
                                            </div>
                                        )}
                                        {task.project && (
                                            <div className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest border border-emerald-500/20 text-emerald-500 bg-emerald-500/5">
                                                {task.project.name || (typeof task.project === 'object' ? 'Project' : task.project)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {isManager && (
                                    <div className="flex gap-1.5">
                                        {task.poolType === 'collaborative' && (
                                            <button
                                                onClick={() => { setInsightTask(task); setIsInsightModalOpen(true); }}
                                                className={`p-2.5 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-indigo-400 hover:bg-indigo-600 hover:text-white' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white border border-indigo-100 shadow-sm'}`}
                                            >
                                                <FaProjectDiagram size={14} />
                                            </button>
                                        )}
                                        <PermissionGate permissions={["task_pool:edit"]}>
                                            <button onClick={() => handleEditClick(task)} className={`p-2.5 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-blue-400 hover:bg-blue-600 hover:text-white' : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white border border-blue-100 shadow-sm'}`}>
                                                <FaEdit size={14} />
                                            </button>
                                        </PermissionGate>
                                        <PermissionGate permissions={["task_pool:delete"]}>
                                            <button onClick={() => handleDeleteTemplate(task._id)} className={`p-2.5 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-rose-400 hover:bg-rose-600 hover:text-white' : 'bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white border border-rose-100 shadow-sm'}`}>
                                                <FaTrash size={14} />
                                            </button>
                                        </PermissionGate>
                                    </div>
                                )}
                            </div>

                            <div className="mb-4">
                                <h3 className="text-lg font-black tracking-tighter mb-1 leading-tight">{task.title}</h3>
                                <p className={`text-[10px] font-medium italic leading-relaxed line-clamp-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>"{task.description}"</p>
                            </div>

                            {task.poolType === 'collaborative' && task.checklist?.length > 0 && (() => {
                                const done = task.checklist.filter(c => c.completed).length;
                                const total = task.checklist.length;
                                const pct = Math.round((done / total) * 100);
                                return (
                                    <div className="mb-6 p-4 rounded-2xl bg-slate-100/30 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em]">Ecosystem Status</span>
                                            <span className={`text-[10px] font-black ${pct === 100 ? 'text-emerald-500' : 'text-blue-500'}`}>{pct}%</span>
                                        </div>
                                        <div className={`w-full h-1.5 rounded-full ${isDarkMode ? 'bg-slate-800' : 'bg-gray-200'}`}>
                                            <div className={`h-1.5 rounded-full transition-all duration-700 ${pct === 100 ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]' : 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.3)]'}`} style={{ width: `${pct}%` }} />
                                        </div>
                                        <div className="flex justify-between mt-2">
                                            <span className="text-[8px] font-bold text-slate-400 uppercase">{done} verified</span>
                                            <span className="text-[8px] font-bold text-slate-400 uppercase">{total - done} pending</span>
                                        </div>
                                    </div>
                                );
                            })()}

                            <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800/50">
                                {isManager ? (
                                    <div className="flex items-center justify-between">
                                        <div className="flex gap-3">
                                            <div className="flex flex-col">
                                                <span className="text-base font-black text-emerald-500">{task.stats?.completed || 0}</span>
                                                <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest text-center">Done</span>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-base font-black text-amber-500">{task.stats?.inProgress || 0}</span>
                                                <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest text-center">Live</span>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase border ${isDarkMode ? 'bg-blue-900/20 text-blue-400 border-blue-900/30' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                                                {task.employees?.length || 0} Active Agents
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    task.poolType === 'subscription' ? (
                                        <div className="space-y-4">
                                            <div className={`p-4 rounded-2xl border transition-all ${isDarkMode ? 'bg-amber-900/10 border-amber-900/20 shadow-[0_0_20px_rgba(245,158,11,0.05)]' : 'bg-amber-50 border-amber-100 shadow-sm'}`}>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600">
                                                        <FaTasks size={12} />
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase text-amber-600 tracking-widest">Roadmap Pipeline</span>
                                                </div>
                                                <p className="text-[9px] font-bold text-slate-500 leading-relaxed italic">"Enroll in this sequential collection. Tasks are assigned one-by-one automatically."</p>
                                            </div>
                                            <div className="space-y-2 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                                                {task.subscriptionTasks?.map((subTask, idx) => (
                                                    <div key={idx} className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-900/40 border-slate-800/50' : 'bg-white border-gray-100 shadow-sm hover:border-amber-500/30'}`}>
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-black text-slate-500">{idx+1}</div>
                                                            <div className="flex flex-col">
                                                                <span className="text-[10px] font-black text-slate-400">
                                                                    {subTask.title}
                                                                </span>
                                                                <div className="flex gap-2 items-center mt-1">
                                                                    <span className="text-[8px] font-black uppercase text-slate-500 tracking-tighter bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-md">{subTask.daysToComplete} Days</span>
                                                                    <span className="text-[8px] font-black uppercase text-blue-500 tracking-tighter bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded-md">{subTask.checklist?.length || 0} Bullets</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className={`w-1.5 h-1.5 rounded-full ${idx === 0 ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)] animate-pulse' : 'bg-slate-300 dark:bg-slate-700'}`}></div>
                                                    </div>
                                                ))}
                                            </div>
                                            <button
                                                onClick={() => handleClaimTask(task._id)}
                                                disabled={!!task.enrollment}
                                                className={`w-full py-4 bg-amber-500 text-white font-black uppercase text-[10px] tracking-[0.4em] rounded-2xl shadow-xl shadow-amber-500/20 transition-all border-none ${!task.enrollment ? 'hover:bg-amber-600 hover:scale-[1.02] active:scale-95 cursor-pointer' : 'opacity-60 cursor-not-allowed grayscale'}`}
                                            >
                                                {task.enrollment ? (task.enrollment.status === 'Completed' ? '✓ Roadmap Completed' : '✓ Subscribed') : 'Subscribe to Roadmap'}
                                            </button>
                                        </div>
                                    ) : task.poolType === 'collaborative' ? (
                                        <div className="space-y-4">
                                            <div className="space-y-2 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                                                {task.checklist?.map((item, idx) => {
                                                    const assignedId = item.assignedTo?._id || item.assignedTo;
                                                    const isClaimedByMe = assignedId?.toString() === user._id?.toString();
                                                    const isClaimedByOther = !!assignedId && !isClaimedByMe;
                                                    const isSelected = (selectedChunks[task._id] || new Set()).has(idx);
                                                    return (
                                                        <div
                                                            key={idx}
                                                            onClick={() => !isClaimedByOther && !isClaimedByMe && !item.completed && toggleChunk(task._id, idx)}
                                                            className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${item.completed ? 'bg-emerald-500/5 border-emerald-500/10 opacity-60 grayscale cursor-default'
                                                                : isClaimedByMe ? 'bg-blue-500/10 border-blue-500/30 ring-1 ring-blue-500/20'
                                                                    : isClaimedByOther ? 'bg-slate-100 border-slate-200 opacity-40 grayscale cursor-default dark:bg-slate-800'
                                                                        : isSelected ? 'bg-blue-600 text-white border-blue-700 shadow-lg shadow-blue-500/20'
                                                                            : isDarkMode ? 'bg-slate-900/40 border-slate-800 hover:border-blue-500/30' : 'bg-white border-gray-100 hover:border-blue-200 shadow-sm'
                                                                }`}
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <div className={`w-1.5 h-1.5 rounded-full ${item.completed ? 'bg-emerald-500' : isClaimedByMe ? 'bg-blue-500' : isSelected ? 'bg-white' : 'bg-slate-400'}`} />
                                                                <span className={`text-[10px] font-black uppercase tracking-tight ${isSelected ? 'text-white' : (isDarkMode ? 'text-slate-300' : 'text-slate-700')}`}>
                                                                    {item.text}
                                                                </span>
                                                            </div>
                                                            {item.days > 0 && <span className={`text-[8px] font-black ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>{item.days}d</span>}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            {(() => {
                                                const mySelections = [...(selectedChunks[task._id] || new Set())];
                                                if (mySelections.length > 0) {
                                                    return (
                                                        <button onClick={() => handleClaimTask(task._id, mySelections)} className="w-full py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-black uppercase text-[10px] tracking-[0.3em] rounded-2xl shadow-xl shadow-blue-500/20 hover:scale-[1.02] active:scale-95 transition-all border-none cursor-pointer">
                                                            Claim {mySelections.length} Selection{mySelections.length > 1 ? 's' : ''}
                                                        </button>
                                                    );
                                                }
                                                const myChunks = task.checklist?.filter(i => (i.assignedTo?._id || i.assignedTo)?.toString() === user._id?.toString() && !i.completed);
                                                if (myChunks?.length > 0) {
                                                    return (
                                                        <div className={`text-center p-3 rounded-2xl border ${isDarkMode ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100 text-emerald-700'}`}>
                                                            <span className="text-[10px] font-black uppercase tracking-widest block underline-offset-4 underline">Active Engagement</span>
                                                            <span className="text-[9px] font-bold mt-1 block opacity-80">Continue on your dashboard</span>
                                                        </div>
                                                    );
                                                }
                                                return <div className={`text-center p-2.5 rounded-xl border border-dashed text-[10px] font-bold uppercase tracking-widest ${isDarkMode ? 'border-slate-700 text-slate-500' : 'border-slate-300 text-slate-400'}`}>← Click to select Mission</div>;
                                            })()}
                                        </div>
                                    ) : (
                                        <div className="flex flex-col h-full">
                                            {task.checklist && task.checklist.length > 0 && (
                                                <div className="space-y-2 max-h-[160px] overflow-y-auto custom-scrollbar pr-1 mb-4">
                                                    {task.checklist.map((item, idx) => (
                                                        <div key={idx} className={`flex items-center justify-between p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-900/40 border-slate-800' : 'bg-slate-50 border-gray-100'}`}>
                                                            <div className="flex items-center gap-3">
                                                                <div className={`w-1.5 h-1.5 rounded-full ${isDarkMode ? 'bg-slate-700' : 'bg-slate-300'}`} />
                                                                <span className={`text-[10px] font-black uppercase tracking-tight ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                                                    {item.text}
                                                                </span>
                                                            </div>
                                                            {item.days > 0 && <span className="text-[8px] font-black text-blue-500">{item.days}d</span>}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            <button onClick={() => handleClaimTask(task._id)} className={`w-full py-4 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] transition-all border-none cursor-pointer mt-auto ${isDarkMode ? 'bg-white text-slate-900 hover:bg-slate-200' : 'bg-slate-900 text-white hover:bg-slate-800'}`}>
                                                {task.enrollment ? (task.enrollment.status === 'Completed' ? '✓ Completed' : '✓ Claimed') : 'Claim Entire Objective'}
                                            </button>
                                        </div>
                                    )
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
            {/* CREATE MODAL */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[200] p-4" onClick={() => setIsCreateModalOpen(false)}>
                    <div className={`w-full max-w-3xl rounded-[40px] shadow-2xl border overflow-hidden flex flex-col max-h-[95vh] ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-5 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white'}`}>
                            <div>
                                <p className={`text-[8px] font-black uppercase tracking-[0.4em] mb-1 ${isDarkMode ? 'text-blue-500' : 'text-blue-100'}`}>Administration Panel</p>
                                <h2 className="text-xl font-black tracking-tighter">{isEditing ? "Modify Template" : "Deploy Template"}</h2>
                            </div>
                            <button
                                onClick={() => setIsCreateModalOpen(false)}
                                className={`p-2.5 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-white/10 text-white hover:bg-white/20'}`}
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {/* Left side: Basic Info */}
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Template Objective</label>
                                        <input
                                            type="text"
                                            className={`w-full px-5 py-4 rounded-2xl border font-bold outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-500/50' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={newTask.title}
                                            onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                                            placeholder="e.g. Standard React Evaluation"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Mission Briefing</label>
                                        <textarea
                                            rows="4"
                                            className={`w-full px-5 py-4 rounded-2xl border font-bold outline-none transition-all resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-500/50' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={newTask.description}
                                            onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                                            placeholder="Provide technical constraints and goals..."
                                        />
                                    </div>

                                    <div className="space-y-3">
                                        <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest ml-1">
                                            {newTask.poolType === 'subscription' ? 'Pipeline Sequence (Task Collection)' : 'Internal Checklist (Bullet Points)'}
                                        </label>
                                        <div className={`p-2.5 rounded-xl border border-dashed transition-all ${isDarkMode ? 'bg-slate-950/30 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                                            {newTask.poolType === 'subscription' ? (
                                                <div className="space-y-4">
                                                    {/* Stage Creator Form */}
                                                    <div className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-blue-50 shadow-sm'}`}>
                                                        <p className="text-[8px] font-black text-blue-500 uppercase tracking-widest mb-3">Define Roadmap Stage</p>
                                                        
                                                        <div className="space-y-3">
                                                            <input
                                                                type="text"
                                                                className={`w-full px-3 py-2.5 rounded-xl border font-bold outline-none text-[11px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100'}`}
                                                                placeholder="Stage Title (e.g. Keyword Research)"
                                                                value={stageTitle}
                                                                onChange={(e) => setStageTitle(e.target.value)}
                                                            />
                                                            
                                                            <textarea
                                                                className={`w-full px-3 py-2 rounded-xl border font-bold outline-none text-[10px] resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100'}`}
                                                                placeholder="Stage Description/Brief..."
                                                                rows="2"
                                                                value={stageDescription}
                                                                onChange={(e) => setStageDescription(e.target.value)}
                                                            />

                                                            <div className="flex gap-2">
                                                                <input
                                                                    type="number"
                                                                    className={`w-20 px-3 py-2 rounded-xl border font-bold outline-none text-[11px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100'}`}
                                                                    placeholder="Days"
                                                                    value={stageDays}
                                                                    onChange={(e) => setStageDays(e.target.value)}
                                                                />
                                                                <div className="flex-1 flex gap-1">
                                                                    <input
                                                                        type="text"
                                                                        className={`flex-1 px-3 py-2 rounded-xl border font-bold outline-none text-[10px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100'}`}
                                                                        placeholder="Stage Bullet Point..."
                                                                        value={stageChecklistInput}
                                                                        onChange={(e) => setStageChecklistInput(e.target.value)}
                                                                        onKeyPress={(e) => e.key === 'Enter' && addStageChecklistItem()}
                                                                    />
                                                                    <button onClick={addStageChecklistItem} className="px-3 bg-blue-600/10 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all border-none cursor-pointer">
                                                                        <FaPlus size={10} />
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {stageChecklist.length > 0 && (
                                                                <div className="flex flex-wrap gap-1 mt-2">
                                                                    {stageChecklist.map((item, i) => (
                                                                        <div key={i} className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                                                                            <span className="text-[8px] font-bold text-slate-500">{item.text}</span>
                                                                            <FaTimes size={8} className="text-rose-500 cursor-pointer" onClick={() => removeStageChecklistItem(i)} />
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}

                                                            <button 
                                                                onClick={addFullRoadmapStage}
                                                                className="w-full py-2.5 bg-amber-500 text-white rounded-xl font-black text-[9px] tracking-widest hover:bg-amber-600 transition-all border-none cursor-pointer shadow-lg shadow-amber-500/20 mt-2"
                                                            >
                                                                INSERT STAGE INTO ROADMAP
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
                                                        {newTask.subscriptionTasks?.length === 0 ? (
                                                            <p className="text-[10px] text-slate-500 italic text-center py-4">Roadmap sequence is empty.</p>
                                                        ) : (
                                                            newTask.subscriptionTasks?.map((item, idx) => (
                                                                <div key={idx} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                                                    <div className="flex items-center gap-3">
                                                                        <div className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center text-[10px] font-black text-white">{idx+1}</div>
                                                                        <div className="flex flex-col">
                                                                            <span className="text-[10px] font-black text-slate-400">{item.title}</span>
                                                                            <span className="text-[7px] font-bold text-slate-500 uppercase">{item.checklist?.length || 0} Bullet Points</span>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-3">
                                                                        <span className="text-[8px] font-black uppercase bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-slate-500">{item.daysToComplete} Days</span>
                                                                        <FaTrash size={10} className="text-rose-500 cursor-pointer hover:scale-110 transition-transform" onClick={() => removeSubscriptionTask(idx)} />
                                                                    </div>
                                                                </div>
                                                            ))
                                                        )}
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="flex gap-2 mb-3">
                                                        <input
                                                            type="text"
                                                            className={`flex-1 px-3 py-2 rounded-lg border font-bold outline-none transition-all text-[11px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-gray-100 text-gray-800'}`}
                                                            value={checklistInput}
                                                            onChange={(e) => setChecklistInput(e.target.value)}
                                                            onKeyPress={(e) => e.key === 'Enter' && addChecklistItem()}
                                                            placeholder="Add component..."
                                                        />
                                                        <input
                                                            type="number"
                                                            className={`w-14 px-1 py-2 rounded-lg border font-bold outline-none text-center text-[11px] ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-gray-100 text-gray-800'}`}
                                                            value={checklistDays}
                                                            onChange={(e) => setChecklistDays(e.target.value)}
                                                            min="0"
                                                            placeholder="Days"
                                                        />
                                                        <button onClick={addChecklistItem} className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all border-none cursor-pointer"><FaPlus size={10} /></button>
                                                    </div>
                                                    <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
                                                        {newTask.checklist.map((item, idx) => (
                                                            <div key={idx} className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-sm'}`}>
                                                                <span className="text-[9px] font-bold text-slate-400">{item.text} {item.days > 0 && `(+${item.days}d)`}</span>
                                                                <FaTrash size={8} className="text-rose-500 cursor-pointer hover:scale-110 transition-transform" onClick={() => removeChecklistItem(idx)} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Right side: Specialized Pool Settings */}
                                <div className="space-y-4">
                                    <div className={`p-4 rounded-[24px] border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50/50 border-gray-100'}`}>
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-3 gap-2">
                                                <button
                                                    onClick={() => setNewTask({ ...newTask, poolType: 'collaborative' })}
                                                    className={`py-2.5 rounded-xl font-black text-[8px] tracking-widest transition-all border-none cursor-pointer shadow-sm ${newTask.poolType === 'collaborative' ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}
                                                >
                                                    COLLABORATIVE
                                                </button>
                                                <button
                                                    onClick={() => setNewTask({ ...newTask, poolType: 'individual', isResetable: false })}
                                                    className={`py-2.5 rounded-xl font-black text-[8px] tracking-widest transition-all border-none cursor-pointer shadow-sm ${newTask.poolType === 'individual' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}
                                                >
                                                    INDIVIDUAL
                                                </button>
                                                <button
                                                    onClick={() => setNewTask({ ...newTask, poolType: 'subscription', isResetable: false })}
                                                    className={`py-2.5 rounded-xl font-black text-[8px] tracking-widest transition-all border-none cursor-pointer shadow-sm ${newTask.poolType === 'subscription' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-500'}`}
                                                >
                                                    SUBSCRIPTION
                                                </button>
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest ml-1">Department Scope</label>
                                                <select
                                                    className={`w-full px-3 py-2.5 rounded-xl border font-bold outline-none text-xs ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100 text-gray-800'}`}
                                                    value={newTask.department}
                                                    onChange={(e) => setNewTask({ ...newTask, department: e.target.value })}
                                                >
                                                    <option value="">Public (Cross-Department)</option>
                                                    {Array.from(new Set(employees.map(e => e.department?.name || e.department).filter(Boolean))).map(dept => (
                                                        <option key={dept} value={employees.find(e => (e.department?.name || e.department) === dept)?.department?._id || dept}>
                                                            {dept}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="space-y-1.5">
                                                    <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Weightage (%)</label>
                                                    <input
                                                        type="number"
                                                        className={`w-full px-3 py-2.5 rounded-xl border font-bold outline-none text-xs ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100'}`}
                                                        value={newTask.weightage}
                                                        onChange={(e) => setNewTask({ ...newTask, weightage: e.target.value })}
                                                    />
                                                </div>
                                                {newTask.poolType === 'collaborative' && (
                                                    <div className="space-y-1.5">
                                                        <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Initial Load</label>
                                                        <input
                                                            type="datetime-local"
                                                            className={`w-full px-3 py-2.5 rounded-xl border font-bold outline-none text-[10px] ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100'}`}
                                                            value={newTask.dueDate}
                                                            onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <div className="space-y-1.5">
                                            <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest ml-1">Entity Mapping</label>
                                            <div className="grid grid-cols-1 gap-2">
                                                <select
                                                    className={`w-full px-3 py-2.5 rounded-xl border font-bold outline-none text-[10px] ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100 text-gray-800'}`}
                                                    value={newTask.client}
                                                    onChange={(e) => setNewTask({ ...newTask, client: e.target.value, projectId: "", milestoneId: "" })}
                                                >
                                                    <option value="">Map to Client (Optional)</option>
                                                    {clients.map(c => <option key={c._id} value={c._id}>{c.name || c.companyName}</option>)}
                                                </select>
                                                <select
                                                    className={`w-full px-3 py-2.5 rounded-xl border font-bold outline-none text-[10px] ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-100 text-gray-800'}`}
                                                    value={newTask.projectId}
                                                    onChange={(e) => setNewTask({ ...newTask, projectId: e.target.value, milestoneId: "" })}
                                                >
                                                    <option value="">Map to Project (Optional)</option>
                                                    {projects.filter(p => !newTask.client || (p.client?._id || p.client) === newTask.client).map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={handleCreatePoolTask}
                                className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black uppercase text-[10px] tracking-[0.4em] rounded-[24px] shadow-2xl shadow-blue-900/40 hover:scale-[1.01] active:scale-95 transition-all cursor-pointer border-none"
                            >
                                {isEditing ? "Synchronize Parameters" : "Initiate Deployment"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* INSIGHT MODAL */}
            {isInsightModalOpen && insightTask && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[200] p-4" onClick={() => setIsInsightModalOpen(false)}>
                    <div className={`w-full max-w-3xl rounded-[40px] shadow-2xl border overflow-hidden flex flex-col max-h-[90vh] ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-5 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-indigo-600 text-white'}`}>
                            <div>
                                <p className={`text-[8px] font-black uppercase tracking-[0.3em] mb-1 ${isDarkMode ? 'text-indigo-500' : 'text-indigo-200'}`}>Market Intelligence</p>
                                <h2 className="text-xl font-black tracking-tighter">{insightTask.title}</h2>
                            </div>
                            <button onClick={() => setIsInsightModalOpen(false)} className={`p-2.5 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-white/20 text-white hover:bg-white/30'}`}>
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto">
                            <div className="flex items-center gap-4 mb-6 border-b border-gray-100 dark:border-slate-800 pb-0.5">
                                {['current', 'history'].map(tab => (
                                    <button
                                        key={tab}
                                        onClick={() => setInsightTab(tab)}
                                        className={`pb-4 text-[11px] font-black uppercase tracking-[0.2em] transition-all border-b-2 ${insightTab === tab ? (isDarkMode ? 'text-indigo-400 border-indigo-500' : 'text-indigo-600 border-indigo-600') : 'text-slate-400 border-transparent hover:text-slate-600'}`}
                                    >
                                        {tab === 'current' ? 'Live Ecosystem' : 'Transaction Log'}
                                    </button>
                                ))}
                            </div>

                            {insightTab === 'current' ? (
                                <div className="space-y-3">
                                    {insightTask.checklist?.map((item, idx) => {
                                        const assignedName = item.assignedTo?.fullName || item.assignedTo?.name || 'Open Slot';
                                        return (
                                            <div key={idx} className={`p-4 rounded-2xl border transition-all ${item.completed ? 'bg-emerald-500/5 border-emerald-500/20' : item.assignedTo ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-slate-500/5 border-slate-500/10'}`}>
                                                <div className="flex justify-between items-center">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] ${item.completed ? 'bg-emerald-500 text-white' : item.assignedTo ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                                                            {item.completed ? <FaCheck size={12} /> : (idx + 1)}
                                                        </div>
                                                        <div>
                                                            <p className={`text-[11px] font-black ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{item.text}</p>
                                                            <p className={`text-[8px] font-bold uppercase mt-0.5 ${item.completed ? 'text-emerald-500' : item.assignedTo ? 'text-indigo-500' : 'text-slate-400'}`}>
                                                                {item.completed ? `Finalized by ${item.completedBy?.fullName || assignedName}` : `Agent: ${assignedName}`}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest ${item.completed ? 'bg-emerald-500/20 text-emerald-500' : item.assignedTo ? 'bg-indigo-500/20 text-indigo-500' : 'bg-slate-200/50 text-slate-500'}`}>
                                                        {item.completed ? 'Success' : item.assignedTo ? 'Active' : 'Unfilled'}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {(!insightTask.chunkHistory || insightTask.chunkHistory.length === 0) ? (
                                        <div className="py-20 text-center">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">No archival data available for this objective</p>
                                        </div>
                                    ) : (
                                        Object.entries(insightTask.chunkHistory.reduce((acc, chunk) => {
                                            const iter = chunk.iteration || 1;
                                            if (!acc[iter]) acc[iter] = [];
                                            acc[iter].push(chunk);
                                            return acc;
                                        }, {})).sort(([a], [b]) => b - a).map(([iteration, chunks]) => (
                                            <div key={iteration} className={`p-5 rounded-[24px] border ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50/50 border-slate-100'}`}>
                                                <div className="flex items-center justify-between mb-3">
                                                    <span className="text-[8px] font-black text-purple-500 uppercase tracking-[0.3em]">Iteration #{iteration}</span>
                                                    <span className="text-[7px] font-bold text-slate-400 uppercase">{chunks.length} components verified</span>
                                                </div>
                                                <div className="space-y-1.5">
                                                    {chunks.map((hChunk, hIdx) => (
                                                        <div key={hIdx} className={`p-2.5 rounded-xl flex items-center justify-between ${isDarkMode ? 'bg-slate-900/60' : 'bg-white shadow-sm'}`}>
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                                                                <span className="text-[11px] font-bold">{hChunk.chunkText || hChunk.text}</span>
                                                            </div>
                                                            <span className="text-[8px] font-black text-slate-500">{hChunk.completedBy?.fullName || 'System'}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {/* DOCUMENT MODALS */}
            {isDocumentModalOpen && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center z-[200] p-4" onClick={() => setIsDocumentModalOpen(false)}>
                    <div className={`w-full max-w-3xl rounded-[40px] shadow-2xl border overflow-hidden flex flex-col max-h-[90vh] ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-4 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-indigo-600 text-white'}`}>
                            <div>
                                <p className={`text-[8px] font-black uppercase tracking-[0.3em] mb-1 ${isDarkMode ? 'text-indigo-500' : 'text-indigo-200'}`}>Document Vault</p>
                                <h2 className="text-xl font-black tracking-tighter">Shared Resources</h2>
                            </div>
                            <div className="flex gap-2">
                                {isManager && (
                                    <button 
                                        onClick={() => setIsAddDocumentModalOpen(true)}
                                        className="px-4 py-2 bg-indigo-500 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-bold uppercase tracking-widest transition-all shadow-md border-none cursor-pointer"
                                    >
                                        Add Document
                                    </button>
                                )}
                                <button onClick={() => setIsDocumentModalOpen(false)} className={`p-2.5 rounded-xl transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-white/20 text-white hover:bg-white/30'}`}>
                                    <FaTimes size={16} />
                                </button>
                            </div>
                        </div>

                        <div className="p-4 overflow-y-auto space-y-4">
                            {documents.length === 0 ? (
                                <div className="text-center py-10">
                                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">No Documents Available</p>
                                </div>
                            ) : (
                                documents.map((doc) => (
                                    <div key={doc._id} className={`flex items-center justify-between p-3 rounded-2xl border ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-gray-200'}`}>
                                        <div className="flex flex-col gap-1">
                                            <h3 className={`text-sm font-bold ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{doc.title}</h3>
                                            <span className="text-[9px] font-black uppercase tracking-widest text-indigo-500">
                                                {doc.department ? doc.department.name : "Public / All Departments"}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <a 
                                                href={doc.link} 
                                                target="_blank" 
                                                rel="noreferrer"
                                                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest rounded-lg no-underline transition-all shadow-md"
                                            >
                                                View
                                            </a>
                                            {isManager && (
                                                <button 
                                                    onClick={() => handleDeleteDocument(doc._id)}
                                                    className="p-2 bg-rose-100 hover:bg-rose-200 text-rose-600 rounded-lg cursor-pointer border-none transition-all"
                                                >
                                                    <FaTrash size={12} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {isAddDocumentModalOpen && (
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-[210] p-4" onClick={() => setIsAddDocumentModalOpen(false)}>
                    <div className={`w-full max-w-lg rounded-[30px] shadow-2xl border overflow-hidden flex flex-col ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-5 border-b flex justify-between items-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white'}`}>
                            <h2 className="text-lg font-black tracking-tighter">Add Resource</h2>
                            <button onClick={() => setIsAddDocumentModalOpen(false)} className={`p-2 rounded-lg transition-all active:scale-95 cursor-pointer border-none ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-white/20 text-white hover:bg-white/30'}`}>
                                <FaTimes size={14} />
                            </button>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Document Title</label>
                                <input
                                    type="text"
                                    className={`w-full px-4 py-3 rounded-xl border font-bold outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500' : 'bg-gray-50 border-gray-200 text-gray-800 focus:ring-2 focus:ring-indigo-100'}`}
                                    placeholder="e.g. Standard React Guide"
                                    value={newDocument.title}
                                    onChange={(e) => setNewDocument({...newDocument, title: e.target.value})}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Google Docs / Resource Link</label>
                                <input
                                    type="url"
                                    className={`w-full px-4 py-3 rounded-xl border font-bold outline-none transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500' : 'bg-gray-50 border-gray-200 text-gray-800 focus:ring-2 focus:ring-indigo-100'}`}
                                    placeholder="https://docs.google.com/..."
                                    value={newDocument.link}
                                    onChange={(e) => setNewDocument({...newDocument, link: e.target.value})}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Assigned Department</label>
                                <select
                                    className={`w-full px-4 py-3 rounded-xl border font-bold outline-none transition-all text-sm ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500' : 'bg-gray-50 border-gray-200 text-gray-800 focus:ring-2 focus:ring-indigo-100'}`}
                                    value={newDocument.department}
                                    onChange={(e) => setNewDocument({...newDocument, department: e.target.value})}
                                >
                                    <option value="">Public (All Departments)</option>
                                    {Array.from(new Set(employees.map(e => e.department?.name || e.department).filter(Boolean))).map(dept => (
                                        <option key={dept} value={employees.find(e => (e.department?.name || e.department) === dept)?.department?._id || dept}>
                                            {dept}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <button
                                onClick={handleCreateDocument}
                                className="w-full mt-2 py-4 bg-indigo-600 text-white font-black uppercase text-[10px] tracking-[0.3em] rounded-xl shadow-lg hover:scale-[1.02] active:scale-95 transition-all cursor-pointer border-none"
                            >
                                Deploy Document
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TaskPool;
