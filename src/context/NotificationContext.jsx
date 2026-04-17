import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import axios from "axios";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";
import { API_BASE_URL } from "../config";
import { socket } from "../socket";

const NotificationContext = createContext();

export const useNotification = () => useContext(NotificationContext);

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const checkIsAdmin = (u) => {
    if (!u) return false;
    const designation = (u.designation || "").toLowerCase();
    const role = (u.role || "").toLowerCase();
    const userPermissions = u.permissions || [];

    return (
      designation.includes("admin") ||
      designation.includes("lead") ||
      designation.includes("leader") ||
      designation.includes("manager") ||
      role === "admin" ||
      role === "team-lead" ||
      role === "team lead" ||
      userPermissions.includes("view_admin_dashboard") ||
      userPermissions.includes("manage_tasks") ||
      userPermissions.includes("manage_projects")
    );
  };

  const isAdmin = React.useMemo(() => checkIsAdmin(user), [user]);

  const fetchNotifications = useCallback(async () => {
    try {
      if (!user?._id) return;

      const adminPromise = axios.get(`${API_BASE_URL}/admin/pending-reviews?userId=${user._id}`)
        .catch(() => ({ data: [] }));

      const empPromise = axios.get(`${API_BASE_URL}/api/notifications/employee/${user._id}`)
        .catch(() => ({ data: [] }));

      const [adminRes, empRes] = await Promise.all([adminPromise, empPromise]);

      const combined = [
        ...(Array.isArray(adminRes.data) ? adminRes.data : []),
        ...(Array.isArray(empRes.data) ? empRes.data : [])
      ];

      // De-duplicate by ID and sort by updatedAt
      const unique = Array.from(new Map(combined.map(item => [item._id, item])).values());
      setNotifications(unique.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
    } catch (err) {
      console.error("Error fetching notifications:", err);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchNotifications();

      const onUpdate = (data) => {
        const isGlobalAdmin = user?.role === "admin";
        const isTargetEmployee = data?.employeeId && String(data.employeeId) === String(user._id);
        const isTargetLead = data?.teamLeadId && String(data.teamLeadId) === String(user._id);

        if (isGlobalAdmin || isTargetEmployee || isTargetLead) {
          fetchNotifications();

          const isPersonal = data?.employeeId && String(data.employeeId) === String(user._id);

          if (data?.status === "Revision Required") {
            if (isPersonal) {
              showToast(
                `Urgent: Revision required for your task: ${data.title || "Update Required"}`,
                "warning",
                { systemNotification: true }
              );
            } else {
              showToast(
                `Subordinate Revision Requested: ${data.title || "Task"} (${data.employeeName || "Member"})`,
                "info",
                { systemNotification: true }
              );
            }
          } else if (
            data?.status === "Under Review" ||
            data?.status === "Late Submission" ||
            data?.type === "milestone"
          ) {
            const context = data.type === "milestone" ? "Milestone" : "Task";
            const projectInfo = data.projectName ? ` in project [${data.projectName}]` : "";
            const subject = data.title || "New Submission";

            showToast(
              `${context} submitted for review: ${subject}${projectInfo}`,
              "info"
            );
          } else if (data?.type === "task") {
            showToast(`Task update: ${data.title || "Reference Updated"}`, "info");
          }
        }
      };

      const onNewTask = (data) => {
        const isGlobalAdmin = user?.role === "admin";
        const isTargetEmployee = data?.employeeId && String(data.employeeId) === String(user._id);
        const isTargetLead = data?.teamLeadId && String(data.teamLeadId) === String(user._id);

        if (isGlobalAdmin || isTargetEmployee || isTargetLead) {
          fetchNotifications();

          if (isTargetEmployee) {
            showToast(
              `New Task Assigned: ${data.task?.title || "Untitled Task"}`,
              "info",
              { systemNotification: true }
            );
          } else {
            showToast(
              `New Task Created: ${data.task?.title || "Untitled Task"}`,
              "info"
            );
          }
        }
      };

      socket.on("task_notification", onUpdate);
      socket.on("notification_update", onUpdate);
      socket.on("task_update", onUpdate);
      socket.on("new_task", onNewTask);
      socket.on("notification", (data) => {
        showToast(data.message, data.type === "AWAITING_ASSIGNMENT" ? "info" : "success");
      });

      return () => {
        socket.off("task_notification", onUpdate);
        socket.off("notification_update", onUpdate);
        socket.off("task_update", onUpdate);
        socket.off("new_task", onNewTask);
        socket.off("notification");
      };
    }
  }, [user, fetchNotifications, showToast]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        setNotifications,
        showNotifications,
        setShowNotifications,
        fetchNotifications,
        isAdmin
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};
