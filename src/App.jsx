// App.jsx - Build Timestamp: 2026-05-15T13:02:00
// This comment ensures that Vite generates fresh asset hashes to resolve browser caching issues.
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ConfirmProvider } from "./context/ConfirmContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { NotificationProvider } from "./context/NotificationContext";
import axios from "axios";

import { API_BASE_URL } from "./config";

// Global Axios configuration
axios.defaults.baseURL = API_BASE_URL;

// Global Axios Interceptor to normalize URLs and handle Hostinger firewall issues
axios.interceptors.request.use((config) => {
  if (config.url) {
    // If the URL starts with /api/ and we already have it in baseURL, strip it from the relative URL
    if (config.url.startsWith('/api/') && axios.defaults.baseURL.endsWith('/api')) {
      config.url = config.url.replace('/api/', '/');
    }
    
    // Final safety check: If the full URL has a double /api/api, normalize it
    if (config.url.includes("/api/api/")) {
      config.url = config.url.replace("/api/api/", "/api/");
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});


// Employee Pages
import Dashboard from "./View/Pages/Dashboard/Dashboard";
import Task from "./View/Pages/Task/Task";
import Reports from "./View/Pages/Report/Reports";
import ProjectReport from "./View/Pages/Report/ProjectReport";
import Attendence from "./View/Pages/Attendence/Attendence";
import Settings from "./View/Pages/Setting/Settings";
import MyRequests from "./View/Pages/Request/MyRequests";

// Admin Pages
import AdminDashboard from "./View/Pages/Dashboard/AdminDashboard";
import CompanyOverview from "./View/Pages/CompanyOverview/CompanyOverview";

// Auth Pages
import Login from "./View/Pages/Login/Login";

// Layouts
import Layout from "./View/Layout/Layout";

import AdminAttendance from "./View/Pages/Attendence/AdminAttendence";
import AdminTask from "./View/Pages/Task/AdminTask";
import TaskPool from "./View/Pages/Task/TaskPool";
import KanbanBoard from "./View/Pages/Task/KanbanBoard";

import AdminSetting from "./View/Pages/Setting/AdminSetting";
import AdminEmployee from "./View/Pages/Employee/AdminEmployee";
import AdminDepartment from "./View/Pages/Department/AdminDepartment";
import DepartmentDetails from "./View/Pages/Department/DepartmentDetails";
import AdminProject from "./View/Pages/Project/AdminProject";
import AdminLeave from "./View/Pages/Leave/AdminLeave";
import EmployeeLeave from "./View/Pages/Leave/EmployeeLeave";
import EmployeeProject from "./View/Pages/Project/EmployeeProject";
import ProjectDetails from "./View/Pages/Project/ProjectDetails";
import ProjectStrategicReport from "./View/Pages/Project/ProjectStrategicReport";
import AdminClient from "./View/Pages/Client/AdminClient";
import ClientReport from "./View/Pages/Client/ClientReport";
import ClientAnalytics from "./View/Pages/Client/ClientAnalytics";
import ManageRequests from "./View/Pages/Request/ManageRequests";
import PrintReport from "./View/Pages/Report/PrintReport";
import Meetings from "./View/Pages/Meeting/Meetings";
import MeetingRoom from "./View/Pages/Meeting/MeetingRoom";
import KPIHub from "./View/Pages/Employee/KPIHub/KPIHub";
import Permissions from "./View/Pages/Employee/Permissions";


import PermissionGate from "./component/Auth/PermissionGate";

// ====================== ROUTES INSIDE PROVIDER ======================
function AppRoutes() {
  const { user, initialized } = useAuth();
  const { isDarkMode } = useTheme();

  if (!initialized) return <div>Loading...</div>;

  const token = user;
  const isAdmin =
    user?.role === "admin" ||
    (user?.designation?.toLowerCase() || "").includes("admin") ||
    (user?.designation?.toLowerCase() || "").includes("team lead") ||
    (user?.permissions || []).includes("view_admin_dashboard") ||
    (user?.permissions || []).includes("manage_tasks") ||
    (user?.permissions || []).includes("manage_projects");

  return (
    <div className={`flex flex-col h-screen overflow-hidden ${isDarkMode ? "bg-slate-950" : "bg-white"}`}>

      <div className="flex-1 overflow-hidden relative">
        <Routes>
          {/* ================= PDF EXPORT ROUTE ================= */}
          <Route path="/print-report/:employeeId" element={<PrintReport />} />

          {/* ================= PUBLIC ROUTE ================= */}
          {!token && (
            <>
              <Route path="/login" element={<Login />} />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </>
          )}

          {/* ================= PROTECTED ROUTES ================= */}
          {token && (
            <Route path="/" element={<Layout />}>
              {/* Dashboard - Always accessible, different view for admin/employee */}
              <Route
                index
                element={<Dashboard employeeId={user._id} />}
              />

              {/* Tasks */}
              <Route
                path="tasks"
                element={
                  <PermissionGate permissions={["view_tasks"]}>
                    <Task />
                  </PermissionGate>
                }
              />
              <Route
                path="admintask"
                element={
                  <PermissionGate permissions={["manage_tasks", "view_tasks"]}>
                    <AdminTask />
                  </PermissionGate>
                }
              />
              <Route
                path="task-pool"
                element={
                  <PermissionGate permissions={["manage_task_pool", "view_task_pool"]}>
                    <TaskPool viewMode="employee" />
                  </PermissionGate>
                }
              />
              <Route
                path="admin-task-pool"
                element={
                  <PermissionGate permissions={["manage_task_pool"]}>
                    <TaskPool viewMode="admin" />
                  </PermissionGate>
                }
              />
              <Route
                path="kanban"
                element={
                  <PermissionGate permissions={["manage_tasks", "view_tasks"]}>
                    <KanbanBoard />
                  </PermissionGate>
                }
              />
              <Route
                path="client/:clientId/kanban"
                element={
                  <PermissionGate permissions={["manage_tasks", "view_tasks"]}>
                    <KanbanBoard />
                  </PermissionGate>
                }
              />

              {/* Employee Management */}
              <Route
                path="adminEmployee"
                element={
                  <PermissionGate permissions={["manage_employees"]}>
                    <AdminEmployee />
                  </PermissionGate>
                }
              />
              <Route
                path="permissions"
                element={<Permissions />}
              />
              <Route
                path="adminDepartment"
                element={
                  <PermissionGate permissions={["manage_employees", "manage_settings"]}>
                    <AdminDepartment />
                  </PermissionGate>
                }
              />
              <Route
                path="adminDepartment/:id"
                element={
                  <PermissionGate permissions={["manage_employees", "manage_settings"]}>
                    <DepartmentDetails />
                  </PermissionGate>
                }
              />

              {/* Projects */}
              <Route
                path="projects"
                element={
                  <PermissionGate permissions={["view_projects"]}>
                    <EmployeeProject />
                  </PermissionGate>
                }
              />
              <Route
                path="adminProject"
                element={
                  <PermissionGate permissions={["manage_projects", "view_projects"]}>
                    <AdminProject />
                  </PermissionGate>
                }
              />
              <Route path="projects/:projectId" element={<ProjectDetails />} />
              <Route path="projects/:projectId/strategic-report" element={<ProjectStrategicReport />} />
              <Route
                path="adminClient"
                element={
                  <PermissionGate permissions={["manage_clients", "view_clients"]}>
                    <AdminClient />
                  </PermissionGate>
                }
              />
              <Route
                path="client-reports"
                element={
                  <PermissionGate permissions={["manage_reports", "view_clients"]}>
                    <ClientAnalytics />
                  </PermissionGate>
                }
              />
              <Route
                path="adminClient/:clientId/report"
                element={
                  <PermissionGate permissions={["manage_reports", "view_clients"]}>
                    <ClientReport />
                  </PermissionGate>
                }
              />

              {/* Attendance */}
              <Route
                path="attendence"
                element={
                  <PermissionGate permissions={["view_attendance"]}>
                    <Attendence />
                  </PermissionGate>
                }
              />
              <Route
                path="adminAttendence"
                element={
                  <PermissionGate permissions={["manage_attendance", "view_attendance"]}>
                    <AdminAttendance />
                  </PermissionGate>
                }
              />

              {/* Leave */}
              <Route
                path="leave"
                element={
                  <PermissionGate permissions={["view_leave"]}>
                    <EmployeeLeave />
                  </PermissionGate>
                }
              />
              <Route
                path="adminLeave"
                element={
                  <PermissionGate permissions={["manage_leave", "view_leave"]}>
                    <AdminLeave />
                  </PermissionGate>
                }
              />

              {/* General Requests */}
              <Route
                path="requests"
                element={<MyRequests />}
              />
              <Route
                path="manage-requests"
                element={
                  <PermissionGate permissions={["manage_employees", "view_admin_dashboard"]}>
                    <ManageRequests />
                  </PermissionGate>
                }
              />

              {/* Reports */}
              <Route
                path="reports"
                element={
                  <PermissionGate permissions={["view_reports"]}>
                    <Reports />
                  </PermissionGate>
                }
              />
              <Route
                path="project-reports"
                element={
                  isAdmin ? (
                    <PermissionGate permissions={["manage_reports"]}>
                      <ProjectReport />
                    </PermissionGate>
                  ) : (
                    <Navigate to="/reports" replace />
                  )
                }
              />

              {/* Meetings */}
              <Route path="meetings" element={<Meetings />} />
              <Route path="meetings/:id/room" element={<MeetingRoom />} />

              {/* Settings */}
              <Route path="settings" element={<Settings />} />
              <Route
                path="admin-dashboard"
                element={
                  <PermissionGate permissions={["manage_employees", "manage_tasks", "manage_projects", "view_admin_dashboard"]}>
                    <AdminDashboard />
                  </PermissionGate>
                }
              />
              <Route
                path="company-overview"
                element={
                  <PermissionGate permissions={["view_admin_dashboard"]}>
                    <CompanyOverview />
                  </PermissionGate>
                }
              />
              <Route
                path="kpi-hub"
                element={
                  (user?.role === "superadmin" || user?.role === "admin") ? (
                    <KPIHub />
                  ) : (
                    <Navigate to="/" replace />
                  )
                }
              />
              <Route
                path="adminSetting"
                element={
                  <PermissionGate permissions={["manage_settings", "view_settings"]}>
                    <AdminSetting />
                  </PermissionGate>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          )}
        </Routes>
      </div>
    </div>
  );
}

// ====================== MAIN APP ======================
export default function App() {
  console.log("App Version: 1.0.5 - Cache Buster");
  return (
    <ToastProvider>
      <ConfirmProvider>
        <ThemeProvider>
          <AuthProvider>
            <NotificationProvider>
              <HashRouter>
                <AppRoutes />
              </HashRouter>
            </NotificationProvider>
          </AuthProvider>
        </ThemeProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
