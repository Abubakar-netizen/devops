import React, { useState, useEffect } from "react";
import axios from "axios";
import {
    FaPlus,
    FaSearch,
    FaEdit,
    FaTrash,
    FaBuilding,
    FaUserTie,
    FaTimes,
    FaExclamationTriangle,
    FaUsers,
    FaArrowRight,
} from "react-icons/fa";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../../config";
import PermissionGate from "../../../component/Auth/PermissionGate";

const AdminDepartment = () => {
    const { user } = useAuth();
    const { isDarkMode } = useTheme();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [departments, setDepartments] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEdit, setIsEdit] = useState(false);
    const [currentId, setCurrentId] = useState(null);

    // Form State
    const [formData, setFormData] = useState({
        name: "",
        head: "",
        description: "",
        members: [], // Array of employee IDs
    });

    const [deleteId, setDeleteId] = useState(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const deptRes = await axios.get(`${API_BASE_URL}/departments`);
            const empRes = await axios.get(`${API_BASE_URL}/employees`);

            setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);
            setEmployees(Array.isArray(empRes.data) ? empRes.data : []);
            setLoading(false);
        } catch (error) {
            console.error("Error fetching data:", error);
            showToast("Failed to fetch departments", "error");
            setLoading(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleMemberToggle = (employeeId) => {
        setFormData((prev) => {
            const currentMembers = prev.members || [];
            if (currentMembers.includes(employeeId)) {
                return { ...prev, members: currentMembers.filter(id => id !== employeeId) };
            } else {
                return { ...prev, members: [...currentMembers, employeeId] };
            }
        });
    };

    const openAddModal = () => {
        setIsEdit(false);
        setFormData({ name: "", head: "", description: "", members: [] });
        setIsModalOpen(true);
    };

    const openEditModal = (dept) => {
        setIsEdit(true);
        setCurrentId(dept._id);

        // Find current members of this department
        const currentMembers = employees
            .filter(e => (e.department?._id || e.department) === dept._id)
            .map(e => e._id);

        setFormData({
            name: dept.name,
            head: dept.head?._id || dept.head || "",
            description: dept.description || "",
            members: currentMembers,
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            // Include members in payload
            const payload = {
                ...formData,
                members: formData.members
            };

            if (isEdit) {
                await axios.put(`${API_BASE_URL}/departments/${currentId}`, payload);
                showToast("Department updated successfully", "success");
            } else {
                await axios.post(`${API_BASE_URL}/departments`, payload);
                showToast("Department created successfully", "success");
            }
            setIsModalOpen(false);
            fetchData();
        } catch (error) {
            console.error("Error saving department:", error);
            showToast(error.response?.data?.message || "Error saving department", "error");
        }
    };

    const confirmDelete = (id) => {
        setDeleteId(id);
    };

    const handleDelete = async () => {
        try {
            await axios.delete(`${API_BASE_URL}/departments/${deleteId}`);
            showToast("Department deleted successfully", "success");
            setDeleteId(null);
            fetchData();
        } catch (error) {
            console.error("Error deleting department:", error);
            showToast("Failed to delete department", "error");
        }
    };

    // Remove admin filter so admins can be assigned to departments
    const eligibleEmployees = employees;

    const filteredDepartments = departments.filter((dept) =>
        dept.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className={`h-full flex flex-col ${isDarkMode ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-800"}`}>
            {/* HEADER */}
            <div className={`px-3 sm:px-5 py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isDarkMode ? "" : ""}`}>
                <div>
                    <h1 className="text-base sm:text-lg font-bold tracking-tight bg-gradient-to-r from-blue-500 to-indigo-600 bg-clip-text text-transparent leading-tight">
                        Departments
                    </h1>
                    <p className={`mt-0.5 italic text-[9px] sm:text-[10px] font-medium uppercase tracking-widest ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                        Institutional Infrastructure
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto items-center">
                    {/* SEARCH */}
                    <div className="relative w-full sm:w-56">
                        <FaSearch className={`absolute left-3 top-2.5 ${isDarkMode ? "text-slate-500" : "text-slate-400"}`} />
                        <input
                            type="text"
                            placeholder="Filter departments..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className={`w-full pl-9 pr-3 py-2 rounded-lg border outline-none transition-all font-medium text-[11px] ${isDarkMode
                                ? "bg-slate-900 border-slate-700 focus:border-blue-500 text-white placeholder-slate-600"
                                : "bg-white border-slate-200 focus:border-blue-500 text-slate-800 placeholder-slate-400"
                                }`}
                        />
                    </div>
                    
                    <PermissionGate permissions={["departments:add"]}>
                        <button
                            onClick={openAddModal}
                            className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all active:scale-95 font-bold text-[9px] uppercase tracking-wider border-none cursor-pointer whitespace-nowrap"
                        >
                            <FaPlus size={10} /> Add Department
                        </button>
                    </PermissionGate>
                </div>
            </div>

            {/* LIST */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 pb-8 custom-scrollbar">
                {loading ? (
                    <div className="flex justify-center items-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    </div>
                        ) : filteredDepartments.length === 0 ? (
                            <div className={`text-center py-10 rounded-lg border border-dashed ${isDarkMode ? "bg-slate-900/20 border-slate-800" : "bg-gray-50 border-slate-200"}`}>
                                <FaBuilding className={`mx-auto text-3xl mb-3 ${isDarkMode ? "text-slate-800" : "text-slate-200"}`} />
                                <h3 className={`text-sm font-semibold tracking-tight ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>No Research Departments Found</h3>
                                <p className={`mt-1.5 text-[9px] font-medium uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Initialize institutional infrastructure to proceed.
                                </p>
                            </div>
                ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredDepartments.map((dept) => {
                                const headEmployee = employees.find((e) => e._id === (dept.head?._id || dept.head));
                                const memberCount = employees.filter(e => (e.department?._id || e.department) === dept._id).length;

                                return (
                                    <div
                                        key={dept._id}
                                        onClick={() => navigate(`/adminDepartment/${dept._id}`)}
                                        className={`group relative p-4 rounded-lg border transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 cursor-pointer ${isDarkMode
                                            ? "bg-slate-900 border-slate-800 hover:border-blue-500/30 hover:shadow-blue-500/10"
                                            : "bg-white border-slate-200 hover:border-blue-400 hover:shadow-blue-100"
                                            }`}
                                    >
                                        <div className="flex justify-between items-start mb-3">
                                            <div className={`p-2 rounded-md ${isDarkMode ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"}`}>
                                                <FaBuilding size={16} />
                                            </div>
                                            <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                                <PermissionGate permissions={["departments:edit"]}>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); openEditModal(dept); }}
                                                        className={`p-1.5 rounded-md transition-colors ${isDarkMode ? "hover:bg-slate-800 text-slate-400 hover:text-blue-400" : "hover:bg-slate-100 text-slate-500 hover:text-blue-600"
                                                            }`}
                                                    >
                                                        <FaEdit size={12} />
                                                    </button>
                                                </PermissionGate>
                                                <PermissionGate permissions={["departments:delete"]}>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); confirmDelete(dept._id); }}
                                                        className={`p-1.5 rounded-md transition-colors ${isDarkMode ? "hover:bg-slate-800 text-slate-400 hover:text-red-400" : "hover:bg-slate-100 text-slate-500 hover:text-red-600"
                                                            }`}
                                                    >
                                                        <FaTrash size={12} />
                                                    </button>
                                                </PermissionGate>
                                            </div>
                                        </div>

                                        <h3 className="text-sm font-semibold mb-1.5 line-clamp-1">{dept.name}</h3>
                                        <p className={`text-[11px] mb-3 line-clamp-2 min-h-[32px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                            {dept.description || "No description provided."}
                                        </p>

                                        <div className="flex items-center gap-2 mb-3">
                                            <div className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 ${isDarkMode ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-600"}`}>
                                                <FaUsers size={8} />
                                                <span className="font-medium">{memberCount}</span>
                                            </div>
                                        </div>

                                        <div className={`pt-3 border-t flex items-center justify-between ${isDarkMode ? "border-slate-800" : "border-slate-100"}`}>
                                            <div className="flex items-center gap-2">
                                                {headEmployee?.profilePicture ? (
                                                    <img
                                                        src={`${API_BASE_URL}${headEmployee.profilePicture}`}
                                                        alt="Head"
                                                        className="w-6 h-6 rounded-full object-cover ring-2 ring-blue-500/20"
                                                     onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(headEmployee.fullName || headEmployee.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                                ) : (
                                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center ${isDarkMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500"}`}>
                                                        <FaUserTie size={10} />
                                                    </div>
                                                )}
                                                <div>
                                                    <p className={`text-[8px] uppercase font-semibold tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                                        Head
                                                    </p>
                                                    <p className="text-[11px] font-medium leading-tight line-clamp-1">
                                                        {headEmployee ? headEmployee.fullName : "Unassigned"}
                                                    </p>
                                                </div>
                                            </div>
                                            <FaArrowRight size={10} className={`transform -rotate-45 ${isDarkMode ? "text-slate-600" : "text-slate-300"}`} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                )}
            </div>

            {/* MODAL */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[150] flex items-start sm:items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 overflow-y-auto">
                    <div
                        className={`w-full max-w-sm rounded-lg overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col my-6 border shadow-xl ${isDarkMode ? "bg-slate-900 border-slate-800" : "bg-white border-gray-100"
                            }`}
                    >
                        <div className={`px-4 py-3 flex justify-between items-center border-b ${isDarkMode ? "border-slate-800 bg-slate-900" : "border-slate-100 bg-slate-50"}`}>
                            <h2 className={`text-sm font-semibold ${isDarkMode ? "text-white" : "text-slate-800"}`}>
                                {isEdit ? "Edit Department" : "New Department"}
                            </h2>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className={`p-1.5 rounded-md transition-colors ${isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-200 text-slate-500"
                                    }`}
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                            <div className="space-y-1.5">
                                <label className={`text-[9px] font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Department Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    className={`w-full px-3 py-2 rounded-md border outline-none transition-all text-[11px] ${isDarkMode
                                        ? "bg-slate-950 border-slate-700 focus:border-blue-500 text-white"
                                        : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                        }`}
                                    placeholder="e.g. Engineering"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className={`text-[9px] font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Department Head
                                </label>
                                <div className="relative">
                                    <select
                                        name="head"
                                        value={formData.head}
                                        onChange={handleChange}
                                        className={`w-full px-3 py-2 rounded-md border outline-none appearance-none cursor-pointer transition-all text-[11px] ${isDarkMode
                                            ? "bg-slate-950 border-slate-700 focus:border-blue-500 text-white"
                                            : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                            }`}
                                    >
                                        <option value="">Select a Manager</option>
                                        {eligibleEmployees.map((emp) => (
                                            <option key={emp._id} value={emp._id}>
                                                {emp.fullName} ({emp.designation || "Employee"})
                                            </option>
                                        ))}
                                    </select>
                                    <FaUserTie className={`absolute right-3 top-2 pointer-events-none ${isDarkMode ? "text-slate-500" : "text-slate-400"}`} />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className={`text-[9px] font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Description
                                </label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows="2"
                                    className={`w-full px-3 py-2 rounded-md border outline-none transition-all resize-none text-[11px] ${isDarkMode
                                        ? "bg-slate-950 border-slate-700 focus:border-blue-500 text-white"
                                        : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                        }`}
                                    placeholder="What is this department responsible for?"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className={`text-[9px] font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Assign Employees
                                </label>
                                <div className={`w-full rounded-lg border overflow-hidden ${isDarkMode ? "border-slate-700 bg-slate-950" : "border-slate-200 bg-slate-50"}`}>
                                    <div className={`px-3 py-1.5 text-[10px] font-medium border-b ${isDarkMode ? "border-slate-700 bg-slate-900 text-slate-400" : "border-slate-200 bg-slate-100 text-slate-500"}`}>
                                        Select employees to add ({formData.members.length} selected)
                                    </div>
                                    <div className="max-h-32 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
                                        {eligibleEmployees
                                            .filter(emp => emp._id !== formData.head)
                                            .map(emp => {
                                                const isSelected = formData.members.includes(emp._id);
                                                return (
                                                    <div
                                                        key={emp._id}
                                                        onClick={() => handleMemberToggle(emp._id)}
                                                        className={`flex items-center justify-between p-1.5 rounded cursor-pointer transition-colors ${isSelected
                                                            ? (isDarkMode ? "bg-blue-500/20 text-blue-400" : "bg-blue-50 text-blue-600")
                                                            : (isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-600")
                                                            }`}
                                                    >
                                                        <div className="flex items-center gap-1.5">
                                                            <div className={`w-5 h-5 rounded-full flex items-center justify-center ${isDarkMode ? "bg-slate-800" : "bg-slate-200"}`}>
                                                                {emp.profilePicture ? (
                                                                    <img src={`${API_BASE_URL}${emp.profilePicture}`} alt="" className="w-full h-full rounded-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                                                ) : (
                                                                    <span className="text-[8px] font-bold">{emp.fullName.charAt(0)}</span>
                                                                )}
                                                            </div>
                                                            <span className="text-[11px] font-medium">{emp.fullName}</span>
                                                        </div>
                                                        {isSelected && <FaUsers size={10} />}
                                                    </div>
                                                )
                                            })
                                        }
                                        {eligibleEmployees.filter(emp => emp._id !== formData.head).length === 0 && (
                                            <p className="text-center text-[10px] text-gray-500 py-1.5">No eligible employees found.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </form>

                        <div className={`p-3 border-t flex justify-end gap-2 ${isDarkMode ? "border-slate-800 bg-slate-900" : "border-slate-100 bg-slate-50"}`}>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className={`px-4 py-1.5 rounded-md text-[11px] font-medium transition-colors ${isDarkMode ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                                    }`}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[11px] font-medium shadow-md transition-transform active:scale-95"
                            >
                                {isEdit ? "Update Department" : "Create Department"}
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
                            <div className="space-y-2">
                                <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Department Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    className={`w-full px-4 py-3 rounded-xl border outline-none transition-all ${isDarkMode
                                        ? "bg-slate-950 border-slate-800 focus:border-blue-500 text-white"
                                        : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                        }`}
                                    placeholder="e.g. Engineering"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Department Head
                                </label>
                                <div className="relative">
                                    <select
                                        name="head"
                                        value={formData.head}
                                        onChange={handleChange}
                                        className={`w-full px-4 py-3 rounded-xl border outline-none appearance-none cursor-pointer transition-all ${isDarkMode
                                            ? "bg-slate-950 border-slate-800 focus:border-blue-500 text-white"
                                            : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                            }`}
                                    >
                                        <option value="">Select a Manager</option>
                                        {eligibleEmployees.map((emp) => (
                                            <option key={emp._id} value={emp._id}>
                                                {emp.fullName} ({emp.designation || "Employee"})
                                            </option>
                                        ))}
                                    </select>
                                    <FaUserTie className={`absolute right-4 top-3.5 pointer-events-none ${isDarkMode ? "text-slate-500" : "text-slate-400"}`} />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Description
                                </label>
                                <textarea
                                    name="description"
                                    value={formData.description}
                                    onChange={handleChange}
                                    rows="2"
                                    className={`w-full px-4 py-3 rounded-xl border outline-none transition-all resize-none ${isDarkMode
                                        ? "bg-slate-950 border-slate-800 focus:border-blue-500 text-white"
                                        : "bg-slate-50 border-slate-200 focus:border-blue-500 text-slate-800 focus:bg-white"
                                        }`}
                                    placeholder="What is this department responsible for?"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className={`text-xs font-bold uppercase tracking-wider ${isDarkMode ? "text-slate-500" : "text-slate-400"}`}>
                                    Assign Employees
                                </label>
                                <div className={`w-full rounded-xl border overflow-hidden ${isDarkMode ? "border-slate-800 bg-slate-950" : "border-slate-200 bg-slate-50"}`}>
                                    <div className={`px-4 py-2 text-xs font-semibold border-b ${isDarkMode ? "border-slate-800 bg-slate-900 text-slate-400" : "border-slate-200 bg-slate-100 text-slate-500"}`}>
                                        Select employees to add ({formData.members.length} selected)
                                    </div>
                                    <div className="max-h-40 overflow-y-auto custom-scrollbar p-2 space-y-1">
                                        {eligibleEmployees
                                            .filter(emp => emp._id !== formData.head) // Exclude selected head
                                            .map(emp => {
                                                const isSelected = formData.members.includes(emp._id);
                                                return (
                                                    <div
                                                        key={emp._id}
                                                        onClick={() => handleMemberToggle(emp._id)}
                                                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${isSelected
                                                            ? (isDarkMode ? "bg-blue-500/20 text-blue-400" : "bg-blue-50 text-blue-600")
                                                            : (isDarkMode ? "hover:bg-slate-800 text-slate-400" : "hover:bg-slate-100 text-slate-600")
                                                            }`}
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <div className={`w-6 h-6 rounded-full flex items-center justify-center ${isDarkMode ? "bg-slate-800" : "bg-slate-200"}`}>
                                                                {emp.profilePicture ? (
                                                                    <img src={`${API_BASE_URL}${emp.profilePicture}`} alt="" className="w-full h-full rounded-full object-cover"  onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`; }} />
                                                                ) : (
                                                                    <span className="text-[10px] font-bold">{emp.fullName.charAt(0)}</span>
                                                                )}
                                                            </div>
                                                            <span className="text-sm font-medium">{emp.fullName}</span>
                                                        </div>
                                                        {isSelected && <FaUsers size={12} />}
                                                    </div>
                                                )
                                            })
                                        }
                                        {eligibleEmployees.filter(emp => emp._id !== formData.head).length === 0 && (
                                            <p className="text-center text-xs text-gray-500 py-2">No eligible employees found.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </form>

                        <div className={`p-4 border-t flex justify-end gap-3 ${isDarkMode ? "border-slate-800 bg-slate-900" : "border-slate-100 bg-slate-50"}`}>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className={`px-5 py-2.5 rounded-xl font-medium transition-colors ${isDarkMode ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                                    }`}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmit}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium shadow-lg shadow-blue-500/25 transition-transform active:scale-95"
                            >
                                {isEdit ? "Update Department" : "Create Department"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* DELETE CONFIRMATION */}
            {deleteId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className={`w-full max-w-xs rounded-lg p-5 shadow-lg animate-in fade-in zoom-in duration-200 ${isDarkMode ? "bg-slate-900 border border-slate-800" : "bg-white"}`}>
                        <div className="flex flex-col items-center text-center">
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${isDarkMode ? "bg-red-500/10 text-red-400" : "bg-red-50 text-red-500"}`}>
                                <FaExclamationTriangle size={22} />
                            </div>
                            <h3 className={`text-sm font-semibold mb-1.5 ${isDarkMode ? "text-white" : "text-slate-800"}`}>Delete Department?</h3>
                            <p className={`text-[11px] mb-4 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                                Are you sure you want to delete this department? This action cannot be undone.
                            </p>
                            <div className="flex gap-2 w-full">
                                <button
                                    onClick={() => setDeleteId(null)}
                                    className={`flex-1 py-2 rounded-md text-[11px] font-medium transition-colors ${isDarkMode ? "bg-slate-800 hover:bg-slate-700 text-slate-300" : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                                        }`}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleDelete}
                                    className="flex-1 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md text-[11px] font-medium shadow-md transition-transform active:scale-95"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDepartment;
