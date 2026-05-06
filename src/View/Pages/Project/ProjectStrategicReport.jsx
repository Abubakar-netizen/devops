import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import {
    FaArrowLeft,
    FaCheckCircle,
    FaClock,
    FaUsers,
    FaRocket,
    FaExclamationTriangle,
    FaCalendarAlt,
    FaTasks,
    FaBolt,
    FaChevronDown,
    FaChevronUp,
    FaUserTie,
    FaIdBadge
} from "react-icons/fa";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

const ProjectStrategicReport = () => {
    const { projectId } = useParams();
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [expandedMilestones, setExpandedMilestones] = useState({});

    useEffect(() => {
        fetchReport();
    }, [projectId]);

    const fetchReport = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/projects/${projectId}/detailed-report`);
            setReport(res.data);
            setLoading(false);
        } catch (err) {
            console.error(err);
            showToast("Failed to load strategic project diagnostics", "error");
            setLoading(false);
        }
    };

    const toggleMilestone = (id) => {
        setExpandedMilestones(prev => ({ ...prev, [id]: !prev[id] }));
    };

    if (loading) return (
        <div className="flex h-screen items-center justify-center bg-slate-950">
            <div className="flex flex-col items-center gap-6">
                <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-blue-500 animate-pulse">Running Project Finality Simulation...</p>
            </div>
        </div>
    );

    if (!report) return null;

    const { projectIdentity, vitals, milestones, teamContribution } = report;

    const safeTeamContribution = Array.isArray(teamContribution) ? teamContribution : [];
    const safeMilestones = Array.isArray(milestones) ? milestones : [];

    const memberData = {
        labels: safeTeamContribution.map(m => m.name.split(" ")[0]),
        datasets: [{
            label: "Hours Contributed",
            data: safeTeamContribution.map(m => m.hours.toFixed(1)),
            backgroundColor: "#2563eb",
            borderRadius: 8,
            barThickness: 30,
        }],
    };

    return (
        <div className={`min-h-screen p-8 lg:p-12 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 text-white' : 'bg-gray-50 text-slate-900'}`}>
            <div className="max-w-full mx-auto space-y-12">

                {/* Strategic Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
                    <div className="space-y-6">
                        <button
                            onClick={() => navigate(-1)}
                            className={`flex items-center gap-3 px-6 py-3 rounded-2xl border shadow-lg transition-all font-black uppercase text-[10px] tracking-[0.2em] active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-white border-gray-100 text-gray-400 hover:text-gray-900'}`}
                        >
                            <FaArrowLeft /> BACK TO CONTROL HUB
                        </button>
                        <div>
                            <p className="text-blue-500 font-black text-[10px] tracking-[0.4em] uppercase mb-2">Project: {projectIdentity.client}</p>
                            <h1 className="text-5xl font-black tracking-tighter">{projectIdentity.name} <span className="text-blue-600">Pulse</span></h1>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <div className={`px-8 py-6 rounded-[32px] border text-center transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-xl'}`}>
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Global Integrity</p>
                            <p className="text-4xl font-black tracking-tighter text-blue-600">{vitals.overallMilestoneProgress}%</p>
                        </div>
                    </div>
                </div>

                {/* Global Operational Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {[
                        { label: "Total Protocols", val: vitals.totalTasks, sub: `${vitals.completedTasks} Completed`, icon: <FaTasks />, color: "text-blue-500", bg: "bg-blue-500/10" },
                        { label: "Protocol Load", val: `${vitals.completionRate}%`, sub: "Success Ratio", icon: <FaCheckCircle />, color: "text-emerald-500", bg: "bg-emerald-500/10" },
                        { label: "Active Nodes", val: vitals.totalEmployees, sub: "Members Engaged", icon: <FaUsers />, color: "text-purple-500", bg: "bg-purple-500/10" },
                        { label: "Operational Hours", val: `${vitals.totalManHours}h`, sub: "Total Commitment", icon: <FaClock />, color: "text-amber-500", bg: "bg-amber-500/10" },
                    ].map((m, i) => (
                        <div key={i} className={`p-8 rounded-[40px] border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-md'}`}>
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-6 ${m.bg} ${m.color}`}>
                                {m.icon}
                            </div>
                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">{m.label}</p>
                            <p className="text-3xl font-black tracking-tighter">{m.val}</p>
                            <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tight">{m.sub}</p>
                        </div>
                    ))}
                </div>

                {/* Tactical Visuals & Team Performance */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                    <div className={`lg:col-span-8 p-10 rounded-[48px] border ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-xl'}`}>
                        <div className="flex justify-between items-center mb-10 pb-6 border-b border-slate-800/50">
                            <div>
                                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-500 mb-2">Team Load Allocation</h3>
                                <p className="text-xs font-medium text-slate-500">Resource impact analysis per member</p>
                            </div>
                            <FaBolt className="text-blue-500" />
                        </div>
                        <div className="h-64">
                            <Bar data={memberData} options={{ responsive: true, maintainAspectRatio: false, scales: { y: { display: false }, x: { grid: { display: false }, ticks: { color: isDarkMode ? '#94a3b8' : '#64748b', font: { size: 10, weight: 'bold' } } } }, plugins: { legend: { display: false } } }} />
                        </div>
                    </div>

                    <div className={`lg:col-span-4 p-10 rounded-[48px] border flex flex-col ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-xl'}`}>
                        <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500 mb-8">Node Contribution</h3>
                        <div className="space-y-4 overflow-y-auto max-h-[250px] custom-scrollbar pr-2">
                            {safeTeamContribution.map(member => (
                                <div key={member._id} className="flex items-center justify-between p-4 rounded-2xl bg-slate-950/40 border border-slate-800/50">
                                    <div className="flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-blue-600/10 flex items-center justify-center text-blue-500 font-black text-xs border border-blue-500/20">
                                            {member.name.charAt(0)}
                                        </div>
                                        <div>
                                            <p className="text-xs font-black tracking-tight">{member.name}</p>
                                            <p className="text-[9px] font-bold text-slate-500 uppercase">{member.completedTasks}/{member.totalTasks} Done</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[11px] font-black text-blue-500">{member.hours.toFixed(1)}h</p>
                                        <p className="text-[7px] font-black text-slate-500 uppercase">Impact</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Milestone-Nested Task Hierarchy */}
                <div className="space-y-8">
                    <h3 className="text-[11px] font-black uppercase tracking-[0.5em] text-blue-500 flex items-center gap-4">
                        <div className="w-10 h-[2px] bg-blue-600"></div>
                        Established Phase Timeline & Protocol Hierarchy
                    </h3>
                    <div className="space-y-6">
                        {safeMilestones.map((m) => (
                            <div key={m._id} className={`p-8 rounded-[40px] border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-100 shadow-xl'}`}>
                                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-4 mb-2">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all ${m.status === 'Completed' ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'}`}>
                                                <FaRocket size={16} />
                                            </div>
                                            <h4 className="text-2xl font-black tracking-tighter">{m.title}</h4>
                                            <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${m.status === 'Completed' ? 'bg-emerald-900/20 border-emerald-900/50 text-emerald-500' : 'bg-blue-900/20 border-blue-900/50 text-blue-500'}`}>
                                                {m.status} PHASE
                                            </span>
                                        </div>
                                        <p className="text-xs font-medium text-slate-500 italic">"{m.description}"</p>
                                    </div>

                                    <div className="flex items-center gap-8">
                                        <div className="text-center">
                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Weightage</p>
                                            <p className={`text-xl font-black ${m.totalWeightageAssigned > 100 ? 'text-rose-500' : 'text-blue-500'}`}>{m.totalWeightageAssigned}%</p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Man-Hours</p>
                                            <p className="text-xl font-black text-amber-500">{m.hoursWorked}h</p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Progress</p>
                                            <p className="text-xl font-black text-emerald-500">{m.progress}%</p>
                                        </div>
                                        <button
                                            onClick={() => toggleMilestone(m._id)}
                                            className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-blue-500 hover:text-white transition-all active:scale-95"
                                        >
                                            {expandedMilestones[m._id] ? <FaChevronUp size={14} /> : <FaChevronDown size={14} />}
                                        </button>
                                    </div>
                                </div>

                                <div className={`w-full h-1.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden mb-8 shadow-inner`}>
                                    <div className={`h-full transition-all duration-1000 ${m.status === 'Completed' ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-blue-600 shadow-blue-500/50'}`} style={{ width: `${Math.min(100, m.progress)}%` }}></div>
                                </div>

                                {expandedMilestones[m._id] && (
                                    <div className="animate-fadeIn mt-8 pt-8 border-t border-dashed border-slate-800/50">
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {m.tasks.length > 0 ? m.tasks.map((task, idx) => (
                                                <div key={idx} className="p-6 rounded-3xl bg-slate-950/50 border border-slate-800/40 hover:border-blue-900/30 transition-all">
                                                    <div className="flex justify-between items-start mb-4">
                                                        <h5 className="text-sm font-black tracking-tight flex-1 pr-4 line-clamp-2">{task.title}</h5>
                                                        <span className={`px-2 py-0.5 rounded text-[7px] font-black uppercase ${task.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-blue-500/10 text-blue-500'}`}>
                                                            {task.status}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between pt-4 border-t border-slate-800/30">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-5 h-5 rounded bg-blue-600/10 flex items-center justify-center text-[8px] font-black text-blue-400 border border-blue-500/20">
                                                                {task.assignedTo.charAt(0)}
                                                            </div>
                                                            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">{task.assignedTo}</span>
                                                        </div>
                                                        <p className="text-[10px] font-black text-blue-500">{task.workedHours}h</p>
                                                    </div>
                                                </div>
                                            )) : (
                                                <div className="col-span-full py-8 text-center text-[10px] font-black uppercase text-slate-600 tracking-widest italic">
                                                    No operational records detected for this phase.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

            </div>

            <style dangerouslySetInnerHTML={{
                __html: `
                .animate-fadeIn { animation: fadeIn 0.4s ease-out; }
                @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #2563eb; }
            `}} />
        </div>
    );
};

export default ProjectStrategicReport;
