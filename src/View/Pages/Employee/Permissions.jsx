import React, { useState, useEffect } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../config";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";
import { useToast } from "../../../context/ToastContext";
import {
  FaShieldAlt,
  FaUserCircle,
  FaSave,
  FaCheckSquare,
  FaSquare,
  FaUsers,
  FaClock,
  FaCalendarAlt,
  FaChartBar,
  FaTasks,
  FaBuilding,
  FaTools,
  FaVideo,
  FaSuitcase,
  FaPaperPlane,
  FaGlobe,
  FaSitemap,
} from "react-icons/fa";

const PERMISSION_MODULES = [
  { id: "company_overview", label: "Company Overview", icon: <FaChartBar />, actions: ["view"] },
  { id: "reports", label: "Analytics", icon: <FaChartBar />, actions: ["view"] },
  { id: "kpi_hub", label: "KPI Hub", icon: <FaChartBar />, actions: ["view"] },
  { id: "tasks", label: "Manage Tasks", icon: <FaTasks />, actions: ["view", "edit", "delete", "assign_task", "approve", "reassign", "manual_entry", "bulk_deploy"] },
  { id: "kanban", label: "Global Workflow", icon: <FaTasks />, actions: ["view", "status_change"] },
  { id: "task_pool", label: "Task Pool", icon: <FaTasks />, actions: ["view", "add", "edit", "delete", "claim"] },
  { id: "employees", label: "Employee Database", icon: <FaUsers />, actions: ["view", "add", "edit", "delete"] },
  { id: "attendance", label: "Manage Attendance", icon: <FaClock />, actions: ["view", "sync_machine", "manual_entry", "edit"] },
  { id: "projects", label: "Manage Projects", icon: <FaBuilding />, actions: ["view", "add", "edit", "delete"] },
  { id: "clients", label: "Client Management", icon: <FaSuitcase />, actions: ["view", "add", "edit", "delete", "bulk_deploy", "deploy_directive"] },
  { id: "departments", label: "Departments", icon: <FaBuilding />, actions: ["view", "add", "edit", "delete"] },
  { id: "leave", label: "Manage Leave", icon: <FaCalendarAlt />, actions: ["view", "status_update"] },
  { id: "requests", label: "Manage Requests", icon: <FaPaperPlane />, actions: ["view", "action", "delete"] },
  { id: "meetings", label: "Meetings", icon: <FaVideo />, actions: ["view", "create", "edit", "delete", "update_status"] },
  { id: "settings", label: "Admin Settings", icon: <FaTools />, actions: ["view", "update"] },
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
  const [imageErrors, setImageErrors] = useState({}); // Track broken images

  // Decoupled Role State
  const [currentRole, setCurrentRole] = useState("employee");

  // Track the scope toggle per module
  const [moduleScopes, setModuleScopes] = useState({});

  // --- Grantor permission awareness ---
  const grantorRole = (user?.role || "").toLowerCase();
  const grantorDesignation = (user?.designation || "").toLowerCase().replace(/\s+/g, "");
  const isSuperAdminOrAdmin = grantorRole === "superadmin" || grantorDesignation === "superadmin" || grantorRole === "admin" || grantorDesignation === "admin";
  const grantorPermissions = user?.permissions || [];

  // Check if grantor can grant a specific permission string
  const grantorHasPermission = (moduleId, action, scope) => {
    if (isSuperAdminOrAdmin) return true;
    if (grantorPermissions.includes(`${moduleId}:${action}:${scope}`)) return true;
    if (scope === "own_dept" && grantorPermissions.includes(`${moduleId}:${action}:all_dept`)) return true;
    if (grantorPermissions.includes(`manage_${moduleId}`)) return true;
    if (moduleId === "clients" && action === "view" && grantorPermissions.includes("view_clients")) return true;
    return false;
  };

  // Check if grantor has ANY scope for a module:action
  const grantorHasAction = (moduleId, action) => {
    if (isSuperAdminOrAdmin) return true;
    if (grantorPermissions.some(p => p.startsWith(`${moduleId}:${action}:`))) return true;
    if (grantorPermissions.includes(`manage_${moduleId}`)) return true;
    if (moduleId === "clients" && action === "view" && grantorPermissions.includes("view_clients")) return true;
    return false;
  };

  // Check the max scope the grantor has for a module (all_dept or own_dept)
  const grantorMaxScope = (moduleId) => {
    if (isSuperAdminOrAdmin) return "all_dept";
    if (grantorPermissions.includes(`manage_${moduleId}`)) return "all_dept";
    const hasAllDept = grantorPermissions.some(p => p.startsWith(`${moduleId}:`) && p.endsWith(":all_dept"));
    return hasAllDept ? "all_dept" : "own_dept";
  };

  // Check if grantor has ANY permission in a module
  const grantorHasModule = (moduleId) => {
    if (isSuperAdminOrAdmin) return true;
    if (grantorPermissions.some(p => p.startsWith(`${moduleId}:`))) return true;
    if (grantorPermissions.includes(`manage_${moduleId}`)) return true;
    if (moduleId === "clients" && grantorPermissions.includes("view_clients")) return true;
    return false;
  };

  useEffect(() => {
    if (user?._id) {
      fetchManageableEmployees();
    }
  }, [user?._id]);

  const fetchManageableEmployees = async () => {
    try {
      setFetchError(null);
      const response = await axios.get(
        `${API_BASE_URL}/permissions/manageable/${user._id}`,
      );
      setEmployees(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Error fetching employees:", error);
      const status = error.response?.status;
      const msg =
        error.response?.data?.message || "Failed to fetch manageable employees";
      setFetchError({ status, msg });
      showToast(msg, "error");
    }
  };

  const handleEmployeeSelect = (emp) => {
    setSelectedEmployee(emp);
    const perms = emp.permissions || [];
    setCurrentPermissions(perms);
    setCurrentRole(
      emp.role && emp.role.toLowerCase() === "admin" ? "admin" : "employee",
    );

    // Auto-detect scopes from existing permissions to set the UI toggles correctly
    const newScopes = {};
    PERMISSION_MODULES.forEach((module) => {
      const hasAllDept = perms.some(
        (p) => p.startsWith(`${module.id}:`) && p.endsWith(":all_dept"),
      );
      newScopes[module.id] = hasAllDept ? "all_dept" : "own_dept";
    });
    setModuleScopes(newScopes);
  };

  const handleRoleChange = (newRole) => {
    if (newRole === "admin" && !isSuperAdminOrAdmin) {
      showToast("You don't have permission to assign Admin role", "error");
      return;
    }
    setCurrentRole(newRole);
    if (newRole === "admin") {
      // Auto-grant all available permissions at all_dept scope
      const allPerms = [];
      PERMISSION_MODULES.forEach((mod) => {
        mod.actions.forEach((act) =>
          allPerms.push(`${mod.id}:${act}:all_dept`),
        );
      });
      setCurrentPermissions(allPerms);

      // Update UI toggles to all_dept
      const newScopes = {};
      PERMISSION_MODULES.forEach((mod) => (newScopes[mod.id] = "all_dept"));
      setModuleScopes(newScopes);
    } else {
      // Revoke all permissions for employee role
      setCurrentPermissions([]);
    }
  };

  const setScopeForModule = (moduleId, scope) => {
    // Block if grantor doesn't have this scope level
    if (!isSuperAdminOrAdmin && scope === "all_dept" && grantorMaxScope(moduleId) !== "all_dept") {
      showToast("You can only grant 'Own Department' scope for this module", "error");
      return;
    }
    setModuleScopes((prev) => ({ ...prev, [moduleId]: scope }));

    // Automatically migrate all currently checked permissions in this module to the new scope
    setCurrentPermissions((prev) => {
      const updated = prev.filter((p) => !p.startsWith(`${moduleId}:`)); // Remove all perms for this module
      const oldPermsInModule = prev.filter((p) => p.startsWith(`${moduleId}:`));

      const migratedPerms = oldPermsInModule
        .map((p) => {
          const parts = p.split(":");
          return `${parts[0]}:${parts[1]}:${scope}`;
        })
        .filter(p => {
          // Only keep if grantor has this permission
          if (isSuperAdminOrAdmin) return true;
          return grantorPermissions.includes(p);
        });

      return [...updated, ...migratedPerms];
    });
  };

  const hasPermissionAnyScope = (moduleId, action) => {
    return currentPermissions.some((p) =>
      p.startsWith(`${moduleId}:${action}:`),
    );
  };

  const togglePermission = (moduleId, action) => {
    const currentScope = moduleScopes[moduleId] || "own_dept";
    const permissionString = `${moduleId}:${action}:${currentScope}`;

    // Block if grantor doesn't have this permission
    if (!grantorHasPermission(moduleId, action, currentScope)) {
      showToast(`You don't have '${action}' permission for this module at '${currentScope === 'all_dept' ? 'All Depts' : 'Own Dept'}' scope`, "error");
      return;
    }

    setCurrentPermissions((prev) => {
      const hasAny = prev.some((p) => p.startsWith(`${moduleId}:${action}:`));
      if (hasAny) {
        return prev.filter((p) => !p.startsWith(`${moduleId}:${action}:`));
      } else {
        return [...prev, permissionString];
      }
    });
  };

  const grantModule = (module) => {
    const currentScope = moduleScopes[module.id] || "own_dept";
    const allPerms = module.actions
      .map((a) => `${module.id}:${a}:${currentScope}`)
      .filter(p => {
        if (isSuperAdminOrAdmin) return true;
        return grantorPermissions.includes(p);
      });

    if (allPerms.length === 0) {
      showToast("You don't have any permissions to grant for this module", "error");
      return;
    }

    setCurrentPermissions((prev) => {
      const filtered = prev.filter((p) => !p.startsWith(`${module.id}:`));
      return [...filtered, ...allPerms];
    });
  };

  const handleSave = async () => {
    if (!selectedEmployee) return;
    setSaving(true);
    try {
      await axios.post(`${API_BASE_URL}/permissions/update`, {
        targetEmployeeId: selectedEmployee._id,
        permissions: currentPermissions,
        role: currentRole,
        grantorId: user._id,
      });
      showToast("Security protocols updated successfully", "success");
      setEmployees((prev) =>
        prev.map((emp) =>
          emp._id === selectedEmployee._id
            ? { ...emp, permissions: currentPermissions, role: currentRole }
            : emp,
        ),
      );
    } catch (error) {
      console.error("Error saving permissions:", error);
      showToast(
        error.response?.data?.message || "Protocol deployment failed",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`p-4 md:p-6 min-h-screen transition-all duration-500 ${isDarkMode ? "bg-[#0B1120] text-slate-200" : "bg-slate-50 text-slate-800"}`}
    >
      <div className="w-full h-full max-w-screen-2xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Employee Sidebar - Fixed/Sticky on scroll */}
          <div
            className={`lg:w-64 flex-shrink-0 lg:sticky lg:top-6 lg:self-start rounded-2xl overflow-hidden border backdrop-blur-2xl transition-all duration-500 ${isDarkMode ? "bg-slate-900/50 border-slate-800 shadow-xl" : "bg-white/80 border-slate-100 shadow-lg shadow-indigo-100/30"}`}
          >
            <div className="max-h-[calc(100vh-4rem)] overflow-y-auto custom-scrollbar p-2">
              {fetchError ? (
                <div className="p-8 text-center">
                  <p className="text-rose-500 font-semibold text-sm mb-2">
                    {fetchError.status === 403 ? "Access Denied" : "Error"}
                  </p>
                  <p className="text-gray-500 text-xs">{fetchError.msg}</p>
                </div>
              ) : employees.length > 0 ? (
                employees.map((emp) => (
                  <div
                    key={emp._id}
                    onClick={() => handleEmployeeSelect(emp)}
                    className={`p-3 my-1 rounded-xl flex items-center gap-3 cursor-pointer transition-all duration-300 ${
                      selectedEmployee?._id === emp._id
                        ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20 translate-x-1"
                        : isDarkMode
                          ? "hover:bg-slate-800/80 hover:translate-x-1"
                          : "hover:bg-white hover:shadow-sm hover:translate-x-1"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center font-semibold text-sm transition-all duration-300 ${selectedEmployee?._id === emp._id ? "bg-white/20 text-white border border-white/20" : isDarkMode ? "bg-slate-800 text-indigo-400 border border-slate-700" : "bg-indigo-50 text-indigo-600 border border-indigo-100"}`}
                    >
                      {emp.profilePicture && !imageErrors[emp._id] ? (
                        <img
                          src={`${API_BASE_URL}${emp.profilePicture}`}
                          className="w-full h-full rounded-lg object-cover"
                          alt=""
                          onError={() => setImageErrors(prev => ({ ...prev, [emp._id]: true }))}
                        />
                      ) : (
                        emp.fullName.charAt(0)
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${selectedEmployee?._id === emp._id ? "text-white" : isDarkMode ? "text-slate-200" : "text-slate-900"}`}
                      >
                        {emp.fullName}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`text-xs truncate ${selectedEmployee?._id === emp._id ? "text-indigo-100" : "text-slate-500"}`}
                        >
                          {emp.designation || "Employee"}
                        </span>
                        {(emp.role === "admin" ||
                          emp.role === "superadmin") && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-md border font-medium ${selectedEmployee?._id === emp._id ? "bg-white/10 border-white/20 text-white" : "bg-amber-100 border-amber-200 text-amber-700"}`}
                          >
                            {emp.role}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-gray-500 italic text-sm">
                  No employees found
                </div>
              )}
            </div>
          </div>

          {/* Main Area */}
          <div className="flex-1 space-y-6">
            {selectedEmployee ? (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Modern Header Profile - Less rounded */}
                <div
                  className={`p-6 rounded-2xl border transition-all duration-500 flex flex-col xl:flex-row justify-between items-center gap-6 relative overflow-hidden ${isDarkMode ? "bg-slate-900/60 border-slate-800 shadow-xl backdrop-blur-xl" : "bg-white/80 border-slate-100 shadow-lg shadow-indigo-100/30 backdrop-blur-xl"}`}
                >
                  {/* Decorative Background Blob */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />

                  <div className="flex items-center gap-5 relative z-10">
                    <div
                      className={`w-14 h-14 rounded-xl flex items-center justify-center font-medium text-lg shadow-md border overflow-hidden ${isDarkMode ? "bg-slate-950 text-indigo-400 border-slate-800" : "bg-gradient-to-br from-slate-800 to-slate-900 text-white border-slate-700"}`}
                    >
                      {selectedEmployee.profilePicture && !imageErrors[selectedEmployee._id] ? (
                        <img
                          src={`${API_BASE_URL}${selectedEmployee.profilePicture}`}
                          className="w-full h-full object-cover"
                          alt=""
                          onError={() => setImageErrors(prev => ({ ...prev, [selectedEmployee._id]: true }))}
                        />
                      ) : (
                        selectedEmployee.fullName
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                      )}
                    </div>
                    <div>
                      <h2
                        className={`text-lg font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}
                      >
                        {selectedEmployee.fullName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-3 mt-1">
                        <span className="text-xs text-slate-500 bg-slate-500/10 px-2 py-0.5 rounded-md">
                          ID: {selectedEmployee._id.slice(-6).toUpperCase()}
                        </span>
                        <span className="text-xs text-slate-500">
                          {selectedEmployee.department?.name || "Independent"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto justify-end relative z-10">
                    <div className="flex flex-col min-w-[150px]">
                      <span className="text-xs text-slate-500 mb-1.5 ml-1">
                        System Role
                      </span>
                      <div
                        className={`flex items-center p-1 rounded-xl border ${isDarkMode ? "bg-slate-950/50 border-slate-800" : "bg-slate-100 border-slate-200"}`}
                      >
                        <button
                          onClick={() => handleRoleChange("employee")}
                          className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${currentRole === "employee" ? (isDarkMode ? "bg-slate-800 text-white shadow-sm" : "bg-white text-slate-800 shadow-sm") : "text-slate-500 hover:text-slate-700"}`}
                        >
                          Employee
                        </button>
                        {isSuperAdminOrAdmin ? (
                          <button
                            onClick={() => handleRoleChange("admin")}
                            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${currentRole === "admin" ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                          >
                            Admin
                          </button>
                        ) : (
                          <button
                            disabled
                            className="flex-1 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-400 opacity-40 cursor-not-allowed"
                            title="Only Admin/Super Admin can assign Admin role"
                          >
                            Admin 🔒
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-10 w-[1px] bg-slate-200 dark:bg-slate-800 hidden xl:block mx-2" />

                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className={`flex items-center gap-2 px-5 py-3 rounded-xl font-medium text-xs shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0 border border-transparent
                        ${saving ? "bg-slate-400 cursor-not-allowed text-white" : "bg-slate-900 text-white hover:bg-black hover:shadow-lg shadow-slate-900/20 dark:bg-indigo-600 dark:hover:bg-indigo-500 dark:shadow-indigo-900/30 dark:border-indigo-500/50"}
                      `}
                    >
                      <FaSave
                        className={saving ? "animate-pulse" : ""}
                        size={14}
                      />
                      {saving ? "Deploying..." : "Commit Changes"}
                    </button>
                  </div>
                </div>

                {/* Section Title */}
                <div className="flex items-center gap-4 px-2 mt-8 mb-6 opacity-70">
                  <span className="text-xs font-medium text-slate-500 uppercase">
                    Permission Suites & Scopes
                  </span>
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-slate-200 via-slate-200 to-transparent dark:from-slate-800 dark:via-slate-800" />
                </div>

                {/* Modules Grid - Softer rounding, lighter text */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5 pb-24">
                  {PERMISSION_MODULES.filter((module) => isSuperAdminOrAdmin || grantorHasModule(module.id)).map((module) => {
                    const grantableActions = module.actions.filter(a => grantorHasAction(module.id, a));
                    const totalPerms = grantableActions.length;
                    const activePerms = grantableActions.filter((a) =>
                      hasPermissionAnyScope(module.id, a),
                    ).length;
                    const currentScope = moduleScopes[module.id] || "own_dept";
                    const isAllDept = currentScope === "all_dept";
                    const canGrantAllDept = grantorMaxScope(module.id) === "all_dept";

                    return (
                      <div
                        key={module.id}
                        className={`p-5 rounded-2xl border transition-all duration-300 relative group overflow-hidden ${isDarkMode ? "bg-slate-900/40 border-slate-800 hover:border-indigo-500/40 hover:shadow-md hover:shadow-indigo-500/5" : "bg-white border-slate-200 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-100/20"}`}
                      >
                        {/* Scope Toggle Header */}
                        <div className="flex items-center justify-between mb-5">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg border shadow-sm ${isDarkMode ? "bg-slate-950 border-slate-800 text-indigo-400" : "bg-gradient-to-br from-indigo-50 to-white border-indigo-100 text-indigo-600"}`}
                          >
                            {module.icon}
                          </div>

                          {/* Beautiful Scope Pill */}
                          <div
                            className={`flex items-center p-0.5 rounded-xl border text-xs font-medium ${isDarkMode ? "bg-slate-950 border-slate-800" : "bg-slate-100 border-slate-200"}`}
                          >
                            <button
                              onClick={() =>
                                setScopeForModule(module.id, "own_dept")
                              }
                              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${!isAllDept ? (isDarkMode ? "bg-slate-800 text-white" : "bg-white text-slate-800 shadow-sm") : "text-slate-500 hover:text-slate-700"}`}
                            >
                              <FaSitemap size={10} /> Own
                            </button>
                            {canGrantAllDept && (
                              <button
                                onClick={() => setScopeForModule(module.id, "all_dept")}
                                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${isAllDept ? "bg-rose-500 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                              >
                                <FaGlobe size={10} /> All
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mb-4">
                          <h4
                            className={`text-sm font-medium ${isDarkMode ? "text-white" : "text-slate-900"}`}
                          >
                            {module.label}
                          </h4>
                          <div className="flex items-center justify-between mt-1">
                            <p className="text-xs text-slate-500">
                              {activePerms} / {totalPerms} Active
                            </p>
                            <button
                              onClick={() => grantModule(module)}
                              className={`text-xs font-medium transition-all hover:underline ${isDarkMode ? "text-indigo-400" : "text-indigo-600"}`}
                            >
                              Grant All
                            </button>
                          </div>
                        </div>

                        {/* Action Checkboxes - only show actions the grantor has */}
                        <div className="grid grid-cols-1 gap-2">
                          {module.actions.filter(action => grantorHasAction(module.id, action)).map((action) => {
                            const isSelected = hasPermissionAnyScope(
                              module.id,
                              action,
                            );
                            return (
                              <div
                                key={action}
                                onClick={() => togglePermission(module.id, action)}
                                className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                                  isSelected
                                    ? isDarkMode
                                      ? "bg-indigo-500/10 border-indigo-500/30"
                                      : "bg-indigo-50/80 border-indigo-200"
                                    : isDarkMode
                                      ? "bg-slate-950/30 border-slate-800/50 hover:border-slate-700"
                                      : "bg-slate-50/50 border-slate-100 hover:border-slate-300 hover:bg-white"
                                }`}
                              >
                                <span
                                  className={`text-xs capitalize ${isSelected ? (isDarkMode ? "text-indigo-300 font-medium" : "text-indigo-800 font-medium") : "text-slate-500"}`}
                                >
                                  {action.replace("_", " ")}
                                </span>
                                <div
                                  className={`w-4 h-4 rounded-[4px] flex items-center justify-center transition-all duration-300 border ${isSelected ? "bg-indigo-500 border-indigo-500 text-white shadow-sm" : isDarkMode ? "border-slate-700 bg-slate-900" : "border-slate-300 bg-white"}`}
                                >
                                  {isSelected && <FaCheckSquare size={10} />}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                className={`h-[80vh] flex flex-col items-center justify-center rounded-[2rem] border border-dashed transition-all duration-500 ${isDarkMode ? "bg-slate-900/30 border-slate-800 backdrop-blur-sm" : "bg-slate-50/50 border-slate-200 backdrop-blur-sm"}`}
              >
                <div
                  className={`w-32 h-32 rounded-2xl flex items-center justify-center mb-6 ${isDarkMode ? "bg-slate-950 border border-slate-800 text-slate-700 shadow-xl" : "bg-white text-slate-200 shadow-xl shadow-indigo-100/30 border border-slate-100"}`}
                >
                  <FaShieldAlt size={50} />
                </div>
                <h3
                  className={`text-xl font-medium mb-2 ${isDarkMode ? "text-slate-500" : "text-slate-500"}`}
                >
                  Security Gateway Idle
                </h3>
                <p className="text-sm text-slate-400 text-center max-w-sm leading-relaxed">
                  Select a personnel profile from the directory to configure
                  access levels.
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
