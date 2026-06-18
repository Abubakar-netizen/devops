import React, { useRef, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import { MdOutlineDashboard, MdCameraAlt } from "react-icons/md";
import {
  IoPersonAddOutline,
  IoSettingsOutline,
  IoLogOutOutline,
  IoHelpCircleOutline,
  IoNotificationsOutline,
  IoBriefcaseOutline,
  IoPieChartOutline,
  IoAirplaneOutline,
  IoPaperPlane,
} from "react-icons/io5";
import { RiFileList3Line } from "react-icons/ri";
import { FaTasks } from "react-icons/fa";
import { TfiAnnouncement } from "react-icons/tfi";
import axios from "axios";
import { socket } from "../../../socket";
import { useNotification } from "../../../context/NotificationContext";

import { IoSunnyOutline, IoMoonOutline } from "react-icons/io5";
import { HiMenu } from "react-icons/hi";
import { useTheme } from "../../../context/ThemeContext";
import { API_BASE_URL } from "../../../config";

const Header = ({ onMenuToggle }) => {
  const { isDarkMode, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user, updateUser } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);
  const dropdownRef = useRef(null);

  const { 
    notifications, 
    showNotifications, 
    setShowNotifications, 
    isAdmin 
  } = useNotification();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("image", file);

    try {
      const res = await axios.post(
        `${API_BASE_URL}/employees/${user._id}/profile-picture`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      updateUser({ ...user, profilePicture: res.data.profilePicture });
      showToast("Profile picture updated!", "success");
    } catch (err) {
      console.error("Upload failed", err);
      showToast("Failed to upload profile picture.", "error");
    }
  };

const getPageInfo = (pathname) => {
    switch (pathname) {
      case "/":
        return { title: "Dashboard", icon: <MdOutlineDashboard size={18} /> };
      case "/adminEmployee":
        return { title: "Biodata", icon: <IoPersonAddOutline size={18} /> };
      case "/admintask":
        return { title: "Manage Tasks", icon: <RiFileList3Line size={18} /> };
      case "/tasks":
        return { title: "My Tasks", icon: <RiFileList3Line size={18} /> };
      case "/adminProject":
        return { title: "Manage Projects", icon: <IoBriefcaseOutline size={18} /> };
      case "/projects":
        return { title: "My Projects", icon: <IoBriefcaseOutline size={18} /> };
      case "/adminDepartment":
        return { title: "Department", icon: <IoBriefcaseOutline size={18} /> };
      case "/adminAttendence":
        return { title: "Manage Attendance", icon: <TfiAnnouncement size={18} /> };
      case "/attendence":
        return { title: "My Attendance", icon: <TfiAnnouncement size={18} /> };
      case "/adminLeave":
        return { title: "Manage Leaves", icon: <IoAirplaneOutline size={18} /> };
      case "/leave":
        return { title: "My Leaves", icon: <IoAirplaneOutline size={18} /> };
      case "/project-reports":
        return { title: "Project Analytics", icon: <IoPieChartOutline size={18} /> };
      case "/reports":
        return { title: "My Performance", icon: <IoPieChartOutline size={18} /> };
      case "/adminSetting":
        return { title: "Admin Setting", icon: <IoSettingsOutline size={18} /> };
      case "/settings":
        return { title: "My Setting", icon: <IoSettingsOutline size={18} /> };
      case "/adminClient":
        return { title: "Client Management", icon: <IoSettingsOutline size={18} /> };
      case "/task-pool":
        return { title: "My Task Pool", icon: <RiFileList3Line size={18} /> };
      case "/admin-task-pool":
        return { title: "Manage Pool", icon: <RiFileList3Line size={18} /> };
      case "/kanban":
        return { title: "Global Workflow", icon: <FaTasks size={18} /> };
      case "/client-reports":
        return { title: "Client Analytics", icon: <IoSettingsOutline size={18} /> };
      case "/permissions":
        return { title: "Access & Permissions", icon: <IoPersonAddOutline size={18} /> };
      case "/manage-requests":
        return { title: "Manage Requests", icon: <IoPaperPlane size={18} /> };
      case "/requests":
        return { title: "My Requests", icon: <IoPaperPlane size={18} /> };

      default:
        return { title: "Dashboard", icon: <MdOutlineDashboard size={18} /> };
    }
  };

  const { title, icon } = getPageInfo(location.pathname);

  // Helper to prevent object rendering crashes
  const safeRender = (value, fieldName) => {
    if (typeof value === "object" && value !== null) {
      console.error(`[Header] Invalid React Child (${fieldName}):`, value);
      return value.name || value.title || value.fullName || "Invalid Object";
    }
    return value;
  };

  return (
    <header className="w-full px-4 lg:px-6 py-1.5 hidden md:flex items-center justify-between bg-indigo-500 border-b border-indigo-400 shadow-lg shadow-indigo-900/10">
      {/* Left: Page Title & Icon */}
      <div className="flex items-center gap-2 lg:gap-3 text-white">
        <button 
          onClick={onMenuToggle}
          className="lg:hidden p-1.5 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
        >
          <HiMenu size={20} />
        </button>
        <span className="opacity-90 hidden sm:block">{icon}</span>
        <h1 className="text-sm lg:text-base font-normal tracking-tight truncate max-w-[180px] sm:max-w-[300px] lg:max-w-none">{title}</h1>
      </div>

      <div className="flex items-center gap-5 text-white">
        <IoHelpCircleOutline
          size={20}
          className="cursor-pointer opacity-90 hover:opacity-100 hidden sm:block"
        />

        <span className="h-6 w-px bg-white/40"></span>

        <div className="relative" ref={dropdownRef}>
          <div
            className="cursor-pointer opacity-90 hover:opacity-100 p-1 rounded-full hover:bg-white/10 transition-colors"
            onClick={() => setShowNotifications(!showNotifications)}
          >
            <IoNotificationsOutline size={22} title="Notifications" />
            {notifications.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-rose-500 rounded-full text-[10px] font-bold flex items-center justify-center border border-white shadow-sm animate-bounce">
                {notifications.length}
              </span>
            )}
          </div>

          {showNotifications && (
            <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-50 origin-top-right text-gray-800">
              <div className="p-4 bg-slate-50 border-b border-gray-100 flex justify-between items-center">
                <h3 className="text-sm font-black text-gray-700 uppercase tracking-widest">
                  {notifications.some(n => n.status === "Under Review" || n.status === "Late Submission") ? "Review Queue" : "Notifications"}
                </h3>
                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full">
                  {notifications.length} Pending
                </span>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.length > 0 ? (
                  notifications.map((notif, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        setShowNotifications(false);
                        if (notif.type === "task") {
                          if (isAdmin) {
                            navigate("/admintask", { state: { taskId: notif._id } });
                          } else {
                            navigate("/tasks", { state: { taskId: notif._id } });
                          }
                        } else if (notif.type === "availability_request") {
                          navigate("/admintask"); // Route to tasks page so admin can assign one
                        } else {
                          navigate(`/projects/${notif.projectId}`, {
                            state: { milestoneId: notif._id },
                          });
                        }
                      }}
                      className="p-4 hover:bg-blue-50/50 cursor-pointer border-b border-gray-50 last:border-0 transition-colors group"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-[9px] font-black uppercase tracking-widest text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">
                          {safeRender(notif.type === "availability_request" ? "Waiting For Task" : notif.type, "type")}
                        </span>
                        <span className="text-[10px] text-gray-400 font-mono">
                          {new Date(notif.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-gray-800 group-hover:text-indigo-600 transition-colors">
                        {safeRender(notif.title, "title")}
                      </h4>
                      <p className="text-[10px] text-gray-500 mt-0.5 italic">
                        {notif.type === "task"
                          ? (notif.status === "Revision Required"
                            ? (notif.employeeId && String(notif.employeeId) === String(user._id) ? "YOUR Task: Revision Required" : `Subordinate Revision (${safeRender(notif.employeeName, "employeeName")})`)
                            : `From: ${safeRender(notif.employeeName, "employeeName")}`)
                          : notif.type === "availability_request"
                            ? `${safeRender(notif.employeeName, "employeeName")} is awaiting a new task.`
                            : `Project: ${safeRender(notif.projectName, "projectName")}`}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center">
                    <p className="text-xs text-gray-400 font-medium">
                      No items to review.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <span className="h-6 w-px bg-white/40"></span>

        <div className="flex items-center gap-3">
          <p className="text-sm font-medium">
            <span className="hidden sm:inline opacity-80">Welcome, </span>
            {user?.fullName || "User"}
          </p>

          <div className="relative group cursor-pointer">
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
onChange={handleFileChange}
            />
            {user?.profilePicture ? (
              <img
                src={`${API_BASE_URL}${user.profilePicture}`}
                alt="Profile"
                className="w-9 h-9 rounded-full border-2 border-white object-cover shadow-sm transition-transform active:scale-95"
                onClick={() => fileInputRef.current.click()}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.fullName || "User")}&background=6366f1&color=fff&rounded=true`;
                }}
              />
            ) : (
              <div
                className="w-9 h-9 rounded-full border-2 border-white shadow-sm flex items-center justify-center bg-indigo-500 text-white font-bold text-sm uppercase transition-transform active:scale-95"
                onClick={() => fileInputRef.current.click()}
              >
                {(user?.fullName || "U").charAt(0)}
              </div>
            )}
            <div
              className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => fileInputRef.current.click()}
            >
              <MdCameraAlt className="text-white w-3 h-3" />
            </div>
          </div>
        </div>

        <div
          onClick={toggleTheme}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer transition-all active:scale-95 border border-white/10"
        >
          {isDarkMode ? <IoSunnyOutline size={20} /> : <IoMoonOutline size={20} />}
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/30 text-sm hover:bg-white/20 transition-all font-semibold"
        >
          <IoLogOutOutline size={18} />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};

export default Header;
