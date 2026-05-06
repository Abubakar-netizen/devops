import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import { 
  FaShieldAlt, FaUserCircle, FaSave, FaCheckSquare, FaSquare, 
  FaUsers, FaClock, FaCalendarAlt, FaChartBar, FaTasks, 
  FaBuilding, FaTools, FaVideo, FaSuitcase, FaPaperPlane 
} from "react-icons/fa";

const PERMISSION_MODULES = [
  { id: "dashboard", label: "Admin Dashboard", icon: <FaChartBar />, actions: ["view", "full_access"] },
  { id: "company_overview", label: "Company Overview", icon: <FaChartBar />, actions: ["view"] },
  { id: "reports", label: "Analytics", icon: <FaChartBar />, actions: ["view", "manage"] },
  { id: "kpi_hub", label: "KPI Hub", icon: <FaChartBar />, actions: ["view", "manage"] },
  { id: "tasks", label: "Manage Tasks", icon: <FaTasks />, actions: ["view", "team_access", "edit", "delete", "full_access"] },
  { id: "kanban", label: "Global Workflow", icon: <FaTasks />, actions: ["view"] },
  { id: "task_pool", label: "Task Pool", icon: <FaTasks />, actions: ["view", "manage"] },
  { id: "employees", label: "Employee Database", icon: <FaUsers />, actions: ["view", "manage"] },
  { id: "attendance", label: "Manage Attendance", icon: <FaClock />, actions: ["view", "manage"] },
  { id: "projects", label: "Manage Projects", icon: <FaBuilding />, actions: ["view", "manage"] },
  { id: "clients", label: "Client Management", icon: <FaSuitcase />, actions: ["view", "manage"] },
  { id: "departments", label: "Departments", icon: <FaBuilding />, actions: ["view", "manage"] },
  { id: "leave", label: "Manage Leave", icon: <FaCalendarAlt />, actions: ["view", "manage"] },
  { id: "requests", label: "Manage Requests", icon: <FaPaperPlane />, actions: ["view", "manage"] },
  { id: "meetings", label: "Meetings", icon: <FaVideo />, actions: ["view", "manage"] },
  { id: "settings", label: "Admin Settings", icon: <FaTools />, actions: ["view", "manage"] },
];

const Permissions = () => {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { showToast } = useToast();
  const [employees, setEmployees] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [currentPermissions, setCurrentPermissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [currentDesignation, setCurrentDesignation] = useState("");

  const DESIGNATIONS = [
    "Employee",
    "Team Lead",
    "Manager",
    "Department Head",
    "Admin",
    "Super Admin"
  ];

  useEffect(() => {
    if (user?._id) {
      fetchManageableEmployees();
    }
  }, [user?._id]);

  const fetchManageableEmployees = async () => {
    try {
      setFetchError(null);
      const response = await axios.get(`${API_BASE_URL}/api/permissions/manageable/${user._id}`);
      setEmployees(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Error fetching employees:", error);
      const status = error.response?.status;
      const msg = error.response?.data?.message || "Failed to fetch manageable employees";
      setFetchError({ status, msg });
      showToast(msg, "error");
    }
  };

  const handleEmployeeSelect = (emp) => {
    setSelectedEmployee(emp);
    setCurrentPermissions(emp.permissions || []);
    setCurrentDesignation(emp.designation || "Employee");
  };

  const grantModule = (module) => {
    const allPerms = module.actions.map(a => `${module.id}:${a}`);
    const isAdmin = user.role === "admin" || (user.designation || "").toLowerCase().includes("admin");
    
    let toAdd = [];
    if (isAdmin) {
      toAdd = allPerms;
    } else {
      toAdd = allPerms.filter(p => (user.permissions || []).includes(p));
    }

    setCurrentPermissions(prev => {
      const filtered = prev.filter(p => !allPerms.includes(p));
      return [...filtered, ...toAdd];
    });
  };


  const handleSave = async () => {
    if (!selectedEmployee) return;
    setSaving(true);
    try {
      await axios.post(`${API_BASE_URL}/api/permissions/update`, {
        targetEmployeeId: selectedEmployee._id,
        permissions: currentPermissions,
        designation: currentDesignation, // Added designation update
        grantorId: user._id
      });
      showToast("Security protocols updated successfully", "success");
      setEmployees(prev => prev.map(emp => 
        emp._id === selectedEmployee._id 
          ? { ...emp, permissions: currentPermissions, designation: currentDesignation } 
          : emp
      ));
    } catch (error) {
      console.error("Error saving permissions:", error);
      showToast(error.response?.data?.message || "Protocol deployment failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const getEquivalentPermissions = (pageId, action) => {
    const newFormat = `${pageId}:${action}`;
    const legacyMap = {
      "employees:manage": "manage_employees",
      "employees:view": "view_employees",
      "tasks:manage": "manage_tasks",
      "tasks:view": "view_tasks",
      "projects:manage": "manage_projects",
      "projects:view": "view_projects",
      "attendance:manage": "manage_attendance",
      "attendance:view": "view_attendance",
      "leave:manage": "manage_leave",
      "leave:view": "view_leave",
      "clients:manage": "manage_clients",
      "clients:view": "view_clients",
      "reports:manage": "manage_reports",
      "reports:view": "view_reports",
      "settings:manage": "manage_settings",
      "settings:view": "view_settings",
      "meetings:manage": "manage_meetings",
      "meetings:view": "view_meetings",
      "kanban:view": "global_workflow",
      "task_pool:manage": "manage_task_pool",
      "task_pool:view": "view_task_pool",
      "dashboard:view": "view_admin_dashboard",
      "company_overview:view": "view_company_overview",
      "kpi_hub:view": "view_kpi_hub",
    };
    
    const legacy = legacyMap[newFormat];
    return legacy ? [newFormat, legacy] : [newFormat];
  };

  const hasPermission = (pageId, action) => {
    const equivalents = getEquivalentPermissions(pageId, action);
    return equivalents.some(p => (currentPermissions || []).includes(p));
  };

  const togglePermission = (pageId, action) => {
    const newFormat = `${pageId}:${action}`;
    const equivalents = getEquivalentPermissions(pageId, action);
    const isAdmin = user.role === "admin" || (user.designation || "").toLowerCase().includes("admin");
    
    // Check if user has permission to grant this (in any format)
    const canGrantThis = isAdmin || equivalents.some(p => (user.permissions || []).includes(p));

    if (!canGrantThis) {
        showToast("You cannot grant permissions you don't possess", "warning");
        return;
    }

    setCurrentPermissions(prev => {
      const hasAny = equivalents.some(p => prev.includes(p));
      if (hasAny) {
        // Remove all equivalents
        return prev.filter(p => !equivalents.includes(p));
      } else {
        // Add new format
        return [...prev, newFormat];
      }
    });
  };

  const canGrant = (pageId, action) => {
    const isAdmin = user.role === "admin" || (user.designation || "").toLowerCase().includes("admin");
    if (isAdmin) return true;
    const equivalents = getEquivalentPermissions(pageId, action);
    return equivalents.some(p => (user.permissions || []).includes(p));
  };

  return (
    <div className={`p-4 md:p-6 min-h-screen transition-all duration-500 ${isDarkMode ? "bg-[#0f172a] text-slate-200" : "bg-[#f8fafc] text-slate-800"}`}>
      
      <div className="w-full h-full">
        <div className="flex flex-col lg:flex-row gap-6">
          
          {/* Employee Sidebar */}
          <div className={`lg:w-72 flex-shrink-0 rounded-[2rem] overflow-hidden border backdrop-blur-xl transition-all duration-500 ${isDarkMode ? 'bg-slate-900/50 border-slate-800 shadow-2xl' : 'bg-white border-slate-200 shadow-xl shadow-indigo-100/50'}`}>
            <div className={`p-6 border-b ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40">Manageable Personnel</h3>
            </div>
            <div className="max-h-[70vh] overflow-y-auto custom-scrollbar">
              {fetchError ? (
                <div className="p-8 text-center">
                  <p className="text-rose-500 font-black text-xs uppercase tracking-widest mb-2">
                    {fetchError.status === 403 ? "Access Denied" : "Error"}
                  </p>
                  <p className="text-gray-500 text-[10px] font-bold">{fetchError.msg}</p>
                </div>
              ) : employees.length > 0 ? (
                employees.map(emp => (
                  <div 
                    key={emp._id} 
                    onClick={() => handleEmployeeSelect(emp)}
                    className={`p-4 mx-3 my-1 rounded-2xl flex items-center gap-4 cursor-pointer transition-all duration-300 group ${selectedEmployee?._id === emp._id 
                      ? (isDarkMode ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40' : 'bg-indigo-600 text-white shadow-lg shadow-indigo-200')
                      : (isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-indigo-50/50')
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm transition-all duration-300 ${selectedEmployee?._id === emp._id ? 'bg-white/20' : (isDarkMode ? 'bg-slate-800 text-indigo-400' : 'bg-indigo-100 text-indigo-600')}`}>
                      {emp.profilePicture ? (
                        <img src={`${API_BASE_URL}${emp.profilePicture}`} className="w-full h-full rounded-xl object-cover" alt="" />
                      ) : emp.fullName.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-black truncate ${selectedEmployee?._id === emp._id ? 'text-white' : (isDarkMode ? 'text-slate-200' : 'text-slate-900')}`}>{emp.fullName}</p>
                      <p className={`text-[9px] font-bold truncate uppercase tracking-tighter ${selectedEmployee?._id === emp._id ? 'text-indigo-100' : 'text-slate-500'}`}>{emp.designation || "Employee"}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-gray-500 italic text-xs uppercase tracking-widest">No employees found</div>
              )}
            </div>
          </div>

          {/* Main Area */}
          <div className="flex-1 space-y-6">
            {selectedEmployee ? (
              <>
                {/* Modern Header */}
                <div className={`p-6 rounded-[2rem] border transition-all duration-500 flex flex-col xl:flex-row justify-between items-center gap-6 ${isDarkMode ? 'bg-slate-900/40 border-slate-800 shadow-2xl' : 'bg-white border-slate-100 shadow-2xl shadow-indigo-100/40'}`}>
                  <div className="flex items-center gap-6">
                    <div className={`w-16 h-16 rounded-[1.2rem] flex items-center justify-center font-black text-xl shadow-2xl ${isDarkMode ? 'bg-slate-950 text-indigo-400 shadow-black' : 'bg-slate-900 text-white shadow-slate-200'}`}>
                      {selectedEmployee.fullName.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <h2 className={`text-xl font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{selectedEmployee.fullName}</h2>
                      <div className="flex flex-wrap items-center gap-3 mt-1.5">
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-500 text-[9px] font-black uppercase tracking-widest border border-indigo-500/20">
                          {currentDesignation}
                        </span>
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-[0.2em]">
                          {selectedEmployee.department?.name || "Independent"} • ID: {selectedEmployee._id.slice(-6).toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto justify-end">
                    <div className="flex flex-col min-w-[140px]">
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-1 ml-1">Designation</span>
                      <select 
                        value={currentDesignation}
                        onChange={(e) => setCurrentDesignation(e.target.value)}
                        className={`px-3 py-2 rounded-xl border text-[10px] font-black uppercase tracking-widest outline-none cursor-pointer transition-all ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-indigo-500/50' : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300'}`}
                      >
                        {DESIGNATIONS.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>

                    <div className="h-10 w-[1px] bg-slate-200 dark:bg-slate-800 hidden xl:block" />

                    <button 
                      onClick={handleSave}
                      disabled={saving}
                      className={`flex items-center gap-3 px-6 py-3 rounded-2xl font-black uppercase text-[10px] tracking-[0.2em] shadow-xl transition-all hover:scale-105 active:scale-95 border-none cursor-pointer
                        ${saving ? 'bg-slate-400 cursor-not-allowed text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-600/40'}
                      `}
                    >
                      <FaSave className={saving ? 'animate-pulse' : ''} />
                      {saving ? "Deploying..." : "Commit Changes"}
                    </button>
                  </div>
                </div>

                {/* Section Title */}
                <div className="flex items-center gap-4 px-2">
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-800 to-transparent" />
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em]">Permission Suites & Modules</span>
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-800 to-transparent" />
                </div>

                {/* Modules Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pb-24">
                  {PERMISSION_MODULES.map(module => {
                    const totalPerms = module.actions.length;
                    const activePerms = module.actions.filter(a => hasPermission(module.id, a)).length;
                    
                    return (
                      <div key={module.id} className={`p-5 rounded-[1.5rem] border transition-all duration-500 relative group overflow-hidden ${isDarkMode ? 'bg-slate-900/30 border-slate-800 hover:border-indigo-500/30' : 'bg-white border-slate-100 hover:border-indigo-200 shadow-xl shadow-indigo-100/10'}`}>
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${isDarkMode ? 'bg-slate-800 text-indigo-400' : 'bg-indigo-50 text-indigo-600'}`}>
                              {module.icon}
                            </div>
                            <div>
                              <h4 className={`text-[10px] font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{module.label}</h4>
                              <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">{activePerms} / {totalPerms} Active</p>
                            </div>
                          </div>
                          <button 
                            onClick={() => grantModule(module)}
                            className={`px-2 py-1 rounded-md text-[8px] font-black uppercase tracking-widest transition-all active:scale-95 cursor-pointer ${isDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                          >
                            Grant
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-1.5">
                          {module.actions.map(action => {
                            const isSelected = hasPermission(module.id, action);
                            const isGrantable = canGrant(module.id, action);
                            return (
                              <div 
                                key={action}
                                onClick={() => isGrantable && togglePermission(module.id, action)}
                                className={`flex items-center gap-2.5 p-2 rounded-lg border transition-all duration-300 ${isSelected 
                                  ? (isDarkMode ? 'bg-indigo-600/10 border-indigo-500/30' : 'bg-indigo-50/50 border-indigo-100') 
                                  : (isDarkMode ? 'bg-slate-950/30 border-transparent hover:border-slate-700' : 'bg-slate-50/50 border-transparent hover:border-slate-100')
                                } ${isGrantable ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'}`}
                              >
                                <div className={`w-4 h-4 rounded flex items-center justify-center transition-all duration-300 border-2 ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/20' : (isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white')}`}>
                                  {isSelected && <FaCheckSquare size={8} />}
                                </div>
                                <span className={`text-[9px] font-bold uppercase tracking-tight ${isSelected ? (isDarkMode ? 'text-indigo-400' : 'text-indigo-700') : 'text-slate-500'}`}>
                                  {action.replace('_', ' ')}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>


              </>
            ) : (
              <div className={`h-[80vh] flex flex-col items-center justify-center rounded-[3rem] border border-dashed transition-all duration-500 ${isDarkMode ? 'bg-slate-900/20 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className={`w-32 h-32 rounded-[2.5rem] flex items-center justify-center mb-8 animate-pulse ${isDarkMode ? 'bg-slate-800 text-slate-700 shadow-2xl' : 'bg-white text-slate-200 shadow-xl shadow-indigo-100/50'}`}>
                  <FaShieldAlt size={64} />
                </div>
                <h3 className={`text-xl font-black tracking-tight mb-3 ${isDarkMode ? 'text-slate-400' : 'text-slate-400'}`}>Secure Terminal Idle</h3>
                <p className="text-[11px] text-slate-500 font-bold uppercase tracking-[0.4em] text-center max-w-sm leading-relaxed">
                  Select a personnel profile from the directory to begin access level recalibration
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Permissions;
