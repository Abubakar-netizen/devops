import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import {
    FaArrowLeft,
    FaBuilding,
    FaPhone,
    FaTasks,
    FaClock,
    FaBolt,
    FaPlus,
    FaTimes,
    FaCheckCircle,
    FaSearch,
    FaUserAstronaut,
    FaProjectDiagram,
    FaEnvelope,
    FaRocket,
    FaFilePdf,
    FaDownload
} from "react-icons/fa";
import { jsPDF } from "jspdf";
import { toPng } from "html-to-image";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const ClientReport = () => {
    const { clientId } = useParams();
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showPdfPreview, setShowPdfPreview] = useState(false);
    const [auditModalOpen, setAuditModalOpen] = useState(false);
    const [selectedTask, setSelectedTask] = useState(null);
    const reportRef = useRef(null);

    // Task Assignment Modal State
    const [assignModalOpen, setAssignModalOpen] = useState(false);
    const [employees, setEmployees] = useState([]);
    const [allProjects, setAllProjects] = useState([]);
    const [searchEmployee, setSearchEmployee] = useState("");
    const [newTask, setNewTask] = useState({
        employeeIds: [],
        projectId: "",
        milestoneId: "",
        weightage: 0,
        title: "",
        dueDate: "",
        description: "",
    });


    useEffect(() => {
        fetchClientReport();
    }, [clientId]);

    const fetchClientReport = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/clients/${clientId}/report`);
            setReport(res.data);
            fetchTaskDependencies();
            setLoading(false);
        } catch (err) {
            console.error(err);
            showToast("Failed to load enterprise strategic report", "error");
            setLoading(false);
        }
    };

    const fetchTaskDependencies = async () => {
        try {
            const [empRes, projRes] = await Promise.all([
                axios.get(`${API_BASE_URL}/employees`),
                axios.get(`${API_BASE_URL}/projects`),
            ]);
            setEmployees(empRes.data.map(e => ({
                id: e._id,
                name: e.fullName,
                designation: e.designation || 'Specialist'
            })).filter(e => e.designation.toLowerCase() !== 'admin'));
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

    const handleAssignTask = async () => {
        if (newTask.employeeIds.length === 0 || !newTask.title || !newTask.dueDate || !newTask.description || (newTask.projectId && !newTask.milestoneId)) {
            showToast(newTask.projectId && !newTask.milestoneId ? "Please select a milestone for this project task." : "Please fill all required fields", "warning");
            return;
        }

        try {
            await axios.post(`${API_BASE_URL}/tasks`, {
                employeeIds: newTask.employeeIds,
                projectId: newTask.projectId || undefined,
                client: clientId,
                milestoneId: newTask.milestoneId || undefined,
                weightage: newTask.weightage || 0,
                assignedBy: localStorage.getItem("userId"),
                title: newTask.title,
                description: newTask.description,
                date: newTask.dueDate,
            });

            showToast("Directive deployed to selected personnel!", "success");
            setAssignModalOpen(false);
            setNewTask({
                employeeIds: [],
                projectId: "",
                milestoneId: "",
                weightage: 0,
                title: "",
                dueDate: "",
                description: "",
            });
            fetchClientReport(); // Refresh report data
        } catch (err) {
            console.error("Error adding task:", err);
            showToast("Failed to deploy directive.", "error");
        }
    };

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

    const handleGeneratePDF = async () => {
        let wasPreviewClosed = false;
        if (!showPdfPreview) {
            wasPreviewClosed = true;
            setShowPdfPreview(true);
            await new Promise(resolve => setTimeout(resolve, 300));
        }

        if (!reportRef.current) {
            if (wasPreviewClosed) setShowPdfPreview(false);
            return;
        }

        try {
            const element = reportRef.current;
            const imgData = await toPng(element, { 
                backgroundColor: '#ffffff',
                pixelRatio: 2,
                skipFonts: true,
            });
            const pdf = new jsPDF("l", "mm", "a4");
            const imgProps = pdf.getImageProperties(imgData);
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

            let heightLeft = pdfHeight;
            let position = 0;
            const pageHeight = pdf.internal.pageSize.getHeight();

            pdf.addImage(imgData, "PNG", 0, position, pdfWidth, pdfHeight);
            heightLeft -= pageHeight;

            while (heightLeft > 0) {
                position = heightLeft - pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, "PNG", 0, position, pdfWidth, pdfHeight);
                heightLeft -= pageHeight;
            }

            const fileName = `${report.clientIdentity.company}_Analytics_${new Date().toISOString().split('T')[0]}.pdf`;

            if (window.electron && window.electron.saveFile) {
                const pdfBase64 = pdf.output("datauristring").split(",")[1];
                await window.electron.saveFile(fileName, pdfBase64);
            } else {
                pdf.save(fileName);
            }
        } catch (error) {
            console.error("PDF Generation Error:", error);
            showToast("Failed to generate PDF", "error");
        } finally {
            if (wasPreviewClosed) {
                setShowPdfPreview(false);
            }
        }
    };


    if (loading) return (
        <div className="flex h-screen items-center justify-center bg-slate-950">
            <div className="flex flex-col items-center gap-6">
                <div className="w-16 h-16 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-emerald-500 animate-pulse">Initializing Enterprise Strategic Analysis...</p>
            </div>
        </div>
    );

    if (!report) return null;

    const { clientIdentity, enterpriseStats, projectBreakdown, resourceAllocation } = report;

    const allocationData = {
        labels: resourceAllocation.map(r => r.name.split(" ")[0]),
        datasets: [{
            label: "Impact Hours",
            data: resourceAllocation.map(r => r.hours),
            backgroundColor: "#10b981",
            borderRadius: 8,
            barThickness: 30,
        }],
    };

    return (
        <div className={`min-h-screen p-3 lg:p-4 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gray-50 text-slate-900'}`}>
            <div className="w-full mx-auto space-y-5">

                {/* Enterprise Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 md:gap-8">
                    <div className="space-y-4 md:space-y-6 w-full">
                        <button
                            onClick={() => navigate(-1)}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-sm transition-all font-black uppercase text-[9px] md:text-[10px] tracking-[0.2em] active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
                        >
                            <FaArrowLeft /> BACK
                        </button>
                        <div className="w-full">
                            <p className="text-emerald-500 font-extrabold text-[9px] tracking-[0.3em] uppercase mb-0.5">Strategic Profile</p>
                            <h1 className="text-lg sm:text-xl md:text-2xl font-black tracking-tighter leading-tight flex flex-wrap items-center gap-2">
                                {clientIdentity.company}
                                <span className={`px-2 py-0.5 rounded-full text-[8px] md:text-[9px] font-black uppercase shadow-md ${clientIdentity.status === 'active' ? 'bg-emerald-900/20 text-emerald-400' : 'bg-rose-900/20 text-rose-500'}`}>
                                    {clientIdentity.status}
                                </span>
                            </h1>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center md:items-stretch lg:items-center gap-4 w-full md:w-auto">
                        <div className="flex gap-2">
                            <button
                                onClick={() => setAssignModalOpen(true)}
                                className="flex-1 md:flex-none px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase text-[9px] tracking-[0.2em] rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 border-none cursor-pointer"
                            >
                                <FaPlus /> DEPLOY
                            </button>
                            <button
                                onClick={() => setShowPdfPreview(true)}
                                className="flex-1 md:flex-none px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-[9px] tracking-[0.2em] rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 border-none cursor-pointer"
                            >
                                <FaFilePdf /> PDF
                            </button>
                        </div>
                        <div className={`p-4 md:p-5 rounded-2xl border flex flex-col gap-3 min-w-0 md:min-w-[280px] shadow-md transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`}>
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 flex items-center justify-center text-emerald-500 flex-shrink-0">
                                    <FaEnvelope size={12} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest">Business Comms</p>
                                    <p className="text-[10px] sm:text-sm font-bold tracking-tight truncate">{clientIdentity.email || 'INTERNAL'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3 md:gap-4 pt-2 border-t border-slate-800/10 dark:border-slate-800/50">
                                <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-blue-600/10 flex items-center justify-center text-blue-500 flex-shrink-0">
                                    <FaPhone size={12} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-widest">Primary Line</p>
                                    <p className="text-[10px] sm:text-sm font-bold tracking-tight truncate">{clientIdentity.phone || 'UNSET'}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Global Metrics Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                        { label: "Strategic Units", val: enterpriseStats.totalProjects, icon: <FaProjectDiagram />, color: "text-blue-500", bg: "bg-blue-500/10" },
                        { label: "Assignment Vol", val: enterpriseStats.totalTasks, icon: <FaTasks />, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                        { label: "Resource Impact", val: `${enterpriseStats.totalManHours}h`, icon: <FaClock />, color: "text-amber-500", bg: "bg-amber-500/10" },
                        { label: "Portfolio Health", val: `${enterpriseStats.avgProjectHealth}%`, icon: <FaRocket />, color: "text-purple-500", bg: "bg-purple-500/10" },
                    ].map((m, i) => (
                        <div key={i} className={`p-3 rounded-xl border transition-all duration-300 hover:-translate-y-0.5 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-md' : 'bg-white border-gray-100 shadow-md'}`}>
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center mb-2 shadow-sm ${m.bg} ${m.color}`}>
                                {m.icon}
                            </div>
                            <p className="text-[8px] md:text-[9px] font-black text-slate-500 uppercase tracking-[0.1em] md:tracking-[0.15em] mb-1">{m.label}</p>
                            <p className={`text-lg font-black tracking-tighter ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{m.val}</p>
                        </div>
                    ))}
                </div>

                {/* Tactical Visuals & Team Performance */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className={`lg:col-span-8 p-4 rounded-xl border ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-md' : 'bg-white border-gray-100 shadow-md'}`}>
                        <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-800/50">
                            <div>
                                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-500 mb-1">Account Resource Velocity</h3>
                                <p className="text-xs font-medium text-slate-500">Service hour distribution for this account</p>
                            </div>
                            <FaBolt className="text-emerald-500" />
                        </div>
                        <div className="h-44">
                            <Bar data={allocationData} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { display: false }, x: { grid: { display: false }, ticks: { color: isDarkMode ? '#94a3b8' : '#64748b', font: { size: 10, weight: 'bold' } } } }, plugins: { legend: { display: false } } }} />
                        </div>
                    </div>

                    <div className={`lg:col-span-4 p-4 rounded-xl border flex flex-col ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-md' : 'bg-white border-gray-100 shadow-md'}`}>
                        <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-500 mb-6">Operational Specialists</h3>
                        <div className="space-y-2 overflow-y-auto max-h-[180px] custom-scrollbar pr-2">
                            {resourceAllocation?.map((member, i) => (
                                <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/40 border border-slate-800/50">
                                    <div className="flex items-center gap-4">
                                        <div className="w-7 h-7 rounded-lg bg-emerald-600/10 flex items-center justify-center text-emerald-500 font-black text-xs border border-emerald-500/20">
                                            {member.name.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="text-xs font-black tracking-tight">{member.name}</p>
                                            <p className="text-[9px] font-bold text-slate-500 uppercase">{member.completedTasks}/{member.totalTasks} Protocols</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[11px] font-black text-emerald-500">{member.hours}h</p>
                                        <p className="text-[7px] font-black text-slate-500 uppercase">Impact</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Strategic Operational Breakdown */}
                <div className="space-y-6">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500 flex items-center gap-3">
                        <div className="w-8 h-[2px] bg-blue-600"></div>
                        Strategic Operational Breakdown
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {projectBreakdown.map(proj => (
                            <div
                                key={proj._id}
                                onClick={() => navigate(`/projects/${proj._id}`)}
                                className={`group p-4 rounded-xl border shadow-sm transition-all cursor-pointer hover:-translate-y-0.5 ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:border-blue-900/50' : 'bg-white border-gray-100 hover:border-blue-100'}`}
                            >
                                <div className="flex justify-between items-start mb-6">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all group-hover:rotate-[360deg] duration-1000 shadow-sm ${isDarkMode ? 'bg-blue-900/20 text-blue-400' : 'bg-blue-50 text-blue-600'}`}>
                                            <FaProjectDiagram size={20} />
                                        </div>
                                        <div>
                                            <h4 className="text-xl font-black tracking-tighter">{proj.name}</h4>
                                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{proj.completedTaskVolume}/{proj.taskVolume} PROTOCOLS FINALIZED</p>
                                        </div>
                                    </div>
                                    <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border shadow-sm ${proj.status === 'active' ? 'bg-emerald-900/20 border-emerald-900/50 text-emerald-500' : 'bg-blue-900/20 border-blue-900/50 text-blue-500'}`}>
                                        {proj.status}
                                    </span>
                                </div>
                                <div className="grid grid-cols-2 gap-2 mb-3">
                                    <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/50">
                                        <p className="text-[8px] font-black text-slate-500 uppercase mb-1">Time Investment</p>
                                        <p className="text-lg font-black text-blue-600">{proj.hoursInvested}h</p>
                                    </div>
                                    <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/50">
                                        <p className="text-[8px] font-black text-slate-500 uppercase mb-1">Integrity Rate</p>
                                        <p className="text-lg font-black text-emerald-500">{proj.progress}%</p>
                                    </div>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden shadow-inner">
                                    <div
                                        className={`h-full transition-all duration-1000 ${proj.status === 'completed' ? 'bg-emerald-500' : 'bg-blue-600'}`}
                                        style={{ width: `${proj.progress}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Task Execution Log */}
                <div className="space-y-6">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500 flex items-center gap-3">
                        <div className="w-8 h-[2px] bg-emerald-600"></div>
                        Task Execution Log
                    </h3>
                    <div className={`rounded-2xl border overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-md'}`}>
                        {/* Desktop Table View */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className={`${isDarkMode ? 'bg-slate-950/50' : 'bg-gray-50'}`}>
                                        <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-500">Operation / Protocol</th>
                                        <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-500">Resource</th>
                                        <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-500">Project Context</th>
                                        <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-500">Status</th>
                                        <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-500">ImpactTime</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {report.allTasks && report.allTasks.length > 0 ? report.allTasks.map(task => (
                                            <tr 
                                                key={task._id}
                                                onClick={() => { setSelectedTask(task); setAuditModalOpen(true); }}
                                                className={`border-t cursor-pointer transition-colors ${isDarkMode ? 'border-slate-800/50 hover:bg-slate-900/50' : 'border-gray-50 hover:bg-gray-50/50'}`}
                                            >
                                                <td className="p-3">
                                                    <p className="text-sm font-black tracking-tight">{task.title}</p>
                                                    <p className="text-[8px] font-bold text-slate-500 uppercase mt-1">{new Date(task.date).toLocaleDateString()}</p>
                                                </td>
                                                <td className="p-3">
                                                    <div className="flex items-center gap-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-6 h-6 rounded bg-emerald-600/10 flex items-center justify-center text-emerald-500 text-[10px] font-black border border-emerald-500/20">
                                                                {task.employee?.fullName?.charAt(0) || 'U'}
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-400">{task.employee?.fullName || 'Unassigned'}</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-3">
                                                    <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase ${task.project === 'Special Task' ? 'bg-blue-900/20 text-blue-400 border border-blue-900/50' : 'bg-slate-800 text-slate-400'}`}>
                                                        {task.project}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase ${task.status === 'Completed' ? 'bg-emerald-900/20 text-emerald-400' : 'bg-amber-900/20 text-amber-500'}`}>
                                                        {task.status}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    <p className="text-sm font-black text-emerald-500">{task.hours}h</p>
                                                </td>
                                            </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="5" className="p-12 text-center text-slate-500 opacity-40">
                                                <p className="text-[10px] font-black uppercase tracking-widest">No detailed task logs available.</p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Card View */}
                        <div className="md:hidden p-4 space-y-4">
                            {report.allTasks && report.allTasks.length > 0 ? report.allTasks.map(task => (
                                        <div 
                                            key={task._id} 
                                            onClick={() => { setSelectedTask(task); setAuditModalOpen(true); }}
                                            className={`p-5 rounded-2xl border cursor-pointer transition-all ${isDarkMode ? 'bg-slate-950/40 border-slate-800/50 hover:bg-slate-900/50' : 'bg-white border-gray-100 shadow-sm hover:bg-gray-50'}`}
                                        >
                                            <div className="flex justify-between items-start mb-4">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-black tracking-tight truncate">{task.title}</p>
                                                    <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mt-1">
                                                        {new Date(task.date).toLocaleDateString()}
                                                    </p>
                                                </div>
                                                <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase whitespace-nowrap shadow-sm ${task.status === 'Completed' ? 'bg-emerald-900/20 text-emerald-400 border border-emerald-900/40' : 'bg-amber-900/20 text-amber-500 border border-amber-900/40'}`}>
                                                    {task.status}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-2 gap-4 py-4 border-y border-dashed border-slate-800/30 mb-4">
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Resource</p>
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-5 h-5 rounded bg-emerald-600/10 flex items-center justify-center text-emerald-500 text-[8px] font-black border border-emerald-500/20">
                                                            {task.employee?.fullName?.charAt(0) || 'U'}
                                                        </div>
                                                        <span className="text-[10px] font-bold text-slate-400 truncate">{task.employee?.fullName || 'Unassigned'}</span>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Impact</p>
                                                    <p className="text-xs font-black text-emerald-500">{task.hours}h</p>
                                                </div>
                                            </div>

                                            <div className="flex justify-between items-end">
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Context</p>
                                                    <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${task.project === 'Special Task' ? 'bg-blue-900/20 text-blue-400' : 'bg-slate-800 text-slate-500'}`}>
                                                        {task.project}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )) : (
                                <div className="py-20 text-center text-slate-500 opacity-40">
                                    <p className="text-[10px] font-black uppercase tracking-widest">No task activity detected</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Intelligence Profile */}
                {clientIdentity.intelligence && (
                    <div className={`p-4 rounded-xl border border-dashed relative overflow-hidden group ${isDarkMode ? 'bg-blue-950/10 border-blue-800/40' : 'bg-blue-50/50 border-blue-200 shadow-md'}`}>
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity hidden md:block">
                            <FaInfoCircle size={80} className="rotate-12" />
                        </div>
                        <h4 className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-500 mb-2 flex items-center gap-3">
                            <div className="w-6 h-[2px] bg-emerald-600"></div>
                            CLIENT STRATEGY & INTELLIGENCE PROFILE
                        </h4>
                        <p className={`text-sm font-medium leading-relaxed italic max-w-4xl tracking-tight ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                            "{clientIdentity.intelligence}"
                        </p>
                    </div>
                )}
            </div>

            {/* Task Assignment Modal */}
            {
                assignModalOpen && (
                    <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center z-[200] p-0 sm:p-4 animate-fadeIn overflow-y-auto">
                        <div className={`w-full h-full sm:h-auto sm:max-w-4xl sm:rounded-[40px] shadow-2xl border-none sm:border overflow-hidden flex flex-col md:flex-row animate-zoomIn transition-all duration-700 ${isDarkMode ? 'bg-slate-900 sm:bg-slate-900/50 sm:border-slate-800' : 'bg-white sm:border-gray-50'}`}>

                            {/* Left Sidebar: Team Selection */}
                            <div className={`w-full md:w-80 border-b md:border-b-0 md:border-r p-6 md:p-8 flex flex-col gap-6 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-gray-50/50 border-gray-100'}`}>
                                <div className="flex justify-between items-center md:block">
                                    <div>
                                        <p className="text-[8px] md:text-[10px] font-black text-blue-500 uppercase tracking-[0.3em] mb-1 md:mb-2 text-center md:text-left">Operational Asset</p>
                                        <h3 className="text-lg md:text-xl font-black tracking-tighter text-center md:text-left">Assign Team</h3>
                                    </div>
                                    <button
                                        onClick={() => setAssignModalOpen(false)}
                                        className={`md:hidden p-2 rounded-xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-gray-200 text-gray-400'}`}
                                    >
                                        <FaTimes size={14} />
                                    </button>
                                </div>

                                <div className="relative group">
                                    <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-500 transition-colors" size={10} />
                                    <input
                                        type="text"
                                        placeholder="Search agents..."
                                        className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-[10px] font-bold outline-none transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white focus:border-blue-700' : 'bg-white border-gray-200 text-slate-900 focus:border-blue-300'}`}
                                        value={searchEmployee}
                                        onChange={(e) => setSearchEmployee(e.target.value)}
                                    />
                                </div>

                                <div className="flex-1 overflow-x-auto md:overflow-y-auto custom-scrollbar flex md:flex-col gap-3 min-h-[100px] md:max-h-[400px] pb-2 md:pb-0">
                                    {employees.filter(emp => emp.name.toLowerCase().includes(searchEmployee.toLowerCase())).map((emp) => {
                                        const isSelected = newTask.employeeIds.includes(emp.id);
                                        return (
                                            <div
                                                key={emp.id}
                                                onClick={() => toggleEmployee(emp.id)}
                                                className={`flex-none md:flex-initial flex items-center gap-3 md:gap-4 p-3 md:p-4 rounded-[20px] md:rounded-3xl cursor-pointer transition-all border group min-w-[180px] md:min-w-0 ${isSelected
                                                    ? (isDarkMode ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-900/40' : 'bg-blue-600 border-blue-500 text-white shadow-lg')
                                                    : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-white border-gray-100 text-slate-600 hover:border-blue-200 hover:bg-blue-50/50')
                                                    }`}
                                            >
                                                <div className={`w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl flex items-center justify-center transition-all flex-shrink-0 ${isSelected ? 'bg-white/20' : (isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-100 text-slate-400')}`}>
                                                    <FaUserAstronaut size={14} />
                                                </div>
                                                <div className="flex flex-col min-w-0">
                                                    <span className={`text-[9px] md:text-[10px] font-black uppercase tracking-tight truncate ${isSelected ? 'text-white' : (isDarkMode ? 'text-white' : 'text-slate-900')}`}>{emp.name}</span>
                                                    <span className={`text-[7px] md:text-[8px] font-bold uppercase tracking-widest ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>{emp.designation}</span>
                                                </div>
                                                {isSelected && <FaCheckCircle className="ml-auto text-white scale-110 flex-shrink-0" size={12} />}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Right Content: Task Details */}
                            <div className="flex-1 p-6 md:p-10 overflow-y-auto flex flex-col gap-6 md:gap-8 custom-scrollbar">
                                <div className="flex justify-between items-start">
                                    <div className="min-w-0">
                                        <p className="text-[8px] md:text-[10px] font-black text-emerald-500 uppercase tracking-[0.3em] md:tracking-[0.4em] mb-1 md:mb-2">Mission Parameters</p>
                                        <h2 className="text-xl md:text-3xl font-black tracking-tighter truncate">Construct New <span className="text-blue-600">Directive</span></h2>
                                    </div>
                                    <button
                                        onClick={() => setAssignModalOpen(false)}
                                        className={`hidden md:block p-3 md:p-4 rounded-[20px] md:rounded-3xl transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700' : 'bg-gray-100 text-gray-400 hover:text-gray-900'}`}
                                    >
                                        <FaTimes size={16} />
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
                                    <div className="space-y-2 md:space-y-3">
                                        <label className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 md:text-slate-500 tracking-[0.2em] ml-2 block">Linked Strategic Project</label>
                                        <select
                                            className={`w-full px-5 py-3.5 md:px-6 md:py-4 rounded-[18px] md:rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={newTask.projectId}
                                            onChange={(e) => setNewTask({ ...newTask, projectId: e.target.value, milestoneId: "" })}
                                        >
                                            <option value="">Standalone Directive</option>
                                            {allProjects.filter(p => p.client?._id === clientId || p.client === clientId).map((p) => (
                                                <option key={p._id} value={p._id}>{p.name}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {newTask.projectId && (
                                        <div className="space-y-2 md:space-y-3 animate-fadeIn">
                                            <label className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 md:text-slate-500 tracking-[0.2em] ml-2 block">Milestone Alignment</label>
                                            <select
                                                className={`w-full px-5 py-3.5 md:px-6 md:py-4 rounded-[18px] md:rounded-2xl border font-bold outline-none transition-all shadow-xl appearance-none cursor-pointer ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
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

                                    <div className="space-y-2 md:space-y-3">
                                        <label className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 md:text-slate-500 tracking-[0.2em] ml-2 block">Directive Identifier</label>
                                        <input
                                            type="text"
                                            className={`w-full px-5 py-3.5 md:px-6 md:py-4 rounded-[18px] md:rounded-2xl border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={newTask.title}
                                            onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                                            placeholder="E.g., System Integration Layer..."
                                        />
                                    </div>

                                    <div className="space-y-2 md:space-y-3">
                                        <label className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 md:text-slate-500 tracking-[0.2em] ml-2 block">Execution Weight (%)</label>
                                        <input
                                            type="number"
                                            className={`w-full px-5 py-3.5 md:px-6 md:py-4 rounded-[18px] md:rounded-2xl border font-black outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-blue-500 focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                            value={newTask.weightage}
                                            onChange={(e) => setNewTask({ ...newTask, weightage: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2 md:space-y-3">
                                    <label className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 md:text-slate-500 tracking-[0.2em] ml-2 block">Temporal Deadline</label>
                                    <input
                                        type="datetime-local"
                                        className={`w-full px-6 py-4 md:px-8 md:py-5 rounded-[20px] md:rounded-[28px] border font-bold outline-none transition-all shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                        value={newTask.dueDate}
                                        onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                                    />
                                </div>

                                <div className="space-y-2 md:space-y-3">
                                    <label className="text-[8px] md:text-[10px] font-black uppercase text-slate-400 md:text-slate-500 tracking-[0.2em] ml-2 block">Intelligence Briefing</label>
                                    <textarea
                                        className={`w-full px-6 md:px-8 py-4 md:py-6 rounded-[24px] md:rounded-[32px] border font-bold outline-none transition-all shadow-xl resize-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                                        rows="3"
                                        value={newTask.description}
                                        onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                                        placeholder="Provide comprehensive details..."
                                    />
                                </div>

                                <button
                                    onClick={handleAssignTask}
                                    className="w-full py-5 md:py-6 bg-blue-600 text-white font-black uppercase text-[10px] md:text-[11px] tracking-[0.4em] md:tracking-[0.6em] rounded-full shadow-2xl transition-all active:scale-95 cursor-pointer border-none mb-4"
                                >
                                    Deploy Directive
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Audit Modal */}
            {auditModalOpen && selectedTask && (
                <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[130] p-4 animate-fadeIn" onClick={() => { setAuditModalOpen(false); setSelectedTask(null); }}>
                    <div className={`w-full max-w-2xl rounded-[40px] shadow-2xl border overflow-hidden flex flex-col animate-zoomIn transition-all duration-500 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100'}`} onClick={(e) => e.stopPropagation()}>
                        <div className={`p-6 border-b flex justify-between items-center transition-colors duration-300 ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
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
                                        {new Date(selectedTask.date || selectedTask.dueDate).toLocaleDateString()}
                                    </p>
                                </div>
                                <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">TOTAL TIME</p>
                                    <p className={`text-xs font-black font-mono ${isDarkMode ? 'text-blue-500' : 'text-blue-600'}`}>{selectedTask.hours || "0"}h {selectedTask.minutes || "0"}m</p>
                                </div>
                                <div className={`p-4 rounded-xl border transition-all flex flex-col justify-center ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">STATUS</p>
                                    <span className={`px-2 py-0.5 text-[8px] font-black uppercase rounded-md block w-fit border ${getStatusStyle(selectedTask.status)}`}>
                                        {selectedTask.status}
                                    </span>
                                </div>
                            </div>

                            <div className={`p-4 rounded-xl border transition-all ${isDarkMode ? 'bg-slate-950/50 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
                                <div className="flex justify-between items-center mb-3">
                                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">TASK PROGRESS</p>
                                    <span className="text-[11px] font-black text-blue-500 font-mono">{selectedTask.progress || 0}%</span>
                                </div>
                                <div className={`h-2.5 rounded-full overflow-hidden shadow-inner ${isDarkMode ? 'bg-slate-900' : 'bg-gray-200'}`}>
                                    <div
                                        className="h-full bg-blue-600 shadow-[0_0_12px_rgba(59,130,246,0.5)] transition-all duration-1000"
                                        style={{ width: `${selectedTask.progress || 0}%` }}
                                    ></div>
                                </div>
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
                                                    {item.completed && <FaCheckCircle size={8} />}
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

                        </div>
                    </div>
                </div>
            )}

            {/* PDF Preview Modal */}
            {showPdfPreview && (
                <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-[200] p-4 animate-fadeIn overflow-y-auto">
                    <div className="w-full max-w-5xl h-[95vh] flex flex-col items-center gap-4">
                        <div className="flex justify-between items-center w-full max-w-5xl mt-4 shrink-0">
                            <h2 className="text-white font-black uppercase tracking-widest text-xs">Report Preview</h2>
                            <div className="flex gap-2">
                                <button onClick={handleGeneratePDF} className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all cursor-pointer flex items-center gap-2 border-none">
                                    <FaDownload /> Save PDF
                                </button>
                                <button onClick={() => setShowPdfPreview(false)} className="bg-white/10 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/20 transition-all cursor-pointer flex items-center gap-2 border-none">
                                    <FaTimes /> Close
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 w-full max-w-[297mm] bg-white shadow-2xl overflow-y-auto custom-scrollbar border-8 border-white/5 mb-4 shrink-0">
                            <div ref={reportRef} className="bg-white p-[15mm] text-gray-900 w-full min-h-max" style={{ fontFamily: 'sans-serif' }}>
                                {/* PDF HEADER & CLIENT DETAILS */}
                                <div className="border-b-2 border-emerald-600 pb-6 mb-8 flex flex-col gap-4">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <h1 className="text-4xl font-black tracking-tighter text-slate-800 mb-2 uppercase">{clientIdentity.company}</h1>
                                            <p className="text-[12px] font-bold text-slate-500">{clientIdentity.name} {clientIdentity.status && <span className={`ml-2 px-2 py-0.5 rounded text-[8px] uppercase ${clientIdentity.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{clientIdentity.status}</span>}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Report Date</p>
                                            <p className="text-[12px] font-bold text-slate-600">{new Date().toLocaleDateString()}</p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-4 text-sm mt-4 bg-gray-50 p-4 rounded-xl border border-gray-200 text-center">
                                        <div>
                                            <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Tasks Done</p>
                                            <p className="font-black text-xl text-emerald-600">{enterpriseStats.completedTasks}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Employees Involved</p>
                                            <p className="font-black text-xl text-blue-600">{enterpriseStats.teamReach}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Departments Involved</p>
                                            <p className="font-black text-xl text-purple-600">{report.departmentAllocation?.length || 0}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* DEPARTMENT TIME ALLOCATION */}
                                <div className="mb-8">
                                    <h3 className="text-sm font-black text-emerald-600 uppercase tracking-widest border-b border-gray-200 pb-2 mb-4">Department Resource Allocation</h3>
                                    {report.departmentAllocation && report.departmentAllocation.length > 0 ? (
                                        <div className="grid grid-cols-3 gap-4">
                                            {report.departmentAllocation.map((dept, i) => (
                                                <div key={i} className="flex justify-between items-center p-4 border border-gray-200 rounded-lg bg-gray-50">
                                                    <span className="font-bold text-slate-700 uppercase text-xs tracking-wider truncate mr-2">{dept.name}</span>
                                                    <span className="font-black text-emerald-600 text-lg flex-shrink-0">{dept.hours}h</span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400">No departmental hours recorded.</p>
                                    )}
                                </div>

                                {/* TASK EXECUTION LOG */}
                                <div>
                                    <h3 className="text-sm font-black text-emerald-600 uppercase tracking-widest border-b border-gray-200 pb-2 mb-4">Task Execution Log</h3>
                                    <table className="w-full text-[10px] text-left border-collapse">
                                        <thead className="bg-gray-100 border-y border-gray-200">
                                            <tr>
                                                <th className="px-3 py-3 font-black uppercase text-slate-500 w-1/3">Task Description</th>
                                                <th className="px-3 py-3 font-black uppercase text-slate-500">Department</th>
                                                <th className="px-3 py-3 font-black uppercase text-slate-500">Project Context</th>
                                                <th className="px-3 py-3 font-black uppercase text-slate-500 text-center">Time Spent</th>
                                                <th className="px-3 py-3 font-black uppercase text-slate-500 text-right">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {report.allTasks && report.allTasks.length > 0 ? report.allTasks.map(task => (
                                                <tr key={task._id}>
                                                    <td className="px-3 py-3 font-bold text-slate-700">
                                                        {task.title}
                                                        {task.description && <div className="text-[9px] text-slate-500 mt-1.5 font-normal leading-relaxed">{task.description}</div>}
                                                        <div className="text-[8px] text-slate-400 mt-1 font-normal">{new Date(task.date).toLocaleDateString()}</div>
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-600 align-top">{task.employee?.department || 'Unassigned'}</td>
                                                    <td className="px-3 py-3 font-bold text-slate-600 align-top">
                                                        <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-slate-200 text-slate-600">{task.project}</span>
                                                    </td>
                                                    <td className="px-3 py-3 font-black text-emerald-600 text-center align-top">
                                                        {task.hours > 0 || task.minutes > 0
                                                            ? `${task.hours || 0}h ${task.minutes || 0}m`
                                                            : task.hours > 0 ? `${task.hours}h` : '—'
                                                        }
                                                    </td>
                                                    <td className="px-3 py-3 font-bold text-slate-600 text-right align-top">
                                                        <span className={`px-2 py-1 rounded text-[8px] font-black uppercase ${task.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{task.status}</span>
                                                    </td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan="5" className="py-6 text-center text-slate-400 font-bold">No tasks recorded for this client.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}


            <style dangerouslySetInnerHTML={{
                __html: `
                .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
                .animate-zoomIn { animation: zoomIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
                @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
                @keyframes zoomIn { from { opacity: 0; transform: scale(0.9) translateY(20px); } to { opacity: 1; transform: scale(1) translateY(0); } }
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #2563eb; }
            `}} />
        </div>
    );
};

export default ClientReport;
