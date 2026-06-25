import React, { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../../config";
import { useToast } from "../../../../context/ToastContext";
import { IoMdCreate, IoMdClose, IoMdSave, IoMdTrendingUp, IoMdAlert, IoMdInformationCircleOutline } from "react-icons/io";

const EmployeeTable = ({ employees, isDarkMode, onUpdate }) => {
    const { showToast } = useToast();
    const [editingEmp, setEditingEmp] = useState(null);
    const [editData, setEditData] = useState({});
    const [searchQuery, setSearchQuery] = useState("");
    const [filterDept, setFilterDept] = useState("All");

    const handleEdit = (emp) => {
        setEditingEmp(emp);
        setEditData({
            level: emp.level || "Junior",
            codeQuality: emp.codeQuality || 0,
            problemSolving: emp.problemSolving || 0,
            communication: emp.communication || 0,
            ownership: emp.ownership || 0,
            coreStrengths: emp.coreStrengths || "",
            weakAreas: emp.weakAreas || "",
            techStack: (emp.techStack || []).join(", "),
            learningFocus: emp.learningFocus || "",
            promotionReady: emp.promotionReady || false,
            recommendedShift: emp.recommendedShift || "Morning",
            riskLevel: emp.riskLevel || "Low",
            managerNotes: emp.managerNotes || "",
            overallScore: emp.overallScore || 0
        });
    };

    const handleSave = async () => {
        try {
            const formattedData = {
                ...editData,
                techStack: editData.techStack.split(",").map(s => s.trim()).filter(s => s !== "")
            };
            const res = await axios.patch(`${API_BASE_URL}/kpi/employee/${editingEmp._id}`, formattedData);
            if (res.data.success) {
                showToast("Performance updated", "success");
                setEditingEmp(null);
                onUpdate();
            }
        } catch (error) {
            console.error("Save error:", error);
            showToast("Failed to save updates", "error");
        }
    };

    const getScoreColor = (score) => {
        if (score >= 8) return "text-emerald-500 font-black";
        if (score >= 5) return "text-amber-500 font-bold";
        return "text-rose-500 font-black";
    };

    const getRiskBadge = (level) => {
        const colors = {
            Low: "bg-emerald-500/10 text-emerald-500",
            Medium: "bg-amber-500/10 text-amber-500",
            High: "bg-rose-500/10 text-rose-500"
        };
        return <span className={`px-1.5 py-0.5 rounded-md text-[8px] font-medium ${colors[level] || ""}`}>{level}</span>;
    };

    const departments = ["All", ...new Set((Array.isArray(employees) ? employees : []).map(e => e.department?.name).filter(Boolean))];

    const filteredEmployees = employees.filter(emp => {
        const matchesSearch = emp.fullName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             (emp.role || "").toLowerCase().includes(searchQuery.toLowerCase());
        const matchesDept = filterDept === "All" || emp.department?.name === filterDept;
        return matchesSearch && matchesDept;
    });

    const handleExportCSV = () => {
        const headers = [
            "Emp ID", "Full Name", "Role", "Dept", "Level", "Status", 
            "Current Project", "Task Compl. %", "Code Quality /10", 
            "Problem Solving", "Communication", "Ownership", 
            "Core Strengths", "Weak Areas", "Tech Stack", 
            "Learning Focus", "Promotion Ready", "Recommended Shift", 
            "Risk Level", "Manager Notes", "Overall Score"
        ];

        const rows = filteredEmployees.map(emp => [
            emp.machineId || "N/A",
            emp.fullName,
            emp.role || "N/A",
            emp.department?.name || "N/A",
            emp.level || "N/A",
            emp.status || "N/A",
            emp.currentProjectName || "N/A",
            `${emp.taskCompletionRate}%`,
            emp.codeQuality || 0,
            emp.problemSolving || 0,
            emp.communication || 0,
            emp.ownership || 0,
            emp.coreStrengths || "N/A",
            emp.weakAreas || "N/A",
            (emp.techStack || []).join(", "),
            emp.learningFocus || "N/A",
            emp.promotionReady ? "Yes" : "No",
            emp.recommendedShift || "N/A",
            emp.riskLevel || "Low",
            emp.managerNotes || "N/A",
            emp.overallScore || 0
        ]);

        const csvContent = [
            headers.join(","),
            ...rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `KPI_Report_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className={`rounded-lg border overflow-hidden ${isDarkMode ? "bg-slate-900 border-slate-800 shadow-md" : "bg-white border-slate-200 shadow-sm"}`}>
            <div className={`px-3 py-2 border-b flex flex-col md:flex-row md:items-center justify-between gap-2 ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <h3 className={`text-xs font-semibold uppercase ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                    Comprehensive Talent Scorecard
                </h3>
                
                <div className="flex flex-wrap items-center gap-1.5">
                    {/* Export Button */}
                    <button 
                        onClick={handleExportCSV}
                        className={`px-2.5 py-1 rounded-md text-[9px] font-semibold transition-all active:scale-95 flex items-center gap-1 ${
                            isDarkMode ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-emerald-500 text-white hover:bg-emerald-600"
                        }`}
                    >
                        <IoMdTrendingUp size={10} />
                        Export KPI Report
                    </button>

                    {/* Search */}
                    <div className="relative group">
                        <input 
                            type="text" 
                            placeholder="Search employees..." 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className={`pl-2.5 pr-7 py-1 rounded-md text-[9px] font-medium border outline-none transition-all w-48 ${
                                isDarkMode 
                                ? "bg-slate-800 border-slate-700 text-white focus:border-indigo-500" 
                                : "bg-white border-slate-200 text-slate-900 focus:border-indigo-500"
                            }`}
                        />
                    </div>

                    {/* Department Filter */}
                    <select 
                        value={filterDept}
                        onChange={(e) => setFilterDept(e.target.value)}
                        className={`px-2.5 py-1 rounded-md text-[9px] font-medium border outline-none transition-all ${
                            isDarkMode 
                            ? "bg-slate-800 border-slate-700 text-white focus:border-indigo-500" 
                            : "bg-white border-slate-200 text-slate-900 focus:border-indigo-500"
                        }`}
                    >
                        {departments.map(dept => (
                            <option key={dept} value={dept}>{dept}</option>
                        ))}
                    </select>
                </div>
            </div>
            
            <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left min-w-[2200px]">
                    <thead>
                        <tr className={`text-[9px] font-semibold uppercase border-b ${isDarkMode ? "text-slate-500 bg-slate-900/50 border-slate-800" : "text-slate-400 bg-slate-50 border-slate-200"}`}>
                            <th className="px-2 py-2 sticky left-0 z-10 bg-inherit border-r border-slate-800/20">Emp ID</th>
                            <th className="px-3 py-2 sticky left-[50px] z-10 bg-inherit border-r border-slate-800/20 shadow-[2px_0_8px_rgba(0,0,0,0.1)]">Full Name</th>
                            <th className="px-2 py-2">Role</th>
                            <th className="px-2 py-2">Dept</th>
                            <th className="px-2 py-2">Level</th>
                            <th className="px-2 py-2">Status</th>
                            <th className="px-2 py-2">Current Project</th>
                            <th className="px-2 py-2">Task Compl. %</th>
                            <th className="px-2 py-2">Code Quality /10</th>
                            <th className="px-2 py-2">Problem Solving</th>
                            <th className="px-2 py-2">Communication</th>
                            <th className="px-2 py-2">Ownership</th>
                            <th className="px-3 py-2">Core Strengths</th>
                            <th className="px-3 py-2">Weak Areas</th>
                            <th className="px-3 py-2">Tech Stack</th>
                            <th className="px-3 py-2">Learning Focus</th>
                            <th className="px-2 py-2 text-center">Promotion Ready</th>
                            <th className="px-2 py-2">Recommended Shift</th>
                            <th className="px-2 py-2">Risk Level</th>
                            <th className="px-3 py-2">Manager Notes</th>
                            <th className="px-2 py-2">Overall Score</th>
                            <th className="px-3 py-2 sticky right-0 z-10 bg-inherit border-l border-slate-800/20">Action</th>
                        </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? "divide-slate-800" : "divide-slate-100"}`}>
                        {Array.isArray(filteredEmployees) && filteredEmployees.map((emp) => (
                            <tr key={emp._id} className="transition-colors hover:bg-indigo-500/5 group text-[9px]">
                                <td className={`px-2 py-2 sticky left-0 z-10 bg-inherit border-r border-slate-800/10 font-medium ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                    {emp.machineId || "—"}
                                </td>
                                <td className={`px-3 py-2 sticky left-[50px] z-10 bg-inherit border-r border-slate-800/10 font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                                    {emp.fullName}
                                </td>
                                <td className={`px-2 py-2 capitalize ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>{emp.role}</td>
                                <td className="px-2 py-2">
                                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-medium ${isDarkMode ? "bg-indigo-500/10 text-indigo-400" : "bg-indigo-500/10 text-indigo-600"}`}>
                                        {emp.department?.name || "N/A"}
                                    </span>
                                </td>
                                <td className={`px-2 py-2 font-medium ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>{emp.level}</td>
                                <td className={`px-2 py-2 font-medium ${emp.status === "active" ? "text-emerald-500" : "text-slate-500"}`}>{emp.status}</td>
                                <td className={`px-2 py-2 font-medium italic ${isDarkMode ? "text-indigo-400" : "text-indigo-600"}`}>{emp.currentProjectName}</td>
                                <td className="px-2 py-2">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-medium">{emp.taskCompletionRate}%</span>
                                        <div className={`w-10 h-1 rounded-full ${isDarkMode ? "bg-slate-800" : "bg-slate-100"}`}>
                                            <div className="h-full bg-emerald-500" style={{ width: `${emp.taskCompletionRate}%` }}></div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-2 py-2 font-medium">{emp.codeQuality}/10</td>
                                <td className="px-2 py-2">{emp.problemSolving}</td>
                                <td className="px-2 py-2">{emp.communication}</td>
                                <td className="px-2 py-2">{emp.ownership}</td>
                                <td className={`px-3 py-2 max-w-[180px] truncate ${isDarkMode ? "text-slate-500" : "text-slate-400"}`} title={emp.coreStrengths}>
                                    {emp.coreStrengths}
                                </td>
                                <td className={`px-3 py-2 max-w-[180px] truncate ${isDarkMode ? "text-slate-500" : "text-slate-400"}`} title={emp.weakAreas}>
                                    {emp.weakAreas}
                                </td>
                                <td className="px-3 py-2">
                                    <div className="flex flex-wrap gap-1 max-w-[180px]">
                                        {Array.isArray(emp.techStack) && emp.techStack.map((skill, i) => (
                                            <span key={i} className={`px-1 py-0.5 rounded text-[8px] font-medium ${isDarkMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500"}`}>
                                                {skill}
                                            </span>
                                        ))}
                                    </div>
                                </td>
                                <td className={`px-3 py-2 max-w-[180px] truncate ${isDarkMode ? "text-slate-500" : "text-slate-400"}`} title={emp.learningFocus}>
                                    {emp.learningFocus}
                                </td>
                                <td className="px-2 py-2 text-center">
                                    {emp.promotionReady ? (
                                        <span className="text-emerald-500 text-sm transition-transform hover:scale-110 cursor-help" title="Elite Talent - Ready">🚀</span>
                                    ) : (
                                        <span className="text-slate-700 opacity-20">—</span>
                                    )}
                                </td>
                                <td className={`px-2 py-2 font-medium ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>{emp.recommendedShift}</td>
                                <td className="px-2 py-2">{getRiskBadge(emp.riskLevel)}</td>
                                <td className={`px-3 py-2 max-w-[220px] truncate italic ${isDarkMode ? "text-slate-500" : "text-slate-500"}`} title={emp.managerNotes}>
                                    {emp.managerNotes}
                                </td>
                                <td className={`px-2 py-2 ${getScoreColor(emp.overallScore)} font-medium`}>{emp.overallScore}/10</td>
                                <td className="px-3 py-2 sticky right-0 z-10 bg-inherit border-l border-slate-800/10">
                                    <button 
                                        onClick={() => handleEdit(emp)}
                                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-all ${
                                            isDarkMode ? "bg-indigo-600 text-white hover:bg-indigo-500" : "bg-indigo-500 text-white hover:bg-indigo-600"
                                        }`}
                                    >
                                        <IoMdCreate size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Edit Modal */}
            {editingEmp && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-lg p-4 shadow-xl relative ${isDarkMode ? "bg-slate-900 border border-slate-800" : "bg-white border border-slate-200"}`}>
                        <button 
                            onClick={() => setEditingEmp(null)}
                            className="absolute top-3 right-3 text-slate-500 hover:text-red-500 transition-colors"
                        >
                            <IoMdClose size={16} />
                        </button>

                        <div className="flex items-center gap-2 mb-4">
                            <div className="w-10 h-10 rounded-lg bg-indigo-500 flex items-center justify-center text-white text-lg font-bold">
                                {editingEmp.fullName.charAt(0)}
                            </div>
                            <div>
                                <h2 className={`text-lg font-semibold ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                                    Evaluate: {editingEmp.fullName}
                                </h2>
                                <p className="text-slate-500 text-[10px]">Metric Update & Strategic Direction</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {/* Level */}
                            <div className="space-y-1">
                                <label className="text-[9px] font-medium uppercase text-slate-500 ml-1">Org. Level</label>
                                <select 
                                    className={`w-full p-1.5 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    value={editData.level}
                                    onChange={(e) => setEditData({...editData, level: e.target.value})}
                                >
                                    <option value="Junior">Junior</option>
                                    <option value="Associate">Associate</option>
                                    <option value="Mid-Level">Mid-Level</option>
                                    <option value="Senior">Senior</option>
                                    <option value="Lead">Team Lead</option>
                                    <option value="Principal">Principal</option>
                                </select>
                            </div>

                            {/* Risk Level */}
                            <div className="space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Attrition Risk</label>
                                <select 
                                    className={`w-full p-1.5 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    value={editData.riskLevel}
                                    onChange={(e) => setEditData({...editData, riskLevel: e.target.value})}
                                >
                                    <option value="Low">Low Risk</option>
                                    <option value="Medium">Medium Risk</option>
                                    <option value="High">High Risk (Alert)</option>
                                </select>
                            </div>

                            {/* Overall Score */}
                            <div className="space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Global Performance Index (/10)</label>
                                <input 
                                    type="number" step="0.1" max="10" min="0"
                                    className={`w-full p-1.5 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    value={editData.overallScore}
                                    onChange={(e) => setEditData({...editData, overallScore: Number(e.target.value)})}
                                />
                            </div>

                            {/* Scoring Sliders */}
                            {[
                                { id: "codeQuality", label: "Code Quality", color: "blue" },
                                { id: "problemSolving", label: "Problem Solving", color: "emerald" },
                                { id: "communication", label: "Communication", color: "purple" },
                                { id: "ownership", label: "Ownership / Intent", color: "amber" }
                            ].map(metric => (
                                <div key={metric.id} className="space-y-1">
                                    <div className="flex justify-between items-center ml-1">
                                        <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500">{metric.label}</label>
                                        <span className="text-indigo-500 font-semibold text-[11px]">{editData[metric.id]}/10</span>
                                    </div>
                                    <input 
                                        type="range" max="10" min="0" step="1"
                                        className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                                        value={editData[metric.id]}
                                        onChange={(e) => setEditData({...editData, [metric.id]: Number(e.target.value)})}
                                    />
                                </div>
                            ))}

                            {/* Tech Stack */}
                            <div className="md:col-span-2 space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Tech Stack (comma separated)</label>
                                <input 
                                    type="text"
                                    className={`w-full p-1.5 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    placeholder="React, Node.js, AWS..."
                                    value={editData.techStack}
                                    onChange={(e) => setEditData({...editData, techStack: e.target.value})}
                                />
                            </div>

                            {/* Shift */}
                            <div className="space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Recommended Shift</label>
                                <input 
                                    type="text"
                                    className={`w-full p-1.5 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    value={editData.recommendedShift}
                                    onChange={(e) => setEditData({...editData, recommendedShift: e.target.value})}
                                />
                            </div>

                            {/* Strengths */}
                            <div className="md:col-span-3 space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Core Strengths</label>
                                <textarea 
                                    className={`w-full p-2 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors h-16 ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    placeholder="Exceptional problem solving, Fast learner..."
                                    value={editData.coreStrengths}
                                    onChange={(e) => setEditData({...editData, coreStrengths: e.target.value})}
                                />
                            </div>

                            {/* Weak Areas */}
                            <div className="md:col-span-3 space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Areas for Improvement</label>
                                <textarea 
                                    className={`w-full p-2 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors h-16 ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    placeholder="Time management, Documentation..."
                                    value={editData.weakAreas}
                                    onChange={(e) => setEditData({...editData, weakAreas: e.target.value})}
                                />
                            </div>

                            {/* Learning Focus */}
                            <div className="md:col-span-3 space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Learning & Growth Focus</label>
                                <textarea 
                                    className={`w-full p-2 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors h-16 ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    placeholder="Upskilling in AWS, Mastering TypeScript..."
                                    value={editData.learningFocus}
                                    onChange={(e) => setEditData({...editData, learningFocus: e.target.value})}
                                />
                            </div>

                            {/* Promotion Toggle */}
                            <div className="md:col-span-3 flex items-center justify-between p-3 rounded-lg bg-indigo-500/5 border border-indigo-500/20">
                                <div className="flex items-center gap-2">
                                    <IoMdTrendingUp className="text-indigo-500" />
                                    <div>
                                        <p className={`text-xs font-semibold ${isDarkMode ? "text-white" : "text-indigo-900"}`}>Mark as Promotion Ready</p>
                                        <p className="text-[9px] text-slate-500">Flag this teammate for the next review cycle</p>
                                    </div>
                                </div>
                                <input 
                                    type="checkbox"
                                    className="w-5 h-5 accent-indigo-500 cursor-pointer"
                                    checked={editData.promotionReady}
                                    onChange={(e) => setEditData({...editData, promotionReady: e.target.checked})}
                                />
                            </div>

                            {/* Manager Notes */}
                            <div className="md:col-span-3 space-y-1">
                                <label className="text-[9px] font-semibold uppercase tracking-widest text-slate-500 ml-1">Confidential Manager Notes</label>
                                <textarea 
                                    className={`w-full p-2 rounded-md border font-medium text-[11px] outline-none focus:border-indigo-500 transition-colors h-20 ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"}`}
                                    value={editData.managerNotes}
                                    onChange={(e) => setEditData({...editData, managerNotes: e.target.value})}
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex gap-2">
                            <button 
                                onClick={handleSave}
                                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg font-semibold transition-all active:scale-95 shadow-lg shadow-indigo-500/20 ${isDarkMode ? "bg-indigo-600 text-white hover:bg-indigo-500" : "bg-indigo-500 text-white hover:bg-indigo-600"}`}
                            >
                                <IoMdSave size={16} />
                                Synchronize Metrics
                            </button>
                            <button 
                                onClick={() => setEditingEmp(null)}
                                className={`px-6 py-2.5 rounded-lg font-semibold transition-all active:scale-95 border ${isDarkMode ? "bg-slate-800 border-slate-700 text-slate-400 hover:text-white" : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"}`}
                            >
                                Discard
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EmployeeTable;
