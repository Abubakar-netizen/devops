import React, { useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar/Sidebar";
import Header from "./Header/Header";
import MobileBottomNav from "./MobileBottomNav";
import { useTheme } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { socket } from "../../socket";
import { API_BASE_URL } from "../../config";

import { IoSunnyOutline, IoMoonOutline, IoNotificationsOutline } from "react-icons/io5";
import { useNotification } from "../../context/NotificationContext";

const Layout = () => {
  const { isDarkMode, toggleTheme } = useTheme();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { notifications, showNotifications, setShowNotifications, isAdmin } = useNotification();
  const navigate = useNavigate();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  useEffect(() => {
    if (user?._id) {
      socket.emit("join", user._id);
    }

    const handleMeetingInvite = (data) => {
      showToast(`📅 Meeting invite: "${data.title}" — ${new Date(data.scheduledAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true })}`, "info");
    };

    const handleMeetingCancelled = (data) => {
      showToast(`❌ Meeting cancelled: "${data.title}"`, "error");
    };

    const handleMeetingUpdated = (data) => {
      showToast(`✏️ Meeting updated: "${data.title}"`, "info");
    };

    socket.on("meeting_invite", handleMeetingInvite);
    socket.on("meeting_cancelled", handleMeetingCancelled);
    socket.on("meeting_updated", handleMeetingUpdated);

    return () => {
      socket.off("meeting_invite", handleMeetingInvite);
      socket.off("meeting_cancelled", handleMeetingCancelled);
      socket.off("meeting_updated", handleMeetingUpdated);
    };
  }, [user]);

  return (
    <div className={`flex flex-col h-full transition-colors duration-300 ${isDarkMode ? "bg-slate-950" : "bg-slate-50"}`}>
      <div className="flex flex-1 overflow-hidden relative">

        {/* ========== MOBILE: Overlay backdrop ========== */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* ========== MOBILE: Sidebar drawer (only overlays, no flex space) ========== */}
        <div className={`
          fixed top-0 left-0 h-full z-[110] transition-transform duration-300 ease-in-out lg:hidden
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
          ${isSidebarCollapsed ? 'w-20' : 'w-[220px]'}
        `}>
          <Sidebar
            isCollapsed={isSidebarCollapsed}
            setIsCollapsed={setIsSidebarCollapsed}
            isMobileMenuOpen={isMobileMenuOpen}
            setIsMobileMenuOpen={setIsMobileMenuOpen}
          />
        </div>

        {/* ========== DESKTOP: Sidebar inline (takes flex space) ========== */}
        <div className={`
          hidden lg:flex flex-shrink-0 h-full transition-all duration-300
          ${isSidebarCollapsed ? 'w-20' : 'w-[210px]'}
        `}>
          <Sidebar
            isCollapsed={isSidebarCollapsed}
            setIsCollapsed={setIsSidebarCollapsed}
            isMobileMenuOpen={isMobileMenuOpen}
            setIsMobileMenuOpen={setIsMobileMenuOpen}
          />
        </div>

        {/* ========== Main Content ========== */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {/* Desktop header (hidden on mobile) */}
          <Header onMenuToggle={() => setIsMobileMenuOpen(!isMobileMenuOpen)} />

          {/* Mobile top bar: shows page context + hamburger */}
          <div className={`flex lg:hidden items-center justify-between px-4 py-3 border-b flex-shrink-0 ${isDarkMode ? 'bg-indigo-500/75 border-indigo-500/30 shadow-lg text-white backdrop-blur-md' : 'bg-white/90 border-gray-200 shadow-sm backdrop-blur-md'}`}
            style={{ paddingTop: "env(safe-area-inset-top, 12px)" }}
          >
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className={`p-2 rounded-xl cursor-pointer ${isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"/>
              </svg>
            </button>
            <h1 className={`text-sm font-black tracking-tight ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
              Productive <span className={isDarkMode ? 'text-indigo-400' : 'text-blue-600'}>Timer</span>
            </h1>
            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className={`p-1.5 rounded-xl cursor-pointer transition-all active:scale-95 ${isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  <IoNotificationsOutline size={20} />
                </button>
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-white text-white shadow-sm animate-bounce">
                    {notifications.length}
                  </span>
                )}
                
                {showNotifications && (
                  <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[200] origin-top-right text-gray-800">
                    <div className="p-4 bg-slate-50 border-b border-gray-100 flex justify-between items-center">
                      <h3 className="text-sm font-black text-gray-700 uppercase tracking-widest">
                        Notifications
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
                                navigate(isAdmin ? "/admintask" : "/tasks", { state: { taskId: notif._id } });
                              } else if (notif.type === "availability_request") {
                                navigate("/admintask");
                              } else {
                                navigate(`/projects/${notif.projectId}`, { state: { milestoneId: notif._id } });
                              }
                            }}
                            className="p-4 hover:bg-blue-50/50 cursor-pointer border-b border-gray-50 last:border-0 transition-colors"
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-[9px] font-black uppercase tracking-widest text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">
                                {notif.type}
                              </span>
                              <span className="text-[10px] text-gray-400">
                                {new Date(notif.updatedAt).toLocaleDateString()}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold text-gray-800">{notif.title}</h4>
                            <p className="text-[10px] text-gray-500 mt-0.5 italic truncate">
                              {notif.type === "task" ? `By: ${notif.employeeName}` : notif.projectName}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="p-10 text-center">
                          <p className="text-xs text-gray-400 font-medium">No new notifications.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={toggleTheme}
                className={`p-1.5 rounded-xl cursor-pointer transition-all active:scale-95 ${isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {isDarkMode ? <IoSunnyOutline size={18} /> : <IoMoonOutline size={18} />}
              </button>
              {user?.profilePicture ? (
                <img
                  src={`${API_BASE_URL}${user.profilePicture}`}
                  alt="Profile"
                  className="w-8 h-8 rounded-full border-2 border-white/30 object-cover"
                 onError={(e) => { e.target.onerror = null; e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.fullName || "User")}&background=random&color=fff&rounded=true`; }} />
              ) : (
                <div className="w-8 h-8 rounded-full border-2 border-white/30 flex items-center justify-center bg-indigo-500 text-white font-bold text-xs uppercase shadow-sm">
                  {(user?.fullName || "U").charAt(0)}
                </div>
              )}
            </div>
          </div>

          {/* Main scrollable content */}
          <div className="flex-1 overflow-hidden h-full lg:[zoom:0.95]">
            <div className="h-full overflow-auto pb-20 md:pb-0">
              <Outlet />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav onMenuOpen={() => setIsMobileMenuOpen(true)} />
    </div>
  );
};

export default Layout;


