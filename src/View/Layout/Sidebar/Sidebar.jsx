import React, { useState } from "react";
import { MdOutlineDashboard } from "react-icons/md";
import { useNavigate, useLocation } from "react-router-dom";
import {
  IoPersonAddOutline,
  IoSettingsOutline,
  IoBriefcaseOutline,
  IoClipboardOutline,
  IoCalendarOutline,
  IoPieChartOutline,
  IoAirplaneOutline,
  IoVideocamOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoChevronDownOutline,
  IoPeopleOutline,
  IoBusinessOutline,
  IoFlashOutline,
} from "react-icons/io5";
import { SiTimescale } from "react-icons/si";
import { IoPaperPlane } from "react-icons/io5";
import { FaTasks, FaShieldAlt } from "react-icons/fa";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";

const Sidebar = ({
  isCollapsed,
  setIsCollapsed,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { isDarkMode } = useTheme();

  const isSuperAdmin =
    user?.role === "superadmin" ||
    (user?.designation?.toLowerCase() || "").replace(/\s+/g, "") ===
      "superadmin";
  const userPermissions = user?.permissions || [];

  const hasPermission = (required) => {
    if (isSuperAdmin) return true;

    // Direct match (for legacy strings or exact granular matches)
    if (userPermissions.includes(required)) return true;

    // Granular scope matching
    if (required.includes(":")) {
      const parts = required.split(":");
      const module = parts[0];
      const action = parts[1];

      // If checking for module:action (e.g. 'tasks:view'), match ANY scope
      if (parts.length === 2) {
        if (userPermissions.includes(`${module}:${action}:own_dept`))
          return true;
        if (userPermissions.includes(`${module}:${action}:all_dept`))
          return true;
        if (userPermissions.includes(`${module}:full_access:all_dept`))
          return true;
        if (userPermissions.includes(`${module}:full_access:own_dept`))
          return true;
      }
    }

    return false;
  };

  // ================= TOP-LEVEL PERSONAL ITEMS =================
  const dashboardItem = {
    text: "Personal Dashboard",
    icon: <MdOutlineDashboard size={18} />,
    path: "/",
    show: true,
  };

  const otherPersonalMenu = [
    {
      text: "Slack Module",
      icon: <IoPaperPlane size={18} />,
      path: "/chat",
      show: true,
    },
    {
      text: "Meetings",
      icon: <IoVideocamOutline size={18} />,
      path: "/meetings",
      show: true,
    },
    {
      text: "My Setting",
      icon: <IoSettingsOutline size={18} />,
      path: "/settings",
      show: true,
    },
  ].filter((item) => item.show);

  // ================= ACTIVITY ZONE (dropdown) =================
  const activityZoneItems = [
    {
      text: "My Task",
      icon: <IoClipboardOutline size={18} />,
      path: "/tasks",
      show: true,
    },
    {
      text: "Task Pool",
      icon: <IoClipboardOutline size={18} />,
      path: "/task-pool",
      show: hasPermission("task_pool:view") || hasPermission("view_task_pool"),
    },
    {
      text: "My Project",
      icon: <IoBriefcaseOutline size={18} />,
      path: "/projects",
      show: true,
    },
    {
      text: "My Attendance",
      icon: <IoCalendarOutline size={18} />,
      path: "/attendence",
      show: true,
    },
    {
      text: "My Leave",
      icon: <IoAirplaneOutline size={18} />,
      path: "/leave",
      show: true,
    },
    {
      text: "My Performance",
      icon: <SiTimescale size={18} />,
      path: "/reports",
      show: true,
    },
    {
      text: "My Requests",
      icon: <IoPaperPlane size={18} />,
      path: "/requests",
      show: true,
    },
  ].filter((item) => item.show);



  // ================= MANAGE TEAM (dropdown) =================
  const manageTeamItems = [
    {
      text: "Manage Task",
      icon: <IoClipboardOutline size={18} />,
      path: "/admintask",
      show: hasPermission("tasks:view") || hasPermission("manage_tasks"),
    },
    {
      text: "Biodata",
      icon: <IoPersonAddOutline size={18} />,
      path: "/adminEmployee",
      show:
        hasPermission("employees:view") || hasPermission("manage_employees"),
    },
    {
      text: "Manage Pool",
      icon: <IoClipboardOutline size={18} />,
      path: "/admin-task-pool",
      show:
        hasPermission("task_pool:view") || hasPermission("manage_task_pool"),
    },
    {
      text: "Manage Attendance",
      icon: <IoCalendarOutline size={18} />,
      path: "/adminAttendence",
      show:
        hasPermission("attendance:view") || hasPermission("manage_attendance"),
    },
    {
      text: "Manage Leave",
      icon: <IoAirplaneOutline size={18} />,
      path: "/adminLeave",
      show: hasPermission("leave:view") || hasPermission("manage_leave"),
    },
    {
      text: "Manage Requests",
      icon: <IoPaperPlane size={18} />,
      path: "/manage-requests",
      show:
        hasPermission("manage_employees") ||
        hasPermission("view_admin_dashboard"),
    },
  ].filter((item) => item.show);

  // ================= MANAGE COMPANY (dropdown) =================
  const manageCompanyItems = [
    {
      text: "Company Overview",
      icon: <IoPieChartOutline size={18} />,
      path: "/company-overview",
      show:
        hasPermission("company_overview:view") ||
        hasPermission("view_admin_dashboard") ||
        isSuperAdmin,
    },
    {
      text: "Global Workflow",
      icon: <FaTasks size={18} />,
      path: "/kanban",
      show: hasPermission("kanban:view") || hasPermission("global_workflow"),
    },
    {
      text: "Departments",
      icon: <IoBriefcaseOutline size={18} />,
      path: "/adminDepartment",
      show:
        hasPermission("departments:view") ||
        hasPermission("manage_settings") ||
        hasPermission("manage_employees"),
    },
    {
      text: "Manage Projects",
      icon: <IoBriefcaseOutline size={18} />,
      path: "/adminProject",
      show: hasPermission("projects:view") || hasPermission("manage_projects"),
    },
    {
      text: "Permissions",
      icon: <FaShieldAlt size={18} />,
      path: "/permissions",
      show:
        isSuperAdmin ||
        userPermissions.some((p) => p.startsWith("employees:edit")) ||
        userPermissions.includes("manage_employees"),
    },
    {
      text: "Client Management",
      icon: <IoBriefcaseOutline size={18} />,
      path: "/adminClient",
      show:
        hasPermission("clients:view") ||
        hasPermission("manage_clients") ||
        hasPermission("view_clients"),
    },
    {
      text: "Project Analytics",
      icon: <IoPieChartOutline size={18} />,
      path: "/project-reports",
      show: hasPermission("reports:view") || hasPermission("manage_reports"),
    },
    {
      text: "Client Analytics",
      icon: <IoPieChartOutline size={18} />,
      path: "/client-reports",
      show:
        hasPermission("reports:view") ||
        hasPermission("manage_reports") ||
        hasPermission("manage_clients"),
    },
    {
      text: "KPI Hub",
      icon: <IoPieChartOutline size={18} />,
      path: "/kpi-hub",
      show:
        isSuperAdmin || user?.role === "admin" || hasPermission("kpi_hub:view"),
    },
  ].filter((item) => item.show);

  // ================= ADMIN SETTING (top-level, bottom) =================
  const adminSetting = {
    text: "Admin Setting",
    icon: <IoSettingsOutline size={18} />,
    path: "/adminSetting",
    show: hasPermission("settings:view") || hasPermission("manage_settings"),
  };

  // Auto-expand dropdowns if a child route is active
  const isActivityChildActive = activityZoneItems.some(
    (item) => location.pathname === item.path
  );
  const isTeamChildActive = manageTeamItems.some(
    (item) => location.pathname === item.path
  );
  const isCompanyChildActive = manageCompanyItems.some(
    (item) => location.pathname === item.path
  );

  const [openDropdowns, setOpenDropdowns] = useState({
    activityZone: isActivityChildActive,
    manageTeam: isTeamChildActive,
    manageCompany: isCompanyChildActive,
  });

  const toggleDropdown = (key) => {
    setOpenDropdowns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      className={`h-screen py-3 transition-all duration-300 border-r flex flex-col relative
      ${
        isDarkMode
          ? "bg-slate-950 border-slate-800 shadow-xl shadow-black/20"
          : "bg-indigo-500 border-indigo-400 shadow-2xl shadow-indigo-900/20"
      } ${isCollapsed ? "w-20 px-0" : "w-full px-2"}`}
    >
      {/* Toggle Button - Hidden on Mobile */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={`absolute -right-3 top-10 w-6 h-6 rounded-full border hidden lg:flex items-center justify-center z-50 transition-all
          ${
            isDarkMode
              ? "bg-slate-900 border-slate-800 text-white hover:text-white"
              : "bg-indigo-500 border-indigo-400 text-white hover:text-white shadow-lg"
          }`}
      >
        {isCollapsed ? (
          <IoChevronForwardOutline size={14} />
        ) : (
          <IoChevronBackOutline size={14} />
        )}
      </button>

      {/* Mobile-only: Sidebar top bar with close button */}
      <div
        className={`flex items-center justify-between px-4 py-4 mb-2 border-b md:hidden flex-shrink-0 ${isDarkMode ? "border-slate-800" : "border-indigo-400"}`}
      >
        <div className="flex items-center gap-1.5">
          <SiTimescale size={16} className="text-white" />
          <h1 className="text-sm font-semibold tracking-tight">
            <span className="text-white">Productive</span>{" "}
            <span className="bg-gradient-to-r from-purple-500 to-pink-300 bg-clip-text text-transparent">Timer</span>
          </h1>
        </div>
        <button
          onClick={() => setIsMobileMenuOpen(false)}
          className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Logo – visible on desktop only */}
      <div
        className={`hidden md:flex items-center gap-1.5 mb-3 ${isCollapsed ? "justify-center px-0" : "px-2"}`}
      >
        <div
          className={`w-8 h-8 rounded-xl flex-shrink-0 flex items-center justify-center shadow-lg active:scale-95 transition-transform
          ${isDarkMode ? "bg-indigo-600 shadow-indigo-500/20" : "bg-white/10 shadow-black/5"}`}
        >
          <SiTimescale size={16} className="text-white" />
        </div>
        {!isCollapsed && (
          <h1 className="text-sm font-semibold tracking-tight whitespace-nowrap">
            <span className="text-white">Productive</span>{" "}
            <span className="bg-gradient-to-r from-purple-500 to-pink-300 bg-clip-text text-transparent">Timer</span>
          </h1>
        )}
      </div>

      {/* Menu */}
      <nav
        className={`flex-1 space-y-1 overflow-y-auto custom-scrollbar mb-4 ${isCollapsed ? "px-2" : "pr-2"}`}
      >
        {/* ===== Personal Dashboard ===== */}
        {(() => {
          const isActive = location.pathname === dashboardItem.path;
          return (
            <div
              onClick={() => {
                navigate(dashboardItem.path);
                if (window.innerWidth < 1024) setIsMobileMenuOpen(false);
              }}
              title={isCollapsed ? dashboardItem.text : ""}
              className={`py-2.5 rounded-md cursor-pointer flex items-center transition-all duration-300 group relative overflow-hidden
                ${isCollapsed ? "justify-center px-0" : "gap-1.5 px-3"}
                ${
                  isActive
                    ? isDarkMode
                      ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/40"
                      : "bg-indigo-600 text-white shadow-xl shadow-indigo-900/30"
                    : isDarkMode
                      ? "text-white hover:bg-slate-900 hover:text-white"
                      : "text-white hover:bg-indigo-400 hover:text-white"
                }
              `}
            >
              <span
                className={`transition-colors duration-300 flex-shrink-0 ${
                  isActive
                    ? "text-white"
                    : isDarkMode
                      ? "text-white group-hover:text-white"
                      : "text-white group-hover:text-white"
                }`}
              >
                {React.cloneElement(dashboardItem.icon, {
                  size: 16,
                  className: isActive ? "!text-white" : "",
                })}
              </span>
              {!isCollapsed && (
                <span className="text-xs font-medium tracking-wide whitespace-nowrap">
                  {dashboardItem.text}
                </span>
              )}
              {!isActive && !isCollapsed && (
                <div
                  className={`absolute left-0 w-1 h-0 transition-all duration-300 rounded-r-full group-hover:h-6 ${isDarkMode ? "bg-indigo-500" : "bg-white"}`}
                ></div>
              )}
            </div>
          );
        })()}

        {/* ===== Activity Zone Dropdown ===== */}
        {activityZoneItems.length > 0 && (
          <div>
            <div
              onClick={() => toggleDropdown("activityZone")}
              title={isCollapsed ? "Activity Zone" : ""}
              className={`py-2.5 rounded-md cursor-pointer flex items-center transition-all duration-300 group relative overflow-hidden
                ${isCollapsed ? "justify-center px-0" : "gap-1.5 px-3"}
                ${
                  isActivityChildActive && !openDropdowns.activityZone
                    ? isDarkMode
                      ? "bg-indigo-600/30 text-white"
                      : "bg-indigo-600/30 text-white"
                    : isDarkMode
                      ? "text-white hover:bg-slate-900 hover:text-white"
                      : "text-white hover:bg-indigo-400 hover:text-white"
                }
              `}
            >
              <span className={`transition-colors duration-300 flex-shrink-0 ${isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                <IoFlashOutline size={16} />
              </span>
              {!isCollapsed && (
                <>
                  <span className="text-xs font-medium tracking-wide whitespace-nowrap flex-1">
                    Activity Zone
                  </span>
                  <IoChevronDownOutline
                    size={14}
                    className={`transition-transform duration-300 ${openDropdowns.activityZone ? "rotate-180" : ""}`}
                  />
                </>
              )}
            </div>

            {/* Dropdown Children */}
            <div
              className={`overflow-hidden transition-all duration-300 ${
                openDropdowns.activityZone && !isCollapsed ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className={`ml-3 pl-3 mt-1 space-y-0.5 border-l ${isDarkMode ? "border-slate-800" : "border-indigo-400/40"}`}>
                {activityZoneItems.map((item, index) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <div
                      key={`activity-${index}`}
                      onClick={() => {
                        navigate(item.path);
                        if (window.innerWidth < 1024) setIsMobileMenuOpen(false);
                      }}
                      className={`py-2 px-2.5 rounded-md cursor-pointer flex items-center gap-1.5 transition-all duration-300 group
                        ${
                          isActive
                            ? isDarkMode
                              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/30"
                              : "bg-indigo-600 text-white shadow-lg shadow-indigo-900/20"
                            : isDarkMode
                              ? "text-white hover:bg-slate-900 hover:text-white"
                              : "text-white hover:bg-indigo-400 hover:text-white"
                        }
                      `}
                    >
                      <span className={`transition-colors duration-300 flex-shrink-0 ${isActive ? "text-white" : isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                        {React.cloneElement(item.icon, { size: 14 })}
                      </span>
                      <span className="text-[11px] font-medium tracking-wide whitespace-nowrap">
                        {item.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===== Other Personal Items (Slack, Meetings, Settings) ===== */}
        {otherPersonalMenu.map((item, index) => {
          const isActive = location.pathname === item.path;
          return (
            <div
              key={`other-${index}`}
              onClick={() => {
                navigate(item.path);
                if (window.innerWidth < 1024) setIsMobileMenuOpen(false);
              }}
              title={isCollapsed ? item.text : ""}
              className={`py-2.5 rounded-md cursor-pointer flex items-center transition-all duration-300 group relative overflow-hidden
                ${isCollapsed ? "justify-center px-0" : "gap-1.5 px-3"}
                ${
                  isActive
                    ? isDarkMode
                      ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/40"
                      : "bg-indigo-600 text-white shadow-xl shadow-indigo-900/30"
                    : isDarkMode
                      ? "text-white hover:bg-slate-900 hover:text-white"
                      : "text-white hover:bg-indigo-400 hover:text-white"
                }
              `}
            >
              <span
                className={`transition-colors duration-300 flex-shrink-0 ${
                  isActive
                    ? "text-white"
                    : isDarkMode
                      ? "text-white group-hover:text-white"
                      : "text-white group-hover:text-white"
                }`}
              >
                {React.cloneElement(item.icon, {
                  size: 16,
                  className:
                    `${item.icon.props.className || ""} ${isActive ? "!text-white" : ""}`.trim(),
                })}
              </span>
              {!isCollapsed && (
                <span className="text-xs font-medium tracking-wide whitespace-nowrap">
                  {item.text}
                </span>
              )}
              {!isActive && !isCollapsed && (
                <div
                  className={`absolute left-0 w-1 h-0 transition-all duration-300 rounded-r-full group-hover:h-6 ${isDarkMode ? "bg-indigo-500" : "bg-white"}`}
                ></div>
              )}
            </div>
          );
        })}



        {/* ===== Manage Team Dropdown ===== */}
        {manageTeamItems.length > 0 && (
          <>
            <div className={`my-2 border-t ${isDarkMode ? "border-slate-800" : "border-indigo-400/50"}`}></div>
            <div>
              <div
                onClick={() => toggleDropdown("manageTeam")}
                title={isCollapsed ? "Manage Team" : ""}
                className={`py-2.5 rounded-md cursor-pointer flex items-center transition-all duration-300 group relative overflow-hidden
                  ${isCollapsed ? "justify-center px-0" : "gap-1.5 px-3"}
                  ${
                    isTeamChildActive && !openDropdowns.manageTeam
                      ? isDarkMode
                        ? "bg-indigo-600/30 text-white"
                        : "bg-indigo-600/30 text-white"
                      : isDarkMode
                        ? "text-white hover:bg-slate-900 hover:text-white"
                        : "text-white hover:bg-indigo-400 hover:text-white"
                  }
                `}
              >
                <span className={`transition-colors duration-300 flex-shrink-0 ${isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                  <IoPeopleOutline size={16} />
                </span>
                {!isCollapsed && (
                  <>
                    <span className="text-xs font-medium tracking-wide whitespace-nowrap flex-1">
                      Manage Team
                    </span>
                    <IoChevronDownOutline
                      size={14}
                      className={`transition-transform duration-300 ${openDropdowns.manageTeam ? "rotate-180" : ""}`}
                    />
                  </>
                )}
              </div>

              {/* Dropdown Children */}
              <div
                className={`overflow-hidden transition-all duration-300 ${
                  openDropdowns.manageTeam && !isCollapsed ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"
                }`}
              >
                <div className={`ml-3 pl-3 mt-1 space-y-0.5 border-l ${isDarkMode ? "border-slate-800" : "border-indigo-400/40"}`}>
                  {manageTeamItems.map((item, index) => {
                    const isActive = location.pathname === item.path;
                    return (
                      <div
                        key={`team-${index}`}
                        onClick={() => {
                          navigate(item.path);
                          if (window.innerWidth < 1024) setIsMobileMenuOpen(false);
                        }}
                        className={`py-2 px-2.5 rounded-md cursor-pointer flex items-center gap-1.5 transition-all duration-300 group
                          ${
                            isActive
                              ? isDarkMode
                                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/30"
                                : "bg-indigo-600 text-white shadow-lg shadow-indigo-900/20"
                              : isDarkMode
                                ? "text-white hover:bg-slate-900 hover:text-white"
                                : "text-white hover:bg-indigo-400 hover:text-white"
                          }
                        `}
                      >
                        <span className={`transition-colors duration-300 flex-shrink-0 ${isActive ? "text-white" : isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                          {React.cloneElement(item.icon, { size: 14 })}
                        </span>
                        <span className="text-[11px] font-medium tracking-wide whitespace-nowrap">
                          {item.text}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ===== Manage Company Dropdown ===== */}
        {manageCompanyItems.length > 0 && (
          <div>
            <div
              onClick={() => toggleDropdown("manageCompany")}
              title={isCollapsed ? "Manage Company" : ""}
              className={`py-2.5 rounded-md cursor-pointer flex items-center transition-all duration-300 group relative overflow-hidden
                ${isCollapsed ? "justify-center px-0" : "gap-1.5 px-3"}
                ${
                  isCompanyChildActive && !openDropdowns.manageCompany
                    ? isDarkMode
                      ? "bg-indigo-600/30 text-white"
                      : "bg-indigo-600/30 text-white"
                    : isDarkMode
                      ? "text-white hover:bg-slate-900 hover:text-white"
                      : "text-white hover:bg-indigo-400 hover:text-white"
                }
              `}
            >
              <span className={`transition-colors duration-300 flex-shrink-0 ${isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                <IoBusinessOutline size={16} />
              </span>
              {!isCollapsed && (
                <>
                  <span className="text-xs font-medium tracking-wide whitespace-nowrap flex-1">
                    Manage Company
                  </span>
                  <IoChevronDownOutline
                    size={14}
                    className={`transition-transform duration-300 ${openDropdowns.manageCompany ? "rotate-180" : ""}`}
                  />
                </>
              )}
            </div>

            {/* Dropdown Children */}
            <div
              className={`overflow-hidden transition-all duration-300 ${
                openDropdowns.manageCompany && !isCollapsed ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className={`ml-3 pl-3 mt-1 space-y-0.5 border-l ${isDarkMode ? "border-slate-800" : "border-indigo-400/40"}`}>
                {manageCompanyItems.map((item, index) => {
                  const isActive = location.pathname === item.path;
                  return (
                    <div
                      key={`company-${index}`}
                      onClick={() => {
                        navigate(item.path);
                        if (window.innerWidth < 1024) setIsMobileMenuOpen(false);
                      }}
                      className={`py-2 px-2.5 rounded-md cursor-pointer flex items-center gap-1.5 transition-all duration-300 group
                        ${
                          isActive
                            ? isDarkMode
                              ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/30"
                              : "bg-indigo-600 text-white shadow-lg shadow-indigo-900/20"
                            : isDarkMode
                              ? "text-white hover:bg-slate-900 hover:text-white"
                              : "text-white hover:bg-indigo-400 hover:text-white"
                        }
                      `}
                    >
                      <span className={`transition-colors duration-300 flex-shrink-0 ${isActive ? "text-white" : isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                        {React.cloneElement(item.icon, { size: 14 })}
                      </span>
                      <span className="text-[11px] font-medium tracking-wide whitespace-nowrap">
                        {item.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===== Admin Setting (Top-level bottom) ===== */}
        {adminSetting.show && (
          <div
              onClick={() => {
                navigate(adminSetting.path);
                if (window.innerWidth < 1024) setIsMobileMenuOpen(false);
              }}
              title={isCollapsed ? adminSetting.text : ""}
              className={`py-2.5 rounded-md cursor-pointer flex items-center transition-all duration-300 group relative overflow-hidden
                ${isCollapsed ? "justify-center px-0" : "gap-1.5 px-3"}
                ${
                  location.pathname === adminSetting.path
                    ? isDarkMode
                      ? "bg-indigo-600 text-white shadow-xl shadow-indigo-500/40"
                      : "bg-indigo-600 text-white shadow-xl shadow-indigo-900/30"
                    : isDarkMode
                      ? "text-white hover:bg-slate-900 hover:text-white"
                      : "text-white hover:bg-indigo-400 hover:text-white"
                }
              `}
            >
              <span className={`transition-colors duration-300 flex-shrink-0 ${location.pathname === adminSetting.path ? "text-white" : isDarkMode ? "text-white group-hover:text-white" : "text-white group-hover:text-white"}`}>
                {React.cloneElement(adminSetting.icon, { size: 16 })}
              </span>
              {!isCollapsed && (
                <span className="text-xs font-medium tracking-wide whitespace-nowrap">
                  {adminSetting.text}
                </span>
              )}
            </div>
        )}
      </nav>

      {/* Custom Styling for Scrollbar */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.2);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.4);
        }
      `,
        }}
      />

      {/* Footer - Developer Credit */}
      <div
        className={`mt-auto pt-4 border-t transition-colors duration-300 ${isDarkMode ? "border-slate-800" : "border-indigo-400"} ${isCollapsed ? "flex justify-center" : ""}`}
      >
        {isCollapsed ? (
          <div
            className="flex justify-center"
            title="Developed by Ten Bit Solutions"
          >
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center font-semibold text-[10px] ${isDarkMode ? "bg-indigo-600 text-white" : "bg-white text-indigo-500 shadow-sm shadow-indigo-900/10"}`}
            >
              TB
            </div>
          </div>
        ) : (
          <p
            className={`text-center text-[10px] font-medium transition-colors duration-300 ${isDarkMode ? "text-white" : "text-white"}`}
          >
            Dev by{" "}
            <span
              className={`${isDarkMode ? "text-white" : "text-white"} font-medium`}
            >
              TenBit Solutions
            </span>
          </p>
        )}
      </div>
    </div>
  );
};

export default Sidebar;


