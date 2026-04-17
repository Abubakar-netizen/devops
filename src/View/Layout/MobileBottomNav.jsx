import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import {
  MdOutlineDashboard,
} from "react-icons/md";
import {
  IoCalendarOutline,
  IoClipboardOutline,
  IoAirplaneOutline,
  IoMenuOutline,
  IoBriefcaseOutline,
} from "react-icons/io5";
import { FaTasks } from "react-icons/fa";

const MobileBottomNav = ({ onMenuOpen }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { isDarkMode } = useTheme();

  const isAdmin =
    user?.role === "admin" ||
    (user?.designation?.toLowerCase() || "").includes("admin") ||
    (user?.designation?.toLowerCase() || "").includes("team lead") ||
    (user?.permissions || []).includes("view_admin_dashboard") ||
    (user?.permissions || []).includes("manage_tasks") ||
    (user?.permissions || []).includes("manage_projects");

  // Build 4 main nav items based on user role
  const navItems = isAdmin
    ? [
        { label: "Dashboard", icon: <MdOutlineDashboard size={22} />, path: "/" },
        { label: "Tasks", icon: <IoClipboardOutline size={22} />, path: "/admintask" },
        { label: "Projects", icon: <IoBriefcaseOutline size={22} />, path: "/adminProject" },
        { label: "Attendance", icon: <IoCalendarOutline size={22} />, path: "/adminAttendence" },
      ]
    : [
        { label: "Dashboard", icon: <MdOutlineDashboard size={22} />, path: "/" },
        { label: "Tasks", icon: <IoClipboardOutline size={22} />, path: "/tasks" },
        { label: "Attendance", icon: <IoCalendarOutline size={22} />, path: "/attendence" },
        { label: "Leave", icon: <IoAirplaneOutline size={22} />, path: "/leave" },
      ];

  return (
    <nav
      className={`fixed bottom-0 left-0 right-0 z-[90] md:hidden flex items-stretch border-t transition-colors duration-300
        ${isDarkMode
          ? "bg-indigo-500/75 border-indigo-500/30 shadow-[0_-8px_30px_rgba(0,0,0,0.4)] text-white backdrop-blur-lg"
          : "bg-white/95 border-gray-100 shadow-[0_-8px_30px_rgba(79,70,229,0.08)]"
        }
      `}
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      {navItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className={`flex-1 flex flex-col items-center justify-center py-3 gap-1 transition-all duration-200 active:scale-95 border-none outline-none cursor-pointer bg-transparent
              ${isActive
                ? (isDarkMode ? "text-white" : "text-indigo-600")
                : (isDarkMode ? "text-indigo-200 hover:text-white" : "text-gray-400 hover:text-gray-600")
              }
            `}
          >
            <span className={`transition-transform duration-200 ${isActive ? "scale-110" : ""}`}>
              {item.icon}
            </span>
            <span className={`text-[9px] font-black uppercase tracking-widest transition-all ${isActive ? "opacity-100" : "opacity-60"}`}>
              {item.label}
            </span>
            {isActive && (
              <span className={`absolute bottom-0 w-10 h-0.5 rounded-t-full ${isDarkMode ? "bg-white" : "bg-indigo-500"}`} />
            )}
          </button>
        );
      })}

      {/* More / Sidebar Button */}
      <button
        onClick={onMenuOpen}
        className={`flex-1 flex flex-col items-center justify-center py-3 gap-1 transition-all duration-200 active:scale-95 border-none outline-none cursor-pointer bg-transparent relative
          ${isDarkMode ? "text-indigo-200 hover:text-white" : "text-gray-400 hover:text-gray-600"}
        `}
      >
        <IoMenuOutline size={22} />
        <span className="text-[9px] font-black uppercase tracking-widest opacity-60">
          More
        </span>
      </button>
    </nav>
  );
};

export default MobileBottomNav;
