import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { FaUserPlus, FaTrash, FaEdit, FaChartBar, FaShieldAlt } from "react-icons/fa";
import { IoStatsChart } from "react-icons/io5";
import ReportModal from "../../../component/Report/ReportModal";
import { useToast } from "../../../context/ToastContext";
import { useConfirm } from "../../../context/ConfirmContext";
import { useTheme } from "../../../context/ThemeContext";
import { useAuth } from "../../../context/AuthContext";

const AVAILABLE_PERMISSIONS = [
  { id: "view_dashboard", label: "View Dashboard" },
  { id: "view_settings", label: "View Settings" },
  { id: "view_admin_dashboard", label: "Admin Dashboard Access" },
  { id: "global_workflow", label: "Global Workflow Access" },
  { id: "view_tasks", label: "View Tasks" },
  { id: "manage_tasks", label: "Manage Tasks" },
  { id: "view_task_pool", label: "View Task Pool" },
  { id: "manage_task_pool", label: "Manage Task Pool" },
  { id: "manage_employees", label: "Manage Employees" },
  { id: "view_projects", label: "View Projects" },
  { id: "manage_projects", label: "Manage Projects" },
  { id: "view_attendance", label: "View Attendance" },
  { id: "manage_attendance", label: "Manage Attendance" },
  { id: "view_leave", label: "View Leave" },
  { id: "manage_leave", label: "Manage Leave" },
  { id: "view_reports", label: "View Reports" },
  { id: "manage_reports", label: "Manage Reports" },
  { id: "view_clients", label: "View Clients" },
  { id: "manage_clients", label: "Manage Clients" },
  { id: "manage_settings", label: "Manage Settings" },
  { id: "manage_meetings", label: "Meetings Access" },
];

const AdminEmployee = () => {
  const { isDarkMode } = useTheme();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [employees, setEmployees] = useState([]);
  const [attendanceData, setAttendanceData] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departments, setDepartments] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [selectedEmployeeForReport, setSelectedEmployeeForReport] =
    useState(null);
    useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    password: "",
    isActive: true,
    designation: "Employee",
    department: "",
    dailyRequiredHours: 8,
    shiftStart: "09:30",
    shiftEnd: "18:30",
    email: "",
    phoneNumber: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    weeklyOffs: [0], // Default Sunday
    level: "Junior",
    codeQuality: 0,
    problemSolving: 0,
    communication: 0,
    ownership: 0,
    coreStrengths: "",
    weakAreas: "",
    techStack: "",
    learningFocus: "",
    promotionReady: false,
    recommendedShift: "Morning",
    riskLevel: "Low",
    managerNotes: "",
    overallScore: 0,
  });
  const [timeTableFile, setTimeTableFile] = useState(null);


  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/employees?userId=${user._id}&module=employees`);
      setEmployees(Array.isArray(response.data) ? response.data : []);

      try {
        const attResponse = await axios.get(`${API_BASE_URL}/attendance/all`);
        // Create a map of employee ID -> status
        const attMap = {};
        if (Array.isArray(attResponse.data)) {
          attResponse.data.forEach((att) => {
            attMap[att.id] = att.status; // 'working', 'break', or undefined/null
          });
        }
        setAttendanceData(attMap);
      } catch (attErr) {
        console.error("Error fetching attendance status:", attErr);
      }

      setLoading(false);
    } catch (err) {
      console.error("Error fetching employees:", err);
      setEmployees([]);
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/departments`);
      setDepartments(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Error fetching departments:", error);
      setDepartments([]);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchDepartments();
  }, []);

  // search filter
  const filteredEmployees = employees.filter((emp) =>
    `${emp.fullName} ${emp.username} ${emp.designation} ${emp.department?.name || emp.department || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // input handler
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const openAddModal = () => {
    setFormData({
      fullName: "",
      username: "",
      password: "",
      isActive: true,
      designation: "Employee",
      department: "",
      dailyRequiredHours: 8,
      shiftStart: "09:30",
      shiftEnd: "18:30",
      machineId: "",
      email: "",
      phoneNumber: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      weeklyOffs: [0],
      level: "Junior",
      codeQuality: 0,
      problemSolving: 0,
      communication: 0,
      ownership: 0,
      coreStrengths: "",
      weakAreas: "",
      techStack: "",
      learningFocus: "",
      promotionReady: false,
      recommendedShift: "Morning",
      riskLevel: "Low",
      managerNotes: "",
      overallScore: 0,
    });
    setTimeTableFile(null);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const openEditModal = (emp) => {
    setFormData({
      fullName: emp.fullName,
      username: emp.username,
      password: "", // Leave blank to keep unchanged
      isActive: emp.isActive !== undefined ? emp.isActive : true,
      designation: emp.designation || "Employee",
      department: emp.department?._id || emp.department || "",
      dailyRequiredHours: emp.currentDailyRequiredHours || 8,
      shiftStart: emp.shiftStart || "09:30",
      shiftEnd: emp.shiftEnd || "18:30",
      machineId: emp.machineId || "",
      email: emp.email || "",
      phoneNumber: emp.phoneNumber || "",
      emergencyContactName: emp.emergencyContact?.name || "",
      emergencyContactPhone: emp.emergencyContact?.phone || "",
      weeklyOffs: emp.rosterHistory?.length ? emp.rosterHistory[emp.rosterHistory.length - 1].daysOff : [0],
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
      overallScore: emp.overallScore || 0,
      timeTablePicture: emp.timeTablePicture || "",
    });
    setTimeTableFile(null);
    setEditingId(emp._id);
    setIsEditMode(true);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const auditInfo = user ? {
        userId: user._id,
        userName: user.fullName,
        timestamp: new Date(),
      } : undefined;

      if (isEditMode) {
        // UPDATE
        const updateData = { 
          ...formData, 
          lastModifiedBy: auditInfo,
          techStack: formData.techStack.split(",").map(s => s.trim()).filter(Boolean)
        };
        if (!updateData.password) delete updateData.password; // Don't send empty password

        const response = await axios.put(
          `${API_BASE_URL}/employees/${editingId}`,
          updateData
        );

        if (response.status === 200) {
          showToast("Employee updated successfully!", "success");
          fetchEmployees();
          setTimeout(() => {
            setShowModal(false);
            setIsEditMode(false);
            setEditingId(null);
          }, 1500);
        }
      } else {
        // CREATE
        const response = await axios.post(
          `${API_BASE_URL}/employees`,
          { 
            ...formData, 
            createdBy: auditInfo,
            techStack: formData.techStack.split(",").map(s => s.trim()).filter(Boolean)
          }
        );

        if (response.status === 201) {
          const newEmpId = response.data.employeeId || response.data.employee?._id;
          if (timeTableFile && newEmpId) {
            const fileData = new FormData();
            fileData.append("image", timeTableFile);
            await axios.post(`${API_BASE_URL}/employees/${newEmpId}/timetable-picture`, fileData);
          }
          showToast("Employee added successfully!", "success");
          fetchEmployees();
          setTimeout(() => {
            setShowModal(false);
          }, 1500);
        }
      }

      // If editing and has file, upload it too
      if (isEditMode && timeTableFile && editingId) {
        const fileData = new FormData();
        fileData.append("image", timeTableFile);
        await axios.post(`${API_BASE_URL}/employees/${editingId}/timetable-picture`, fileData);
        fetchEmployees();
      }
    } catch (err) {
      console.error("Submit Error:", err);
      if (err.response) {
        setError(err.response.data.message);
      } else {
        // Show actual JS error or Network Error
        setError(err.message || "Network Error");
      }
    }
  };

  const handleDeleteEmployee = async (id, name) => {
    const isConfirmed = await confirm(
      `Are you sure you want to delete employee "${name}"? This action cannot be undone.`,
      "Delete Account"
    );
    if (isConfirmed) {
      try {
        await axios.delete(`${API_BASE_URL}/employees/${id}`);
        showToast("Employee deleted successfully!", "success");
        fetchEmployees(); // Refresh list
      } catch (err) {
        console.error("Error deleting employee:", err);
        showToast(
          err.response?.data?.message || "Error deleting employee",
          "error"
        );
      }
    }
  };

  if (loading && employees.length === 0) {
    return (
      <div className="p-6 flex items-center justify-center min-h-screen">
        <div className="text-xl font-bold text-blue-600 animate-pulse">
          Loading Employees...
        </div>
      </div>
    );
  }

  return (
    <div className={`p-4 min-h-screen transition-colors duration-300 ${isDarkMode ? "bg-slate-950 text-slate-200" : "bg-slate-50 text-gray-800"}`}>
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
        <div>
          <h1 className={`text-xl md:text-2xl font-black tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
            Employee <span className={isDarkMode ? 'text-slate-100' : 'text-slate-900'}>BioData</span>
          </h1>
          <p className={`mt-0.5 text-[11px] font-bold uppercase tracking-widest opacity-60 ${isDarkMode ? 'text-slate-400' : 'text-blue-400'}`}>
            System personnel records
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
          {/* Search Bar */}
          <div className="relative flex-1 sm:w-72">
            <input
              type="text"
              placeholder="Search by name, username..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`w-full pl-4 pr-10 py-2 rounded-xl border transition-all text-[12px] outline-none focus:ring-2 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-200 focus:ring-blue-900/50' : 'bg-white border-blue-100 text-gray-700 focus:ring-blue-400'
                }`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-400 opacity-50">
              🔍
            </span>
          </div>

          <button
            onClick={openAddModal}
            className="w-full sm:w-auto bg-blue-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-900/10 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer border-none"
          >
            + Add Employee
          </button>
        </div>
      </div>

      {/* Table Section */}
      <div className={`rounded-2xl shadow-xl overflow-hidden border transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 shadow-blue-950/20' : 'bg-white border-gray-100 shadow-blue-900/5'} mb-6`}>
        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} uppercase text-[8.5px] tracking-widest font-black`}>
              <tr>
                <th className="px-1 py-3 text-center">#</th>
                <th className="px-1 py-3 text-left">Full Name</th>
                <th className="px-1 py-3 text-center">Username</th>
                <th className="px-1 py-3 text-center">Department</th>
                <th className="px-1 py-3 text-center">Designation</th>
                <th className="px-1 py-3 text-center">Acc. Status</th>
                <th className="px-1 py-3 text-center">Time Table</th>
                <th className="px-1 py-3 text-center">Status</th>
                <th className="px-1 py-3 text-center">KPI Score</th>
                <th className="px-1 py-3 text-center">Actions</th>
              </tr>
            </thead>

            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
              {filteredEmployees.map((emp) => (
                <tr
                  key={emp._id}
                  className={`transition-colors ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/30'}`}
                >
                  <td className="px-1 py-3 text-center text-[11px] font-bold text-gray-500">
                    {employees.indexOf(emp) + 1}
                  </td>
                  <td className="px-1 py-3">
                    <div className="flex items-center gap-2">
                      {emp.profilePicture ? (
                        <img
                          src={`${API_BASE_URL}${emp.profilePicture}`}
                          alt={emp.fullName}
                          className="w-8 h-8 rounded-full object-cover border-2 border-white shadow-sm"
                         onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`; }} />
                      ) : (
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold ${isDarkMode ? 'bg-blue-900/40 text-blue-400' : 'bg-blue-100 text-blue-600'}`}>
                          {emp.fullName.charAt(0)}
                        </div>
                      )}
                      <span className={`text-[11px] font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                        {emp.fullName}
                      </span>
                    </div>
                  </td>
                  <td className="px-1 py-3 text-center text-[11px] font-medium text-gray-500">
                    @{emp.username}
                  </td>
                  <td className="px-1 py-3 text-center">
                    <span className="text-[11px] font-semibold text-gray-600 italic">
                      {emp.department?.name || (typeof emp.department === 'string' ? emp.department : "No Dept.")}
                    </span>
                  </td>
                  <td className="px-2 py-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-tight border ${emp.designation === "Admin" || emp.designation === "Super Admin"
                          ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                          : "bg-emerald-50 border-emerald-200 text-emerald-700"
                        }`}
                    >
                      {emp.designation || "Employee"}
                    </span>
                  </td>

                  <td className="px-1 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold ${emp.isActive !== false ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-rose-100 text-rose-700 border border-rose-200"}`}>
                      {emp.isActive !== false ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </td>
                  <td className="px-1 py-3 text-center">
                    {emp.timeTablePicture ? (
                      <a
                        href={`${API_BASE_URL}${emp.timeTablePicture}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block w-7 h-7 rounded border border-slate-200 overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                      >
                        <img
                          src={`${API_BASE_URL}${emp.timeTablePicture}`}
                          alt="Time Table"
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ) : (
                      <span className="text-[9px] text-gray-400 italic">No Table</span>
                    )}
                  </td>

                  <td className="px-1 py-3 text-center text-gray-500 font-medium">
                    <div className="flex items-center justify-center gap-1.5">
                      {(() => {
                        const status = attendanceData[emp._id];
                        let colorClass = "bg-gray-400";
                        let textClass = "text-gray-500";
                        let label = "Offline";
                        let animate = false;

                        if (status === "working") {
                          colorClass = "bg-green-500";
                          textClass = "text-green-600";
                          label = "Active";
                          animate = true;
                        } else if (status === "break") {
                          colorClass = "bg-yellow-500";
                          textClass = "text-yellow-600";
                          label = "On Break";
                          animate = true;
                        } else if (status === "leave") {
                          colorClass = "bg-red-500";
                          textClass = "text-red-600";
                          label = "On Leave";
                          animate = false;
                        }

                        return (
                          <>
                            <span className="relative flex h-1.5 w-1.5">
                              {animate && (
                                <span
                                  className={`animate-ping absolute inline-flex h-full w-full rounded-full ${colorClass} opacity-75`}
                                ></span>
                              )}
                              <span
                                className={`relative inline-flex rounded-full h-1.5 w-1.5 ${colorClass}`}
                              ></span>
                            </span>
                            <span className={`text-[8px] font-black uppercase ${textClass}`}>
                              {label}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </td>

                  <td className="px-1 py-3 text-center">
                    <span className={`text-[10px] font-black ${(emp.overallScore || 0) >= 8 ? 'text-emerald-500' : (emp.overallScore || 0) < 5 ? 'text-rose-500' : 'text-amber-500'}`}>
                        {emp.overallScore || 0}/10
                    </span>
                  </td>

                  <td className="px-1 py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => openEditModal(emp)}
                        className="text-yellow-500 hover:text-yellow-700 bg-yellow-50 hover:bg-yellow-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Edit Employee"
                      >
                        <FaEdit size={14} />
                      </button>
                      <button
                        onClick={() => setSelectedEmployeeForReport(emp)}
                        className="text-blue-500 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="View Report"
                      >
                        <IoStatsChart size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteEmployee(emp._id, emp.fullName)}
                        className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Delete Employee"
                      >
                        <FaTrash size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredEmployees.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    className="px-6 py-12 text-center text-gray-400 italic font-bold uppercase tracking-widest"
                  >
                    No employees found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="md:hidden p-4 space-y-4">
          {filteredEmployees.map((emp) => (
            <div key={emp._id} className={`rounded-2xl p-5 border transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800' : 'bg-white border-gray-100'}`}>
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  {emp.profilePicture ? (
                    <img
                      src={`${API_BASE_URL}${emp.profilePicture}`}
                      alt={emp.fullName}
                      className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
                     onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.fullName || emp.name || "User")}&background=random&color=fff&rounded=true`; }} />
                  ) : (
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-xl ${isDarkMode ? 'bg-blue-900/40 text-blue-400' : 'bg-blue-100 text-blue-600'}`}>
                      {emp.fullName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <h4 className={`font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{emp.fullName}</h4>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">@{emp.username}</p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[7px] font-black uppercase tracking-tight border ${emp.designation === "Admin" || emp.designation === "Super Admin"
                    ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800" : "bg-purple-100 text-purple-700 border-purple-200")
                    : (isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-800" : "bg-blue-100 text-blue-700 border-blue-200")
                    }`}
                >
                  {emp.designation || "Employee"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 py-4 border-y border-dashed border-gray-100 dark:border-slate-800 mb-4">
                <div>
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Sector & Role</p>
                  <p className={`text-xs font-bold italic ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                    {emp.department?.name || (typeof emp.department === 'string' ? emp.department : "No Dept.")}
                  </p>
                  <p className={`text-[9px] font-bold mt-1 ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`}>
                    {emp.designation || "No Title"}
                  </p>
                  <p className="mt-1">
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold ${emp.isActive !== false ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-rose-100 text-rose-700 border border-rose-200"}`}>
                      {emp.isActive !== false ? "ACCOUNT ACTIVE" : "ACCOUNT INACTIVE"}
                    </span>
                  </p>
                  <p className="mt-2">
                    {emp.timeTablePicture ? (
                      <a
                        href={`${API_BASE_URL}${emp.timeTablePicture}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-500 text-[9px] font-black uppercase tracking-widest hover:bg-blue-500/20 transition-all"
                      >
                        <span>View Time Table</span>
                        <span>↗</span>
                      </a>
                    ) : (
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest opacity-40">No Timetable</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1 text-right">Status & KPI</p>
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1.5">
                        {(() => {
                        const status = attendanceData[emp._id];
                        let colorClass = "bg-gray-400";
                        let textClass = "text-gray-500";
                        let label = "Offline";

                        if (status === "working") {
                            colorClass = "bg-green-500";
                            textClass = "text-green-600";
                            label = "Active";
                        } else if (status === "break") {
                            colorClass = "bg-yellow-500";
                            textClass = "text-yellow-600";
                            label = "Break";
                        } else if (status === "leave") {
                            colorClass = "bg-red-500";
                            textClass = "text-red-600";
                            label = "Leave";
                        }

                        return (
                            <>
                            <span className={`w-1.5 h-1.5 rounded-full ${colorClass}`}></span>
                            <span className={`text-[7.5px] font-black uppercase ${textClass}`}>{label}</span>
                            </>
                        );
                        })()}
                    </div>
                    <span className={`text-[10px] font-black ${(emp.overallScore || 0) >= 8 ? 'text-emerald-500' : (emp.overallScore || 0) < 5 ? 'text-rose-500' : 'text-amber-500'}`}>
                        {emp.overallScore || 0}/10 Score
                    </span>
                    <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${emp.riskLevel === 'High' ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                        {emp.riskLevel} Risk
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => openEditModal(emp)}
                    className={`p-3 rounded-xl transition-all active:scale-95 border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-yellow-500 hover:bg-slate-800' : 'bg-yellow-50 border-yellow-100 text-yellow-600 hover:bg-yellow-100'}`}
                  >
                    <FaEdit size={16} />
                  </button>
                  <button
                    onClick={() => setSelectedEmployeeForReport(emp)}
                    className={`p-3 rounded-xl transition-all active:scale-95 border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-blue-500 hover:bg-slate-800' : 'bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-100'}`}
                  >
                    <IoStatsChart size={16} />
                  </button>
                  <button
                    onClick={() => handleDeleteEmployee(emp._id, emp.fullName)}
                    className={`p-3 rounded-xl transition-all active:scale-95 border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-red-500 hover:bg-slate-800' : 'bg-red-50 border-red-100 text-red-600 hover:bg-red-100'}`}
                  >
                    <FaTrash size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {filteredEmployees.length === 0 && (
            <div className="py-20 text-center text-gray-500 font-bold uppercase tracking-widest">No matching personnel</div>
          )}
        </div>
      </div>

      {/* Main Modal (Add/Edit) */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-xl flex items-center justify-center z-[110] animate-fadeIn p-0 sm:p-4 overflow-y-auto">
          <div className={`w-full h-full sm:h-auto sm:max-w-2xl sm:rounded-[40px] shadow-2xl p-0 overflow-hidden transform scale-100 transition-all border-none sm:border flex flex-col sm:max-h-[90vh] ${isDarkMode ? 'bg-slate-900 sm:border-slate-800' : 'bg-white sm:border-gray-50'
            }`}>
            <div
              className={`px-6 py-4 text-white flex justify-between items-center transition-all duration-500 ${isEditMode ? (isDarkMode ? "bg-amber-900/40 border-b border-amber-900/30" : "bg-amber-600") : (isDarkMode ? "bg-blue-900/40 border-b border-blue-900/30" : "bg-blue-600")
                }`}
            >
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.4em] opacity-60 mb-1">Personnel Ledger</p>
                <h2 className="text-lg sm:text-xl font-black tracking-tighter">
                  {isEditMode ? "Edit Employee" : "Add Employee"}
                </h2>
              </div>
              <button
                onClick={() => {
                  setShowModal(false);
                  setIsEditMode(false);
                  setEditingId(null);
                }}
                className="bg-white/10 hover:bg-white/20 p-3 rounded-2xl transition-all cursor-pointer active:scale-90"
              >
                ✕
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto flex-1 custom-scrollbar">
              {error && (
                <div className="mb-8 p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] font-black uppercase tracking-widest rounded-2xl text-center">
                  Error: {error}
                </div>
              )}
              {success && (
                <div className="mb-8 p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[10px] font-black uppercase tracking-widest rounded-2xl text-center">
                  Success: {success}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-6">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Full Legal Name
                    </label>
                    <input
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="E.g. Alexander Pierce"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Username / ID
                    </label>
                    <input
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      placeholder="id_001"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Secure Access Key
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required={!isEditMode}
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Department
                    </label>
                    <select
                      name="department"
                      value={formData.department}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:border-indigo-400 focus:shadow-2xl'}`}
                    >
                      <option value="">No Department</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Designation
                    </label>
                    <input
                      name="designation"
                      value={formData.designation}
                      onChange={handleChange}
                      placeholder="e.g. Senior Developer"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:border-indigo-400 focus:shadow-2xl'}`}
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Account Status
                    </label>
                    <select
                      name="isActive"
                      value={formData.isActive !== false ? "true" : "false"}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.value === "true" })}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-indigo-500' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:border-indigo-400 focus:shadow-2xl'}`}
                    >
                      <option value="true">Active (Can Login)</option>
                      <option value="false">Inactive (Cannot Login)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Required Impact (Hrs)
                    </label>
                    <input
                      type="number"
                      name="dailyRequiredHours"
                      value={formData.dailyRequiredHours || ""}
                      onChange={handleChange}
                      placeholder="8"
                      min="1"
                      max="24"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Biometric ID
                    </label>
                    <input
                      type="number"
                      name="machineId"
                      value={formData.machineId || ""}
                      onChange={handleChange}
                      placeholder="000"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Shift Activation
                    </label>
                    <input
                      type="time"
                      name="shiftStart"
                      value={formData.shiftStart}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Shift Deactivation
                    </label>
                    <input
                      type="time"
                      name="shiftEnd"
                      value={formData.shiftEnd}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Time Table Picture
                    </label>
                    <div className="flex items-center gap-4">
                      <input
                        type="file"
                        onChange={(e) => setTimeTableFile(e.target.files[0])}
                        className={`flex-1 px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      />
                      {isEditMode && formData.timeTablePicture && (
                        <a
                          href={`${API_BASE_URL}${formData.timeTablePicture}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-blue-500 font-bold hover:underline"
                        >
                          View Current
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 ml-2">
                      Tactical Roster (Off-Duty Days)
                    </label>
                    <div className="flex flex-wrap gap-2 sm:gap-3">
                      {[
                        { num: 0, label: "SUN" },
                        { num: 1, label: "MON" },
                        { num: 2, label: "TUE" },
                        { num: 3, label: "WED" },
                        { num: 4, label: "THU" },
                        { num: 5, label: "FRI" },
                        { num: 6, label: "SAT" },
                      ].map((day) => (
                        <label
                          key={day.num}
                          className={`flex items-center gap-2 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl border cursor-pointer transition-all active:scale-95 ${formData.weeklyOffs.includes(day.num)
                            ? (isDarkMode ? "bg-blue-600/20 border-blue-600 text-blue-400" : "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-200")
                            : (isDarkMode ? "bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700" : "bg-white border-gray-100 text-gray-400 hover:border-gray-200")
                            }`}
                        >
                          <input
                            type="checkbox"
                            className="hidden"
                            checked={formData.weeklyOffs.includes(day.num)}
                            onChange={(e) => {
                              const newOffs = e.target.checked
                                ? [...formData.weeklyOffs, day.num]
                                : formData.weeklyOffs.filter(d => d !== day.num);
                              setFormData({ ...formData, weeklyOffs: newOffs });
                            }}
                          />
                          <span className="text-[10px] font-black tracking-widest">{day.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2 pt-4">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="h-[1px] flex-1 bg-slate-800/50"></div>
                      <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em]">Comms & Safety</p>
                      <div className="h-[1px] flex-1 bg-slate-800/50"></div>
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Neural Interface (Email)
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="specialist@agency.com"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">
                      Primary Comms (Phone)
                    </label>
                    <input
                      name="phoneNumber"
                      value={formData.phoneNumber}
                      onChange={handleChange}
                      placeholder="+X XXX XXX XXXX"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-rose-500 uppercase tracking-widest mb-3 ml-2">
                      Emergency Liaison
                    </label>
                    <input
                      name="emergencyContactName"
                      value={formData.emergencyContactName}
                      onChange={handleChange}
                      placeholder="Contact Name"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-rose-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-rose-50'}`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-rose-500 uppercase tracking-widest mb-3 ml-2">
                      Distress Frequency
                    </label>
                    <input
                      name="emergencyContactPhone"
                      value={formData.emergencyContactPhone}
                      onChange={handleChange}
                      placeholder="Contact Phone"
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-rose-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-rose-50'}`}
                    />
                  </div>
                  <div className="col-span-1 sm:col-span-2 pt-4">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="h-[1px] flex-1 bg-slate-800/50"></div>
                      <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.4em]">Performance Evaluation</p>
                      <div className="h-[1px] flex-1 bg-slate-800/50"></div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Organizational Level</label>
                    <select
                      name="level"
                      value={formData.level}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    >
                      <option value="Junior">Junior</option>
                      <option value="Associate">Associate</option>
                      <option value="Mid-Level">Mid-Level</option>
                      <option value="Senior">Senior</option>
                      <option value="Lead">Team Lead</option>
                      <option value="Principal">Principal</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Attrition Risk</label>
                    <select
                      name="riskLevel"
                      value={formData.riskLevel}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    >
                      <option value="Low">Low Risk</option>
                      <option value="Medium">Medium Risk</option>
                      <option value="High">High Risk</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-indigo-500 uppercase tracking-widest mb-3 ml-2">Global Score (/10)</label>
                    <input
                      type="number" step="0.1" max="10" min="0"
                      name="overallScore"
                      value={formData.overallScore}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Recommended Shift</label>
                    <input
                      name="recommendedShift"
                      value={formData.recommendedShift}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Tech Stack (Comma Separated)</label>
                    <input
                      name="techStack"
                      value={formData.techStack}
                      onChange={handleChange}
                      placeholder="React, Node.js, AWS..."
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Core Strengths</label>
                    <textarea
                      name="coreStrengths"
                      value={formData.coreStrengths}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl h-24 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Weak Areas</label>
                    <textarea
                      name="weakAreas"
                      value={formData.weakAreas}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl h-24 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Learning Focus</label>
                    <textarea
                      name="learningFocus"
                      value={formData.learningFocus}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl h-24 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <div className={`flex items-center justify-between p-6 rounded-[24px] border ${isDarkMode ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-indigo-50 border-indigo-100'}`}>
                        <div>
                            <p className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-indigo-900'}`}>Mark as Promotion Ready</p>
                            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Priority candidate for next cycle</p>
                        </div>
                        <input
                            type="checkbox"
                            checked={formData.promotionReady}
                            onChange={(e) => setFormData({...formData, promotionReady: e.target.checked})}
                            className="w-6 h-6 accent-indigo-600 cursor-pointer"
                        />
                    </div>
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Manager Notes (Confidential)</label>
                    <textarea
                      name="managerNotes"
                      value={formData.managerNotes}
                      onChange={handleChange}
                      className={`w-full px-4 py-2.5 rounded-xl text-xs border outline-none transition-all font-bold shadow-xl h-24 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-gray-50 border-gray-100 text-gray-800'}`}
                    />
                  </div>
                </div>

                <div className="pt-8 flex flex-col sm:flex-row gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      setIsEditMode(false);
                      setEditingId(null);
                    }}
                    className={`flex-1 px-8 py-5 rounded-[24px] font-black uppercase text-[10px] tracking-[0.2em] transition-all cursor-pointer ${isDarkMode ? 'bg-slate-950 text-slate-500 hover:bg-black hover:text-slate-400 border border-slate-800 shadow-xl' : 'text-gray-400 bg-white border border-gray-100 hover:bg-gray-50 shadow-xl'
                      }`}
                  >
                    ABORT
                  </button>
                  <button
                    type="submit"
                    className={`flex-1 px-8 py-5 text-white rounded-[24px] font-black uppercase text-[10px] tracking-[0.4em] shadow-2xl transition-all active:scale-95 cursor-pointer border-none ${isEditMode
                      ? "bg-amber-600 hover:bg-amber-700 shadow-amber-950/40"
                      : "bg-blue-600 hover:bg-blue-700 shadow-blue-950/40"
                      }`}
                  >
                    {isEditMode ? "✓ DEPLOY RECORDS" : "✓ FINALIZE RECRUITMENT"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {selectedEmployeeForReport && (
        <ReportModal
          employee={selectedEmployeeForReport}
          onClose={() => setSelectedEmployeeForReport(null)}
        />
      )}
    </div>
  );
};

export default AdminEmployee;
