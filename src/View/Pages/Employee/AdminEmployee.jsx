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
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [selectedEmployeeForReport, setSelectedEmployeeForReport] =
    useState(null);
  const [selectedEmployeeForPermissions, setSelectedEmployeeForPermissions] =
    useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    password: "",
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
  });

  const [selectedPermissions, setSelectedPermissions] = useState([]);

  const fetchEmployees = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/employees`);
      setEmployees(response.data);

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
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/departments`);
      setDepartments(response.data);
    } catch (error) {
      console.error("Error fetching departments:", error);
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
    });
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const openEditModal = (emp) => {
    setFormData({
      fullName: emp.fullName,
      username: emp.username,
      password: "", // Leave blank to keep unchanged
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
    });
    setEditingId(emp._id);
    setIsEditMode(true);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const openPermissionModal = (emp) => {
    setSelectedEmployeeForPermissions(emp);
    setSelectedPermissions(emp.permissions || []);
    setShowPermissionModal(true);
  };

  const handlePermissionToggle = (permissionId) => {
    setSelectedPermissions((prev) =>
      prev.includes(permissionId)
        ? prev.filter((p) => p !== permissionId)
        : [...prev, permissionId]
    );
  };

  const handleSavePermissions = async () => {
    try {
      const response = await axios.put(
        `${API_BASE_URL}/employees/${selectedEmployeeForPermissions._id}`,
        { permissions: selectedPermissions }
      );

      if (response.status === 200) {
        showToast("Permissions updated successfully!", "success");
        fetchEmployees();
        setShowPermissionModal(false);
      }
    } catch (err) {
      console.error("Error updating permissions:", err);
      showToast("Failed to update permissions", "error");
    }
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
        const updateData = { ...formData, lastModifiedBy: auditInfo };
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
          { ...formData, createdBy: auditInfo }
        );

        if (response.status === 201) {
          showToast("Employee added successfully!", "success");
          fetchEmployees();
          setTimeout(() => {
            setShowModal(false);
          }, 1500);
        }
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
          <h1 className={`text-2xl md:text-3xl font-black tracking-tight ${isDarkMode ? 'text-blue-400' : 'text-blue-700'}`}>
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
          <table className="w-full text-sm">
            <thead className={`${isDarkMode ? 'bg-slate-950 text-slate-500' : 'bg-gray-50 text-gray-400'} border-b ${isDarkMode ? 'border-slate-800' : 'border-gray-100'} uppercase text-[8.5px] tracking-widest font-black`}>
              <tr>
                <th className="px-1 py-4 text-center">#</th>
                <th className="px-1 py-4 text-left">Full Name</th>
                <th className="px-1 py-4 text-center">Username</th>
                <th className="px-1 py-4 text-center">Department</th>
                <th className="px-1 py-4 text-center">Designation</th>
                <th className="px-1 py-4 text-center">Status</th>
                <th className="px-1 py-4 text-center">Actions</th>
              </tr>
            </thead>

            <tbody className={`divide-y ${isDarkMode ? 'divide-slate-800/50' : 'divide-gray-50'}`}>
              {filteredEmployees.map((emp) => (
                <tr
                  key={emp._id}
                  className={`transition-colors ${isDarkMode ? 'hover:bg-slate-800/40' : 'hover:bg-blue-50/30'}`}
                >
                  <td className="px-1 py-4 text-center font-bold text-gray-500">
                    {employees.indexOf(emp) + 1}
                  </td>
                  <td className="px-1 py-4">
                    <div className="flex items-center gap-3">
                      {emp.profilePicture ? (
                        <img
                          src={`${API_BASE_URL}${emp.profilePicture}`}
                          alt={emp.fullName}
                          className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm"
                        />
                      ) : (
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${isDarkMode ? 'bg-blue-900/40 text-blue-400' : 'bg-blue-100 text-blue-600'}`}>
                          {emp.fullName.charAt(0)}
                        </div>
                      )}
                      <span className={`font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                        {emp.fullName}
                      </span>
                    </div>
                  </td>
                  <td className="px-1 py-4 text-center font-medium text-gray-500">
                    @{emp.username}
                  </td>
                  <td className="px-1 py-4 text-center">
                    <span className="font-semibold text-gray-600 italic">
                      {emp.department?.name || (typeof emp.department === 'string' ? emp.department : "No Dept.")}
                    </span>
                  </td>
                  <td className="px-1 py-4 text-center">
                    <span
                      className={`px-3 py-1 rounded-full text-[7px] font-black uppercase tracking-tight border ${emp.designation === "Admin"
                        ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800" : "bg-purple-100 text-purple-700 border border-purple-200")
                        : (isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-800" : "bg-blue-100 text-blue-700 border border-blue-200")
                        }`}
                    >
                      {emp.designation || "Employee"}
                    </span>
                  </td>

                  <td className="px-1 py-4 text-center text-gray-500 font-medium">
                    <div className="flex items-center justify-center gap-2">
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
                            <span className={`text-[7.5px] font-black uppercase ${textClass}`}>
                              {label}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </td>

                  <td className="px-1 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => openPermissionModal(emp)}
                        className="text-indigo-500 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Manage Permissions"
                      >
                        <FaShieldAlt size={14} />
                      </button>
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
                    />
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
                  className={`px-3 py-1 rounded-full text-[7px] font-black uppercase tracking-tight border ${emp.designation === "Admin"
                    ? (isDarkMode ? "bg-purple-900/20 text-purple-400 border-purple-800" : "bg-purple-100 text-purple-700 border-purple-200")
                    : (isDarkMode ? "bg-blue-900/20 text-blue-400 border-blue-800" : "bg-blue-100 text-blue-700 border-blue-200")
                    }`}
                >
                  {emp.designation || "Employee"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 py-4 border-y border-dashed border-gray-100 dark:border-slate-800 mb-4">
                <div>
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1">Department</p>
                  <p className={`text-xs font-bold italic ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                    {emp.department?.name || (typeof emp.department === 'string' ? emp.department : "No Dept.")}
                  </p>
                </div>
                <div>
                  <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1 text-right">Live Status</p>
                  <div className="flex items-center justify-end gap-2">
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
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => openPermissionModal(emp)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-indigo-600 text-white rounded-xl font-black uppercase text-[9px] tracking-widest active:scale-95 transition-all"
                >
                  <FaShieldAlt size={13} /> Permissions
                </button>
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

      {/* Permission Modal */}
      {showPermissionModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center z-[100] animate-fadeIn p-0 sm:p-4">
          <div className={`w-full h-full sm:h-auto sm:max-w-md sm:rounded-[32px] shadow-2xl p-0 overflow-hidden transform scale-100 transition-all flex flex-col sm:max-h-[85vh] border-none sm:border ${isDarkMode ? 'bg-slate-900 sm:border-slate-800' : 'bg-white sm:border-gray-100'
            }`}>
            <div className={`px-8 py-6 text-white flex justify-between items-center transition-all duration-500 ${isDarkMode ? 'bg-indigo-900/40 border-b border-indigo-900/30' : 'bg-indigo-600'}`}>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] opacity-60 mb-1">Access Protocol</p>
                <h2 className="text-xl sm:text-2xl font-black tracking-tighter">Permissions</h2>
                <p className={`${isDarkMode ? 'text-indigo-400' : 'text-indigo-100'} text-[10px] font-bold uppercase tracking-widest mt-1`}>
                  {selectedEmployeeForPermissions?.fullName}
                </p>
              </div>
              <button
                onClick={() => setShowPermissionModal(false)}
                className="bg-white/10 hover:bg-white/20 p-3 rounded-2xl transition-all cursor-pointer active:scale-90"
              >
                ✕
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto flex-1 custom-scrollbar">
              <div className="grid grid-cols-1 gap-3">
                {AVAILABLE_PERMISSIONS.map((permission) => (
                  <label
                    key={permission.id}
                    className={`flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] ${selectedPermissions.includes(permission.id)
                      ? (isDarkMode ? "bg-indigo-900/20 border-indigo-500/50 text-indigo-400" : "bg-indigo-50 border-indigo-200 text-indigo-700")
                      : (isDarkMode ? "bg-slate-950 border-slate-800/50 text-slate-500 hover:border-slate-700" : "bg-gray-50 border-gray-100 text-gray-500 hover:border-gray-300")
                      }`}
                  >
                    <span className="text-xs font-black uppercase tracking-widest">
                      {permission.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedPermissions.includes(permission.id)}
                      onChange={() => handlePermissionToggle(permission.id)}
                      className="hidden"
                    />
                    <div
                      className={`w-6 h-6 rounded-xl border-2 flex items-center justify-center transition-all ${selectedPermissions.includes(permission.id)
                        ? "bg-indigo-600 border-indigo-600 shadow-lg shadow-indigo-600/30"
                        : isDarkMode ? "bg-slate-900 border-slate-700" : "bg-white border-gray-300"
                        }`}
                    >
                      {selectedPermissions.includes(permission.id) && (
                        <span className="text-white text-[10px] font-black">✓</span>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className={`p-8 border-t flex gap-4 transition-all duration-500 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-100'}`}>
              <button
                onClick={() => setShowPermissionModal(false)}
                className={`flex-1 px-4 py-4 rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] transition-all cursor-pointer ${isDarkMode ? 'bg-slate-900 text-slate-500 hover:bg-slate-800 hover:text-slate-400' : 'text-gray-400 bg-white border border-gray-200 hover:bg-gray-50'}`}
              >
                DISMISS
              </button>
              <button
                onClick={handleSavePermissions}
                className="flex-1 px-4 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] hover:bg-indigo-700 transition-all shadow-2xl shadow-indigo-900/40 active:scale-95 cursor-pointer border-none"
              >
                DEPLOY UPDATES
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Modal (Add/Edit) */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-xl flex items-center justify-center z-[110] animate-fadeIn p-0 sm:p-4 overflow-y-auto">
          <div className={`w-full h-full sm:h-auto sm:max-w-2xl sm:rounded-[40px] shadow-2xl p-0 overflow-hidden transform scale-100 transition-all border-none sm:border flex flex-col sm:max-h-[90vh] ${isDarkMode ? 'bg-slate-900 sm:border-slate-800' : 'bg-white sm:border-gray-50'
            }`}>
            <div
              className={`px-8 py-6 text-white flex justify-between items-center transition-all duration-500 ${isEditMode ? (isDarkMode ? "bg-amber-900/40 border-b border-amber-900/30" : "bg-amber-600") : (isDarkMode ? "bg-blue-900/40 border-b border-blue-900/30" : "bg-blue-600")
                }`}
            >
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] opacity-60 mb-1">Personnel Ledger</p>
                <h2 className="text-xl sm:text-2xl font-black tracking-tighter">
                  {isEditMode ? "Verify Identity" : "Recruit Specialist"}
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
            <div className="p-8 sm:p-10 overflow-y-auto flex-1 custom-scrollbar">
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

              <form onSubmit={handleSubmit} className="space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Full Legal Name
                    </label>
                    <input
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="E.g. Alexander Pierce"
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50 focus:border-blue-200'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Username / ID
                    </label>
                    <input
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      placeholder="id_001"
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Secure Access Key
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••"
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required={!isEditMode}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Operational Rank
                    </label>
                    <select
                      name="designation"
                      value={formData.designation}
                      onChange={handleChange}
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl cursor-pointer appearance-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    >
                      <option value="Employee">Specialist (Employee)</option>
                      <option value="Team Lead">Commander (Team Lead)</option>
                      <option value="Admin">Overlord (Admin)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Functional Sector
                    </label>
                    <select
                      name="department"
                      value={formData.department}
                      onChange={handleChange}
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl cursor-pointer appearance-none ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    >
                      <option value="">Select Sector</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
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
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Biometric ID
                    </label>
                    <input
                      type="number"
                      name="machineId"
                      value={formData.machineId || ""}
                      onChange={handleChange}
                      placeholder="000"
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Shift Activation
                    </label>
                    <input
                      type="time"
                      name="shiftStart"
                      value={formData.shiftStart}
                      onChange={handleChange}
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Shift Deactivation
                    </label>
                    <input
                      type="time"
                      name="shiftEnd"
                      value={formData.shiftEnd}
                      onChange={handleChange}
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                      required
                    />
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
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Neural Interface (Email)
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="specialist@agency.com"
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 ml-2">
                      Primary Comms (Phone)
                    </label>
                    <input
                      name="phoneNumber"
                      value={formData.phoneNumber}
                      onChange={handleChange}
                      placeholder="+X XXX XXX XXXX"
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-blue-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-blue-50'}`}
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
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-rose-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-rose-50'}`}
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
                      className={`w-full px-6 py-4 rounded-[20px] border outline-none transition-all font-bold shadow-xl ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-rose-900 placeholder:text-slate-800' : 'bg-gray-50 border-gray-100 text-gray-800 focus:bg-white focus:ring-4 focus:ring-rose-50'}`}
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
