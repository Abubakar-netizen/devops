import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import {
    FaArrowLeft,
    FaBuilding,
    FaUserTie,
    FaUsers,
    FaProjectDiagram,
    FaTrash,
} from "react-icons/fa";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { API_BASE_URL } from "../../../config";
import { useConfirm } from "../../../context/ConfirmContext";

const DepartmentDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const { confirm } = useConfirm();

    const [department, setDepartment] = useState(null);
    const [members, setMembers] = useState([]);
    const [projects, setProjects] = useState([]);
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

    const handleRemoveMember = async (memberId) => {
        const isConfirmed = await confirm(
            "Remove this employee from the department?",
            "Remove Member"
        );
        if (!isConfirmed) return;

        try {
            await axios.delete(`${API_BASE_URL}/departments/${id}/members`, {
                data: { employeeIds: [memberId] }
            });
            showToast("Member removed successfully", "success");
            fetchData();
        } catch (error) {
            console.error("Error removing member:", error);
            showToast(error.response?.data?.message || "Failed to remove member", "error");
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
            <div className={`px-4 sm:px-5 py-3 flex items-center gap-3 ${isDarkMode ? "" : ""}`}>
                <button
                    onClick={() => navigate(-1)}
                    className={`p-1.5 rounded-md transition-colors ${isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200 text-slate-500"}`}
                >
                    <FaArrowLeft size={14} />
                </button>
                <div>
                    <h1 className="text-base sm:text-lg font-semibold flex items-center gap-2">
                        <FaBuilding className="text-blue-500" size={16} />
                        {department.name}
                    </h1>
                    <p className={`text-[11px] mt-0.5 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                        {department.description || "No description provided"}
                    </p>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* LEFT COLUMN - HEAD & STATS */}
                    <div className="space-y-4">
                        {/* HEAD CARD */}
                        <div className={`p-4 rounded-lg border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <h3 className={`text-[9px] font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                <FaUserTie size={10} /> Department Head
                            </h3>
                            {department.head ? (
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-blue-500/20">
                                        {department.head.profilePicture ? (
                                            <img
                                                src={`${API_BASE_URL}${department.head.profilePicture}`}
                                                alt={department.head.fullName}
                                                className="w-full h-full object-cover"
                                             onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(department.head.fullName || department.head.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                        ) : (
                                            <div className={`w-full h-full flex items-center justify-center text-sm font-bold ${isDarkMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500"}`}>
                                                {department.head.fullName?.charAt(0)}
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-semibold">{department.head.fullName}</h4>
                                        <p className={`text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                            {department.head.email}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className={`p-3 rounded-md text-center border border-dashed ${isDarkMode ? "border-slate-800 text-slate-500" : "border-slate-300 text-slate-400"}`}>
                                    No Head Assigned
                                </div>
                            )}
                        </div>

                        {/* STATS CARD */}
                        <div className={`p-4 rounded-lg border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <h3 className={`text-[9px] font-bold uppercase tracking-wider mb-3 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                Statistics
                            </h3>
                            <div className="grid grid-cols-2 gap-3">
                                <div className={`p-3 rounded-md ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
                                    <div className="flex items-center gap-1.5 text-blue-500 mb-0.5">
                                        <FaUsers size={10} />
                                        <span className="font-bold text-lg">{members.length}</span>
                                    </div>
                                    <p className={`text-[10px] ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>Total Members</p>
                                </div>
                                <div className={`p-3 rounded-md ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
                                    <div className="flex items-center gap-1.5 text-purple-500 mb-0.5">
                                        <FaProjectDiagram size={10} />
                                        <span className="font-bold text-lg">{projects.length}</span>
                                    </div>
                                    <p className={`text-[10px] ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>Active Projects</p>
                                </div>
                            </div>
                        </div>

                        {/* PROJECTS CARD */}
                        <div className={`p-4 rounded-lg border ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <h3 className={`text-[9px] font-bold uppercase tracking-wider mb-3 flex items-center gap-1.5 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                <FaProjectDiagram size={10} /> Participating Projects
                            </h3>
                            {projects.length === 0 ? (
                                <div className={`p-3 rounded-md text-center border border-dashed ${isDarkMode ? "border-slate-800 text-slate-500" : "border-slate-300 text-slate-400"}`}>
                                    No active projects
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {projects.map(project => (
                                        <div
                                            key={project._id}
                                            onClick={() => navigate(`/projects/${project._id}`)}
                                            className={`p-2.5 rounded-md border cursor-pointer transition-all hover:scale-[1.01] ${isDarkMode ? "bg-slate-950 border-slate-800 hover:border-blue-500/30" : "bg-slate-50 border-slate-100 hover:border-blue-200"}`}
                                        >
                                            <h4 className={`font-semibold text-xs mb-0.5 ${isDarkMode ? "text-slate-200" : "text-slate-800"}`}>
                                                {project.name}
                                            </h4>
                                            <div className="flex justify-between items-center text-[10px]">
                                                <span className={`${isDarkMode ? "text-slate-500" : "text-slate-500"}`}>
                                                    {project.client?.companyName || "Internal"}
                                                </span>
                                                <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-bold uppercase ${project.status === 'active' ? 'bg-emerald-500/10 text-emerald-500' :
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
                        <div className={`rounded-lg border overflow-hidden ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}>
                            <div className={`px-4 py-2.5 border-b flex justify-between items-center ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                                <h3 className="font-semibold flex items-center gap-1.5 text-sm">
                                    <FaUsers className="text-blue-500" size={12} /> Team Members
                                </h3>
                                <span className={`text-[10px] ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    {members.length} members
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
                                {members.length === 0 ? (
                                    <div className="col-span-full p-6 text-center">
                                        <p className={`text-[11px] ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                            No members assigned to this department yet.
                                        </p>
                                    </div>
                                ) : (
                                    members.map((member) => (
                                        <div key={member._id} className={`p-3 rounded-lg border flex items-center justify-between ${isDarkMode ? "bg-slate-950 border-slate-800" : "bg-slate-50 border-slate-100"}`}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 dark:bg-blue-800">
                                                    {member.profilePicture ? (
                                                        <img src={`${API_BASE_URL}${member.profilePicture}`} alt="" className="w-full h-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(member?.fullName || member?.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center font-bold text-slate-500 text-xs">
                                                            {member.fullName?.charAt(0)}
                                                        </div>
                                                    )}
                                                </div>
                                                <div>
                                                    <h4 className="font-medium text-xs">{member.fullName}</h4>
                                                    <p className={`text-[10px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                                        {member.designation || "Employee"}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleRemoveMember(member._id)}
                                                className={`p-1.5 rounded-md transition-colors ${isDarkMode ? "hover:bg-red-500/20 text-slate-400 hover:text-red-400" : "hover:bg-red-50 text-slate-500 hover:text-red-600"}`}
                                                title="Remove from department"
                                            >
                                                <FaTrash size={12} />
                                            </button>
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
