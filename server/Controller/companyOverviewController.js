import Employee from "../Model/employee.js";
import Task from "../Model/task.js";
import Project from "../Model/project.js";
import Client from "../Model/client.js";
import Department from "../Model/department.js";
import Attendance from "../Model/attendance.js";
import Leave from "../Model/leave.js";
import { getTodayStart, getLastDaysStart } from "../utils/dateUtils.js";
import mongoose from "mongoose";
import { calculateLiveAttendanceStats } from "./attendanceController.js";
import Idle from "../Model/idle.js";
import Settings from "../Model/settings.js";

export const getCompanyOverview = async (req, res) => {
    try {
        const { userId } = req.query;
        let empQuery = {};
        let taskQuery = {};
        let projectQuery = {};
        let clientQuery = {};
        let attendanceQuery = {};
        let leaveQuery = {};
        let idleQuery = { status: "running" };

        if (userId && mongoose.Types.ObjectId.isValid(userId)) {
            const employee = await Employee.findById(userId);
            const userPermissions = employee?.permissions || [];
            const role = (employee?.role?.toLowerCase() || "").trim();

            const isGlobalAdmin = role === "superadmin" || role === "admin" || (employee?.designation?.toLowerCase()?.trim() === "admin") || 
              userPermissions.some(p => p.startsWith("company_overview:view") || p.endsWith(":all"));

            if (!isGlobalAdmin) {
                const managedDepts = await Department.find({ head: userId });
                const hasOwnDept = managedDepts.length > 0 || userPermissions.some(p => p.endsWith(":own_department"));

                const managedProjects = await Project.find({ teamLead: userId }).select("_id members");
                const managedProjectIds = managedProjects.map(p => p._id);
                const projectMemberIds = [...new Set(managedProjects.flatMap(p => p.members || []))].map(id => new mongoose.Types.ObjectId(id));

                let deptMemberIds = [];
                if (hasOwnDept) {
                    let deptIds = [];
                    if (managedDepts.length > 0) {
                        deptIds = managedDepts.map(d => d._id);
                    } else if (employee.department) {
                        deptIds = [employee.department];
                    }

                    if (deptIds.length > 0) {
                        const deptEmps = await Employee.find({ department: { $in: deptIds } }).select("_id");
                        deptMemberIds = deptEmps.map(e => e._id);
                    }
                }

                const allVisibleMembers = [...new Set([...deptMemberIds.map(id => id.toString()), ...projectMemberIds.map(id => id.toString()), userId.toString()])];

                if (allVisibleMembers.length > 0 || managedProjectIds.length > 0) {
                    if (allVisibleMembers.length > 0) {
                        empQuery._id = { $in: allVisibleMembers };
                        attendanceQuery.employee = { $in: allVisibleMembers };
                        leaveQuery.employee = { $in: allVisibleMembers };
                        idleQuery.employee = { $in: allVisibleMembers };
                    } else {
                        empQuery._id = { $in: [] };
                        attendanceQuery._id = { $in: [] };
                        leaveQuery._id = { $in: [] };
                        idleQuery._id = { $in: [] };
                    }

                    const taskOr = [
                        { assignedBy: userId }
                    ];
                    if (allVisibleMembers.length > 0) taskOr.push({ employees: { $in: allVisibleMembers } });
                    if (managedProjectIds.length > 0) taskOr.push({ project: { $in: managedProjectIds } });

                    taskQuery.$or = taskOr;
                    
                    // Scope projects to those involving visible members OR where user is team lead
                    const projectOr = [];
                    if (allVisibleMembers.length > 0) projectOr.push({ members: { $in: allVisibleMembers } });
                    if (managedProjectIds.length > 0) projectOr.push({ teamLead: userId });
                    projectQuery.$or = projectOr;
                } else {
                    // Unauthorized or empty scope
                    empQuery._id = { $in: [] };
                    taskQuery._id = { $in: [] };
                    projectQuery._id = { $in: [] };
                    attendanceQuery._id = { $in: [] };
                    leaveQuery._id = { $in: [] };
                }
            }
        }

        const todayStart = getTodayStart();
        const thirtyDaysAgo = getLastDaysStart(29);

        attendanceQuery.date = { $gte: thirtyDaysAgo };
        leaveQuery.status = "Approved";
        leaveQuery.fromDate = { $lte: todayStart };
        leaveQuery.toDate = { $gte: thirtyDaysAgo };

        // First fetch projects and tasks so we can scope clients correctly
        const [projects, tasks] = await Promise.all([
            Project.find(projectQuery).populate("client").populate("teamLead", "fullName").populate("members", "fullName").lean(),
            Task.find(taskQuery)
                .populate("employees", "fullName avatar")
                .populate("project", "name")
                .populate("client", "name")
                .sort({ updatedAt: -1 })
                .lean()
        ]);

        // If not global admin, only fetch clients tied to visible projects or tasks
        if (empQuery._id && empQuery._id.$in && empQuery._id.$in.length > 0) {
            const visibleClientIds = new Set();
            projects.forEach(p => { if (p.client && p.client._id) visibleClientIds.add(p.client._id.toString()); });
            tasks.forEach(t => { if (t.client && t.client._id) visibleClientIds.add(t.client._id.toString()); });
            
            if (visibleClientIds.size > 0) {
                clientQuery._id = { $in: Array.from(visibleClientIds) };
            } else {
                clientQuery._id = { $in: [] };
            }
        } else if (empQuery._id && empQuery._id.$in && empQuery._id.$in.length === 0) {
            clientQuery._id = { $in: [] }; // Empty scope
        }

        // Run remaining lookups in parallel for performance
        const [employees, clients, attendanceHistory, leaveHistory, activeIdleSessions] = await Promise.all([
            Employee.find(empQuery).select("-password").populate("department").lean(),
            Client.find(clientQuery).lean(),
            Attendance.find(attendanceQuery).select("date employee firstCheckIn").lean(),
            Leave.find(leaveQuery).lean(),
            Idle.find(idleQuery).lean()
        ]);

        const nonAdminEmployees = employees.filter(e => e.role !== 'admin');
        const totalNonAdmins = nonAdminEmployees.length;

        // Aggregate Attendance Pulse (Daily Metrics for exactly last 30 days)
        const dayMap = new Map();
        for (let i = 0; i < 30; i++) {
            const d = new Date(thirtyDaysAgo);
            d.setDate(d.getDate() + i);
            // Timezone-safe YYYY-MM-DD key using local date parts
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            const key = `${year}-${month}-${day}`;
            dayMap.set(key, { present: 0, absent: 0, onLeave: 0, late: 0 });
        }

        const dateKeys = Array.from(dayMap.keys());

        dateKeys.forEach(dateKey => {
            const currentDate = new Date(dateKey);
            const dayMetrics = dayMap.get(dateKey);

            // 1. Present & Late
            const attendanceForDay = attendanceHistory.filter(a => {
                const ad = new Date(a.date);
                const aYear = ad.getFullYear();
                const aMonth = String(ad.getMonth() + 1).padStart(2, '0');
                const aDay = String(ad.getDate()).padStart(2, '0');
                return `${aYear}-${aMonth}-${aDay}` === dateKey;
            });
            dayMetrics.present = attendanceForDay.length;

            attendanceForDay.forEach(a => {
                if (a.firstCheckIn) {
                    const checkIn = new Date(a.firstCheckIn);
                    const checkInTime = checkIn.getHours() * 60 + checkIn.getMinutes();
                    // Shift Start 09:30 + 5 min grace = 09:35 (575 minutes)
                    if (checkInTime > 575) {
                        dayMetrics.late++;
                    }
                }
            });

            // 2. On Leave
            const leavesForDay = leaveHistory.filter(l => {
                const head = new Date(l.fromDate);
                const tail = new Date(l.toDate);
                head.setHours(0,0,0,0);
                tail.setHours(23,59,59,999);
                return currentDate >= head && currentDate <= tail;
            });
            dayMetrics.onLeave = leavesForDay.length;

            // 3. Absent
            // Simple logic: Total - Present - OnLeave (Assume remaining should have been there)
            // Note: In production, we'd also skip weekly offs here if needed.
            dayMetrics.absent = Math.max(0, totalNonAdmins - dayMetrics.present - dayMetrics.onLeave);
        });

        const pulseLabels = dateKeys.map(k => {
            const [y, m, d] = k.split('-');
            return `${d}/${m}`;
        });

        const attendancePulse = {
            present: dateKeys.map(k => dayMap.get(k).present),
            absent: dateKeys.map(k => dayMap.get(k).absent),
            onLeave: dateKeys.map(k => dayMap.get(k).onLeave),
            late: dateKeys.map(k => dayMap.get(k).late),
        };

        // Fetch today's attendance specifically for the matrix
        const todayAttendanceQuery = { ...attendanceQuery, date: todayStart };
        const todayAttendance = await Attendance.find(todayAttendanceQuery).lean();

        // Calculate aggregated stats
        const activeEmployees = employees.filter(e => e.role !== 'admin' && e.status !== 'inactive').length;
        
        const currentSettings = await Settings.findOne({ effectiveTo: null });
        const breakAllowance = currentSettings?.breakAllowance || 3600;

        // Map attendance and active tasks to employees for the matrix
        const enrichedEmployees = employees.map(emp => {
            if (emp.role === 'admin') return emp;

            // 1. Resolve Today's Attendance
            const attendance = todayAttendance.find(a => a.employee.toString() === emp._id.toString());
            
            let todayStats = null;
            if (attendance) {
                // Use shared logic for live-calculated stats
                const liveStats = calculateLiveAttendanceStats(attendance, activeIdleSessions, tasks, undefined, undefined, breakAllowance);
                todayStats = {
                    production: liveStats.productiveDuration,
                    doseOff: liveStats.doseOffDuration,
                    awaiting: liveStats.awaitingAssignmentDuration,
                    break: liveStats.breakDuration,
                    working: liveStats.workDuration,
                    firstCheckIn: liveStats.firstCheckIn,
                    lastStatusChange: attendance.lastStatusChange,
                    status: liveStats.status
                };
            }

            // 2. Resolve Active Task (Most recent In Progress task)
            const activeTask = tasks.find(t => 
                t.status === "In Progress" && 
                t.employees?.some(te => (te._id || te).toString() === emp._id.toString())
            );

            return { ...emp, todayStats, activeTask };
        });

        let taskStats = {
            total: tasks.length,
            pending: 0,
            inProgress: 0,
            underReview: 0,
            completed: 0,
            revisionRequired: 0,
            lateSubmission: 0,
            waitingApproval: 0
        };

        tasks.forEach(t => {
            if (t.status === "Pending") taskStats.pending++;
            else if (t.status === "In Progress") taskStats.inProgress++;
            else if (t.status === "Under Review") taskStats.underReview++;
            else if (t.status === "Completed") taskStats.completed++;
            else if (t.status === "Revision Required") taskStats.revisionRequired++;
            else if (t.status === "Late Submission") taskStats.lateSubmission++;
            else if (t.status === "Waiting Approval") taskStats.waitingApproval++;
        });

        let projectStats = {
            total: projects.length,
            active: 0,
            completed: 0,
            onHold: 0
        };

        projects.forEach(p => {
            if (p.status === "active") projectStats.active++;
            else if (p.status === "completed") projectStats.completed++;
            else if (p.status === "on hold") projectStats.onHold++;
        });

        res.status(200).json({
            success: true,
            data: {
                stats: {
                    totalEmployees: employees.length,
                    activeEmployees,
                    taskStats,
                    projectStats,
                    totalClients: clients.length,
                    attendancePulse,
                    pulseLabels
                },
                employees: enrichedEmployees,
                projects,
                clients,
                tasks
            }
        });

    } catch (error) {
        console.error("Error fetching company overview: ", error);
        res.status(500).json({ success: false, message: "Server Error fetching overview data", error: error.message, stack: error.stack });
    }
};
