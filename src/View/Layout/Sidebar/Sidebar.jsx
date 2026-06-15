import React from "react";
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
} from "react-icons/io5";
import { SiTimescale } from "react-icons/si";
import { IoPaperPlane } from "react-icons/io5";
import { FaTasks, FaShieldAlt } from "react-icons/fa";
import { useAuth } from "../../../context/AuthContext";
import { useTheme } from "../../../context/ThemeContext";

import { IoChevronBackOutline, IoChevronForwardOutline } from "react-icons/io5";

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

  const menu = [
    // ================= PERSONAL WORK =================
    {
      text: "Personal Dashboard",
      icon: <MdOutlineDashboard size={18} />,
      path: "/",
      show: true,
    },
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

    // ================= MANAGEMENT TOOLS =================
    {
      text: "Admin Dashboard",
      icon: <MdOutlineDashboard size={18} />,
      path: "/admin-dashboard",
      show: isSuperAdmin,
    },
    {
      text: "Team Overview",
      icon: <IoPieChartOutline size={18} />,
      path: "/company-overview",
      show:
        hasPermission("company_overview:view") ||
        hasPermission("view_admin_dashboard") ||
        isSuperAdmin,
    },
    {
      text: "Manage Task",
      icon: <IoClipboardOutline size={18} />,
      path: "/admintask",
      show: hasPermission("tasks:view") || hasPermission("manage_tasks"),
    },
    {
      text: "Global Workflow",
      icon: <FaTasks size={18} />,
      path: "/kanban",
      show: hasPermission("kanban:view") || hasPermission("global_workflow"),
    },
    {
      text: "Manage Pool",
      icon: <IoClipboardOutline size={18} />,
      path: "/admin-task-pool",
      show:
        hasPermission("task_pool:view") || hasPermission("manage_task_pool"),
    },
    {
      text: "Employee Database",
      icon: <IoPersonAddOutline size={18} />,
      path: "/adminEmployee",
      show:
        hasPermission("employees:view") || hasPermission("manage_employees"),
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
      text: "Manage Attendance",
      icon: <IoCalendarOutline size={18} />,
      path: "/adminAttendence",
      show:
        hasPermission("attendance:view") || hasPermission("manage_attendance"),
    },
    {
      text: "Manage Project",
      icon: <IoBriefcaseOutline size={18} />,
      path: "/adminProject",
      show: hasPermission("projects:view") || hasPermission("manage_projects"),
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
      text: "Client Management",
      icon: <IoBriefcaseOutline size={18} />,
      path: "/adminClient",
      show:
        hasPermission("clients:view") ||
        hasPermission("manage_clients") ||
        hasPermission("view_clients"),
    },
    {
      text: "Manage Leave",
      icon: <IoAirplaneOutline size={18} />,
      path: "/adminLeave",
      show: hasPermission("leave:view") || hasPermission("manage_leave"),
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
      text: "Project Analytics",
      icon: <IoPieChartOutline size={18} />,
      path: "/project-reports",
      show: hasPermission("reports:view") || hasPermission("manage_reports"),
    },
    {
      text: "Manage Requests",
      icon: <IoPaperPlane size={18} />,
      path: "/manage-requests",
      show:
        hasPermission("manage_employees") ||
        hasPermission("view_admin_dashboard"),
    },
    {
      text: "KPI Hub",
      icon: <IoPieChartOutline size={18} />,
      path: "/kpi-hub",
      show:
        isSuperAdmin || user?.role === "admin" || hasPermission("kpi_hub:view"),
    },
    {
      text: "Admin Setting",
      icon: <IoSettingsOutline size={18} />,
      path: "/adminSetting",
      show: hasPermission("settings:view") || hasPermission("manage_settings"),
    },
  ];

  const filteredMenu = menu.filter((item) => item.show);

  return (
    <div
      className={`h-screen py-6 transition-all duration-300 border-r flex flex-col relative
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
              ? "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
              : "bg-indigo-500 border-indigo-400 text-indigo-100 hover:text-white shadow-lg"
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
          <h1 className="text-base font-semibold text-white tracking-tight">
            Productive{" "}
            <span
              className={isDarkMode ? "text-indigo-400" : "text-indigo-200"}
            >
              Timer
            </span>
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
          <h1
            className={`text-base font-semibold tracking-tight leading-tight transition-colors duration-300 whitespace-nowrap text-white`}
          >
            Productive{" "}
            <span
              className={`${isDarkMode ? "text-indigo-400" : "text-indigo-200"}`}
            >
              Timer
            </span>
          </h1>
        )}
      </div>

      {/* Menu */}
      <nav
        className={`flex-1 space-y-2 overflow-y-auto custom-scrollbar mb-4 ${isCollapsed ? "px-2" : "pr-2"}`}
      >
        {filteredMenu.map((item, index) => {
          const isActive = location.pathname === item.path;

          return (
            <div
              key={index}
              onClick={() => {
                navigate(item.path);
                if (window.innerWidth < 1024) {
                  setIsMobileMenuOpen(false);
                }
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
                      ? "text-slate-400 hover:bg-slate-900 hover:text-white"
                      : "text-indigo-100 hover:bg-indigo-400 hover:text-white"
                }
              `}
            >
              <span
                className={`transition-colors duration-300 flex-shrink-0 ${
                  isActive
                    ? "text-white"
                    : isDarkMode
                      ? "text-slate-400 group-hover:text-white"
                      : "text-indigo-100 group-hover:text-white"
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
            className={`text-center text-[10px] font-medium transition-colors duration-300 ${isDarkMode ? "text-slate-500" : "text-indigo-100"}`}
          >
            Dev by{" "}
            <span
              className={`${isDarkMode ? "text-indigo-400" : "text-white"} font-medium`}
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
