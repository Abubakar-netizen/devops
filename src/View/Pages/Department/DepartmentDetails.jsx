import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import {
    FaArrowLeft,
    FaBuilding,
    FaUserTie,
    FaUsers,
    FaProjectDiagram,
    FaEnvelope,
} from "react-icons/fa";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { API_BASE_URL } from "../../../config";

const DepartmentDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();

    const [department, setDepartment] = useState(null);
    const [members, setMembers] = useState([]);
    const [projects, setProjects] = useState([]); // New state for projects
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, [id]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const deptRes = await axios.get(`${API_BASE_URL}/departments/${id}`);
            const memRes = await axios.get(`${API_BASE_URL}/departments/${id}/members`);
            const projRes = await axios.get(`${API_BASE_URL}/departments/${id}/projects`); // Fetch projects

            setDepartment(deptRes.data);
            setMembers(Array.isArray(memRes.data) ? memRes.data : []);
            setProjects(Array.isArray(projRes.data) ? projRes.data : []); // Set projects state
            setLoading(false);
        } catch (error) {
            console.error("Error fetching department details:", error);
            showToast("Failed to load department details", "error");
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className={`h-full flex items-center justify-center ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (!department) {
        return (
            <div className={`h-full flex flex-col items-center justify-center ${isDarkMode ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-800"}`}>
                <h2 className="text-2xl font-bold mb-2">Department Not Found</h2>
                <button
                    onClick={() => navigate(-1)}
                    className="text-blue-500 hover:underline"
                >
                    Go Back
                </button>
            </div>
        );
    }

    return (
        <div className={`h-full flex flex-col ${isDarkMode ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-800"}`}>
            {/* HEADER */}
            <div className={`px-8 py-6 flex items-center gap-4 border-b ${isDarkMode ? "border-slate-800" : "border-slate-200"}`}>
                <button
                    onClick={() => navigate(-1)}
                    className={`p-2 rounded-lg transition-colors ${isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200 text-slate-500"}`}
                >
                    <FaArrowLeft />
                </button>
                <div>
                    <h1 className="text-2xl font-bold flex items-center gap-3">
                        <FaBuilding className="text-blue-500" />
                        {department.name}
                    </h1>
                    <p className={`text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        {department.description || "No description provided"}
                    </p>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* LEFT COLUMN - HEAD & STATS */}
                    <div className="space-y-6">
                        {/* HEAD CARD */}
                        <div className={`p-6 rounded-2xl border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <h3 className={`text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                <FaUserTie /> Department Head
                            </h3>
                            {department.head ? (
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 rounded-full overflow-hidden ring-4 ring-blue-500/20">
                                        {department.head.profilePicture ? (
                                            <img
                                                src={`${API_BASE_URL}${department.head.profilePicture}`}
                                                alt={department.head.fullName}
                                                className="w-full h-full object-cover"
                                             onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(department.head.fullName || department.head.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                        ) : (
                                            <div className={`w-full h-full flex items-center justify-center text-2xl font-bold ${isDarkMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500"}`}>
                                                {department.head.fullName?.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <h4 className="text-lg font-bold">{department.head.fullName}</h4>
                                        <p className={`text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                            {department.head.email}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className={`p-4 rounded-xl text-center border border-dashed ${isDarkMode ? "border-slate-800 text-slate-500" : "border-slate-300 text-slate-400"}`}>
                                    No Head Assigned
                                </div>
                            )}
                        </div>

                        {/* STATS CARD */}
                        <div className={`p-6 rounded-2xl border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <h3 className={`text-xs font-bold uppercase tracking-wider mb-4 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                Statistics
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className={`p-4 rounded-xl ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
                                    <div className="flex items-center gap-2 text-blue-500 mb-1">
                                        <FaUsers />
                                        <span className="font-bold text-2xl">{members.length}</span>
                                    </div>
                                    <p className={`text-xs ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>Total Members</p>
                                </div>
                                <div className={`p-4 rounded-xl ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
                                    <div className="flex items-center gap-2 text-purple-500 mb-1">
                                        <FaProjectDiagram />
                                        <span className="font-bold text-2xl">{projects.length}</span>
                                    </div>
                                    <p className={`text-xs ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>Active Projects</p>
                                </div>
                            </div>
                        </div>

                        {/* PROJECTS CARD - NEW ADDITION */}
                        <div className={`p-6 rounded-2xl border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <h3 className={`text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                <FaProjectDiagram /> Participating Projects
                            </h3>
                            {projects.length === 0 ? (
                                <div className={`p-4 rounded-xl text-center border border-dashed ${isDarkMode ? "border-slate-800 text-slate-500" : "border-slate-300 text-slate-400"}`}>
                                    No active projects
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {projects.map(project => (
                                        <div
                                            key={project._id}
                                            onClick={() => navigate(`/projects/${project._id}`)}
                                            className={`p-3 rounded-xl border cursor-pointer transition-all hover:scale-[1.02] ${isDarkMode ? "bg-slate-950 border-slate-800 hover:border-blue-500/30" : "bg-slate-50 border-slate-100 hover:border-blue-200"}`}
                                        >
                                            <h4 className={`font-bold text-sm mb-1 ${isDarkMode ? "text-slate-200" : "text-slate-800"}`}>
                                                {project.name}
                                            </h4>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className={`${isDarkMode ? "text-slate-500" : "text-slate-500"}`}>
                                                    {project.client?.companyName || "Internal"}
                                                </span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${project.status === 'active' ? 'bg-emerald-500/10 text-emerald-500' :
                                                    project.status === 'completed' ? 'bg-blue-500/10 text-blue-500' : 'bg-slate-500/10 text-slate-500'
                                                    }`}>
                                                    {project.status}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* RIGHT COLUMN - MEMBERS LIST */}
                    <div className="lg:col-span-2">
                        <div className={`rounded-2xl border overflow-hidden ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <div className={`px-6 py-4 border-b flex justify-between items-center ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                                <h3 className="font-bold flex items-center gap-2">
                                    <FaUsers className="text-blue-500" /> Team Members
                                </h3>
                                <span className={`text-xs ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    {members.length} members
                                </span>
                            </div>

                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {members.length === 0 ? (
                                    <div className="p-8 text-center">
                                        <p className={`text-sm ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                            No members assigned to this department yet.
                                        </p>
                                    </div>
                                ) : (
                                    members.map((member) => (
                                        <div key={member._id} className={`p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-blue-800/50 transition-colors`}>
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-200 dark:bg-blue-800">
                                                    {member.profilePicture ? (
                                                        <img src={`${API_BASE_URL}${member.profilePicture}`} alt="" className="w-full h-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(member?.fullName || member?.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center font-bold text-slate-500">
                                                            {member.fullName?.charAt(0)}
                                                        </div>
                                                    )}
                                                </div>
                                                <div>
                                                    <h4 className="font-medium">{member.fullName}</h4>
                                                    <p className={`text-sm flex items-center gap-1 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                                        {member.designation || "Employee"}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <a href={`mailto:${member.email}`} className={`p-2 rounded-lg transition-colors ${isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-500"}`}>
                                                    <FaEnvelope />
                                                </a>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DepartmentDetails;
